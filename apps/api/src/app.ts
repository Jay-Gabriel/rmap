import cors from 'cors';
import express from 'express';
import { env } from './config/env.js';
import { checkPostgresHealth } from './db/postgres.js';
import { checkRedisHealth } from './db/redis.js';

export function createApp() {
  const app = express();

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
      services: { postgres, redis },
      timestamp: new Date().toISOString(),
    });
  });

  return app;
}
