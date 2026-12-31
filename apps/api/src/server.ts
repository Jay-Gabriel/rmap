import 'dotenv/config';
import { initTelemetry } from './telemetry.js';

const telemetry = initTelemetry();
const [{ createApp }, { env }, { pgPool }, { redisClient }] = await Promise.all([
  import('./app.js'),
  import('./config/env.js'),
  import('./db/postgres.js'),
  import('./db/redis.js'),
]);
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
