import crypto from 'node:crypto';
import type { WebSocket } from 'ws';
import type {
  ChatLine,
  ClientMessage,
  GameKind,
  MoodId,
  ServerMessage,
} from '../shared/types.js';
import { ICEBREAKERS, MOOD_LABELS, pickRandom } from './filmData.js';
import {
  applyGameAction,
  createGameState,
  toPublicGameView,
  type PlayerSlot,
  type RoomGameState,
} from './games.js';
import { TokenBucketLimiter } from './rateLimit.js';
import type { ModerationStore } from './store.js';

export interface ClientSession {
  connId: string;
  browserId: string;
  ipHash: string;
  country: string;
  ws: WebSocket;
  isAlive: boolean;
  queueKey: string | null;
  mood: MoodId;
  spoilerFree: boolean;
  roomId: string | null;
  lastPartnerId: string | null;
  lastLeftAt: number;
}

interface StoredLine {
  id: string;
  senderBrowserId: string;
  text: string;
  ts: number;
}

interface Room {
  id: string;
  players: [string, string]; // [browserId0, browserId1]
  countries: [string, string];
  mood: MoodId;
  spoilerFree: boolean;
  icebreaker: string;
  messages: StoredLine[];
  game: RoomGameState | null;
  lastPartnerIdBySlot?: [string, string];
  reportedBy: Set<string>;
  disconnectTimers: [NodeJS.Timeout | null, NodeJS.Timeout | null];
  createdAt: number;
}

export interface MatchmakerOptions {
  store: ModerationStore;
  reconnectGraceMs?: number;
  maxBufferedBytes?: number;
  maxMessageLength?: number;
  onlineBroadcastIntervalMs?: number;
}

const VALID_MOODS = new Set<MoodId>(Object.keys(MOOD_LABELS) as MoodId[]);
const MAX_RECENT_MESSAGES = 30;
const SKIP_REPAIR_COOLDOWN_MS = 5000;

export class Matchmaker {
  private readonly store: ModerationStore;
  private readonly reconnectGraceMs: number;
  private readonly maxBufferedBytes: number;
  private readonly maxMessageLength: number;

  private sessionsByConn = new Map<string, ClientSession>();
  private sessionByBrowserId = new Map<string, ClientSession>();
  private queues = new Map<string, Set<string>>(); // queueKey -> Set<browserId>
  private rooms = new Map<string, Room>();
  private roomByBrowserId = new Map<string, string>();
  private lastPartnerInfo = new Map<string, { partnerId: string; ipHash: string; at: number }>();

  private readonly chatLimiter = new TokenBucketLimiter(8, 2.5); // burst 8 msgs, 2.5/sec sustained
  private readonly skipLimiter = new TokenBucketLimiter(5, 0.5); // burst 5 skips, 1 every 2s sustained
  private readonly gameLimiter = new TokenBucketLimiter(10, 3);

  private lastBroadcastOnline = -1;
  private onlineTimer: NodeJS.Timeout | null = null;
  private pruneTimer: NodeJS.Timeout | null = null;

  constructor(options: MatchmakerOptions) {
    this.store = options.store;
    this.reconnectGraceMs = options.reconnectGraceMs ?? 15_000;
    this.maxBufferedBytes = options.maxBufferedBytes ?? 64 * 1024;
    this.maxMessageLength = options.maxMessageLength ?? 1000;

    const broadcastMs = options.onlineBroadcastIntervalMs ?? 3000;
    if (broadcastMs > 0) {
      this.onlineTimer = setInterval(() => {
        this.broadcastOnlineIfChanged();
      }, broadcastMs);
      this.onlineTimer.unref();
    }

    this.pruneTimer = setInterval(() => {
      this.chatLimiter.pruneOlderThan(120_000);
      this.skipLimiter.pruneOlderThan(120_000);
      this.gameLimiter.pruneOlderThan(120_000);
      const cutoff = Date.now() - 120_000;
      for (const [k, v] of this.lastPartnerInfo) {
        if (v.at < cutoff) this.lastPartnerInfo.delete(k);
      }
    }, 60_000);
    this.pruneTimer.unref();
  }

  getOnlineCount(): number {
    return this.sessionByBrowserId.size;
  }

  getMetrics() {
    let queued = 0;
    for (const q of this.queues.values()) queued += q.size;
    return {
      onlineConnections: this.sessionsByConn.size,
      uniqueUsers: this.sessionByBrowserId.size,
      activeRooms: this.rooms.size,
      queuedUsers: queued,
    };
  }

  async registerConnection(params: {
    ws: WebSocket;
    browserId: string;
    ipHash: string;
    country: string;
  }): Promise<ClientSession | null> {
    const { ws, browserId, ipHash, country } = params;

    const ban = await this.store.isBanned(browserId, ipHash);
    if (ban.banned) {
      this.sendRaw(ws, {
        type: 'banned',
        until: ban.until ?? Date.now() + 86_400_000,
        reason: ban.reason ?? 'Banned due to community reports.',
      });
      ws.close(4003, 'Banned');
      return null;
    }

    // Replace stale connection for same browserId (multi-tab or fast refresh)
    const previous = this.sessionByBrowserId.get(browserId);
    if (previous) {
      this.removeFromQueue(previous);
      this.sessionsByConn.delete(previous.connId);
      if (previous.ws.readyState === previous.ws.OPEN) {
        previous.ws.close(4001, 'Replaced by newer tab');
      }
    }

    const session: ClientSession = {
      connId: crypto.randomUUID(),
      browserId,
      ipHash,
      country,
      ws,
      isAlive: true,
      queueKey: null,
      mood: 'any',
      spoilerFree: true,
      roomId: null,
      lastPartnerId: previous?.lastPartnerId ?? null,
      lastLeftAt: previous?.lastLeftAt ?? 0,
    };

    this.sessionsByConn.set(session.connId, session);
    this.sessionByBrowserId.set(browserId, session);

    this.send(session, {
      type: 'hello',
      browserId,
      country,
      online: this.getOnlineCount(),
    });

    // Check if user has an active room in reconnect grace period
    const existingRoomId = this.roomByBrowserId.get(browserId);
    if (existingRoomId) {
      const room = this.rooms.get(existingRoomId);
      if (room) {
        const slot = this.getSlot(room, browserId);
        if (slot !== null) {
          const timer = room.disconnectTimers[slot];
          if (timer) {
            clearTimeout(timer);
            room.disconnectTimers[slot] = null;
          }
          session.roomId = room.id;
          const other: PlayerSlot = slot === 0 ? 1 : 0;
          this.send(session, {
            type: 'matched',
            roomId: room.id,
            partnerCountry: room.countries[other],
            mood: room.mood,
            spoilerFree: room.spoilerFree,
            icebreaker: room.icebreaker,
            resumed: true,
            recentMessages: room.messages.map((m) => this.toChatLine(m, browserId)),
            activeGame: room.game ? toPublicGameView(room.game, slot) : null,
          });
          return session;
        }
      }
      this.roomByBrowserId.delete(browserId);
    }

    return session;
  }

  async handleMessage(session: ClientSession, raw: string): Promise<void> {
    if (this.sessionByBrowserId.get(session.browserId)?.connId !== session.connId) {
      return;
    }

    let msg: ClientMessage;
    try {
      msg = JSON.parse(raw) as ClientMessage;
    } catch {
      this.sendError(session, 'BAD_JSON', 'Invalid message format.');
      return;
    }

    if (!msg || typeof msg.type !== 'string') {
      this.sendError(session, 'BAD_MSG', 'Missing message type.');
      return;
    }

    switch (msg.type) {
      case 'ping':
        session.isAlive = true;
        this.send(session, { type: 'pong' });
        return;

      case 'join': {
        if (!this.skipLimiter.allow(session.browserId)) {
          this.sendError(session, 'RATE_LIMIT', 'Slow down a moment before searching again.');
          return;
        }
        const mood: MoodId = msg.mood && VALID_MOODS.has(msg.mood) ? msg.mood : 'any';
        const spoilerFree = msg.spoilerFree !== false;
        this.leaveActiveRoom(session, 'skipped');
        this.enqueueOrMatch(session, mood, spoilerFree);
        return;
      }

      case 'widen': {
        if (!session.queueKey || session.roomId) return;
        this.removeFromQueue(session);
        this.enqueueOrMatch(session, 'any', session.spoilerFree);
        return;
      }

      case 'skip': {
        if (!this.skipLimiter.allow(session.browserId)) {
          this.sendError(session, 'RATE_LIMIT', 'Please wait a second before skipping.');
          return;
        }
        this.removeFromQueue(session);
        this.leaveActiveRoom(session, 'skipped');
        return;
      }

      case 'chat': {
        if (!session.roomId) return;
        if (!this.chatLimiter.allow(session.browserId)) {
          this.sendError(session, 'RATE_LIMIT', 'You are sending messages too fast.');
          return;
        }
        const text = typeof msg.text === 'string' ? msg.text.trim() : '';
        if (!text) return;
        const clipped = text.slice(0, this.maxMessageLength);

        const room = this.rooms.get(session.roomId);
        if (!room) return;
        const slot = this.getSlot(room, session.browserId);
        if (slot === null) return;
        const otherId = room.players[slot === 0 ? 1 : 0];
        const partner = this.sessionByBrowserId.get(otherId);

        const stored: StoredLine = {
          id: crypto.randomUUID(),
          senderBrowserId: session.browserId,
          text: clipped,
          ts: Date.now(),
        };
        room.messages.push(stored);
        if (room.messages.length > MAX_RECENT_MESSAGES) {
          room.messages.shift();
        }
        void this.store.incrementStat('totalMessages');

        this.send(session, { type: 'chat', line: this.toChatLine(stored, session.browserId) });
        if (partner) {
          this.send(partner, { type: 'chat', line: this.toChatLine(stored, otherId) });
        }
        return;
      }

      case 'next_icebreaker': {
        if (!session.roomId) return;
        if (!this.gameLimiter.allow(session.browserId)) return;
        const room = this.rooms.get(session.roomId);
        if (!room) return;
        room.icebreaker = pickRandom(ICEBREAKERS, room.icebreaker);
        this.broadcastRoom(room, { type: 'icebreaker', text: room.icebreaker });
        return;
      }

      case 'game_start': {
        if (!session.roomId) return;
        if (!this.gameLimiter.allow(session.browserId)) return;
        const room = this.rooms.get(session.roomId);
        if (!room) return;
        const kind = msg.kind;
        if (kind !== 'hottake' && kind !== 'trivia' && kind !== 'rank' && kind !== 'guess') {
          return;
        }
        room.game = createGameState(kind);
        this.broadcastGameState(room);
        return;
      }

      case 'game_action': {
        if (!session.roomId) return;
        if (!this.gameLimiter.allow(session.browserId)) return;
        const room = this.rooms.get(session.roomId);
        if (!room || !room.game) return;
        const slot = this.getSlot(room, session.browserId);
        if (slot === null) return;
        const changed = applyGameAction(room.game, slot, msg.action);
        if (changed) {
          this.broadcastGameState(room);
        }
        return;
      }

      case 'report': {
        await this.handleReport(session);
        return;
      }
    }
  }

  handleDisconnect(session: ClientSession): void {
    const active = this.sessionByBrowserId.get(session.browserId);
    this.sessionsByConn.delete(session.connId);

    // If a newer connection already replaced this one, do nothing further
    if (!active || active.connId !== session.connId) {
      return;
    }

    this.sessionByBrowserId.delete(session.browserId);
    this.removeFromQueue(session);

    if (!session.roomId) return;
    const room = this.rooms.get(session.roomId);
    if (!room) {
      this.roomByBrowserId.delete(session.browserId);
      return;
    }

    const slot = this.getSlot(room, session.browserId);
    if (slot === null) return;

    // Start grace timer so page refreshes can seamlessly reconnect
    if (!room.disconnectTimers[slot]) {
      room.disconnectTimers[slot] = setTimeout(() => {
        room.disconnectTimers[slot] = null;
        this.teardownRoom(room.id, session.browserId, 'disconnected');
      }, this.reconnectGraceMs);
      room.disconnectTimers[slot]?.unref();
    }
  }

  sweepHeartbeats(): void {
    for (const session of this.sessionsByConn.values()) {
      if (!session.isAlive) {
        session.ws.terminate();
        continue;
      }
      session.isAlive = false;
      if (session.ws.readyState === session.ws.OPEN) {
        session.ws.ping();
      }
    }
  }

  dispose(): void {
    if (this.onlineTimer) clearInterval(this.onlineTimer);
    if (this.pruneTimer) clearInterval(this.pruneTimer);
    for (const room of this.rooms.values()) {
      for (const timer of room.disconnectTimers) {
        if (timer) clearTimeout(timer);
      }
    }
    this.rooms.clear();
    this.queues.clear();
    this.sessionsByConn.clear();
    this.sessionByBrowserId.clear();
    this.roomByBrowserId.clear();
  }

  private async handleReport(session: ClientSession): Promise<void> {
    let targetId: string | null = null;
    let targetIpHash: string | null = null;
    let activeRoom: Room | null = null;

    if (session.roomId) {
      const room = this.rooms.get(session.roomId);
      if (room) {
        const slot = this.getSlot(room, session.browserId);
        if (slot !== null) {
          targetId = room.players[slot === 0 ? 1 : 0];
          targetIpHash =
            this.sessionByBrowserId.get(targetId)?.ipHash ??
            this.lastPartnerInfo.get(session.browserId)?.ipHash ??
            'unknown';
          activeRoom = room;
        }
      }
    } else {
      const recent = this.lastPartnerInfo.get(session.browserId);
      if (recent) {
        targetId = recent.partnerId;
        targetIpHash = recent.ipHash;
      }
    }

    if (!targetId || !targetIpHash) return;
    if (activeRoom && activeRoom.reportedBy.has(session.browserId)) return;
    activeRoom?.reportedBy.add(session.browserId);

    const result = await this.store.recordReport(
      session.browserId,
      targetId,
      session.ipHash,
      targetIpHash,
    );

    if (activeRoom) {
      this.teardownRoom(activeRoom.id, session.browserId, 'reported');
    }

    if (result.newlyBanned) {
      const offender = this.sessionByBrowserId.get(targetId);
      if (offender) {
        this.removeFromQueue(offender);
        this.send(offender, {
          type: 'banned',
          until: result.until ?? Date.now() + 86_400_000,
          reason: 'Your browser has been banned following multiple reports.',
        });
        offender.ws.close(4003, 'Banned');
      }
    }
  }

  private enqueueOrMatch(session: ClientSession, mood: MoodId, spoilerFree: boolean): void {
    this.removeFromQueue(session);
    session.mood = mood;
    session.spoilerFree = spoilerFree;

    const queueKey = this.makeQueueKey(mood, spoilerFree);
    const candidate = this.findCandidate(queueKey, session);

    if (candidate) {
      this.removeFromQueue(candidate);
      this.createRoom(session, candidate, mood, spoilerFree);
      return;
    }

    let bucket = this.queues.get(queueKey);
    if (!bucket) {
      bucket = new Set();
      this.queues.set(queueKey, bucket);
    }
    bucket.add(session.browserId);
    session.queueKey = queueKey;
    this.send(session, { type: 'waiting', mood, spoilerFree });
  }

  private findCandidate(queueKey: string, seeker: ClientSession): ClientSession | null {
    const bucket = this.queues.get(queueKey);
    if (!bucket || bucket.size === 0) return null;

    const now = Date.now();
    for (const candidateId of bucket) {
      if (candidateId === seeker.browserId) continue;
      const candidate = this.sessionByBrowserId.get(candidateId);
      if (!candidate || candidate.ws.readyState !== candidate.ws.OPEN || candidate.roomId) {
        bucket.delete(candidateId);
        continue;
      }

      const recentlyPaired =
        (seeker.lastPartnerId === candidateId && now - seeker.lastLeftAt < SKIP_REPAIR_COOLDOWN_MS) ||
        (candidate.lastPartnerId === seeker.browserId &&
          now - candidate.lastLeftAt < SKIP_REPAIR_COOLDOWN_MS);

      if (recentlyPaired && bucket.size > 1) {
        continue;
      }
      if (recentlyPaired) {
        return null;
      }
      return candidate;
    }
    return null;
  }

  private createRoom(a: ClientSession, b: ClientSession, mood: MoodId, spoilerFree: boolean): void {
    const roomId = crypto.randomUUID();
    const room: Room = {
      id: roomId,
      players: [a.browserId, b.browserId],
      countries: [a.country, b.country],
      mood,
      spoilerFree,
      icebreaker: pickRandom(ICEBREAKERS),
      messages: [],
      game: null,
      reportedBy: new Set(),
      disconnectTimers: [null, null],
      createdAt: Date.now(),
    };

    this.rooms.set(roomId, room);
    this.roomByBrowserId.set(a.browserId, roomId);
    this.roomByBrowserId.set(b.browserId, roomId);
    a.roomId = roomId;
    b.roomId = roomId;

    this.lastPartnerInfo.set(a.browserId, {
      partnerId: b.browserId,
      ipHash: b.ipHash,
      at: Date.now(),
    });
    this.lastPartnerInfo.set(b.browserId, {
      partnerId: a.browserId,
      ipHash: a.ipHash,
      at: Date.now(),
    });

    void this.store.incrementStat('totalChats');

    this.send(a, {
      type: 'matched',
      roomId,
      partnerCountry: b.country,
      mood,
      spoilerFree,
      icebreaker: room.icebreaker,
    });
    this.send(b, {
      type: 'matched',
      roomId,
      partnerCountry: a.country,
      mood,
      spoilerFree,
      icebreaker: room.icebreaker,
    });
  }

  private leaveActiveRoom(session: ClientSession, reason: 'skipped' | 'disconnected'): void {
    if (!session.roomId) return;
    this.teardownRoom(session.roomId, session.browserId, reason);
  }

  private teardownRoom(
    roomId: string,
    initiatorId: string,
    reason: 'skipped' | 'disconnected' | 'reported',
  ): void {
    const room = this.rooms.get(roomId);
    if (!room) return;

    for (const timer of room.disconnectTimers) {
      if (timer) clearTimeout(timer);
    }

    this.rooms.delete(roomId);

    const [id0, id1] = room.players;
    this.roomByBrowserId.delete(id0);
    this.roomByBrowserId.delete(id1);

    const now = Date.now();
    const s0 = this.sessionByBrowserId.get(id0);
    const s1 = this.sessionByBrowserId.get(id1);

    if (s0) {
      s0.roomId = null;
      s0.lastPartnerId = id1;
      s0.lastLeftAt = now;
      if (id0 !== initiatorId) {
        this.send(s0, { type: 'partner_left', reason });
      }
    }
    if (s1) {
      s1.roomId = null;
      s1.lastPartnerId = id0;
      s1.lastLeftAt = now;
      if (id1 !== initiatorId) {
        this.send(s1, { type: 'partner_left', reason });
      }
    }
  }

  private removeFromQueue(session: ClientSession): void {
    if (!session.queueKey) return;
    const bucket = this.queues.get(session.queueKey);
    if (bucket) {
      bucket.delete(session.browserId);
      if (bucket.size === 0) {
        this.queues.delete(session.queueKey);
      }
    }
    session.queueKey = null;
  }

  private makeQueueKey(mood: MoodId, spoilerFree: boolean): string {
    return `${mood}:${spoilerFree ? 'sf' : 'sp'}`;
  }

  private getSlot(room: Room, browserId: string): PlayerSlot | null {
    if (room.players[0] === browserId) return 0;
    if (room.players[1] === browserId) return 1;
    return null;
  }

  private toChatLine(line: StoredLine, viewerId: string): ChatLine {
    return {
      id: line.id,
      sender: line.senderBrowserId === viewerId ? 'you' : 'stranger',
      text: line.text,
      ts: line.ts,
    };
  }

  private broadcastRoom(room: Room, msg: ServerMessage): void {
    for (const id of room.players) {
      const s = this.sessionByBrowserId.get(id);
      if (s) this.send(s, msg);
    }
  }

  private broadcastGameState(room: Room): void {
    if (!room.game) return;
    const s0 = this.sessionByBrowserId.get(room.players[0]);
    const s1 = this.sessionByBrowserId.get(room.players[1]);
    if (s0) this.send(s0, { type: 'game_state', game: toPublicGameView(room.game, 0) });
    if (s1) this.send(s1, { type: 'game_state', game: toPublicGameView(room.game, 1) });
  }

  private broadcastOnlineIfChanged(): void {
    const count = this.getOnlineCount();
    if (count === this.lastBroadcastOnline) return;
    this.lastBroadcastOnline = count;

    const payload = JSON.stringify({ type: 'online', online: count } satisfies ServerMessage);
    for (const session of this.sessionByBrowserId.values()) {
      if (
        session.ws.readyState === session.ws.OPEN &&
        session.ws.bufferedAmount < 8192
      ) {
        session.ws.send(payload);
      }
    }
  }

  private send(session: ClientSession, msg: ServerMessage): void {
    if (session.ws.readyState !== session.ws.OPEN) return;
    if (session.ws.bufferedAmount > this.maxBufferedBytes) {
      // Drop stalled connection so it cannot consume server memory
      session.ws.terminate();
      return;
    }
    session.ws.send(JSON.stringify(msg));
  }

  private sendRaw(ws: WebSocket, msg: ServerMessage): void {
    if (ws.readyState === ws.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }

  private sendError(session: ClientSession, code: string, message: string): void {
    this.send(session, { type: 'error', code, message });
  }
}
