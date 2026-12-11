interface Bucket {
  tokens: number;
  lastRefill: number;
}

export class TokenBucketLimiter {
  private buckets = new Map<string, Bucket>();
  private readonly capacity: number;
  private readonly refillPerSec: number;

  constructor(capacity: number, refillPerSec: number) {
    this.capacity = capacity;
    this.refillPerSec = refillPerSec;
  }

  allow(key: string, cost = 1): boolean {
    const now = Date.now();
    let bucket = this.buckets.get(key);
    if (!bucket) {
      bucket = { tokens: this.capacity, lastRefill: now };
      this.buckets.set(key, bucket);
    } else {
      const elapsedSec = (now - bucket.lastRefill) / 1000;
      bucket.tokens = Math.min(this.capacity, bucket.tokens + elapsedSec * this.refillPerSec);
      bucket.lastRefill = now;
    }

    if (bucket.tokens < cost) {
      return false;
    }
    bucket.tokens -= cost;
    return true;
  }

  delete(key: string): void {
    this.buckets.delete(key);
  }

  pruneOlderThan(maxIdleMs: number): void {
    const cutoff = Date.now() - maxIdleMs;
    for (const [key, bucket] of this.buckets) {
      if (bucket.lastRefill < cutoff) {
        this.buckets.delete(key);
      }
    }
  }
}

export class IpConnectionTracker {
  private counts = new Map<string, number>();
  private readonly maxPerIp: number;

  constructor(maxPerIp: number) {
    this.maxPerIp = maxPerIp;
  }

  tryAcquire(ipHash: string): boolean {
    const current = this.counts.get(ipHash) ?? 0;
    if (current >= this.maxPerIp) {
      return false;
    }
    this.counts.set(ipHash, current + 1);
    return true;
  }

  release(ipHash: string): void {
    const current = this.counts.get(ipHash) ?? 0;
    if (current <= 1) {
      this.counts.delete(ipHash);
    } else {
      this.counts.set(ipHash, current - 1);
    }
  }

  getCount(ipHash: string): number {
    return this.counts.get(ipHash) ?? 0;
  }
}
