const assert = require('node:assert/strict');

const VALID_HTML = `<!doctype html>
<html lang="vi">
  <head>
    <title>RMap — Tìm quán ăn quanh điểm hẹn tại Gò Vấp</title>
    <meta property="og:title" content="RMap" />
    <meta property="og:description" content="Xem giá tham khảo và giờ mở cửa." />
  </head>
  <body></body>
</html>`;

async function run() {
  const { checkExportedHtml, checkProdConfigSafety, checkProdEnvExample, runDeployConfigsGate, runLiveCatalogProbe, summarizeGates } = await import('../golive-check.mjs');

  assert.deepEqual(checkExportedHtml(VALID_HTML, true), { ok: true, issues: [] });
  assert.ok(checkExportedHtml(VALID_HTML.replace('og:title', 'og:none'), true).issues.includes('missing_og_title'));
  const withPh = checkExportedHtml(VALID_HTML.replace('lang="vi"', 'lang="%LANG_ISO_CODE%"'), true);
  assert.ok(!withPh.ok && withPh.issues.includes('unresolved_lang_placeholder') && withPh.issues.includes('missing_lang_vi'));
  assert.ok(checkExportedHtml(VALID_HTML, false).issues.includes('missing_favicon'));

  assert.deepEqual(checkProdConfigSafety('POSTGRES_PASSWORD=${POSTGRES_PASSWORD:?required}'), { ok: true, found: [] });
  assert.deepEqual(checkProdConfigSafety('DATABASE_URL=postgresql://rmap:rmap_dev_password@db/rmap'), { ok: false, found: ['rmap_dev_password'] });

  const gate = runDeployConfigsGate();
  assert.equal(gate.status, 'PASS', JSON.stringify(gate));
  assert.equal(gate.filesChecked, 5);
  const env = `DOMAIN=maps.example
CORS_ORIGIN=https://maps.example
WEB_BASE_URL=https://maps.example
GOOGLE_CALLBACK=https://maps.example/v1/auth/callback`;
  assert.deepEqual(checkProdEnvExample(env), []);
  const label = 'a'.repeat(63);
  const maxDomain = [label, label, label, 'b'.repeat(61)].join('.');
  for (const domain of ['a.b', 'r-map.example', maxDomain]) {
    assert.deepEqual(checkProdEnvExample(env.replaceAll('maps.example', domain)), []);
  }
  for (const domain of [
    'maps..example', 'a'.repeat(64) + '.example', '', '.example', 'maps.example.', 'maps',
    '-maps.example', 'maps-.example', 'a_b.example', maxDomain + 'b', 'https://maps.example',
  ]) {
    assert.deepEqual(checkProdEnvExample(env.replaceAll('maps.example', domain)), ['invalid_domain'], domain);
  }
  assert.ok(checkProdEnvExample('').includes('invalid_domain'));
  assert.deepEqual(checkProdEnvExample(env.replace('WEB_BASE_URL=https://', 'WEB_BASE_URL=http://')), ['origin_mismatch']);
  for (const bad of [env.replace('/callback', ''), env.replace('CALLBACK=https://', 'CALLBACK=https://api.')]) {
    assert.deepEqual(checkProdEnvExample(bad), ['invalid_google_callback']);
  }
  assert.equal(checkProdConfigSafety(env + '\nS3_SECRET_KEY=local-images-only').ok, false);

  const offline = summarizeGates([{ name: 'a', status: 'PASS' }, { name: 'b', status: 'SKIPPED' }]);
  assert.deepEqual([offline.verdict, offline.passed, offline.failed, offline.skipped], ['OFFLINE_ONLY', 1, 0, 1]);
  const blocked = summarizeGates([{ name: 'a', status: 'PASS' }, { name: 'b', status: 'FAIL' }, { name: 'c', status: 'SKIPPED' }]);
  assert.deepEqual([blocked.verdict, blocked.failed], ['BLOCKED', 1]);
  for (const body of ['', '{}', '{"places":[]}', '{"places":[null]}', '{"places":[{"id":"1","name":" "}]}']) {
    const gate = await runLiveCatalogProbe('http://localhost', async () => new Response(body));
    assert.equal(gate.status, 'FAIL', body);
  }
  const dead = await runLiveCatalogProbe('http://localhost', async () => { throw new Error('offline'); });
  assert.equal(summarizeGates([dead]).verdict, 'BLOCKED');
  const live = await runLiveCatalogProbe('http://localhost', async () =>
    Response.json({ places: [{ id: '1', name: 'Quán', area: 'Gò Vấp', address: 'a'.repeat(100000) }] }));
  assert.equal(live.goVapPlaces, 1);
  assert.equal(summarizeGates([live]).verdict, 'GO_LIVE_READY');
  console.log('golive-check tests passed');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
