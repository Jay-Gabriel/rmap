import cors from 'cors';
import express from 'express';
import { env } from './config/env.js';
import { checkPostgresHealth } from './db/postgres.js';
import { checkRedisHealth } from './db/redis.js';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });
  app.use(cors({ origin: env.corsOrigin }));
  app.use(express.json({ limit: '100kb' }));

  app.get('/health', async (_req, res) => {
    const [postgres, redis] = await Promise.all([
      checkPostgresHealth(),
      checkRedisHealth(),
    ]);

    const status = !postgres.ok ? 'error' : redis.ok ? 'ok' : 'degraded';
    const httpStatus = postgres.ok ? 200 : 503;

    res.status(httpStatus).json({
      status,
      services: {
        postgres: { ok: postgres.ok, ...(env.isProd ? {} : { postgisVersion: postgres.postgisVersion }) },
        redis: { ok: redis.ok },
      },
      timestamp: new Date().toISOString(),
    });
  });

  return app;
}
