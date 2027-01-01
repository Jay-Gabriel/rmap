import assert from 'node:assert/strict';
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
import {runGovapAiBatch} from '../../api/tools/ai-suggest-govap.mjs';

test('only an explicit stored grant enables anonymous events', async () => {
  const source = readFileSync(new URL('../src/lib/tracking.ts', import.meta.url), 'utf8');
  const js = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.CommonJS}}).outputText;
  const values = new Map();
  const storage = {getItem: key => values.get(key), setItem: (key, value) => values.set(key, value)};
  const window = {localStorage: storage, sessionStorage: storage, location: {search: ''}};
  const calls = [];
  const tracking = {};
  runInNewContext(js, {
    exports: tracking, require: () => ({API: '/v1'}), window, URLSearchParams, crypto,
    document: {referrer: ''}, fetch: async (...args) => { calls.push(args); throw Error('offline'); },
  });
  const {trackEvent, getTrackingConsent, setTrackingConsent} = tracking;
  assert.equal(getTrackingConsent(), null);
  trackEvent('page_view');
  assert.equal(values.size, 0);
  const key = 'rmap_tracking_consent';
  values.set(key, 'invalid');
  trackEvent('page_view');
  setTrackingConsent('denied');
  assert.equal(values.get(key), 'denied');
  trackEvent('page_view');
  assert.equal(calls.length, 0);

  setTrackingConsent('granted');
  assert.equal(values.get(key), 'granted');
  trackEvent('page_view', {metadata: {screen: 'home'}});
  assert.equal(calls.length, 1);
  const [[url, request]] = calls;
  assert.equal(url, '/v1/events');
  assert.equal(request.method, 'POST');
  assert.equal(request.credentials, 'omit');
  assert.match(values.get('rmap_session_id'), /^[a-f0-9-]{36}$/);
  assert.deepEqual(JSON.parse(request.body), {
    consent: true, sessionId: values.get('rmap_session_id'), testGroup: 'organic', utmSource: null,
    entryType: 'direct', eventName: 'page_view', placeId: null, metadata: {screen: 'home'},
  });
  window.location.search = '?utm_source=example%40example.invalid';
  trackEvent('page_view');
  assert.equal(calls.length, 2);
  assert.equal(JSON.parse(calls[1][1].body).utmSource, null);
  window.location.search = '';
  setTrackingConsent('denied');
  trackEvent('page_view');
  Object.defineProperty(window, 'localStorage', {get() { throw Error('blocked'); }});
  setTrackingConsent('granted');
  trackEvent('page_view');
  assert.equal(calls.length, 2);
});

test('batch trims and caps notes before AI input validation', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'rmap-consent-'));
  t.after(() => rmSync(dir, {recursive: true, force: true}));
  const catalogPath = join(dir, 'catalog');
  const long = 'á'.repeat(300);
  const videoCards = [null, '  ', '  ' + long + 'abc', ' ngon '].map(note => ({note}));
  writeFileSync(catalogPath, JSON.stringify({places: [{
    id: 'test', area: 'Gò Vấp', name: 'Quán thử', category: 'cafe', address: '12 Đường A', videoCards,
  }]}));
  const mock = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({message: {content: JSON.stringify({summary_text: 'Quán thử ở Gò Vấp.'})}}));
  const options = {catalogPath, outPath: join(dir, 'out.json')};
  const result = await runGovapAiBatch(options);
  const [, request] = mock.mock.calls[0].arguments;
  const input = JSON.parse(JSON.parse(request.body).messages.find(m => m.role === 'user').content);
  assert.deepEqual(input.notes, [long, 'ngon']);
  assert.equal(result.generated, 1);
  assert.equal((await runGovapAiBatch(options)).skipped, 1);
});
