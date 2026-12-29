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
  const { checkExportedHtml, checkProdConfigSafety, summarizeGates } = await import('../golive-check.mjs');

  assert.deepEqual(checkExportedHtml(VALID_HTML, true), { ok: true, issues: [] });
  assert.ok(checkExportedHtml(VALID_HTML.replace('og:title', 'og:none'), true).issues.includes('missing_og_title'));
  const withPh = checkExportedHtml(VALID_HTML.replace('lang="vi"', 'lang="%LANG_ISO_CODE%"'), true);
  assert.ok(!withPh.ok && withPh.issues.includes('unresolved_lang_placeholder') && withPh.issues.includes('missing_lang_vi'));
  assert.ok(checkExportedHtml(VALID_HTML, false).issues.includes('missing_favicon'));

  assert.deepEqual(checkProdConfigSafety('POSTGRES_PASSWORD=${POSTGRES_PASSWORD:?required}'), { ok: true, found: [] });
  assert.deepEqual(checkProdConfigSafety('DATABASE_URL=postgresql://rmap:rmap_dev_password@db/rmap'), { ok: false, found: ['rmap_dev_password'] });

  const ready = summarizeGates([{ name: 'a', status: 'PASS' }, { name: 'b', status: 'SKIPPED' }]);
  assert.deepEqual([ready.verdict, ready.passed, ready.failed, ready.skipped], ['GO_LIVE_READY', 1, 0, 1]);
  const blocked = summarizeGates([{ name: 'a', status: 'PASS' }, { name: 'b', status: 'FAIL' }, { name: 'c', status: 'SKIPPED' }]);
  assert.deepEqual([blocked.verdict, blocked.failed], ['BLOCKED', 1]);
  console.log('golive-check tests passed');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
