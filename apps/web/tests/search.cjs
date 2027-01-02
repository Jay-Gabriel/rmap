const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

function loadTs(relPath) {
  const full = path.resolve(__dirname, '..', relPath);
  const { outputText } = ts.transpileModule(fs.readFileSync(full, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  });
  const mod = { exports: {} };
  new Function('require', 'module', 'exports', outputText)(
    (id) => (id.startsWith('.') ? loadTs(path.relative(path.resolve(__dirname, '..'), path.resolve(path.dirname(full), id + '.ts'))) : require(id)),
    mod,
    mod.exports,
  );
  return mod.exports;
}

const {
  findMeetingPointCandidates,
  haversineMeters,
  matchesPlaceQuery,
  parseCompoundQuery,
  rankPlacesByPoint,
} = loadTs('src/lib/placeSearch.ts');

const places = [
  { id: 'p1', name: 'Xiên Hoa Lầu', brandName: 'Xiên Hoa Lầu', branchLabel: '525 Quang Trung', shortStreet: '525 Quang Trung', address: '525 Quang Trung, Gò Vấp, TP.HCM', area: 'Gò Vấp', lat: 10.835, lng: 106.665, summaryText: 'Xiên nướng tối', reasonHint: '', mapsQuery: 'Xiên Hoa Lầu 525 Quang Trung', priceMinVnd: 25000, priceMaxVnd: 60000, openingHoursText: '17:00 - 23:00', verifiedAt: '29/12/2026', videoCards: [] },
  { id: 'p2', name: 'Cơm Tấm Bà Tám', brandName: 'Cơm Tấm Bà Tám', branchLabel: 'Quang Trung', shortStreet: '501 Quang Trung', address: '501 Quang Trung, Gò Vấp, TP.HCM', area: 'Gò Vấp', lat: 10.836, lng: 106.666, summaryText: 'Cơm tấm sườn bì chả', reasonHint: '', mapsQuery: 'Cơm Tấm Bà Tám', priceMinVnd: 35000, priceMaxVnd: 55000, openingHoursText: '06:00 - 21:00', verifiedAt: '29/12/2026', videoCards: [] },
  { id: 'p3', name: 'PAFE COFFEE & TEA', brandName: 'PAFE', branchLabel: 'Lê Văn Thọ', shortStreet: '399 Lê Văn Thọ', address: '399 Lê Văn Thọ, Gò Vấp, TP.HCM', area: 'Gò Vấp', lat: 10.842, lng: 106.658, summaryText: 'Matcha latte, trà sữa', reasonHint: '', mapsQuery: 'PAFE 399 Lê Văn Thọ', priceMinVnd: null, priceMaxVnd: null, openingHoursText: null, verifiedAt: '29/12/2026', videoCards: [] },
  { id: 'p4', name: 'Bánh Canh Cá Lóc Nam Trang Quán', brandName: 'Nam Trang', branchLabel: 'Gò Vấp', shortStreet: '100 Lê Văn Thọ', address: '100 Lê Văn Thọ, Gò Vấp', area: 'Gò Vấp', lat: 10.841, lng: 106.659, summaryText: 'Bánh canh cá lóc', reasonHint: '', mapsQuery: 'Nam Trang', priceMinVnd: 40000, priceMaxVnd: 55000, openingHoursText: '07:00 - 21:00', verifiedAt: '29/12/2026', videoCards: [] },
  { id: 'p5', name: 'Donut Bin. Gò Vấp', brandName: 'Donut Bin', branchLabel: 'Phạm Văn Chiêu', shortStreet: '447/13 Phạm Văn Chiêu', address: '447/13 Phạm Văn Chiêu, Gò Vấp', area: 'Gò Vấp', lat: 10.845, lng: 106.655, summaryText: 'Donut tuyết cacao', reasonHint: '', mapsQuery: 'Donut Bin', priceMinVnd: 15000, priceMaxVnd: 35000, openingHoursText: '14:00 - 22:00', verifiedAt: '29/12/2026', videoCards: [] },
];

const parsed = parseCompoundQuery('cơm tấm gần 525 Quang Trung, Gò Vấp, TP.HCM', places);
assert.equal(parsed.foodQuery, 'com tam');
assert.equal(parsed.inferredPoint?.label, '525 Quang Trung');

const rankSample = [
  { id: 'x1', lat: 10.8, lng: 106.7 },
  { id: 'x2', lat: 10.75, lng: 106.68 },
  { id: 'x3', lat: 10.84, lng: 106.67 },
  { id: 'x4', lat: 10.75, lng: 106.68 },
  { id: 'x5' },
  { id: 'x6', lat: Number.NaN, lng: 106.7 },
];
const rankPoint = { lat: 10.84, lng: 106.67 };
assert.deepEqual(
  rankPlacesByPoint(rankSample, rankPoint).map((p) => p.id),
  ['x3', 'x1', 'x2', 'x4', 'x5', 'x6'],
);
assert.deepEqual(
  rankPlacesByPoint(rankSample, null).map((p) => p.id),
  ['x1', 'x2', 'x3', 'x4', 'x5', 'x6'],
);
assert.deepEqual(
  rankPlacesByPoint(rankSample, { lat: Number.NaN, lng: 106.7 }).map((p) => p.id),
  ['x1', 'x2', 'x3', 'x4', 'x5', 'x6'],
);
assert.deepEqual(rankSample.map((p) => p.id), ['x1', 'x2', 'x3', 'x4', 'x5', 'x6']);
assert.deepEqual(places.filter((p) => matchesPlaceQuery(p, parsed.foodQuery)).map((p) => p.id), ['p2']);
assert.deepEqual(places.filter((p) => matchesPlaceQuery(p, 'pafe lê văn thọ')).map((p) => p.id), ['p3']);
assert.deepEqual(places.filter((p) => matchesPlaceQuery(p, 'bánh donut')).map((p) => p.id), ['p5']);
assert.deepEqual(places.filter((p) => matchesPlaceQuery(p, 'bánh căn')).map((p) => p.id), []);
assert.deepEqual(places.filter((p) => matchesPlaceQuery(p, 'bánh canh')).map((p) => p.id), ['p4']);
assert.equal(findMeetingPointCandidates('399 Lê Văn Thọ', places)[0]?.sourceId, 'p3');
assert.equal(findMeetingPointCandidates('   ', places).length, 0);
assert.equal(findMeetingPointCandidates('Emart', [])[0]?.label, 'Emart Phan Văn Trị');
const iuhParsed = parseCompoundQuery('cơm tấm gần IUH', []);
assert.equal(iuhParsed.foodQuery, 'com tam');
assert.match(iuhParsed.inferredPoint?.label || '', /IUH/);
const httParsed = parseCompoundQuery('trà sữa quanh Chợ Hạnh Thông Tây', []);
assert.equal(httParsed.foodQuery, 'tra sua');
assert.equal(httParsed.inferredPoint?.label, 'Chợ Hạnh Thông Tây');
assert.equal(findMeetingPointCandidates('Chợ Gò Vấp', [])[0]?.label, 'Chợ Gò Vấp');
assert.equal(matchesPlaceQuery(places[0], 'a'.repeat(220)), false);
assert.ok(haversineMeters(10.835, 106.665, 10.836, 106.666) > 100);
console.log('search.cjs ALL OK');
