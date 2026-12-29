const assert = require('node:assert/strict');
const path = require('node:path');

function makePlace(overrides) {
  return {
    id: overrides.id || 'p1',
    name: overrides.name || 'Quán Test',
    priceMinVnd: overrides.priceMinVnd ?? null,
    priceMaxVnd: overrides.priceMaxVnd ?? null,
    isOpenNow: overrides.isOpenNow ?? null,
    amenities: {
      carParking: 'unknown',
      airConditioning: overrides.ac || 'unknown',
      kidsPlayArea: 'unknown',
      petFriendly: 'unknown',
    },
  };
}

async function run() {
  const mod = await import(path.resolve(__dirname, '..', 'src', 'lib', 'placeFilter.ts'));

  const sample = [
    makePlace({ id: 'cheap-open-ac', priceMinVnd: 45000, isOpenNow: true, ac: 'yes' }),
    makePlace({ id: 'mid-open-ac', priceMinVnd: 85000, isOpenNow: true, ac: 'yes' }),
    makePlace({ id: 'no-price-open', priceMinVnd: null, isOpenNow: true, ac: 'yes' }),
    makePlace({ id: 'zero-price', priceMinVnd: 0, isOpenNow: true, ac: 'yes' }),
    makePlace({ id: 'cheap-closed', priceMinVnd: 35000, isOpenNow: false, ac: 'yes' }),
    makePlace({ id: 'cheap-unknown-hours', priceMinVnd: 40000, isOpenNow: null, ac: 'unknown' }),
    makePlace({ id: 'no-price-no-ac', priceMinVnd: null, isOpenNow: true, ac: 'no' }),
  ];

  // 1. No active condition filter -> all places in matched, zero unverified
  const all = mod.partitionPlacesByCondition(sample, { priceFilter: 'all', onlyOpen: false, onlyAc: false });
  assert.equal(all.matched.length, sample.length);
  assert.equal(all.unverified.length, 0);

  // 2. Budget under 60k -> rejects 85k, separates null/0 prices into unverified
  const u60 = mod.partitionPlacesByCondition(sample, { priceFilter: 'under60', onlyOpen: false, onlyAc: false });
  assert.deepEqual(u60.matched.map((p) => p.id), ['cheap-open-ac', 'cheap-closed', 'cheap-unknown-hours']);
  assert.deepEqual(u60.unverified.map((u) => u.place.id), ['no-price-open', 'zero-price', 'no-price-no-ac']);
  assert.equal(mod.describeUnverifiedReason(u60.unverified), 'chưa rõ giá');

  // 3. Budget under 100k + onlyOpen + onlyAc -> rejects closed & no-ac even if price is missing!
  const combo = mod.partitionPlacesByCondition(sample, { priceFilter: 'under100', onlyOpen: true, onlyAc: true });
  assert.deepEqual(combo.matched.map((p) => p.id), ['cheap-open-ac', 'mid-open-ac']);
  assert.deepEqual(combo.unverified.map((u) => u.place.id), ['no-price-open', 'zero-price', 'cheap-unknown-hours']);
  assert.deepEqual(combo.unverified[2].missing, ['chưa rõ giờ', 'chưa rõ điều hòa']);
  assert.equal(mod.describeUnverifiedReason(combo.unverified), 'chưa rõ giá, chưa rõ giờ hoặc chưa rõ điều hòa');

  // 4. Empty input & empty unverified summary
  const empty = mod.partitionPlacesByCondition([], { priceFilter: 'under60', onlyOpen: true, onlyAc: false });
  assert.deepEqual(empty, { matched: [], unverified: [] });
  assert.equal(mod.describeUnverifiedReason([]), 'chưa đủ thông tin');

  console.log('placeFilter.cjs ALL OK');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
