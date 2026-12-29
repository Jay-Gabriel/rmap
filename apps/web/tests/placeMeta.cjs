const assert = require('node:assert/strict');
const path = require('node:path');

async function run() {
  const mod = await import(path.resolve(__dirname, '..', 'src', 'lib', 'placeMeta.ts'));

  // 1. Compact & full price formatting (range, single price, missing, inverted, unit)
  assert.deepEqual(
    mod.formatPlacePriceCompact({ priceMinVnd: 35000, priceMaxVnd: 200000, priceUnit: 'drink' }),
    { text: '35–200k / đồ uống', known: true },
  );
  assert.deepEqual(
    mod.formatPlacePriceCompact({ priceMinVnd: 43000, priceMaxVnd: 43000, priceUnit: 'dish' }),
    { text: '43k / món', known: true },
  );
  assert.deepEqual(
    mod.formatPlacePriceCompact({ priceMinVnd: 50000, priceMaxVnd: 30000, priceUnit: 'person' }),
    { text: '50k / người', known: true },
  );
  assert.deepEqual(
    mod.formatPlacePriceCompact({ priceMinVnd: null, priceMaxVnd: null, priceUnit: null }),
    { text: 'Chưa rõ giá', known: false },
  );
  assert.deepEqual(
    mod.formatPlacePriceCompact({ priceMinVnd: 0, priceMaxVnd: 0, priceUnit: 'dish' }),
    { text: 'Chưa rõ giá', known: false },
  );
  assert.deepEqual(
    mod.formatPlacePriceCompact({ priceMinVnd: 400, priceMaxVnd: 400, priceUnit: 'dish' }),
    { text: '400đ / món', known: true },
  );
  assert.deepEqual(
    mod.getPlaceHoursBadge({ openingHoursText: 'Đang mở', isOpenNow: true }),
    { shortLabel: 'Đang mở', detailLabel: 'Đang mở', tone: 'open' },
  );
  assert.deepEqual(
    mod.formatPlacePriceFull({ priceMinVnd: 43000, priceMaxVnd: 43000, priceUnit: 'dish' }),
    { text: '43.000đ / món', known: true },
  );
  assert.deepEqual(
    mod.formatPlacePriceFull({ priceMinVnd: 28000, priceMaxVnd: 40000, priceUnit: 'dish' }),
    { text: '28.000đ – 40.000đ / món', known: true },
  );

  // 2. Hours status badges
  assert.deepEqual(
    mod.getPlaceHoursBadge({ openingHoursText: '09:00 – 23:00', isOpenNow: true }),
    { shortLabel: 'Đang mở', detailLabel: 'Đang mở · 09:00 – 23:00', tone: 'open' },
  );
  assert.deepEqual(
    mod.getPlaceHoursBadge({ openingHoursText: '09:00 – 22:00', isOpenNow: false }),
    { shortLabel: 'Đã đóng', detailLabel: 'Đã đóng · 09:00 – 22:00', tone: 'closed' },
  );
  assert.deepEqual(
    mod.getPlaceHoursBadge({ openingHoursText: 'Tạm đóng', isOpenNow: false }),
    { shortLabel: 'Tạm đóng', detailLabel: 'Tạm đóng', tone: 'closed' },
  );
  assert.deepEqual(
    mod.getPlaceHoursBadge({ openingHoursText: null, isOpenNow: null }),
    { shortLabel: 'Chưa rõ giờ', detailLabel: 'Chưa rõ giờ mở cửa', tone: 'unknown' },
  );

  // 3. Safe menu/photos link resolution (rejects javascript:/http:)
  assert.deepEqual(
    mod.getPlaceMenuAction({
      menuUrl: 'https://example.com/menu',
      googlePhotosUrl: 'https://www.google.com/maps/place/?q=place_id:abc',
      mapsQuery: 'Quan A',
    }),
    { url: 'https://example.com/menu', label: 'Xem thực đơn', hasVerifiedSource: true },
  );
  assert.deepEqual(
    mod.getPlaceMenuAction({
      menuUrl: 'javascript:alert(1)',
      googlePhotosUrl: 'https://www.google.com/maps/place/?q=place_id:abc',
      mapsQuery: 'Quan A',
    }),
    { url: 'https://www.google.com/maps/place/?q=place_id:abc', label: 'Ảnh & menu Maps', hasVerifiedSource: true },
  );
  assert.equal(
    mod.getPlaceMenuAction({ menuUrl: null, googlePhotosUrl: 'http://insecure.local', mapsQuery: 'Bún Bò' }).hasVerifiedSource,
    false,
  );

  // 4. Context-aware price source note
  assert.match(
    mod.getPriceSourceNote({ priceMinVnd: 35000, verifiedAt: '29/12/2026', menuUrl: null, googlePhotosUrl: null }),
    /Đối chiếu 29\/12\/2026 · Giá thực tế có thể thay đổi/,
  );
  assert.match(
    mod.getPriceSourceNote({ priceMinVnd: null, verifiedAt: '29/12/2026', menuUrl: null, googlePhotosUrl: 'https://www.google.com/maps/place/?q=place_id:x' }),
    /Chưa có bảng giá — xem ảnh thực đơn trên Google Maps/,
  );
  assert.equal(
    mod.getPriceSourceNote({ priceMinVnd: null, verifiedAt: 'chưa xác minh', menuUrl: null, googlePhotosUrl: null }),
    'Chưa có bảng giá xác minh.',
  );

  console.log('placeMeta.cjs ALL OK');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
