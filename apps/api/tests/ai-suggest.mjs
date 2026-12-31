import {after,test} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import {ZodError} from 'zod';
import {createApp} from '../dist/app.js';
import {pgPool} from '../dist/db/postgres.js';
import {redisClient} from '../dist/db/redis.js';
import {createAiSuggestRouter,sanitizeSuggestion} from '../dist/aiSuggest.js';

after(async () => {
  redisClient.disconnect();
  await pgPool.end();
});

test('sanitizeSuggestion filters hallucinated tags and defaults missing amenities to unknown', () => {
  const out = sanitizeSuggestion({
    summary_text: '  Quán cà phê sân vườn yên tĩnh, hợp ngồi làm việc buổi sáng.  ',
    purpose_tags: ['hoc-lam-viec', 'sang-trong', 'hoc-lam-viec', 'hen-ho', 'tu-tap', 'chup-anh', 'gia-dinh'],
    amenities_json: {air_conditioning: 'yes', car_parking: 'maybe'},
    reasons: ['Ghi chú nhắc máy lạnh mát', '', '   '],
  }, 'qwen2.5:7b');
  assert.equal(out.status, 'draft');
  assert.equal(out.model, 'qwen2.5:7b');
  assert.deepEqual(out.purpose_tags, ['hoc-lam-viec', 'hen-ho', 'tu-tap', 'chup-anh']);
  assert.deepEqual(out.amenities_json, {
    car_parking: 'unknown', air_conditioning: 'yes', kids_play_area: 'unknown', pet_friendly: 'unknown',
  });
  assert.deepEqual(out.reasons, ['Ghi chú nhắc máy lạnh mát']);
  assert.throws(() => sanitizeSuggestion({summary_text: 'ngắn'}, 'qwen2.5:7b'));
});

test('POST /v1/manage/ai-suggest handles auth, origin, bad input, Ollama offline, bad JSON and valid draft', async t => {
  // 1. Real createApp blocks invalid Origin before DB
  const realSrv = http.createServer(createApp());
  await new Promise(r => realSrv.listen(0, '127.0.0.1', r));
  t.after(() => realSrv.close());
  const badOrigin = await fetch(`http://127.0.0.1:${realSrv.address().port}/v1/manage/ai-suggest`, {
    method: 'POST', headers: {Origin: 'https://evil.example', 'Content-Type': 'application/json'}, body: '{}',
  });
  assert.equal(badOrigin.status, 403);

  // 2. Mock Ollama server supporting valid / bad-json / 404-model modes
  let mode = 'ok';
  const ollamaSrv = http.createServer((req, res) => {
    if (req.url !== '/api/chat') { res.writeHead(404); return res.end(); }
    if (mode === 'missing-model') { res.writeHead(404); return res.end(JSON.stringify({error: 'model not found'})); }
    res.writeHead(200, {'Content-Type': 'application/json'});
    if (mode === 'bad-json') return res.end(JSON.stringify({message: {content: 'không phải json'}}));
    res.end(JSON.stringify({
      message: {
        content: JSON.stringify({
          summary_text: 'Quán hải sản gia đình rộng rãi tại Gò Vấp, phù hợp đi nhóm buổi tối.',
          purpose_tags: ['gia-dinh', 'tu-tap', 'khong-hop-le'],
          amenities_json: {car_parking: 'yes', air_conditioning: 'unknown', kids_play_area: 'unknown', pet_friendly: 'unknown'},
          reasons: ['Clip ghi có bãi xe ô tô rộng', 'Phù hợp đi nhóm và gia đình'],
        }),
      },
    }));
  });
  await new Promise(r => ollamaSrv.listen(0, '127.0.0.1', r));
  t.after(() => ollamaSrv.close());
  const ollamaBase = `http://127.0.0.1:${ollamaSrv.address().port}`;

  const app = express();
  app.use(express.json({limit: '100kb'}));
  const stubGuard = (req, _res, next) => req.headers.cookie === 'rmap=ok'
    ? next() : next(Object.assign(new Error('Cần đăng nhập'), {status: 401, public: true}));
  app.use('/v1', createAiSuggestRouter(stubGuard, {baseUrl: ollamaBase, model: 'test-model'}));
  app.use('/v1-offline', createAiSuggestRouter(stubGuard, {baseUrl: 'http://127.0.0.1:1', model: 'test-model'}));
  app.use((err, _req, res, _next) => {
    if (err instanceof ZodError) return void res.status(400).json({error: 'Kiểm tra lại ' + err.issues[0].path.join('.')});
    const status = err.status ?? 500;
    res.status(status).json({error: err.public ? err.message : 'Không thể xử lý yêu cầu'});
  });
  const srv = http.createServer(app);
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  t.after(() => srv.close());
  const base = `http://127.0.0.1:${srv.address().port}`;
  const validPayload = {
    brand_name: 'Ẩm thực Tre Vàng', branch_label: 'Lê Văn Thọ', category: 'restaurant',
    address: '538 Đ. Lê Văn Thọ, Gò Vấp', notes: ['Quán rộng có bãi xe ô tô, hợp đi gia đình'],
  };
  const post = (p, body, cookie = 'rmap=ok') => fetch(base + p, {
    method: 'POST', headers: {'Content-Type': 'application/json', ...(cookie ? {Cookie: cookie} : {})}, body: JSON.stringify(body),
  });

  assert.equal((await post('/v1/manage/ai-suggest', validPayload, '')).status, 401);
  assert.equal((await post('/v1/manage/ai-suggest', {...validPayload, brand_name: ''})).status, 400);
  assert.equal((await post('/v1/manage/ai-suggest', {...validPayload, notes: Array(16).fill('x')})).status, 400);

  const okRes = await post('/v1/manage/ai-suggest', validPayload);
  assert.equal(okRes.status, 200);
  const okJson = await okRes.json();
  assert.equal(okJson.status, 'draft');
  assert.deepEqual(okJson.purpose_tags, ['gia-dinh', 'tu-tap']);
  assert.equal(okJson.amenities_json.car_parking, 'yes');
  assert.equal(okJson.amenities_json.air_conditioning, 'unknown');

  mode = 'bad-json';
  assert.equal((await post('/v1/manage/ai-suggest', validPayload)).status, 502);

  mode = 'missing-model';
  const missing = await post('/v1/manage/ai-suggest', validPayload);
  assert.equal(missing.status, 503);
  assert.doesNotMatch(await missing.text(), /127\.0\.0\.1/);

  const offline = await post('/v1-offline/manage/ai-suggest', validPayload);
  assert.equal(offline.status, 503);
  assert.doesNotMatch(await offline.text(), /127\.0\.0\.1/);
});
