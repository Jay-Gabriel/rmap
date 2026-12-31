import { createApp } from './app.js';
import { env } from './config/env.js';
import { pgPool } from './db/postgres.js';
import { redisClient } from './db/redis.js';
import { initTelemetry } from './telemetry.js';

const telemetry = initTelemetry();
const app = createApp();

const server = app.listen(env.port, () => {
  console.log(`[api] RMap API listening on http://localhost:${env.port}`);
});

async function shutdown(signal: string) {
  console.log(`[api] Received ${signal}, shutting down...`);
  const forceTimer = setTimeout(() => {
    process.exit(1);
  }, 10_000);
  forceTimer.unref();
  server.close(async () => {
    await pgPool.end().catch(() => {});
    redisClient.disconnect();
    await telemetry.shutdown();
    clearTimeout(forceTimer);
    process.exit(0);
  });
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
