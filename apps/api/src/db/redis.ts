import { Redis } from 'ioredis';
import { env } from '../config/env.js';

export const redisClient = new Redis(env.redisUrl, {
  enableOfflineQueue: false,
  maxRetriesPerRequest: 1,
  connectTimeout: 1_500,
  retryStrategy: (times) => Math.min(times * 1_000, 5_000),
});

redisClient.on('error', (err) => {
  console.warn('[redis] Connection degraded:', err.message);
});

export async function checkRedisHealth(): Promise<{
  ok: boolean;
  error?: string;
}> {
  try {
    const pong = await redisClient.ping();
    return { ok: pong === 'PONG' };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Redis unavailable',
    };
  }
}
