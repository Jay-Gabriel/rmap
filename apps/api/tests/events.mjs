import {after,test} from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {ZodError} from 'zod';
import {createApp} from '../dist/app.js';
import {createEventsRouter,eventBatchSchema,sanitizeMetadata} from '../dist/events.js';
import {pgPool} from '../dist/db/postgres.js';
import {redisClient} from '../dist/db/redis.js';

after(async () => {
  redisClient.disconnect();
  await pgPool.end();
});

const SID = '11111111-1111-4111-8111-111111111111';
const MISSING_PLACE = '22222222-2222-4222-8222-222222222222';
const VALID_PLACE = '33333333-3333-4333-8333-333333333333';
const ORIGIN = process.env.CORS_ORIGIN ?? 'http://localhost:8081';

async function withServer(app, fn) {
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const {port} = server.address();
  try {
    await fn('http://127.0.0.1:' + port);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
}

test('sanitizeMetadata strips PII/coordinates and enforces limits', () => {
  const cleaned = sanitizeMetadata({
    lat: 10.7, lng: 106.6, lon: 1, latitude: 1, longitude: 1, coord: 'x', coords: 'y', gps: 'z',
    email: 'a@b.c', phone: '090', sdt: '090', 'sđt': '090', name: 'An', address: '123', ip: '1.1.1.1',
    token: 'secret', cookie: 'sid=1',
    area: 'Gò Vấp', count: 3, ok: true, long: 'x'.repeat(200), bad: {nested: true}, nan: Number.NaN,
  });
  assert.deepEqual(Object.keys(cleaned), ['area', 'count', 'ok', 'long']);
  assert.equal(cleaned.long.length, 120);
  const big = sanitizeMetadata(Object.fromEntries(Array.from({length: 15}, (_, i) => ['k' + i, 'a'.repeat(120)])));
  assert.ok(Object.keys(big).length <= 10);
  assert.ok(Buffer.byteLength(JSON.stringify(big), 'utf8') <= 1024);
  assert.deepEqual(sanitizeMetadata('bad'), {});
  assert.deepEqual(sanitizeMetadata({ price: 100000, guests: 2, screen: '100 000' }), { price: 100000, guests: 2, screen: '100 000' });
  assert.equal(sanitizeMetadata({ screen: '0912345678' }).screen, undefined);
  assert.equal(sanitizeMetadata({ screen: '0912 345 678' }).screen, undefined);
  assert.equal(sanitizeMetadata({ screen: '0912-345-678' }).screen, undefined);
  assert.equal(sanitizeMetadata({ screen: '090 123 4567' }).screen, undefined);
  assert.equal(sanitizeMetadata({ screen: '090-123-4567' }).screen, undefined);
  assert.equal(sanitizeMetadata({ screen: '+84 912 345 678' }).screen, undefined);
  assert.equal(sanitizeMetadata({ screen: '+84 90 123 4567' }).screen, undefined);
  assert.equal(sanitizeMetadata({ screen: 'a@b.co' }).screen, undefined);
  assert.equal(sanitizeMetadata({ screen: '0912 và 345 678' }).screen, '0912 và 345 678');
  assert.equal(sanitizeMetadata({ screen: '091234567890' }).screen, '091234567890');
  assert.equal(sanitizeMetadata({ screen: 'a'.repeat(115) + '090 123 4567' }).screen, undefined);
  assert.equal(sanitizeMetadata({ screen: 'a'.repeat(110) + '0123456789012' }).screen, undefined);
});

test('eventBatchSchema normalizes single/batch and rejects bad inputs', () => {
  const one = eventBatchSchema.parse({sessionId: SID, eventName: 'page_view'});
  assert.equal(one.length, 1);
  assert.equal(one[0].testGroup, 'organic');
  assert.throws(() => eventBatchSchema.parse({events: []}));
  assert.throws(() => eventBatchSchema.parse({events: Array(21).fill({sessionId: SID, eventName: 'page_view'})}));
  assert.throws(() => eventBatchSchema.parse({sessionId: 'not-uuid', eventName: 'page_view'}));
  assert.throws(() => eventBatchSchema.parse({sessionId: SID, eventName: 'evil'}));
});

test('HTTP Origin check and auth guards on real createApp()', async () => {
  await withServer(createApp(), async url => {
    const badOrigin = await fetch(url + '/v1/events', {
      method: 'POST',
      headers: {'Content-Type': 'application/json', Origin: 'https://evil.example'},
      body: JSON.stringify({sessionId: SID, eventName: 'page_view'}),
    });
    assert.equal(badOrigin.status, 403);
    const unauth = await fetch(url + '/v1/admin/events/summary');
    assert.equal(unauth.status, 401);
  });
});

test('HTTP events ingestion, bad inputs, admin RBAC and summary aggregation', async () => {
  const rows = [];
  const mockDb = {
    async query(sql, params = []) {
      if (sql.startsWith('INSERT INTO events')) {
        const [session_id, test_group, utm_source, entry_type, event_name, rawPlace, metaJson] = params;
        const place_id = rawPlace === VALID_PLACE ? VALID_PLACE : null;
        rows.push({session_id, test_group, utm_source, entry_type, event_name, place_id, metadata_json: JSON.parse(metaJson)});
        return {rows: []};
      }
      if (sql.includes('total_events')) {
        return {rows: [{total_events: rows.length, unique_sessions: new Set(rows.map(r => r.session_id)).size}]};
      }
      if (sql.includes('GROUP BY test_group')) {
        const map = new Map();
        for (const r of rows) {
          const entry = map.get(r.test_group) ?? {events: 0, sessions: new Set()};
          entry.events++; entry.sessions.add(r.session_id); map.set(r.test_group, entry);
        }
        return {rows: [...map.entries()].map(([test_group, v]) => ({test_group, events: v.events, sessions: v.sessions.size}))};
      }
      if (sql.includes('GROUP BY event_name')) {
        const map = new Map();
        for (const r of rows) map.set(r.event_name, (map.get(r.event_name) ?? 0) + 1);
        return {rows: [...map.entries()].map(([event_name, count]) => ({event_name, count}))};
      }
      return {rows: [{placeId: VALID_PLACE, name: 'Quán Thử', views: 1, actions: 0}]};
    },
  };
  const testApp = express();
  testApp.use(express.json());
  const mockAuth = (req, res, next) => req.headers['x-role'] ? (res.locals.actor = {admin: req.headers['x-role'] === 'admin'}, next()) : res.sendStatus(401);
  const mockAdmin = (_req, res, next) => res.locals.actor?.admin ? next() : res.sendStatus(403);
  testApp.use('/v1', createEventsRouter(mockDb, mockAuth, mockAdmin));
  testApp.use((err, _req, res, _next) => {
    res.status(err instanceof ZodError ? 400 : 500).json({error: err.message});
  });

  await withServer(testApp, async url => {
    const post = body => fetch(url + '/v1/events', {
      method: 'POST', headers: {'Content-Type': 'application/json', Origin: ORIGIN}, body: JSON.stringify(body),
    });
    assert.equal((await post({events: []})).status, 400);
    assert.equal((await post({sessionId: SID, eventName: 'evil'})).status, 400);
    assert.equal((await post({events: Array(21).fill({sessionId: SID, eventName: 'page_view'})})).status, 400);

    const base = {sessionId: SID, eventName: 'page_view'};
    for (const consent of [undefined, null, false, 'true', 1, {}, [true]]) {
      const ignored = await post({...base, consent, metadata: {consent: true}});
      assert.equal(ignored.status, 202);
      assert.deepEqual(await ignored.json(), {accepted: 0});
    }
    const ignoredBatch = await post({consent: true, events: [base, {...base, consent: false}]});
    assert.deepEqual(await ignoredBatch.json(), {accepted: 0});
    assert.equal(rows.length, 0);

    const ok = await post({
      events: [
        base,
        {...base, consent: false},
        {...base, consent: 'true'},
        {consent: true, sessionId: SID, testGroup: 'guided', eventName: 'place_view', placeId: VALID_PLACE, metadata: {lat: 10.7, email: 'a@b.c', area: 'Q1'}},
        {consent: true, sessionId: SID, eventName: 'save_place', placeId: MISSING_PLACE},
      ],
    });
    assert.equal(ok.status, 202);
    assert.deepEqual(await ok.json(), {accepted: 2});
    assert.deepEqual(rows[0].metadata_json, {area: 'Q1'});
    assert.equal(rows[1].place_id, null);

    assert.equal((await fetch(url + '/v1/admin/events/summary')).status, 401);
    assert.equal((await fetch(url + '/v1/admin/events/summary', {headers: {'x-role': 'viewer'}})).status, 403);
    assert.equal((await fetch(url + '/v1/admin/events/summary?days=999', {headers: {'x-role': 'admin'}})).status, 400);
    const summaryRes = await fetch(url + '/v1/admin/events/summary?days=14', {headers: {'x-role': 'admin'}});
    assert.equal(summaryRes.status, 200);
    const summary = await summaryRes.json();
    assert.equal(summary.days, 14);
    assert.equal(summary.totalEvents, 2);
    assert.equal(summary.uniqueSessions, 1);
    assert.deepEqual(summary.byGroup, {guided: {events: 1, sessions: 1}, organic: {events: 1, sessions: 1}});
    assert.deepEqual(summary.byEvent, {place_view: 1, save_place: 1});
    assert.equal(summary.topPlaces[0].placeId, VALID_PLACE);
  });
});

test('PII-like values in utmSource and metadata are dropped after consent', async () => {
  const rows = [];
  const mockDb = {async query(sql, params = []) {
    rows.push(params);
    return {rows: []};
  }};
  const testApp = express();
  testApp.use(express.json());
  testApp.use('/v1', createEventsRouter(mockDb, (_req, _res, next) => next(), (_req, _res, next) => next()));
  testApp.use((err, _req, res, _next) => res.status(err instanceof ZodError ? 400 : 500).json({error: err.message}));

  await withServer(testApp, async url => {
    const sentinel = 'example@example.invalid';
    const res = await fetch(url + '/v1/events', {
      method: 'POST',
      headers: {'Content-Type': 'application/json', Origin: ORIGIN},
      body: JSON.stringify({
        consent: true, sessionId: SID, eventName: 'page_view',
        utmSource: sentinel, entryType: '0901234567',
        metadata: {email: sentinel, screen: sentinel, phone_free: '+84901234567', area: 'Gò Vấp'},
      }),
    });
    assert.equal(res.status, 202);
    assert.deepEqual(await res.json(), {accepted: 1});
    const [sessionId, testGroup, utmSource, entryType, eventName, , metadataJson] = rows[0];
    assert.equal(sessionId, SID);
    assert.equal(testGroup, 'organic');
    assert.equal(eventName, 'page_view');
    assert.equal(utmSource, null);
    assert.equal(entryType, null);
    assert.deepEqual(JSON.parse(metadataJson), {area: 'Gò Vấp'});
  });
});
