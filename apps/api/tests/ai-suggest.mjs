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
  // The supplied note supports family visits only. The other tag came from the model.
  assert.deepEqual(okJson.purpose_tags, ['gia-dinh']);
  assert.ok(okJson.reasons.includes('hợp đi gia đình'));
  const both = await post('/v1/manage/ai-suggest', {...validPayload, notes: [...validPayload.notes, 'Hợp tụ tập']});
  assert.deepEqual((await both.json()).purpose_tags, ['gia-dinh', 'tu-tap']);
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

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {runGovapAiBatch} from '../tools/ai-suggest-govap.mjs';

test('ai-suggest-govap generates drafts with limit, isolates errors and resumes idempotently', async t => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rmap-ai-batch-'));
  t.after(() => fs.rmSync(tmp, {recursive: true, force: true}));
  const catFile = path.join(tmp, 'catalog.json');
  const outFile = path.join(tmp, 'drafts.json');
  fs.writeFileSync(catFile, JSON.stringify({
    places: [
      {id: '11111111-1111-4111-8111-111111111111', brandName: 'Quán A', branchLabel: 'Gò Vấp', category: 'cafe', area: 'Gò Vấp', address: '10 Quang Trung, Gò Vấp', videoCards: [{note: 'Máy lạnh mát, ngồi học tốt'}]},
      {id: '22222222-2222-4222-8222-222222222222', brandName: 'Quán Lỗi', branchLabel: 'Gò Vấp', category: 'restaurant', area: 'Gò Vấp', address: '20 Quang Trung, Gò Vấp', videoCards: []},
    ],
  }));
  let hits = 0;
  const srv = http.createServer((req, res) => {
    let body = '';
    req.on('data', c => body += c).on('end', () => {
      hits++;
      if (body.includes('Quán Lỗi')) { res.writeHead(500); return res.end(); }
      res.writeHead(200, {'Content-Type': 'application/json'});
      res.end(JSON.stringify({message: {content: JSON.stringify({
        summary_text: 'Quán cà phê mát mẻ tại Quang Trung, phù hợp học tập.',
        purpose_tags: ['hoc-lam-viec'],
        amenities_json: {car_parking: 'unknown', air_conditioning: 'yes', kids_play_area: 'unknown', pet_friendly: 'unknown'},
        reasons: ['Ghi chú nhắc máy lạnh mát và ngồi học tốt'],
      })}}));
    });
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  t.after(() => srv.close());
  const baseUrl = `http://127.0.0.1:${srv.address().port}`;

  const r1 = await runGovapAiBatch({catalogPath: catFile, outPath: outFile, limit: 2, baseUrl, model: 'test'});
  assert.equal(r1.generated, 1);
  assert.equal(r1.errors, 1);
  const saved = JSON.parse(fs.readFileSync(outFile, 'utf8'));
  assert.equal(saved['11111111-1111-4111-8111-111111111111'].status, 'draft');
  assert.ok(saved['22222222-2222-4222-8222-222222222222'].error);

  const hitsBefore = hits;
  const r2 = await runGovapAiBatch({catalogPath: catFile, outPath: outFile, limit: 1, baseUrl, model: 'test'});
  assert.equal(r2.skipped, 1);
  assert.equal(hits, hitsBefore);
});

test('AI claims require explicit, consistent notes and return source excerpts', async t => {
  const {suggestPlaceDraft} = await import('../dist/aiSuggest.js');
  const reply = {
    summary_text: 'Ẩm thực Tre Vàng có món bao tử hầm tiêu.',
    purpose_tags: ['gia-dinh', 'hen-ho', 'chup-anh', 'hoc-lam-viec'],
    amenities_json: {air_conditioning:'yes', car_parking:'no', kids_play_area:'yes', pet_friendly:'yes'},
    reasons: ['Có máy lạnh, thích hợp hẹn hò'],
  };
  t.mock.method(globalThis, 'fetch', async () => Response.json({message:{content:JSON.stringify(reply)}}));
  const ask = notes => suggestPlaceDraft({
    brand_name:'Ẩm thực Tre Vàng', category:'restaurant', address:'538 Đ. Lê Văn Thọ', notes,
  });
  for (const notes of [[], ['538 Đ. Lê Văn Thọ','Menu branch — Bao tử hầm tiêu, Cải mầm cá ngừ'],
    ['Không có máy lạnh', 'Không hợp hẹn hò', 'Có khu vui chơi trẻ em không?', 'Có bãi xe ô tô'],
    ['Có máy lạnh', 'Không có máy lạnh', 'Hợp hẹn hò', 'Không hợp hẹn hò']]) {
    const draft = await ask(notes);
    assert.equal(draft.status,'draft');
    assert.deepEqual(draft.purpose_tags,[]);
    assert.deepEqual(Object.values(draft.amenities_json),Array(4).fill('unknown'));
    assert.deepEqual(draft.reasons,[]);
  }
  await assert.rejects(ask(['a'.repeat(301)]), ZodError);
  for (const notes of [
    ['Có máy lạnh, nhưng đã hỏng', 'Hợp hẹn hò, có lẽ vậy'],
    ['Có máy lạnh. Hiện không dùng được.', 'Hợp hẹn hò; chưa chắc'],
    ['Có máy lạnh, có thể', 'Hợp hẹn hò?'],
    ['Có máy lạnh', 'Không có: máy lạnh'],
  ]) {
    const uncertain = await ask(notes);
    assert.equal(uncertain.amenities_json.air_conditioning, 'unknown');
    assert.deepEqual(uncertain.purpose_tags, []);
    assert.deepEqual(uncertain.reasons, []);
  }
  const conflict = await ask(['Có máy lạnh', 'Không có  điều hòa'.normalize('NFD')]);
  assert.equal(conflict.amenities_json.air_conditioning,'unknown');
  const notes = ['Có máy lạnh', 'Không có bãi xe ô tô', 'Phù hợp hẹn hò'];
  const good = await ask(notes);
  assert.deepEqual(good.purpose_tags,['hen-ho']);
  assert.equal(good.amenities_json.air_conditioning,'yes');
  assert.equal(good.amenities_json.car_parking,'no');
  assert.deepEqual(new Set(good.reasons),new Set(notes));
  assert.deepEqual(await ask(notes),good);
  reply.summary_text = 'Có máy lạnh.';
  assert.match((await ask(notes)).summary_text, /Có máy lạnh\.$/);
  assert.doesNotMatch((await ask(['Có máy lạnh, nhưng đã hỏng'])).summary_text, /máy lạnh/);
  const clear = await ask(['Có máy lạnh. Hợp hẹn hò.']);
  assert.equal(clear.amenities_json.air_conditioning,'yes');
  assert.deepEqual(clear.purpose_tags,['hen-ho']);
  reply.summary_text = 'Ẩm thực Treng Vàng có nhiều tiện ích và dịch vụ.';
  const menu = await ask(['Menu branch — Bao tử hầm tiêu, Cải mầm cá ngừ']);
  assert.match(menu.summary_text, /^Ẩm thực Tre Vàng/);
  assert.doesNotMatch(menu.summary_text, /Treng|tiện ích|dịch vụ/);
  assert.ok(menu.summary_text.length <= 220);
  reply.amenities_json.pet_friendly = 'no';
  assert.equal((await ask(['Cho phép mang thú cưng vào'])).amenities_json.pet_friendly,'unknown');
  assert.equal((await ask(['Không cho phép mang thú cưng vào'])).amenities_json.pet_friendly,'no');
});
