import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { parseCorsOrigins, parseTrustProxy, validateProductionEnv } from '../dist/config/env.js';
import { createRateLimiter } from '../dist/rateLimit.js';
import { createCatalogCache } from '../dist/catalog.js';
import { createApp } from '../dist/app.js';
import { pgPool } from '../dist/db/postgres.js';
import { redisClient } from '../dist/db/redis.js';

after(async () => {
  redisClient.disconnect();
  await pgPool.end();
});

test('env validation parses CORS/TRUST_PROXY and blocks insecure production config', () => {
  assert.deepEqual(
    parseCorsOrigins(' https://rmap.vn , , https://admin.rmap.vn  '),
    ['https://rmap.vn', 'https://admin.rmap.vn'],
  );
  assert.deepEqual(parseCorsOrigins(undefined), ['http://localhost:8081']);
  assert.deepEqual(parseCorsOrigins('   ,  '), ['http://localhost:8081']);

  assert.equal(parseTrustProxy(undefined, false), false);
  assert.equal(parseTrustProxy(undefined, true), true);
  assert.equal(parseTrustProxy('0', true), false);
  assert.equal(parseTrustProxy('false', true), false);
  assert.equal(parseTrustProxy('1', false), true);
  assert.equal(parseTrustProxy('true', false), true);
  assert.throws(() => parseTrustProxy('invalid', true));

  assert.doesNotThrow(() => validateProductionEnv({ NODE_ENV: 'development' }));
  assert.throws(() => validateProductionEnv({ NODE_ENV: 'production', CORS_ORIGIN: 'https://rmap.vn' }));
  assert.throws(() =>
    validateProductionEnv({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://rmap:rmap_dev_password@db/rmap',
      CORS_ORIGIN: 'https://rmap.vn',
    }),
  );
  assert.throws(() =>
    validateProductionEnv({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://u:p@db/rmap',
      S3_SECRET_KEY: 'S3RVER',
      CORS_ORIGIN: 'https://rmap.vn',
    }),
  );
  assert.throws(() =>
    validateProductionEnv({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://u:p@db/rmap',
      TRUST_PROXY: 'maybe',
      CORS_ORIGIN: 'https://rmap.vn',
    }),
  );
  assert.throws(() =>
    validateProductionEnv({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://u:p@db/rmap',
      CORS_ORIGIN: 'http://localhost:8081',
    }),
  );
  assert.throws(() =>
    validateProductionEnv({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://u:p@db/rmap',
      CORS_ORIGIN: 'http://rmap.vn',
      COOKIE_SAMESITE: 'none',
    }),
  );
  assert.doesNotThrow(() =>
    validateProductionEnv({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://u:p@db/rmap',
      CORS_ORIGIN: 'https://rmap.vn',
      COOKIE_SAMESITE: 'none',
      TRUST_PROXY: '1',
    }),
  );
});

test('createRateLimiter enforces 429 with Retry-After and isolates IPs', () => {
  const limiter = createRateLimiter({ windowMs: 60_000, max: 3, keyPrefix: 'test' });
  const invoke = (ip) => {
    let nextCalled = false;
    let statusCode = 200;
    let jsonBody = null;
    const headers = {};
    const req = { ip, socket: { remoteAddress: ip } };
    const res = {
      setHeader(name, value) { headers[name.toLowerCase()] = value; },
      status(code) { statusCode = code; return this; },
      json(body) { jsonBody = body; return this; },
    };
    limiter(req, res, () => { nextCalled = true; });
    return { nextCalled, statusCode, jsonBody, headers };
  };

  for (let i = 0; i < 3; i += 1) {
    assert.equal(invoke('203.0.113.10').nextCalled, true);
  }
  const blocked = invoke('203.0.113.10');
  assert.equal(blocked.nextCalled, false);
  assert.equal(blocked.statusCode, 429);
  assert.ok(Number(blocked.headers['retry-after']) > 0);
  assert.equal(blocked.jsonBody?.error, 'Bạn thao tác quá nhanh, vui lòng thử lại sau.');
  assert.equal(invoke('203.0.113.11').nextCalled, true);
});

test('catalog Redis cache handles miss, hit, invalidation, offline and error fail-open', async () => {
  const store = new Map();
  let loads = 0;
  let lastTtl = 0;
  const loader = async () => ({ version: ++loads, places: [], reviewers: [] });
  const fakeRedis = {
    status: 'ready',
    async get(key) { return store.get(key) ?? null; },
    async setex(key, ttl, val) { lastTtl = ttl; store.set(key, val); return 'OK'; },
    async del(key) { store.delete(key); return 1; },
  };
  const cache = createCatalogCache(loader, fakeRedis, 20);

  const first = await cache.get();
  assert.equal(first.version, 1);
  assert.equal(lastTtl, 20);
  const second = await cache.get();
  assert.equal(second.version, 1);
  assert.equal(loads, 1);

  await cache.invalidate();
  const third = await cache.get();
  assert.equal(third.version, 2);

  fakeRedis.status = 'end';
  assert.equal((await cache.get()).version, 3);
  await cache.invalidate();

  const brokenRedis = {
    status: 'ready',
    async get() { throw new Error('redis down'); },
    async setex() { throw new Error('redis down'); },
    async del() { throw new Error('redis down'); },
  };
  const resilient = createCatalogCache(loader, brokenRedis, 20);
  assert.equal((await resilient.get()).version, 4);
  await assert.doesNotReject(() => resilient.invalidate());
});

test('createApp returns hardened 404 JSON and rate-limits /v1/events spam', async (t) => {
  const app = createApp();
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;

  const res = await fetch(`${base}/khong-ton-tai`);
  assert.equal(res.status, 404);
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('x-frame-options'), 'DENY');
  assert.equal(res.headers.get('x-powered-by'), null);
  assert.deepEqual(await res.json(), { error: 'Không tìm thấy đường dẫn' });

  let lastStatus = 0;
  for (let i = 0; i < 61; i += 1) {
    const ev = await fetch(`${base}/v1/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example' },
      body: '{}',
    });
    lastStatus = ev.status;
  }
  assert.equal(lastStatus, 429);
});

test('createApp({ defer404: true }) lets an embedding host serve unmatched routes', async (t) => {
  const app = express();
  app.use(createApp({ defer404: true }));
  app.use((_req, res) => res.status(200).json({ servedBy: 'host' }));
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;

  const res = await fetch(`${base}/khong-ton-tai`);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { servedBy: 'host' });
  assert.equal(res.headers.get('x-frame-options'), 'DENY');

  const apiMissing = await fetch(`${base}/v1/khong-ton-tai`);
  assert.equal(apiMissing.status, 200);
});
