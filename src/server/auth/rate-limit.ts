type Bucket = { timestamps: number[] };

export class SlidingWindowLimiter {
  private readonly buckets = new Map<string, Bucket>();

  constructor(
    private readonly maxAttempts: number,
    private readonly windowSeconds: number,
  ) {}

  allow(key: string): boolean {
    const now = Date.now();
    const bucket = this.buckets.get(key) ?? { timestamps: [] };
    const cutoff = now - this.windowSeconds * 1000;
    bucket.timestamps = bucket.timestamps.filter((value) => value > cutoff);

    if (bucket.timestamps.length >= this.maxAttempts) {
      this.buckets.set(key, bucket);
      return false;
    }

    bucket.timestamps.push(now);
    this.buckets.set(key, bucket);
    return true;
  }

  retryAfterSeconds(key: string): number {
    const bucket = this.buckets.get(key);
    if (!bucket || bucket.timestamps.length === 0) {
      return 0;
    }
    const oldest = bucket.timestamps[0];
    const elapsed = Date.now() - oldest;
    return Math.max(1, Math.ceil((this.windowSeconds * 1000 - elapsed) / 1000));
  }

  reset(key: string): void {
    this.buckets.delete(key);
  }

  resetAll(): void {
    this.buckets.clear();
  }
}

export const loginLimiter = new SlidingWindowLimiter(5, 300);

// Household traffic is tiny; this only stops password-guessing-style floods.
export const webhookLimiter = new SlidingWindowLimiter(120, 60);
