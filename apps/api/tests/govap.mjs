import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {Client} from 'pg';
import {prepare,localTarget} from '../tools/import-govap.mjs';

test('reject empty, oversized, mismatched or redirected inputs',()=>{
  for(const url of ['', 'postgres://example.org/rmap_govap_test','postgres://localhost/rmap_blank',
    'postgres://localhost/rmap_govap_test?host=example.org']) assert.throws(()=>localTarget(url));
  const catalog=JSON.parse(readFileSync('../web/govap-pages/v1/catalog','utf8'));
  assert.throws(()=>prepare({places:[]}));
  const p=catalog.places.find(x=>x.area==='Gò Vấp');
  const c=p.videoCards[0];
  for(const [obj,key,value] of [[p,'name',' '],[p,'address','a'.repeat(401)],
    [c,'place_id',c.id],[c,'tiktokUrl','https://example.org']]) {
    const old=obj[key];
    obj[key]=value;
    assert.throws(()=>prepare(catalog));
    obj[key]=old;
  }
  assert.equal(prepare(catalog).places.length,108);
});

test('real CLI on isolated PostGIS, rollback and replay',async()=>{
  const base=new URL(process.env.TEST_DATABASE_URL);
  assert.ok(['localhost','127.0.0.1'].includes(base.hostname) && !base.search && base.pathname.endsWith('_test'));
  const admin=new Client({connectionString:base.href});
  await admin.connect();
  const name='rmap_govap_'+Date.now()+'_test';
  await admin.query('create database '+name);
  base.pathname='/'+name;
  const db=new Client({connectionString:base.href});
  function run(expected=0) {
    const result=spawnSync(process.execPath,['tools/import-govap.mjs'],{
      env:{...process.env,TEST_DATABASE_URL:base.href},encoding:'utf8',timeout:20000
    });
    assert.equal(result.status,expected,result.stderr);
    return result.stdout;
  }
  async function count(table,condition='true') {
    return (await db.query('select count(*)::int n from '+table+' where '+condition)).rows[0].n;
  }
  try {
    await db.connect();
    for(const file of ['01_schema','03_profiles','04_branch_links']) {
      await db.query(readFileSync('../../infra/postgres/'+file+'.sql','utf8'));
    }
    await db.query('alter table video_cards add constraint interrupt check(false)');
    run(1);
    for(const table of ['places','reviewers','video_cards']) assert.equal(await count(table),0);
    await db.query('alter table video_cards drop constraint interrupt');
    assert.match(run(),/Imported 108/);
    assert.equal(await count('places',`status='draft' and verified_at is null and verified_by is null
      and not directions_enabled and menu_url is null and opening_hours_json is null and price_min_vnd is null
      and ST_X(location::geometry)=lng and ST_Y(location::geometry)=lat`),108);
    assert.equal(await count('video_cards',"status='draft' and not verified_by_author"),183);
    assert.equal(await count('reviewers',"status='draft' and not verified"),63);
    assert.equal(await count('govap_draft_sources','catalog_price is not null'),11);
    assert.equal(await count('govap_draft_sources','reference is not null'),3);
    assert.equal(await count('govap_draft_sources',"reference->>'scope'='branch' and reference ? 'hoursNote'"),1);
    await db.query("update places set name='edited' where id=(select id from places limit 1)");
    assert.match(run(),/retained/);
    assert.equal(await count('places',"name='edited'"),1);
    assert.equal(await count('public_places_summary'),0);
    assert.equal(await count('live_clips'),0);
    await db.query('delete from video_cards where id=(select id from video_cards limit 1)');
    run(1);
    assert.equal(await count('video_cards'),182);
  } finally {
    await db.end();
    await admin.query('drop database '+name);
    await admin.end();
  }
});
