import type { RequestHandler } from 'express';

interface RateLimitOptions {
  windowMs: number;
  max: number;
  keyPrefix: string;
}

interface Bucket {
  count: number;
  resetAt: number;
}

const MAX_BUCKETS = 2000;

export function createRateLimiter({ windowMs, max, keyPrefix }: RateLimitOptions): RequestHandler {
  const buckets = new Map<string, Bucket>();

  const prune = (now: number) => {
    for (const [key, entry] of buckets) {
      if (entry.resetAt <= now) buckets.delete(key);
    }
  };

  return (req, res, next) => {
    const now = Date.now();
    if (buckets.size > MAX_BUCKETS) prune(now);

    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${keyPrefix}:${ip}`;
    const entry = buckets.get(key);

    if (!entry || now >= entry.resetAt) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }

    if (entry.count >= max) {
      const retryAfter = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfter));
      res.status(429).json({ error: 'Bạn thao tác quá nhanh, vui lòng thử lại sau.' });
      return;
    }

    entry.count += 1;
    next();
  };
}
