const assert = require('node:assert/strict');
const { execFile, execFileSync } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { promisify } = require('node:util');

const execFileAsync = promisify(execFile);
const SCRIPT = path.resolve(__dirname, '..', 'serpapi-enrich.mjs');

async function run() {
  const mod = await import(SCRIPT);

  // 1. Pure helpers unit tests
  assert.equal(mod.parseOperatingStatus({ open_state: 'Permanently closed' }), 'permanently_closed');
  assert.equal(mod.parseOperatingStatus({ open_state: 'Đã đóng cửa vĩnh viễn' }), 'permanently_closed');
  assert.equal(mod.parseOperatingStatus({ open_state: 'Tạm đóng cửa' }), 'temporarily_closed');
  assert.equal(mod.parseOperatingStatus({ open_state: 'Mở cửa · Đóng lúc 22:00' }), 'open');

  const hrs = mod.parseOperatingHours({ monday: '7:00 AM–10:30 PM', tuesday: 'Closed', sunday: 'Open 24 hours' });
  assert.deepEqual(hrs.weekly.mon, [['07:00', '22:30']]);
  assert.deepEqual(hrs.weekly.tue, []);
  assert.deepEqual(hrs.weekly.sun, [['00:00', '23:59']]);

  assert.deepEqual(mod.parsePriceText('₫100,000–200,000'), { priceMinVnd: 100000, priceMaxVnd: 200000 });
  assert.deepEqual(mod.parsePriceText('$$'), { priceMinVnd: null, priceMaxVnd: null });
  assert.deepEqual(mod.parseMenuText('Topping 5k\nTrà sữa 28k\nTokbokki 40k'), { priceMinVnd: 28000, priceMaxVnd: 40000 });
  assert.equal(mod.pickBestMatch({ name: 'Quán Phở Ngon Đường 59', lat: 10.84, lng: 106.66 }, { place_results: { title: 'Thiên Vương - Gà Mẹt • Lẩu Ngon', gps_coordinates: { latitude: 10.84, longitude: 106.66 } } }), null);
  assert.equal(mod.nameMatches('Quán Phở A', 'Quán Phở B'), false);
  assert.equal(mod.pickBestMatch({ name: 'Tiệm Tobokki - Food & Tea HOA MÙA HÈ', lat: 10.83, lng: 106.68 }, { place_results: { title: 'Tiệm HOA MÙA HÈ', gps_coordinates: { latitude: 10.83, longitude: 106.68 } } })?.title, 'Tiệm HOA MÙA HÈ');

  const sql = mod.buildPlaceUpdateSql({
    placeId: "p'1", operatingStatus: 'open', priceMinVnd: 35000, priceMaxVnd: null,
    priceUnit: 'dish', googlePlaceId: "ChIJ'123",
  });
  assert.match(sql, /price_min_vnd = 35000, price_max_vnd = 35000/);
  assert.match(sql, /ChIJ''123/);
  assert.doesNotMatch(sql, /featured_dishes/);
  assert.doesNotMatch(mod.buildPlaceUpdateSql({ placeId: 'p2', operatingStatus: 'open', priceMinVnd: null, priceMaxVnd: null }), /price_min_vnd/);

  // 2. Real end-to-end test with mock catalog + mock SerpApi + real tesseract PNG OCR
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rmap-serp-test-'));
  const menuPng = path.join(tmpDir, 'menu.png');
  execFileSync('python3', ['-c', `
import gi; gi.require_version('Pango','1.0'); gi.require_version('PangoCairo','1.0')
import cairo; from gi.repository import Pango, PangoCairo
s = cairo.ImageSurface(cairo.FORMAT_ARGB32, 850, 320)
c = cairo.Context(s); c.set_source_rgb(1,1,1); c.paint(); c.set_source_rgb(0,0,0)
l = PangoCairo.create_layout(c); l.set_font_description(Pango.FontDescription('DejaVu Sans 24'))
l.set_text("MENU 2026\\nHotline: 0909 111 222\\nCơm tấm sườn bì chả 45.000đ\\nNước sâm 15.000đ", -1)
c.move_to(25,25); PangoCairo.show_layout(c,l); s.write_to_png(${JSON.stringify(menuPng)})
`]);

  const places = [
    { id: '11111111-1111-4111-8111-111111111111', name: 'Cơm Tấm A', address: '501 Quang Trung, Gò Vấp', area: 'Gò Vấp', category: 'restaurant', lat: 10.835, lng: 106.665, priceMinVnd: null },
    { id: '22222222-2222-4222-8222-222222222222', name: 'Quán Đã Đóng', address: '123 Lê Văn Thọ, Gò Vấp', area: 'Gò Vấp', category: 'cafe', lat: 10.84, lng: 106.66, priceMinVnd: null },
  ];

  let serpHits = 0;
  let base = '';
  const srv = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://127.0.0.1');
    if (u.pathname === '/v1/catalog') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ places })); }
    if (u.pathname === '/menu.png') { res.writeHead(200, { 'Content-Type': 'image/png' }); return fs.createReadStream(menuPng).pipe(res); }
    if (u.pathname === '/search.json') {
      serpHits += 1;
      if (u.searchParams.get('api_key') === 'bad') { res.writeHead(401, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ error: 'Invalid API key' })); }
      const engine = u.searchParams.get('engine');
      res.writeHead(200, { 'Content-Type': 'application/json' });
      if (engine === 'google_maps') {
        const q = u.searchParams.get('q') || '';
        const body = q.includes('Cơm Tấm A')
          ? { place_results: { title: 'Cơm Tấm A', data_id: 'data_a', place_id: 'pid_a', rating: 4.5, reviews: 120, open_state: 'Mở cửa', operating_hours: { monday: '07:00–21:00' }, gps_coordinates: { latitude: 10.835, longitude: 106.665 } } }
          : { place_results: { title: 'Quán Đã Đóng', data_id: 'data_b', place_id: 'pid_b', rating: 3.9, reviews: 10, open_state: 'Permanently closed' } };
        return res.end(JSON.stringify(body));
      }
      if (engine === 'google_maps_photos') return res.end(JSON.stringify({ photos: [{ image: `${base}/menu.png` }] }));
    }
    res.writeHead(404); res.end();
  });

  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${srv.address().port}`;
  const cacheFile = path.join(tmpDir, 'cache.json');
  const sqlFile = path.join(tmpDir, 'out.sql');

  try {
    // Run 1: fetches from mock SerpApi + OCRs real menu.png
    const { stdout } = await execFileAsync('node', [
      SCRIPT, '--api', `${base}/v1`, '--serp-base', `${base}/search.json`, '--area', 'Gò Vấp',
      '--limit', '2', '--max-menu-calls', '2', '--cache', cacheFile, '--sql-out', sqlFile,
    ], { env: { ...process.env, SERPAPI_API_KEY: 'test_key' }, encoding: 'utf8' });
    const out = JSON.parse(stdout);
    assert.equal(out.processed, 2);
    assert.equal(out.withPrice, 1);
    assert.equal(out.closedDetected, 1);
    assert.equal(out.withRating, 2);
    assert.equal(out.results[0].priceMinVnd, 15000);
    assert.equal(out.results[0].priceMaxVnd, 45000);
    assert.equal(out.results[0].priceSource, 'google_maps_menu_ocr');
    assert.equal(out.results[1].operatingStatus, 'permanently_closed');
    assert.match(fs.readFileSync(sqlFile, 'utf8'), /permanently_closed/);

    // Run 2 (cache hit): zero extra SerpApi calls!
    const hitsBefore = serpHits;
    const r2 = JSON.parse((await execFileAsync('node', [
      SCRIPT, '--api', `${base}/v1`, '--serp-base', `${base}/search.json`, '--area', 'Gò Vấp',
      '--limit', '2', '--cache', cacheFile,
    ], { env: { ...process.env, SERPAPI_API_KEY: 'test_key' }, encoding: 'utf8' })).stdout);
    assert.equal(serpHits, hitsBefore);
    assert.equal(r2.serpCalls, 0);

    // Bad cases: missing key -> exit 1; invalid key -> recorded in errors without crash
    await assert.rejects(execFileAsync('node', [SCRIPT, '--api', `${base}/v1`], { env: { ...process.env, SERPAPI_API_KEY: '' } }));
    const bad = JSON.parse((await execFileAsync('node', [
      SCRIPT, '--api', `${base}/v1`, '--serp-base', `${base}/search.json`, '--limit', '1',
    ], { env: { ...process.env, SERPAPI_API_KEY: 'bad' }, encoding: 'utf8' })).stdout);
    assert.equal(bad.errors, 1);
    const capped = JSON.parse((await execFileAsync('node', [
      SCRIPT, '--api', `${base}/v1`, '--serp-base', `${base}/search.json`, '--limit', '2', '--max-calls', '1',
    ], { env: { ...process.env, SERPAPI_API_KEY: 'test_key' }, encoding: 'utf8' })).stdout);
    assert.equal(capped.serpCalls, 1);

    console.log('serpapi-enrich.test.cjs ALL OK');
  } finally {
    srv.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

run().catch((err) => { console.error(err); process.exit(1); });
