import crypto from 'node:crypto';
import { Redis } from 'ioredis';

export interface BanStatus {
  banned: boolean;
  until?: number;
  reason?: string;
}

export interface StoreStats {
  totalChats: number;
  totalMessages: number;
  totalReports: number;
  activeBans: number;
}

export interface ModerationStore {
  isBanned(browserId: string, ipHash: string): Promise<BanStatus>;
  recordReport(
    reporterId: string,
    reportedId: string,
    reporterIpHash: string,
    reportedIpHash: string,
  ): Promise<{ accepted: boolean; newlyBanned: boolean; until?: number }>;
  incrementStat(key: 'totalChats' | 'totalMessages' | 'totalReports'): Promise<void>;
  getStats(): Promise<StoreStats>;
  close(): Promise<void>;
}

const REPORT_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;
const BAN_DURATION_MS = 30 * 24 * 60 * 60 * 1000;
const REPORT_THRESHOLD = 4;

export function hashIp(ip: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(ip).digest('hex').slice(0, 24);
}

export class MemoryModerationStore implements ModerationStore {
  private bans = new Map<string, number>();
  private reportsByTarget = new Map<string, Map<string, number>>();
  private stats = { totalChats: 0, totalMessages: 0, totalReports: 0 };
  private readonly threshold: number;

  constructor(threshold = REPORT_THRESHOLD) {
    this.threshold = threshold;
  }

  async isBanned(browserId: string, ipHash: string): Promise<BanStatus> {
    const now = Date.now();
    for (const key of [`id:${browserId}`, `ip:${ipHash}`]) {
      const until = this.bans.get(key);
      if (until !== undefined) {
        if (until > now) {
          return { banned: true, until, reason: 'Multiple community reports' };
        }
        this.bans.delete(key);
      }
    }
    return { banned: false };
  }

  async recordReport(
    reporterId: string,
    reportedId: string,
    reporterIpHash: string,
    reportedIpHash: string,
  ): Promise<{ accepted: boolean; newlyBanned: boolean; until?: number }> {
    const now = Date.now();
    let reporters = this.reportsByTarget.get(reportedId);
    if (!reporters) {
      reporters = new Map();
      this.reportsByTarget.set(reportedId, reporters);
    }

    // Deduplicate by reporter ID and reporter network hash within window
    const reporterKey = `${reporterId}:${reporterIpHash}`;
    if (reporters.has(reporterKey)) {
      return { accepted: false, newlyBanned: false };
    }

    // Prune expired reports for this target
    for (const [k, ts] of reporters) {
      if (now - ts > REPORT_WINDOW_MS) {
        reporters.delete(k);
      }
    }

    reporters.set(reporterKey, now);
    this.stats.totalReports += 1;

    if (reporters.size >= this.threshold) {
      const until = now + BAN_DURATION_MS;
      this.bans.set(`id:${reportedId}`, until);
      this.bans.set(`ip:${reportedIpHash}`, until);
      return { accepted: true, newlyBanned: true, until };
    }

    return { accepted: true, newlyBanned: false };
  }

  async incrementStat(key: 'totalChats' | 'totalMessages' | 'totalReports'): Promise<void> {
    this.stats[key] += 1;
  }

  async getStats(): Promise<StoreStats> {
    const now = Date.now();
    let activeBans = 0;
    for (const [k, until] of this.bans) {
      if (until > now) activeBans += 1;
      else this.bans.delete(k);
    }
    return { ...this.stats, activeBans };
  }

  async close(): Promise<void> {}
}

export class RedisModerationStore implements ModerationStore {
  private redis: Redis;
  private readonly threshold: number;

  constructor(redisUrl: string, threshold = REPORT_THRESHOLD) {
    this.redis = new Redis(redisUrl, {
      maxRetriesPerRequest: 2,
      enableReadyCheck: true,
    });
    this.threshold = threshold;
  }

  async isBanned(browserId: string, ipHash: string): Promise<BanStatus> {
    const [idVal, ipVal] = await this.redis.mget(`ban:id:${browserId}`, `ban:ip:${ipHash}`);
    const now = Date.now();
    const until = Math.max(Number(idVal ?? 0), Number(ipVal ?? 0));
    if (until > now) {
      return { banned: true, until, reason: 'Multiple community reports' };
    }
    return { banned: false };
  }

  async recordReport(
    reporterId: string,
    reportedId: string,
    reporterIpHash: string,
    reportedIpHash: string,
  ): Promise<{ accepted: boolean; newlyBanned: boolean; until?: number }> {
    const setKey = `reports:${reportedId}`;
    const member = `${reporterId}:${reporterIpHash}`;
    const added = await this.redis.sadd(setKey, member);
    if (added === 0) {
      return { accepted: false, newlyBanned: false };
    }
    await this.redis.pexpire(setKey, REPORT_WINDOW_MS);
    await this.redis.hincrby('stats:global', 'totalReports', 1);

    const count = await this.redis.scard(setKey);
    if (count >= this.threshold) {
      const until = Date.now() + BAN_DURATION_MS;
      const ttlSec = Math.ceil(BAN_DURATION_MS / 1000);
      await this.redis
        .multi()
        .set(`ban:id:${reportedId}`, String(until), 'EX', ttlSec)
        .set(`ban:ip:${reportedIpHash}`, String(until), 'EX', ttlSec)
        .exec();
      return { accepted: true, newlyBanned: true, until };
    }
    return { accepted: true, newlyBanned: false };
  }

  async incrementStat(key: 'totalChats' | 'totalMessages' | 'totalReports'): Promise<void> {
    await this.redis.hincrby('stats:global', key, 1);
  }

  async getStats(): Promise<StoreStats> {
    const raw = await this.redis.hgetall('stats:global');
    return {
      totalChats: Number(raw.totalChats ?? 0),
      totalMessages: Number(raw.totalMessages ?? 0),
      totalReports: Number(raw.totalReports ?? 0),
      activeBans: 0,
    };
  }

  async close(): Promise<void> {
    await this.redis.quit();
  }
}

export function createModerationStore(redisUrl?: string): ModerationStore {
  if (redisUrl && redisUrl.trim().length > 0) {
    return new RedisModerationStore(redisUrl.trim());
  }
  return new MemoryModerationStore();
}
