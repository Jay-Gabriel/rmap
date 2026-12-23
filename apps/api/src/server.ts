import { createApp } from './app.js';
import { env } from './config/env.js';
import { pgPool } from './db/postgres.js';
import { redisClient } from './db/redis.js';

const app = createApp();

const server = app.listen(env.port, () => {
  console.log(`[api] RMap API listening on http://localhost:${env.port}`);
});

async function shutdown(signal: string) {
  console.log(`[api] Received ${signal}, shutting down...`);
  server.close(async () => {
    await pgPool.end().catch(() => {});
    redisClient.disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
