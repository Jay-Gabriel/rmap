// Run the exported SPA and the real API on one loopback origin.
import { once } from 'node:events';
import { access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import express from 'express';

const password = process.env.RMAP_LOCAL_PASSWORD;
if (!password || !/^[A-Za-z0-9_-]{16,128}$/.test(password)) {
  throw new Error('Use 16–128 letters, digits, _ or - for RMAP_LOCAL_PASSWORD');
}
const root = fileURLToPath(new URL('../../web/dist/', import.meta.url));
await access(root + 'index.html');

const host = '127.0.0.1';
const port = 18086;
const origin = 'http://' + host + ':' + port;
const db = new URL('postgresql://rmap@127.0.0.1:15439/rmap_blank');
db.password = password;
Object.assign(process.env, {
  NODE_ENV: 'development', RMAP_DEMO_LOGIN: '0',
  DATABASE_URL: db.href, REDIS_URL: 'redis://127.0.0.1:16389/5',
  CORS_ORIGIN: origin, WEB_BASE_URL: origin,
});
// Don't inherit external integrations from a developer's production shell or .env.
for (const key of ['GOOGLE_CLIENT_ID','GOOGLE_CLIENT_SECRET','GOOGLE_CALLBACK',
  'SMTP_URL','MAIL_FROM','S3_ENDPOINT','S3_ACCESS_KEY','S3_SECRET_KEY','S3_BUCKET']) {
  process.env[key] = '';
}
const { createApp } = await import('../dist/app.js');
const { pgPool } = await import('../dist/db/postgres.js');
const { redisClient } = await import('../dist/db/redis.js');
const app = express();
app.disable('x-powered-by');
app.use((req, res, next) => {
  if (req.headers.host !== host + ':' + port) return res.sendStatus(403);
  next();
});
app.use(createApp({ defer404: true }));
app.use('/v1', (_, res) => res.status(404).json({error:'Unknown API route'}));
app.use(express.static(root));
app.get('/{*path}', (req, res) => {
  if (!req.accepts('html') || req.path.startsWith('/_expo/')) return res.sendStatus(404);
  res.sendFile(root + 'index.html');
});

let server;
async function shutdown() {
  if (server?.listening) await new Promise(resolve => server.close(resolve));
  redisClient.disconnect();
  await pgPool.end();
}

try {
  if (redisClient.status !== 'ready') {
    await once(redisClient, 'ready', {signal: AbortSignal.timeout(5000)});
  }
  await redisClient.ping();
  await pgPool.query('SELECT postgis_version(), branch_links_verified FROM public_places_summary LIMIT 1');
  server = app.listen(port, host);
  await once(server, 'listening');
  console.log('RMap local ' + origin);
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
} catch (error) {
  await shutdown();
  throw error;
}
