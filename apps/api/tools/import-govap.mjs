import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {Client} from 'pg';
import {z} from 'zod';

const text = z.string().trim().min(1).max(400);
const price = z.int().positive().max(2147483647);
const clip = z.object({
  id:z.uuid(), place_id:z.uuid(), video_key:z.string().regex(/^\d{18,20}$/),
  reviewer_id:z.uuid(), reviewerSlug:z.string().regex(/^[\w.]{1,80}$/),
  reviewerHandle:text, reviewerName:text, tiktokUrl:text,
  postedAt:z.iso.date(), note:text.nullable()
});
const place = z.object({
  id:z.uuid(), name:text, brandName:text, branchLabel:text, address:text, shortStreet:text,
  area:z.literal('Gò Vấp'), category:z.enum(['restaurant','cafe','fast_food']),
  lat:z.number().min(10).max(11), lng:z.number().min(106).max(107),
  priceMinVnd:price.nullable(), priceMaxVnd:price.nullable(),
  priceUnit:z.enum(['drink','dish','person']).nullable(), videoCards:z.array(clip).min(1)
});
const link = z.url({protocol:/^https$/});
const source = z.strictObject({
  street:text, scope:z.enum(['brand','online','branch']), checked:z.iso.date(),
  menu:link, contact:link.optional(), note:text.optional(), hoursNote:text.optional(),
  itemsVnd:z.record(text,price)
});
function read(path) {
  return JSON.parse(readFileSync(new URL(path,import.meta.url),'utf8'));
}

export function prepare(catalog=read('../../web/govap-pages/v1/catalog'), sources=read('./govap-sources.json')) {
  const places=z.array(place).length(108).parse(catalog.places.filter(p=>p.area==='Gò Vấp'));
  const evidence=z.record(z.uuid(),source).parse(sources);
  for(const [id,s] of Object.entries(evidence)) {
    assert.equal(places.find(p=>p.id===id)?.shortStreet,s.street);
    if(s.hoursNote) assert.ok(s.scope==='branch' && s.contact);
    assert.ok(Object.keys(s.itemsVnd).length);
  }
  const authors=new Map();
  const keys=new Set();
  for(const p of places) {
    for(const c of p.videoCards) {
      assert.equal(c.place_id,p.id);
      assert.equal(c.reviewerHandle,'@'+c.reviewerSlug);
      assert.equal(c.tiktokUrl,'https://www.tiktok.com/'+c.reviewerHandle+'/video/'+c.video_key);
      assert.ok(!keys.has(c.video_key));
      keys.add(c.video_key);
      const author=[c.reviewer_id,c.reviewerSlug,c.reviewerName,c.reviewerHandle];
      if(authors.has(c.reviewer_id)) assert.deepEqual(authors.get(c.reviewer_id),author);
      authors.set(c.reviewer_id,author);
    }
  }
  assert.equal(keys.size,183);
  assert.equal(authors.size,63);
  return {places,evidence,authors};
}

export function localTarget(value) {
  const url=new URL(value);
  assert.ok(['postgresql:','postgres:'].includes(url.protocol) && !url.search && !url.hash);
  assert.ok(['127.0.0.1','localhost'].includes(url.hostname));
  assert.match(url.pathname,/^\/rmap_govap(_\d+)?_test$/);
  return url.href;
}

async function insertPlace(db,p,ref) {
  await db.query(`insert into places
    (id,name,brand_name,branch_label,search_text,category,area,raw_address,address,
     lat,lng,location,coord_source,maps_query,directions_enabled,status)
    values ($1,$2,$3,$4,$5,$6,$7,$8,$8,$9,$10,ST_SetSRID(ST_MakePoint($10,$9),4326)::geography,
            'govap-pages',$11,false,'draft')`,
    [p.id,p.name,p.brandName,p.branchLabel,p.name+' '+p.address,p.category,p.area,p.address,
     p.lat,p.lng,p.lat+','+p.lng]);
  const {priceMinVnd,priceMaxVnd,priceUnit}=p;
  const hint=priceMinVnd ? {priceMinVnd,priceMaxVnd,priceUnit} : null;
  await db.query('insert into govap_draft_sources(place_id,catalog_price,reference) values ($1,$2,$3)',
    [p.id,hint,ref??null]);
  for(const c of p.videoCards) {
    await db.query(`insert into video_cards
      (id,place_id,reviewer_id,video_key,tiktok_url,note,posted_at,verified_by_author,status)
      values ($1,$2,$3,$4,$5,$6,$7,false,'draft')`,
      [c.id,p.id,c.reviewer_id,c.video_key,c.tiktokUrl,c.note,c.postedAt]);
  }
}

async function run() {
  assert.equal(process.argv.length,2);
  const {places,evidence,authors}=prepare();
  const db=new Client({connectionString:localTarget(process.env.TEST_DATABASE_URL),connectionTimeoutMillis:4000});
  await db.connect();
  try {
    await db.query('BEGIN');
    await db.query("SET LOCAL lock_timeout='5s'");
    await db.query('LOCK TABLE places,reviewers,video_cards IN SHARE ROW EXCLUSIVE MODE');
    await db.query(`create table if not exists govap_draft_sources(
      place_id uuid primary key references places(id) on delete cascade,
      catalog_price jsonb, reference jsonb)`);
    const {rows:[counts]}=await db.query(`select (select count(*) from places)::int p,
      (select count(*) from reviewers)::int r,(select count(*) from video_cards)::int v,
      (select count(*) from govap_draft_sources where place_id=any($1::uuid[]))::int imported`,
      [places.map(p=>p.id)]);
    if(counts.imported===108 && counts.p===108 && counts.r===63 && counts.v===183) {
      await db.query('ROLLBACK');
      return 'Existing batch retained. No updates.';
    }
    assert.deepEqual(counts,{p:0,r:0,v:0,imported:0},'Use an empty test database');
    for(const author of authors.values()) {
      await db.query(`insert into reviewers(id,slug,name,tiktok_handle,area,status)
        values ($1,$2,$3,$4,'TP. Hồ Chí Minh','draft')`,author);
    }
    for(const p of places) await insertPlace(db,p,evidence[p.id]);
    await db.query('COMMIT');
    return 'Imported 108 draft places, 183 draft clips and 63 draft reviewers.';
  } catch(error) {
    await db.query('ROLLBACK');
    throw error;
  } finally {
    await db.end();
  }
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  run().then(console.log).catch(error=>{
    console.error('Import failed. Check local test database and catalog.',error.code??error.name);
    process.exitCode=1;
  });
}
