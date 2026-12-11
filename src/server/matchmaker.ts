import crypto from 'node:crypto';
import type { WebSocket } from 'ws';
import type {
  ChatLine,
  ClientMessage,
  GameActionPayload,
  GameKind,
  MessageReaction,
  MoodId,
  ServerMessage,
} from '../shared/types.js';
import type { ClusterAdapter, ClusterEvent, StoredLineData, StoredRoomData } from './cluster.js';
import { ICEBREAKERS, MOOD_LABELS, pickRandom } from './filmData.js';
import {
  applyGameAction,
  createGameState,
  settleCompetitiveScore,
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

interface Room {
  id: string;
  players: [string, string];
  insts: [string, string];
  countries: [string, string];
  mood: MoodId;
  spoilerFree: boolean;
  icebreaker: string;
  hostInst: string;
  messages: StoredLineData[];
  game: RoomGameState | null;
  scores: [number, number];
  reportedBy: Set<string>;
  disconnectTimers: [NodeJS.Timeout | null, NodeJS.Timeout | null];
  createdAt: number;
}

export interface MatchmakerOptions {
  store: ModerationStore;
  cluster?: ClusterAdapter;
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
  private readonly cluster?: ClusterAdapter;
  private readonly reconnectGraceMs: number;
  private readonly maxBufferedBytes: number;
  private readonly maxMessageLength: number;

  private sessionsByConn = new Map<string, ClientSession>();
  private sessionByBrowserId = new Map<string, ClientSession>();
  private queues = new Map<string, Set<string>>();
  private rooms = new Map<string, Room>();
  private roomByBrowserId = new Map<string, string>();
  private closingRooms = new Set<string>();
  private lastPartnerInfo = new Map<string, { partnerId: string; ipHash: string; at: number }>();

  private readonly chatLimiter = new TokenBucketLimiter(8, 2.5);
  private readonly skipLimiter = new TokenBucketLimiter(12, 2);
  private readonly gameLimiter = new TokenBucketLimiter(10, 3);

  private lastBroadcastOnline = -1;
  private onlineTimer: NodeJS.Timeout | null = null;
  private pruneTimer: NodeJS.Timeout | null = null;

  constructor(options: MatchmakerOptions) {
    this.store = options.store;
    this.cluster = options.cluster;
    this.reconnectGraceMs = options.reconnectGraceMs ?? 15_000;
    this.maxBufferedBytes = options.maxBufferedBytes ?? 64 * 1024;
    this.maxMessageLength = options.maxMessageLength ?? 1000;

    if (this.cluster) {
      this.cluster.onEvent((ev) => this.handleClusterEvent(ev));
    }

    const broadcastMs = options.onlineBroadcastIntervalMs ?? 3000;
    if (broadcastMs > 0) {
      this.onlineTimer = setInterval(() => {
        void this.broadcastOnlineIfChanged();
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

  async getGlobalOnlineCount(): Promise<number> {
    if (this.cluster) {
      return await this.cluster.getOnlineCount();
    }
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

    const previous = this.sessionByBrowserId.get(browserId);
    if (previous) {
      await this.removeFromQueue(previous);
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

    const online = this.cluster
      ? await this.cluster.setPresence(browserId, true)
      : this.getOnlineCount();

    this.send(session, {
      type: 'hello',
      browserId,
      country,
      online,
    });

    // Check local or cluster room for reconnect recovery
    const resumed = await this.tryResumeRoom(session);
    if (resumed) {
      return session;
    }

    return session;
  }

  private async tryResumeRoom(session: ClientSession): Promise<boolean> {
    const browserId = session.browserId;
    let roomId = this.roomByBrowserId.get(browserId) ?? null;
    if (!roomId && this.cluster) {
      roomId = await this.cluster.getUserRoomId(browserId);
    }
    if (!roomId) return false;

    let room = this.rooms.get(roomId) ?? null;
    if (this.cluster) {
      const stored = await this.cluster.getRoom(roomId);
      if (!stored) {
        this.rooms.delete(roomId);
        this.roomByBrowserId.delete(browserId);
        return false;
      }
      room = this.hydrateRoom(stored);
      room.messages = await this.cluster.getRoomMessages(roomId);
      this.rooms.set(room.id, room);
    }
    if (!room) {
      this.roomByBrowserId.delete(browserId);
      return false;
    }

    const slot = this.getSlot(room, browserId);
    if (slot === null) return false;

    const timer = room.disconnectTimers[slot];
    if (timer) {
      clearTimeout(timer);
      room.disconnectTimers[slot] = null;
    }

    session.roomId = room.id;
    this.roomByBrowserId.set(browserId, room.id);

    const other: PlayerSlot = slot === 0 ? 1 : 0;
    if (this.cluster) {
      const myInst = this.cluster.instanceId;
      room.insts[slot] = myInst;
      const field = slot === 0 ? 'inst0' : 'inst1';
      await this.cluster.updateRoomField(room.id, { [field]: myInst });
      if (room.insts[other] && room.insts[other] !== myInst) {
        await this.cluster.publish(room.insts[other], {
          type: 'room_member_moved',
          roomId: room.id,
          browserId,
          newInst: myInst,
        });
      }
    }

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
      scores: { you: room.scores[slot], stranger: room.scores[other] },
    });
    return true;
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
        await this.leaveActiveRoom(session, 'skipped');
        await this.enqueueOrMatch(session, mood, spoilerFree);
        return;
      }

      case 'widen': {
        if (!session.queueKey || session.roomId) return;
        await this.removeFromQueue(session);
        await this.enqueueOrMatch(session, 'any', session.spoilerFree);
        return;
      }

      case 'skip': {
        if (!this.skipLimiter.allow(session.browserId)) {
          this.sendError(session, 'RATE_LIMIT', 'Please wait a second before skipping.');
          return;
        }
        await this.removeFromQueue(session);
        await this.leaveActiveRoom(session, 'skipped');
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

        const room = await this.resolveRoom(session.roomId);
        if (!room) return;
        const slot = this.getSlot(room, session.browserId);
        if (slot === null) return;
        const other: PlayerSlot = slot === 0 ? 1 : 0;
        const otherId = room.players[other];

        if (this.cluster && room.messages.length === 0) {
          room.messages = await this.cluster.getRoomMessages(room.id);
        }

        let replyTo: StoredLineData['replyTo'] = null;
        if (typeof msg.replyToId === 'string' && msg.replyToId) {
          const target = room.messages.find((m) => m.id === msg.replyToId);
          if (target) {
            replyTo = {
              id: target.id,
              senderBrowserId: target.senderBrowserId,
              text: target.text.slice(0, 120),
            };
          }
        }

        const stored: StoredLineData = {
          id: crypto.randomUUID(),
          senderBrowserId: session.browserId,
          text: clipped,
          ts: Date.now(),
          replyTo,
          reactions: {},
        };

        room.messages.push(stored);
        if (room.messages.length > MAX_RECENT_MESSAGES) {
          room.messages.shift();
        }
        if (this.cluster) {
          await this.cluster.appendRoomMessage(room.id, stored);
        }
        void this.store.incrementStat('totalMessages');

        this.send(session, { type: 'chat', line: this.toChatLine(stored, session.browserId) });
        await this.deliverToPartner(room, other, {
          type: 'deliver_chat',
          targetBrowserId: otherId,
          roomId: room.id,
          line: stored,
        }, { type: 'chat', line: this.toChatLine(stored, otherId) });
        return;
      }

      case 'react': {
        if (!session.roomId) return;
        if (!this.gameLimiter.allow(session.browserId)) return;
        const messageId = typeof msg.messageId === 'string' ? msg.messageId : '';
        const emoji = typeof msg.emoji === 'string' ? msg.emoji.trim() : '';
        if (!messageId || !emoji || emoji.length > 12 || /\s/.test(emoji)) return;

        const room = await this.resolveRoom(session.roomId);
        if (!room) return;
        const slot = this.getSlot(room, session.browserId);
        if (slot === null) return;
        const other: PlayerSlot = slot === 0 ? 1 : 0;
        const otherId = room.players[other];

        if (this.cluster && room.messages.length === 0) {
          room.messages = await this.cluster.getRoomMessages(room.id);
        }

        const targetLine = room.messages.find((m) => m.id === messageId);
        if (!targetLine) return;

        const map = targetLine.reactions ?? (targetLine.reactions = {});
        const existing = map[emoji] ?? [];
        if (existing.includes(session.browserId)) {
          const next = existing.filter((id) => id !== session.browserId);
          if (next.length === 0) delete map[emoji];
          else map[emoji] = next;
        } else {
          if (!map[emoji] && Object.keys(map).length >= 8) return;
          map[emoji] = [...existing, session.browserId];
        }

        if (this.cluster) {
          await this.cluster.setRoomMessages(room.id, room.messages);
        }

        this.send(session, {
          type: 'reaction',
          messageId,
          reactions: this.toPublicReactions(map, session.browserId),
        });
        await this.deliverToPartner(
          room,
          other,
          {
            type: 'deliver_reaction',
            targetBrowserId: otherId,
            roomId: room.id,
            messageId,
            reactionsByEmoji: map,
          },
          {
            type: 'reaction',
            messageId,
            reactions: this.toPublicReactions(map, otherId),
          },
        );
        return;
      }

      case 'next_icebreaker': {
        if (!session.roomId) return;
        if (!this.gameLimiter.allow(session.browserId)) return;
        const room = await this.resolveRoom(session.roomId);
        if (!room) return;
        const slot = this.getSlot(room, session.browserId);
        if (slot === null) return;
        const other: PlayerSlot = slot === 0 ? 1 : 0;

        room.icebreaker = pickRandom(ICEBREAKERS, room.icebreaker);
        if (this.cluster) {
          await this.cluster.updateRoomField(room.id, { icebreaker: room.icebreaker });
        }

        this.send(session, { type: 'icebreaker', text: room.icebreaker });
        await this.deliverToPartner(room, other, {
          type: 'deliver_icebreaker',
          targetBrowserId: room.players[other],
          roomId: room.id,
          text: room.icebreaker,
        }, { type: 'icebreaker', text: room.icebreaker });
        return;
      }

      case 'game_start': {
        if (!session.roomId) return;
        if (!this.gameLimiter.allow(session.browserId)) return;
        const kind = msg.kind;
        if (
          kind !== 'hottake' &&
          kind !== 'trivia' &&
          kind !== 'rank' &&
          kind !== 'guess' &&
          kind !== 'rps'
        ) {
          return;
        }
        const room = await this.resolveRoom(session.roomId);
        if (!room) return;

        if (this.cluster && room.hostInst !== this.cluster.instanceId) {
          await this.cluster.publish(room.hostInst, {
            type: 'game_start_forward',
            roomId: room.id,
            kind,
          });
          return;
        }

        await this.processGameStart(room, kind);
        return;
      }

      case 'game_action': {
        if (!session.roomId) return;
        if (!this.gameLimiter.allow(session.browserId)) return;
        const room = await this.resolveRoom(session.roomId);
        if (!room) return;

        if (this.cluster && room.hostInst !== this.cluster.instanceId) {
          await this.cluster.publish(room.hostInst, {
            type: 'game_action_forward',
            roomId: room.id,
            actorBrowserId: session.browserId,
            action: msg.action,
          });
          return;
        }

        await this.processGameAction(room, session.browserId, msg.action);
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

    if (!active || active.connId !== session.connId) {
      return;
    }

    this.sessionByBrowserId.delete(session.browserId);
    void this.removeFromQueue(session);
    if (this.cluster) {
      void this.cluster.setPresence(session.browserId, false);
    }

    if (!session.roomId) return;
    const room = this.rooms.get(session.roomId);
    if (!room) {
      this.roomByBrowserId.delete(session.browserId);
      return;
    }

    const slot = this.getSlot(room, session.browserId);
    if (slot === null) return;

    if (!room.disconnectTimers[slot]) {
      room.disconnectTimers[slot] = setTimeout(() => {
        room.disconnectTimers[slot] = null;
        void this.handleDisconnectGraceExpired(room.id, session.browserId);
      }, this.reconnectGraceMs);
      room.disconnectTimers[slot]?.unref();
    }
  }

  private async handleDisconnectGraceExpired(roomId: string, browserId: string): Promise<void> {
    if (this.sessionByBrowserId.has(browserId)) {
      return;
    }
    if (this.cluster) {
      const stored = await this.cluster.getRoom(roomId);
      if (!stored) return;
      const slot = stored.p0 === browserId ? 0 : stored.p1 === browserId ? 1 : -1;
      if (slot === -1) return;
      const currentInst = slot === 0 ? stored.inst0 : stored.inst1;
      // User already reconnected to another serverless instance
      if (currentInst !== this.cluster.instanceId) {
        return;
      }
    }
    await this.teardownRoom(roomId, browserId, 'disconnected');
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
    for (const session of this.sessionsByConn.values()) {
      session.ws.terminate();
    }
    this.rooms.clear();
    this.queues.clear();
    this.sessionsByConn.clear();
    this.sessionByBrowserId.clear();
    this.roomByBrowserId.clear();
  }

  private async handleClusterEvent(ev: ClusterEvent): Promise<void> {
    switch (ev.type) {
      case 'room_matched': {
        const target = this.sessionByBrowserId.get(ev.targetBrowserId);
        if (!target) return;
        target.queueKey = null;
        target.roomId = ev.roomId;
        this.roomByBrowserId.set(target.browserId, ev.roomId);

        if (!this.rooms.has(ev.roomId) && this.cluster) {
          const stored = await this.cluster.getRoom(ev.roomId);
          if (stored) {
            this.rooms.set(ev.roomId, this.hydrateRoom(stored));
          }
        }

        const room = this.rooms.get(ev.roomId);
        if (room) {
          const slot = this.getSlot(room, target.browserId);
          if (slot !== null) {
            const otherId = room.players[slot === 0 ? 1 : 0];
            this.lastPartnerInfo.set(target.browserId, {
              partnerId: otherId,
              ipHash: 'remote',
              at: Date.now(),
            });
          }
        }

        this.send(target, {
          type: 'matched',
          roomId: ev.roomId,
          partnerCountry: ev.partnerCountry,
          mood: ev.mood,
          spoilerFree: ev.spoilerFree,
          icebreaker: ev.icebreaker,
        });
        return;
      }

      case 'deliver_chat': {
        const target = this.sessionByBrowserId.get(ev.targetBrowserId);
        if (!target) return;
        const room = this.rooms.get(ev.roomId);
        if (room) {
          room.messages.push(ev.line);
          if (room.messages.length > MAX_RECENT_MESSAGES) room.messages.shift();
        }
        this.send(target, {
          type: 'chat',
          line: this.toChatLine(ev.line, target.browserId),
        });
        return;
      }

      case 'deliver_reaction': {
        const target = this.sessionByBrowserId.get(ev.targetBrowserId);
        if (!target) return;
        const room = this.rooms.get(ev.roomId);
        if (room) {
          const line = room.messages.find((m) => m.id === ev.messageId);
          if (line) line.reactions = ev.reactionsByEmoji;
        }
        this.send(target, {
          type: 'reaction',
          messageId: ev.messageId,
          reactions: this.toPublicReactions(ev.reactionsByEmoji, target.browserId),
        });
        return;
      }

      case 'deliver_icebreaker': {
        const target = this.sessionByBrowserId.get(ev.targetBrowserId);
        if (!target) return;
        const room = this.rooms.get(ev.roomId);
        if (room) room.icebreaker = ev.text;
        this.send(target, { type: 'icebreaker', text: ev.text });
        return;
      }

      case 'deliver_game_state': {
        const target = this.sessionByBrowserId.get(ev.targetBrowserId);
        if (!target) return;
        this.send(target, { type: 'game_state', game: ev.game, scores: ev.scores });
        return;
      }

      case 'game_start_forward': {
        const room = await this.resolveRoom(ev.roomId);
        if (!room) return;
        await this.processGameStart(room, ev.kind);
        return;
      }

      case 'game_action_forward': {
        const room = await this.resolveRoom(ev.roomId);
        if (!room) return;
        await this.processGameAction(room, ev.actorBrowserId, ev.action);
        return;
      }

      case 'room_member_moved': {
        const room = this.rooms.get(ev.roomId);
        if (!room) return;
        const slot = this.getSlot(room, ev.browserId);
        if (slot === null) return;
        room.insts[slot] = ev.newInst;
        const timer = room.disconnectTimers[slot];
        if (timer) {
          clearTimeout(timer);
          room.disconnectTimers[slot] = null;
        }
        return;
      }

      case 'partner_left': {
        this.clearLocalRoomFor(ev.targetBrowserId, ev.roomId);
        const target = this.sessionByBrowserId.get(ev.targetBrowserId);
        if (target) {
          this.send(target, { type: 'partner_left', reason: ev.reason });
        }
        return;
      }

      case 'banned_kick': {
        const target = this.sessionByBrowserId.get(ev.targetBrowserId);
        if (!target) return;
        await this.removeFromQueue(target);
        this.send(target, { type: 'banned', until: ev.until, reason: ev.reason });
        target.ws.close(4003, 'Banned');
        return;
      }
    }
  }

  private async processGameStart(room: Room, kind: GameKind): Promise<void> {
    room.game = createGameState(kind);
    if (this.cluster) {
      await this.cluster.updateRoomField(room.id, { gameJson: JSON.stringify(room.game) });
    }
    await this.broadcastGameState(room);
  }

  private async processGameAction(
    room: Room,
    actorBrowserId: string,
    action: GameActionPayload,
  ): Promise<void> {
    if (!room.game) return;
    const slot = this.getSlot(room, actorBrowserId);
    if (slot === null) return;
    const changed = applyGameAction(room.game, slot, action);
    if (!changed) return;

    const delta = settleCompetitiveScore(room.game);
    if (delta) {
      room.scores[0] += delta[0];
      room.scores[1] += delta[1];
    }

    if (this.cluster) {
      const fields: Record<string, string> = { gameJson: JSON.stringify(room.game) };
      if (delta) fields.scoresJson = JSON.stringify(room.scores);
      await this.cluster.updateRoomField(room.id, fields);
    }
    await this.broadcastGameState(room);
  }

  private async handleReport(session: ClientSession): Promise<void> {
    let targetId: string | null = null;
    let targetIpHash: string | null = null;
    let activeRoom: Room | null = null;

    if (session.roomId) {
      const room = await this.resolveRoom(session.roomId);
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
      await this.teardownRoom(activeRoom.id, session.browserId, 'reported');
    }

    if (result.newlyBanned) {
      const until = result.until ?? Date.now() + 86_400_000;
      const reason = 'Your browser has been banned following multiple reports.';
      const offender = this.sessionByBrowserId.get(targetId);
      if (offender) {
        await this.removeFromQueue(offender);
        this.send(offender, { type: 'banned', until, reason });
        offender.ws.close(4003, 'Banned');
      } else if (this.cluster && activeRoom) {
        const targetSlot = this.getSlot(activeRoom, targetId);
        if (targetSlot !== null && activeRoom.insts[targetSlot] !== this.cluster.instanceId) {
          await this.cluster.publish(activeRoom.insts[targetSlot], {
            type: 'banned_kick',
            targetBrowserId: targetId,
            until,
            reason,
          });
        }
      }
    }
  }

  private async enqueueOrMatch(
    session: ClientSession,
    mood: MoodId,
    spoilerFree: boolean,
  ): Promise<void> {
    await this.removeFromQueue(session);
    session.mood = mood;
    session.spoilerFree = spoilerFree;

    const queueKey = this.makeQueueKey(mood, spoilerFree);

    if (this.cluster) {
      const roomId = crypto.randomUUID();
      const icebreaker = pickRandom(ICEBREAKERS);
      const cooldownActive =
        Boolean(session.lastPartnerId) && Date.now() - session.lastLeftAt < SKIP_REPAIR_COOLDOWN_MS;

      const res = await this.cluster.tryMatchOrEnqueue({
        browserId: session.browserId,
        country: session.country,
        ipHash: session.ipHash,
        mood,
        spoilerFree,
        lastPartnerId: session.lastPartnerId,
        cooldownActive,
        roomId,
        icebreaker,
      });

      if (!res.matched) {
        session.queueKey = queueKey;
        this.send(session, { type: 'waiting', mood, spoilerFree });
        return;
      }

      const room: Room = {
        id: res.roomId,
        players: [res.partnerId, session.browserId],
        insts: [res.partnerInst, this.cluster.instanceId],
        countries: [res.partnerCountry, session.country],
        mood,
        spoilerFree,
        icebreaker: res.icebreaker,
        hostInst: res.partnerInst,
        messages: [],
        game: null,
        scores: [0, 0],
        reportedBy: new Set(),
        disconnectTimers: [null, null],
        createdAt: Date.now(),
      };

      this.rooms.set(room.id, room);
      this.roomByBrowserId.set(session.browserId, room.id);
      session.roomId = room.id;

      this.lastPartnerInfo.set(session.browserId, {
        partnerId: res.partnerId,
        ipHash: res.partnerIpHash,
        at: Date.now(),
      });

      void this.store.incrementStat('totalChats');

      this.send(session, {
        type: 'matched',
        roomId: room.id,
        partnerCountry: res.partnerCountry,
        mood,
        spoilerFree,
        icebreaker: res.icebreaker,
      });

      const matchEv: ClusterEvent = {
        type: 'room_matched',
        roomId: room.id,
        targetBrowserId: res.partnerId,
        partnerCountry: session.country,
        mood,
        spoilerFree,
        icebreaker: res.icebreaker,
      };
      if (res.partnerInst === this.cluster.instanceId) {
        await this.handleClusterEvent(matchEv);
      } else {
        await this.cluster.publish(res.partnerInst, matchEv);
      }
      return;
    }

    // Local in-memory fast path (single node, 5,000+ connections)
    const candidate = this.findCandidate(queueKey, session);
    if (candidate) {
      await this.removeFromQueue(candidate);
      this.createLocalRoom(session, candidate, mood, spoilerFree);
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

  private createLocalRoom(
    a: ClientSession,
    b: ClientSession,
    mood: MoodId,
    spoilerFree: boolean,
  ): void {
    const roomId = crypto.randomUUID();
    const room: Room = {
      id: roomId,
      players: [a.browserId, b.browserId],
      insts: ['local', 'local'],
      countries: [a.country, b.country],
      mood,
      spoilerFree,
      icebreaker: pickRandom(ICEBREAKERS),
      hostInst: 'local',
      messages: [],
      game: null,
      scores: [0, 0],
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

  private async leaveActiveRoom(
    session: ClientSession,
    reason: 'skipped' | 'disconnected',
  ): Promise<void> {
    if (!session.roomId) return;
    await this.teardownRoom(session.roomId, session.browserId, reason);
  }

  private async teardownRoom(
    roomId: string,
    initiatorId: string,
    reason: 'skipped' | 'disconnected' | 'reported',
  ): Promise<void> {
    if (this.closingRooms.has(roomId)) return;
    this.closingRooms.add(roomId);
    try {
      const localRoom = this.rooms.get(roomId);
      if (localRoom) {
        for (const timer of localRoom.disconnectTimers) {
          if (timer) clearTimeout(timer);
        }
        this.rooms.delete(roomId);
        this.clearLocalRoomFor(localRoom.players[0], roomId);
        this.clearLocalRoomFor(localRoom.players[1], roomId);
      }

      const room = localRoom ?? (this.cluster ? await this.cluster.getRoom(roomId) : null);
      if (!room) return;

      const [id0, id1] = 'players' in room ? room.players : [room.p0, room.p1];
      const insts: [string, string] =
        'insts' in room ? room.insts : [room.inst0, room.inst1];

      if (!localRoom) {
        this.clearLocalRoomFor(id0, roomId);
        this.clearLocalRoomFor(id1, roomId);
      }

      if (this.cluster) {
        await this.cluster.deleteRoom(roomId, id0, id1);
      }

      const otherSlot: PlayerSlot | null = id0 === initiatorId ? 1 : id1 === initiatorId ? 0 : null;
      if (otherSlot === null) return;

      const otherId = otherSlot === 0 ? id0 : id1;
      const localPartner = this.sessionByBrowserId.get(otherId);
      if (localPartner) {
        this.send(localPartner, { type: 'partner_left', reason });
      } else if (this.cluster && insts[otherSlot] !== this.cluster.instanceId) {
        await this.cluster.publish(insts[otherSlot], {
          type: 'partner_left',
          targetBrowserId: otherId,
          roomId,
          reason,
        });
      }
    } finally {
      this.closingRooms.delete(roomId);
    }
  }

  private clearLocalRoomFor(browserId: string, roomId: string): void {
    const room = this.rooms.get(roomId);
    if (room) {
      const slot = this.getSlot(room, browserId);
      if (slot !== null && room.disconnectTimers[slot]) {
        clearTimeout(room.disconnectTimers[slot]!);
        room.disconnectTimers[slot] = null;
      }
    }
    this.roomByBrowserId.delete(browserId);
    const s = this.sessionByBrowserId.get(browserId);
    if (s && s.roomId === roomId) {
      if (room) {
        const slot = this.getSlot(room, browserId);
        if (slot !== null) {
          s.lastPartnerId = room.players[slot === 0 ? 1 : 0];
          s.lastLeftAt = Date.now();
        }
      }
      s.roomId = null;
    }
  }

  private async resolveRoom(roomId: string): Promise<Room | null> {
    const local = this.rooms.get(roomId);
    if (local) {
      if (this.cluster) {
        const latest = await this.cluster.getRoom(roomId);
        if (!latest) {
          this.rooms.delete(roomId);
          return null;
        }
        local.insts = [latest.inst0, latest.inst1];
        local.hostInst = latest.hostInst;
      }
      return local;
    }
    if (!this.cluster) return null;
    const stored = await this.cluster.getRoom(roomId);
    if (!stored) return null;
    const hydrated = this.hydrateRoom(stored);
    this.rooms.set(roomId, hydrated);
    return hydrated;
  }

  private hydrateRoom(stored: StoredRoomData): Room {
    let game: RoomGameState | null = null;
    if (stored.gameJson) {
      try {
        game = JSON.parse(stored.gameJson) as RoomGameState;
      } catch {
        game = null;
      }
    }
    let scores: [number, number] = [0, 0];
    if (stored.scoresJson) {
      try {
        const parsed = JSON.parse(stored.scoresJson) as unknown;
        if (
          Array.isArray(parsed) &&
          parsed.length === 2 &&
          typeof parsed[0] === 'number' &&
          typeof parsed[1] === 'number'
        ) {
          scores = [parsed[0], parsed[1]];
        }
      } catch {
        scores = [0, 0];
      }
    }
    return {
      id: stored.id,
      players: [stored.p0, stored.p1],
      insts: [stored.inst0, stored.inst1],
      countries: [stored.c0, stored.c1],
      mood: stored.mood,
      spoilerFree: stored.spoilerFree,
      icebreaker: stored.icebreaker,
      hostInst: stored.hostInst,
      messages: [],
      game,
      scores,
      reportedBy: new Set(),
      disconnectTimers: [null, null],
      createdAt: Date.now(),
    };
  }

  private async removeFromQueue(session: ClientSession): Promise<void> {
    if (!session.queueKey) return;
    const key = session.queueKey;
    session.queueKey = null;

    if (this.cluster) {
      await this.cluster.removeFromQueue(session.browserId, key);
      return;
    }

    const bucket = this.queues.get(key);
    if (bucket) {
      bucket.delete(session.browserId);
      if (bucket.size === 0) {
        this.queues.delete(key);
      }
    }
  }

  private makeQueueKey(mood: MoodId, spoilerFree: boolean): string {
    return `${mood}:${spoilerFree ? 'sf' : 'sp'}`;
  }

  private getSlot(room: Room, browserId: string): PlayerSlot | null {
    if (room.players[0] === browserId) return 0;
    if (room.players[1] === browserId) return 1;
    return null;
  }

  private toPublicReactions(
    map: Record<string, string[]> | undefined,
    viewerId: string,
  ): MessageReaction[] {
    if (!map) return [];
    const list: MessageReaction[] = [];
    for (const [emoji, users] of Object.entries(map)) {
      if (users.length > 0) {
        list.push({
          emoji,
          count: users.length,
          mine: users.includes(viewerId),
        });
      }
    }
    return list;
  }

  private toChatLine(line: StoredLineData, viewerId: string): ChatLine {
    return {
      id: line.id,
      sender: line.senderBrowserId === viewerId ? 'you' : 'stranger',
      text: line.text,
      ts: line.ts,
      replyTo: line.replyTo
        ? {
            id: line.replyTo.id,
            sender: line.replyTo.senderBrowserId === viewerId ? 'you' : 'stranger',
            text: line.replyTo.text,
          }
        : null,
      reactions: this.toPublicReactions(line.reactions, viewerId),
    };
  }

  private async deliverToPartner(
    room: Room,
    partnerSlot: PlayerSlot,
    clusterEv: ClusterEvent,
    directMsg: ServerMessage,
  ): Promise<void> {
    const partnerId = room.players[partnerSlot];
    const localPartner = this.sessionByBrowserId.get(partnerId);
    if (localPartner) {
      this.send(localPartner, directMsg);
      return;
    }
    if (this.cluster && room.insts[partnerSlot] !== this.cluster.instanceId) {
      await this.cluster.publish(room.insts[partnerSlot], clusterEv);
    }
  }

  private async broadcastGameState(room: Room): Promise<void> {
    if (!room.game) return;
    for (const slot of [0, 1] as const) {
      const other: PlayerSlot = slot === 0 ? 1 : 0;
      const playerId = room.players[slot];
      const view = toPublicGameView(room.game, slot);
      const scores = { you: room.scores[slot], stranger: room.scores[other] };
      const local = this.sessionByBrowserId.get(playerId);
      if (local) {
        this.send(local, { type: 'game_state', game: view, scores });
      } else if (this.cluster && room.insts[slot] !== this.cluster.instanceId) {
        await this.cluster.publish(room.insts[slot], {
          type: 'deliver_game_state',
          targetBrowserId: playerId,
          roomId: room.id,
          game: view,
          scores,
        });
      }
    }
  }

  private async broadcastOnlineIfChanged(): Promise<void> {
    const count = await this.getGlobalOnlineCount();
    if (count === this.lastBroadcastOnline) return;
    this.lastBroadcastOnline = count;

    const payload = JSON.stringify({ type: 'online', online: count } satisfies ServerMessage);
    for (const session of this.sessionByBrowserId.values()) {
      if (session.ws.readyState === session.ws.OPEN && session.ws.bufferedAmount < 8192) {
        session.ws.send(payload);
      }
    }
  }

  private send(session: ClientSession, msg: ServerMessage): void {
    if (session.ws.readyState !== session.ws.OPEN) return;
    if (session.ws.bufferedAmount > this.maxBufferedBytes) {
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
