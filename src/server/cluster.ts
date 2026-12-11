import crypto from 'node:crypto';
import { Redis } from 'ioredis';
import type { GameActionPayload, GameKind, GameScore, MessageReaction, MoodId, PublicGameView } from '../shared/types.js';

export interface StoredRoomData {
  id: string;
  p0: string;
  p1: string;
  inst0: string;
  inst1: string;
  c0: string;
  c1: string;
  mood: MoodId;
  spoilerFree: boolean;
  icebreaker: string;
  hostInst: string;
  gameJson: string | null;
  scoresJson?: string | null;
}

export interface StoredLineData {
  id: string;
  senderBrowserId: string;
  text: string;
  ts: number;
  replyTo?: { id: string; senderBrowserId: string; text: string } | null;
  reactions?: Record<string, string[]>;
}

export type ClusterMatchResult =
  | { matched: false }
  | {
      matched: true;
      roomId: string;
      partnerId: string;
      partnerInst: string;
      partnerCountry: string;
      partnerIpHash: string;
      icebreaker: string;
    };

export type ClusterEvent =
  | {
      type: 'room_matched';
      roomId: string;
      targetBrowserId: string;
      partnerCountry: string;
      mood: MoodId;
      spoilerFree: boolean;
      icebreaker: string;
    }
  | {
      type: 'deliver_chat';
      targetBrowserId: string;
      roomId: string;
      line: StoredLineData;
    }
  | {
      type: 'deliver_reaction';
      targetBrowserId: string;
      roomId: string;
      messageId: string;
      reactionsByEmoji: Record<string, string[]>;
    }
  | {
      type: 'deliver_icebreaker';
      targetBrowserId: string;
      roomId: string;
      text: string;
    }
  | {
      type: 'deliver_game_state';
      targetBrowserId: string;
      roomId: string;
      game: PublicGameView;
      scores: GameScore;
    }
  | {
      type: 'game_start_forward';
      roomId: string;
      kind: GameKind;
    }
  | {
      type: 'game_action_forward';
      roomId: string;
      actorBrowserId: string;
      action: GameActionPayload;
    }
  | {
      type: 'partner_left';
      targetBrowserId: string;
      roomId: string;
      reason: 'skipped' | 'disconnected' | 'reported';
    }
  | {
      type: 'room_member_moved';
      roomId: string;
      browserId: string;
      newInst: string;
    }
  | {
      type: 'banned_kick';
      targetBrowserId: string;
      until: number;
      reason: string;
    };

export interface ClusterAdapter {
  readonly instanceId: string;
  onEvent(handler: (ev: ClusterEvent) => void | Promise<void>): void;
  setPresence(browserId: string, online: boolean): Promise<number>;
  getOnlineCount(): Promise<number>;
  tryMatchOrEnqueue(params: {
    browserId: string;
    country: string;
    ipHash: string;
    mood: MoodId;
    spoilerFree: boolean;
    lastPartnerId: string | null;
    cooldownActive: boolean;
    roomId: string;
    icebreaker: string;
  }): Promise<ClusterMatchResult>;
  removeFromQueue(browserId: string, queueKey: string): Promise<void>;
  getUserRoomId(browserId: string): Promise<string | null>;
  getRoom(roomId: string): Promise<StoredRoomData | null>;
  updateRoomField(
    roomId: string,
    fields: Partial<Record<'inst0' | 'inst1' | 'icebreaker' | 'gameJson' | 'scoresJson' | 'hostInst', string>>,
  ): Promise<void>;
  appendRoomMessage(roomId: string, line: StoredLineData): Promise<void>;
  setRoomMessages(roomId: string, lines: StoredLineData[]): Promise<void>;
  getRoomMessages(roomId: string): Promise<StoredLineData[]>;
  deleteRoom(roomId: string, p0: string, p1: string): Promise<void>;
  publish(targetInst: string, ev: ClusterEvent): Promise<void>;
  close(): Promise<void>;
}

const MATCH_LUA = `
local queueKey = KEYS[1]
local browserId = ARGV[1]
local waiterJson = ARGV[2]
local lastPartnerId = ARGV[3]
local cooldownActive = ARGV[4]
local roomId = ARGV[5]
local icebreaker = ARGV[6]
local mood = ARGV[7]
local sf = ARGV[8]
local hostInst = ARGV[9]
local c0 = ARGV[10]

local poppedSkipped = nil
for i = 1, 12 do
  local candId = redis.call('LPOP', queueKey)
  if not candId then
    break
  end
  if candId ~= browserId then
    local candRaw = redis.call('GET', 'tc:waiter:' .. candId)
    if candRaw then
      if cooldownActive == '1' and candId == lastPartnerId then
        poppedSkipped = candId
      else
        redis.call('DEL', 'tc:waiter:' .. candId)
        if poppedSkipped then
          redis.call('LPUSH', queueKey, poppedSkipped)
        end
        local cand = cjson.decode(candRaw)
        redis.call('HSET', 'tc:room:' .. roomId,
          'id', roomId,
          'p0', candId,
          'p1', browserId,
          'inst0', cand.instanceId,
          'inst1', hostInst,
          'c0', cand.country,
          'c1', c0,
          'mood', mood,
          'sf', sf,
          'icebreaker', icebreaker,
          'hostInst', cand.instanceId
        )
        redis.call('EXPIRE', 'tc:room:' .. roomId, 3600)
        redis.call('SET', 'tc:user_room:' .. candId, roomId, 'EX', 3600)
        redis.call('SET', 'tc:user_room:' .. browserId, roomId, 'EX', 3600)
        return cjson.encode({
          matched = true,
          roomId = roomId,
          partnerId = candId,
          partnerInst = cand.instanceId,
          partnerCountry = cand.country,
          partnerIpHash = cand.ipHash,
          icebreaker = icebreaker
        })
      end
    end
  end
end

if poppedSkipped then
  redis.call('LPUSH', queueKey, poppedSkipped)
end

redis.call('SET', 'tc:waiter:' .. browserId, waiterJson, 'EX', 600)
redis.call('RPUSH', queueKey, browserId)
return cjson.encode({ matched = false })
`;

export class RedisClusterAdapter implements ClusterAdapter {
  readonly instanceId = crypto.randomUUID();
  private readonly cmd: Redis;
  private readonly sub: Redis;
  private handler: ((ev: ClusterEvent) => void | Promise<void>) | null = null;
  private readonly channel: string;

  constructor(redisUrl: string) {
    const tls = redisUrl.startsWith('rediss://') ? {} : undefined;
    this.cmd = new Redis(redisUrl, { tls, maxRetriesPerRequest: 2 });
    this.sub = new Redis(redisUrl, { tls, maxRetriesPerRequest: 2 });
    this.channel = `tc:inst:${this.instanceId}`;

    this.sub.on('message', (_chan, message) => {
      if (!this.handler) return;
      try {
        const parsed = JSON.parse(message) as ClusterEvent;
        void this.handler(parsed);
      } catch {
        // Ignore malformed pubsub payload
      }
    });
    void this.sub.subscribe(this.channel);
  }

  onEvent(handler: (ev: ClusterEvent) => void | Promise<void>): void {
    this.handler = handler;
  }

  async setPresence(browserId: string, online: boolean): Promise<number> {
    const now = Date.now();
    const pipe = this.cmd.pipeline();
    if (online) {
      pipe.zadd('tc:presence', now, browserId);
    } else {
      pipe.zrem('tc:presence', browserId);
    }
    pipe.zremrangebyscore('tc:presence', 0, now - 360_000);
    pipe.zcard('tc:presence');
    const results = await pipe.exec();
    const cardRes = results?.[2]?.[1];
    return typeof cardRes === 'number' ? cardRes : 0;
  }

  async getOnlineCount(): Promise<number> {
    const now = Date.now();
    await this.cmd.zremrangebyscore('tc:presence', 0, now - 360_000);
    return await this.cmd.zcard('tc:presence');
  }

  async tryMatchOrEnqueue(params: {
    browserId: string;
    country: string;
    ipHash: string;
    mood: MoodId;
    spoilerFree: boolean;
    lastPartnerId: string | null;
    cooldownActive: boolean;
    roomId: string;
    icebreaker: string;
  }): Promise<ClusterMatchResult> {
    const queueKey = `tc:q:${params.mood}:${params.spoilerFree ? 'sf' : 'sp'}`;
    const waiterJson = JSON.stringify({
      browserId: params.browserId,
      instanceId: this.instanceId,
      country: params.country,
      ipHash: params.ipHash,
    });

    const raw = (await this.cmd.eval(
      MATCH_LUA,
      1,
      queueKey,
      params.browserId,
      waiterJson,
      params.lastPartnerId ?? '',
      params.cooldownActive ? '1' : '0',
      params.roomId,
      params.icebreaker,
      params.mood,
      params.spoilerFree ? '1' : '0',
      this.instanceId,
      params.country,
    )) as string;

    return JSON.parse(raw) as ClusterMatchResult;
  }

  async removeFromQueue(browserId: string, queueKey: string): Promise<void> {
    await this.cmd
      .pipeline()
      .del(`tc:waiter:${browserId}`)
      .lrem(`tc:q:${queueKey}`, 0, browserId)
      .exec();
  }

  async getUserRoomId(browserId: string): Promise<string | null> {
    return await this.cmd.get(`tc:user_room:${browserId}`);
  }

  async getRoom(roomId: string): Promise<StoredRoomData | null> {
    const raw = await this.cmd.hgetall(`tc:room:${roomId}`);
    if (!raw || !raw.id) return null;
    return {
      id: raw.id,
      p0: raw.p0,
      p1: raw.p1,
      inst0: raw.inst0,
      inst1: raw.inst1,
      c0: raw.c0,
      c1: raw.c1,
      mood: raw.mood as MoodId,
      spoilerFree: raw.sf === '1',
      icebreaker: raw.icebreaker,
      hostInst: raw.hostInst,
      gameJson: raw.gameJson ?? null,
      scoresJson: raw.scoresJson ?? null,
    };
  }

  async updateRoomField(
    roomId: string,
    fields: Partial<Record<'inst0' | 'inst1' | 'icebreaker' | 'gameJson' | 'scoresJson' | 'hostInst', string>>,
  ): Promise<void> {
    const entries: string[] = [];
    for (const [k, v] of Object.entries(fields)) {
      if (v !== undefined) entries.push(k, v);
    }
    if (entries.length === 0) return;
    await this.cmd.hset(`tc:room:${roomId}`, ...entries);
    await this.cmd.expire(`tc:room:${roomId}`, 3600);
  }

  async appendRoomMessage(roomId: string, line: StoredLineData): Promise<void> {
    const key = `tc:room_msgs:${roomId}`;
    await this.cmd
      .pipeline()
      .rpush(key, JSON.stringify(line))
      .ltrim(key, -30, -1)
      .expire(key, 3600)
      .exec();
  }

  async setRoomMessages(roomId: string, lines: StoredLineData[]): Promise<void> {
    const key = `tc:room_msgs:${roomId}`;
    const pipe = this.cmd.pipeline().del(key);
    if (lines.length > 0) {
      pipe.rpush(key, ...lines.map((l) => JSON.stringify(l))).expire(key, 3600);
    }
    await pipe.exec();
  }

  async getRoomMessages(roomId: string): Promise<StoredLineData[]> {
    const items = await this.cmd.lrange(`tc:room_msgs:${roomId}`, 0, -1);
    return items.map((s) => JSON.parse(s) as StoredLineData);
  }

  async deleteRoom(roomId: string, p0: string, p1: string): Promise<void> {
    await this.cmd
      .pipeline()
      .del(`tc:room:${roomId}`, `tc:room_msgs:${roomId}`, `tc:user_room:${p0}`, `tc:user_room:${p1}`)
      .exec();
  }

  async publish(targetInst: string, ev: ClusterEvent): Promise<void> {
    await this.cmd.publish(`tc:inst:${targetInst}`, JSON.stringify(ev));
  }

  async close(): Promise<void> {
    await this.sub.quit();
    await this.cmd.quit();
  }
}

/**
 * Shared in-memory cluster hub for testing multi-instance matchmaking/relay without Redis.
 */
export class InMemoryClusterHub {
  readonly presence = new Set<string>();
  readonly queues = new Map<string, string[]>();
  readonly waiters = new Map<string, { browserId: string; instanceId: string; country: string; ipHash: string }>();
  readonly rooms = new Map<string, StoredRoomData>();
  readonly roomMessages = new Map<string, StoredLineData[]>();
  readonly userRooms = new Map<string, string>();
  readonly handlers = new Map<string, (ev: ClusterEvent) => void | Promise<void>>();

  createAdapter(): ClusterAdapter {
    const instanceId = crypto.randomUUID();
    return {
      instanceId,
      onEvent: (h) => {
        this.handlers.set(instanceId, h);
      },
      setPresence: async (browserId, online) => {
        if (online) this.presence.add(browserId);
        else this.presence.delete(browserId);
        return this.presence.size;
      },
      getOnlineCount: async () => this.presence.size,
      tryMatchOrEnqueue: async (params) => {
        const queueKey = `tc:q:${params.mood}:${params.spoilerFree ? 'sf' : 'sp'}`;
        const q = this.queues.get(queueKey) ?? [];
        this.queues.set(queueKey, q);

        let skippedId: string | null = null;
        while (q.length > 0) {
          const candId = q.shift()!;
          if (candId === params.browserId) continue;
          const cand = this.waiters.get(candId);
          if (!cand) continue;
          if (params.cooldownActive && candId === params.lastPartnerId) {
            skippedId = candId;
            continue;
          }
          this.waiters.delete(candId);
          if (skippedId) q.unshift(skippedId);

          const room: StoredRoomData = {
            id: params.roomId,
            p0: candId,
            p1: params.browserId,
            inst0: cand.instanceId,
            inst1: instanceId,
            c0: cand.country,
            c1: params.country,
            mood: params.mood,
            spoilerFree: params.spoilerFree,
            icebreaker: params.icebreaker,
            hostInst: cand.instanceId,
            gameJson: null,
            scoresJson: null,
          };
          this.rooms.set(params.roomId, room);
          this.userRooms.set(candId, params.roomId);
          this.userRooms.set(params.browserId, params.roomId);

          return {
            matched: true,
            roomId: params.roomId,
            partnerId: candId,
            partnerInst: cand.instanceId,
            partnerCountry: cand.country,
            partnerIpHash: cand.ipHash,
            icebreaker: params.icebreaker,
          };
        }

        if (skippedId) q.unshift(skippedId);
        this.waiters.set(params.browserId, {
          browserId: params.browserId,
          instanceId,
          country: params.country,
          ipHash: params.ipHash,
        });
        q.push(params.browserId);
        return { matched: false };
      },
      removeFromQueue: async (browserId, queueKey) => {
        this.waiters.delete(browserId);
        const q = this.queues.get(`tc:q:${queueKey}`);
        if (q) {
          const filtered = q.filter((id) => id !== browserId);
          this.queues.set(`tc:q:${queueKey}`, filtered);
        }
      },
      getUserRoomId: async (browserId) => this.userRooms.get(browserId) ?? null,
      getRoom: async (roomId) => this.rooms.get(roomId) ?? null,
      updateRoomField: async (roomId, fields) => {
        const room = this.rooms.get(roomId);
        if (!room) return;
        Object.assign(room, fields);
      },
      appendRoomMessage: async (roomId, line) => {
        const list = this.roomMessages.get(roomId) ?? [];
        list.push(line);
        if (list.length > 30) list.shift();
        this.roomMessages.set(roomId, list);
      },
      setRoomMessages: async (roomId, lines) => {
        this.roomMessages.set(roomId, [...lines]);
      },
      getRoomMessages: async (roomId) => [...(this.roomMessages.get(roomId) ?? [])],
      deleteRoom: async (roomId, p0, p1) => {
        this.rooms.delete(roomId);
        this.roomMessages.delete(roomId);
        this.userRooms.delete(p0);
        this.userRooms.delete(p1);
      },
      publish: async (targetInst, ev) => {
        const h = this.handlers.get(targetInst);
        if (h) await h(ev);
      },
      close: async () => {
        this.handlers.delete(instanceId);
      },
    };
  }
}
