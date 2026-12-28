import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {pgcrypto} from '@electric-sql/pglite/contrib/pgcrypto';
import {postgis} from '@electric-sql/pglite-postgis';
import {z} from 'zod';

const label = z.string().trim().min(1).max(180);
const entry = z.object({
  poi: z.string().regex(/^\d{10,22}$/), name: label, address: label, branch: label,
  lat: z.number().min(20.982).max(21.005), lng: z.number().min(105.934).max(105.963),
  url: z.string().regex(/^https:\/\/www\.tiktok\.com\/@[a-zA-Z0-9_.]{1,32}\/video\/\d{19}$/),
  note: label, decision: z.literal('preview-only')
}).strict();

// Stable local IDs keep bookmarks valid across preview restarts.
function id(key) {
  const hex=createHash('sha256').update('op1:'+key).digest('hex').slice(0,32);
  return hex.replace(/(.{8})(.{4}).(.{3}).(.{3})(.{12})/,'$1-$2-8$3-a$4-$5');
}

export async function database() {
  const db = new PGlite({extensions:{pgcrypto,postgis}});
  for(const name of ['01_schema','03_profiles','04_branch_links']){
    const path=new URL('../../../infra/postgres/'+name+'.sql',import.meta.url);
    await db.exec(readFileSync(path,'utf8'));
  }
  return db;
}

export async function stage(db,input) {
  const rows=z.array(entry).min(1).max(25).parse(input);
  return db.transaction(async tx=>{
    for(const p of rows){
      const [,slug,key]=p.url.match(/@([^/]+)\/video\/(\d+)/);
      const author=id('author:'+slug), place=id('poi:'+p.poi);
      const date=new Date(Number(BigInt(key)>>32n)*1000+7*3600000).toISOString().slice(0,10);
      const area='Ocean Park 1, Gia Lâm';
      await tx.query(`insert into reviewers(id,slug,name,tiktok_handle,area,status)
        values($1,$2,$2,$3,$4,'draft') on conflict(id) do nothing`,[author,slug,'@'+slug,area]);
      const source='tiktok:'+p.poi;
      const conflict=await tx.query(`select id from places where
        (id=$1 or lower(address)=lower($2) or (lat=$3 and lng=$4))
        and not (id=$1 and address=$2 and lat=$3 and lng=$4 and name=$5 and branch_label=$6
          and coord_source=$7 and status='draft')`,[place,p.address,p.lat,p.lng,p.name,p.branch,source]);
      if(conflict.rows.length) throw Error('Trùng hoặc thay đổi chi nhánh');
      await tx.query(`insert into places(id,name,brand_name,branch_label,search_text,category,area,
        raw_address,address,lat,lng,location,coord_source,maps_query,directions_enabled,status)
        values($1,$2,$2,$3,$2,'restaurant',$4,$5,$5,$6,$7,
        ST_SetSRID(ST_MakePoint($7,$6),4326)::geography,$8,$9,false,'draft') on conflict(id) do nothing`,
        [place,p.name,p.branch,area,p.address,p.lat,p.lng,source,p.lat+','+p.lng]);
      const existing=await tx.query('select * from video_cards where video_key=$1',[key]);
      if(existing.rows.some(v=>v.place_id!==place || v.tiktok_url!==p.url || v.note!==p.note))
        throw Error('Video đã có liên kết khác');
      await tx.query(`insert into video_cards(place_id,reviewer_id,video_key,tiktok_url,note,posted_at,status)
        values($1,$2,$3,$4,$5,$6,'draft') on conflict(place_id,video_key) do nothing`,
        [place,author,key,p.url,p.note,date]);
    }
  });
}

// Only called on a dedicated in-memory database. Public views stay empty.
export async function preview(db) {
  const reviewers=(await db.query(`select id,slug,name,tiktok_handle as handle,area as city,verified
    from reviewers where status='draft'`)).rows.map(r=>({...r,collections:[],legacyLinks:[]}));
  const cards=(await db.query(`select v.id,place_id,reviewer_id,video_key,note,tiktok_url as "tiktokUrl",
    to_char(posted_at,'YYYY-MM-DD') as "postedAt",slug as "reviewerSlug",
    r.name as "reviewerName",tiktok_handle as "reviewerHandle"
    from video_cards v join reviewers r on r.id=v.reviewer_id
    where v.status='draft' and r.status='draft' order by posted_at desc`)).rows;
  const places=(await db.query(`select id,name,branch_label as "branchLabel",category,area,address,
    lat,lng,maps_query as "mapsQuery" from places where status='draft' order by name`)).rows.map(p=>({
    ...p,brandName:p.name,shortStreet:p.address.split(',')[0],foodCategory:'food',distanceMeters:null,
    directionsEnabled:true,openingHoursText:null,isOpenNow:null,priceMinVnd:null,priceMaxVnd:null,priceUnit:null,
    summaryText:'Bản thử nội bộ · Ghim từ TikTok, chưa xác minh tại cửa.',purposeTags:[],
    amenities:{carParking:'unknown',airConditioning:'unknown',kidsPlayArea:'unknown',petFriendly:'unknown'},
    shopeefoodUrl:null,coverImageUrl:'',verifiedAt:'chưa xác minh',reasonHint:'',
    videoCards:cards.filter(v=>v.place_id===p.id)
  }));
  return {places,reviewers};
}
