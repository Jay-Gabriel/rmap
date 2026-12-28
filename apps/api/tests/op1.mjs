import {test} from 'node:test';
import assert from 'node:assert/strict';
import {database,preview,stage} from '../tools/op1.mjs';

test('Ocean Park preview is atomic, repeatable and private',async t=>{
  const db=await database();
  t.after(()=>db.close());
  const row={poi:'12345678901',name:'Bếp thử',branch:'S1',address:'S1, Gia Lâm',
    lat:20.995,lng:105.942,url:'https://www.tiktok.com/@tester/video/7500000000000000000',
    note:'Dữ liệu giả lập',decision:'preview-only'};
  for(const invalid of [[],[{...row,name:''}],[{...row,note:'a'.repeat(181)}],
    [{...row,decision:'published'}],[{...row,lat:21.009}],[{...row,url:'https://example.org'}]])
    await assert.rejects(stage(db,invalid));
  assert.deepEqual(await preview(db),{places:[],reviewers:[]});
  const other={...row,poi:'12345678902',address:'S2, Gia Lâm',lat:20.996};
  await assert.rejects(stage(db,[row,other]),/Video/);
  assert.deepEqual(await preview(db),{places:[],reviewers:[]});
  await stage(db,[row,row]);
  const first=await preview(db);
  await stage(db,[row]);
  await assert.rejects(stage(db,[{...row,poi:other.poi}]),/chi nhánh/);
  await assert.rejects(stage(db,[{...row,lng:105.943}]),/chi nhánh/);
  assert.deepEqual(await preview(db),first);
  assert.equal(first.places.length,1);
  assert.equal(first.places[0].videoCards.length,1);
  assert.equal(first.places[0].videoCards[0].reviewer_id,first.reviewers[0].id);
  assert.equal(first.places[0].mapsQuery,'20.995,105.942');
  for(const view of ['public_places_summary','live_clips'])
    assert.equal((await db.query('select * from '+view)).rows.length,0);
  assert.deepEqual((await db.query('select ST_X(location::geometry) x,ST_Y(location::geometry) y from places')).rows,
    [{x:row.lng,y:row.lat}]);
});
