import {menuLink,photoLink} from './branchLinks.js';
import {Router} from 'express';
import {randomUUID} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {z} from 'zod';
import type {PoolClient} from 'pg';
import {admin,guard} from './auth.js';
import {invalidateCatalogCache} from './catalog.js';
import {check,transaction,uuid} from './common.js';
import {pgPool} from './db/postgres.js';

const kind=z.enum(['reviewer','place','video','collection']);
type Kind=z.infer<typeof kind>;
type Change={kind:Kind;scope:string;target:string;actor:string;operation:string;body:Record<string,any>};
const title=z.string().trim().min(1).max(120);
const note=z.string().trim().max(1200);
const image=uuid.nullish();
const tri=z.enum(['yes','no','unknown']);
const price=z.number().int().min(0).max(1000000000).nullable();
const hours=z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const schemas={
  reviewer:z.object({name:title,tiktok_handle:z.string().regex(/^@[\w.]{1,32}$/),area:title,bio:note.nullish(),
    avatar:image,cover:image,featured:uuid.nullish()}),
  collection:z.object({title,description:note.nullish(),cover:image,placeIds:z.array(uuid).max(300),hidden:z.boolean()}),
  video:z.object({place_id:uuid,tiktok_url:z.string().max(400).regex(/^https:\/\/(www\.)?tiktok\.com\/@[\w.]+\/video\/\d{1,24}(\?[^#]*)?$/),note:note.nullish()}),
  place:z.object({brand_name:title,branch_label:title,category:z.enum(['restaurant','cafe','fast_food']),
    address:z.string().trim().min(5).max(350),area:title,lat:z.number().min(-90).max(90),lng:z.number().min(-180).max(180),
    operating_status:z.enum(['open','temporarily_closed','permanently_closed']),
    price_min_vnd:price,price_max_vnd:price,price_unit:z.enum(['dish','drink','person']).nullable(),
    opening_hours_json:z.object({tz:z.literal('Asia/Ho_Chi_Minh'),weekly:z.record(z.string().regex(/^(mon|tue|wed|thu|fri|sat|sun)$/),z.array(z.tuple([hours,hours])).max(5))}).nullish(),
    amenities_json:z.object({car_parking:tri,air_conditioning:tri,kids_play_area:tri,pet_friendly:tri}),
    summary_text:note.nullish(),cover:image,purpose_tags:z.array(title).max(12),
    menu_url:menuLink,google_photos_url:photoLink,
    shopeefood_url:z.string().max(500).regex(/^https:\/\/(www\.)?shopeefood\.vn\/[^\s]+$/).nullish()
  }).refine(p=>p.price_min_vnd==null || p.price_max_vnd==null || p.price_min_vnd<=p.price_max_vnd)
};
const selects={
  reviewer:'select id,name,tiktok_handle,area,bio,avatar,cover,featured,slug from reviewers',
  collection:`select id,reviewer_id,title,description,cover,status='hidden' hidden,removed,
    array(select place_id from collection_places where collection_id=collections.id order by position) as "placeIds" from collections`,
  video:"select id,reviewer_id,place_id,tiktok_url,note,posted_at::text,status from video_cards",
  place:`select id,brand_name,branch_label,category,address,area,lat,lng,operating_status,price_min_vnd,price_max_vnd,
    price_unit,opening_hours_json,amenities_json,summary_text,cover,purpose_tags,shopeefood_url,menu_url,google_photos_url,status from places`
};
async function authorize(db:PoolClient,c:Change){
  const {kind,scope,target,actor}=c;
  check((await db.query('select 1 from grants where actor=$1 and kind=$2 and target=$3 for share',
    [actor,kind==='place'?'place':'reviewer',scope])).rowCount,'Không có quyền với hồ sơ này',403);
  const current=(await db.query(selects[kind]+' where id=$1 for update',[target])).rows[0]??null;
  if(current){
    check((current.reviewer_id??current.id)===scope,'Sai chủ sở hữu',403);
    check(!current.removed && current.status!=='hidden','Đã gỡ',409);
  } else check(kind!=='reviewer' && c.operation!=='remove','Hồ sơ không tồn tại',404);
  check(kind!=='reviewer'||c.operation==='save');
  return current;
}
async function validate(db:PoolClient,c:Change){
  if(c.operation==='remove') return {};
  const b:Record<string,any>=schemas[c.kind].parse(c.body);
  for(const id of [b.avatar,b.cover].filter(Boolean)){
    check((await db.query('select 1 from assets where id=$1 and (actor=$2 or published)',[id,c.actor])).rowCount,'Ảnh không hợp lệ');
  }
  if(c.kind==='video'){
    b.tiktok_url=b.tiktok_url.split('?')[0].replace('https://tiktok.com/','https://www.tiktok.com/');
    b.video_key=b.tiktok_url.split('/video/')[1];
    check((await db.query("select 1 from places where id=$1 and status='published'",[b.place_id])).rowCount,'Sai chi nhánh');
    check(!(await db.query('select 1 from video_cards where place_id=$1 and video_key=$2 and id<>$3',[b.place_id,b.video_key,c.target])).rowCount,'Clip đã được gắn với quán',409);
  }
  const ids=b.placeIds??(b.featured?[b.featured]:[]);
  if(ids.length){
    const result=await db.query(`select distinct p.id from public_places_summary p join live_clips v on p.id=v.place_id
      where p.id=any($1) and v.reviewer_id=$2`,[ids,c.scope]);
    check(result.rowCount===ids.length,'Chỉ chọn mỗi quán đã review một lần');
  }
  return b;
}

export const revisions=Router();
revisions.get('/manage',guard,async(_,res)=>{
  const actor=res.locals.actor.id;
  const data=await transaction(async db=>{
    const owned:Record<string,unknown[]>={};
    for(const k of kind.options){
      const column=k==='video'||k==='collection'?'reviewer_id':'id';
      const clause=k==='collection'?' and not removed':k==='reviewer'?'':" and status<>'hidden'";
      owned[k]=(await db.query(selects[k]+' where '+column+' in(select target from grants where actor=$1 and kind=$2)'+clause,[actor,k==='place'?'place':'reviewer'])).rows;
    }
    const history=(await db.query('select * from revisions where actor=$1 order by submitted desc',[actor])).rows;
    const choices=(await db.query("select id,name,address from places where status='published' order by name")).rows;
    return {owned,history,choices};
  });
  res.json(data);
});
revisions.post('/manage/revisions',guard,async(req,res)=>{
  const input=z.object({kind,scope:uuid,target:uuid.optional(),parent:uuid.optional(),operation:z.enum(['save','remove']),
    body:z.record(z.string(),z.unknown()),status:z.enum(['draft','pending']),id:uuid}).parse(req.body);
  const result=await transaction(async db=>{
    const actor=res.locals.actor.id;
    const c={...input,actor,target:input.target??randomUUID()};
    const original=await authorize(db,c);
    if (c.kind==='place' && c.operation==='save' && c.status==='pending') {
      // Older clients may omit these fields. Review both effective links before publishing.
      c.body={menu_url:original?.menu_url ?? null,google_photos_url:original?.google_photos_url ?? null,...c.body};
      const previous=(await db.query("select * from revisions where id=$1 and actor=$2",[c.id,actor])).rows[0];
      if(previous) {
        check(previous.kind===c.kind && previous.scope===c.scope && previous.operation===c.operation &&
          previous.status==='pending' && (previous.original?.id ?? null)===(input.target ?? null) &&
          (previous.parent ?? null)===(c.parent ?? null) && isDeepStrictEqual(previous.body,await validate(db,c)),
          'Mã yêu cầu đã được sử dụng',409);
        return {id:previous.id,status:previous.status};
      }
    }
    if(c.operation==='save' && c.status==='pending' && !input.target){
      await db.query('select pg_advisory_xact_lock(hashtext($1))',[actor]);
      const pending=await db.query("select 1 from revisions where kind=$1 and scope=$2 and status='pending' and original is null and actor=$3 and body @> $4::jsonb",
        [c.kind,c.scope,actor,await validate(db,c)]);
      check(!pending.rowCount,'Yêu cầu này đang chờ duyệt',409);
    }
    if(input.target && !original) check(false,'Không tìm thấy đối tượng',404);
    if(input.parent){
      const parent=(await db.query("select * from revisions where id=$1 and actor=$2 and status in ('draft','rejected') for update",[input.parent,actor])).rows[0];
      check(parent && parent.kind===c.kind && parent.scope===c.scope && (parent.original?.id??null)===(original?.id??null),'Không thể gửi lại',409);
    }
    const body=c.operation==='remove'?{}:c.status==='pending'?await validate(db,c):c.body;
    return (await db.query(`insert into revisions(id,actor,kind,scope,target,original,body,operation,status,parent)
      values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) returning id,status`,
      [c.id,actor,c.kind,c.scope,c.target,original,body,c.operation,c.status,c.parent])).rows[0];
  });
  res.status(201).json(result);
});
revisions.get('/admin/revisions',guard,admin,async(_,res)=>{
  res.json((await pgPool.query(`select r.*,a.email,array(select source from assets where id::text in(r.body->>'cover',r.body->>'avatar')) sources
    from revisions r join accounts a on r.actor=a.id where r.status<>'draft' order by submitted desc`)).rows);
});

function moved(before:any, after:any) {
  return before && (before.lat!==after.lat || before.lng!==after.lng || before.address!==after.address);
}

async function publish(db:PoolClient,c:Change,original:any,date:string|undefined,decider:string){
  const {kind,scope,target}=c;
  const b=await validate(db,c);
  if(c.operation==='remove'){
    const table={collection:'collections',video:'video_cards',place:'places',reviewer:'reviewers'}[kind];
    await db.query("update "+table+" set status='hidden'"+(kind==='collection'?',removed=true':'')+' where id=$1',[target]);
    return;
  }
  if(kind==='video'){
    b.posted_at=z.iso.date().parse(date);
    check(b.posted_at<=new Date().toISOString().slice(0,10),'Ngày đăng không hợp lệ');
    b.verified_by_author=true;
    b.reviewer_id=scope;
  }
  if(kind==='collection'){
    b.reviewer_id=scope;
    b.status=b.hidden?'hidden':'published';
    if(!original) b.slug=target;
    delete b.hidden;
  }
  if(kind==='reviewer' && original.tiktok_handle!==b.tiktok_handle) b.verified=false;
  if(kind==='place'){
    b.name=b.brand_name+' · '+b.branch_label;
    b.search_text=b.name+' '+b.address;
    b.maps_query=b.search_text;
    b.raw_address=b.address;
    b.verified_by=decider;
    b.verified_at=new Date();
    b.coord_source='manual';
    b.shop_verified=!!b.shopeefood_url;
    b.status='published';
    if(b.cover || original?.cover) b.cover_image_url=null;
    if(moved(original,b)) b.google_place_id=null;
    if ('menu_url' in b || 'google_photos_url' in b) {
      b.branch_links_verified=true;
    } else if(moved(original,b)) b.branch_links_verified=false;
  }
  const ids=b.placeIds;
  delete b.placeIds;
  const table={collection:'collections',video:'video_cards',place:'places',reviewer:'reviewers'}[kind];
  // Only keys from the parsed schema and server constants reach SQL identifiers.
  const fields=Object.keys(b);
  const args=Object.values(b);
  const slots=fields.map((_,i)=>'$'+(i+2));
  if(kind==='place'){
    fields.push('location');
    slots.push('ST_SetSRID(ST_MakePoint('+slots[fields.indexOf('lng')]+','+slots[fields.indexOf('lat')]+'),4326)::geography');
  }
  const sql=original?'update '+table+' set '+fields.map((key,i)=>key+'='+slots[i]).join(',')+' where id=$1':
    'insert into '+table+'(id,'+fields.join(',')+') values ($1,'+slots.join(',')+')';
  await db.query(sql,[target,...args]);
  if(kind==='place' && !original) await db.query("insert into grants values($1,'place',$2)",[c.actor,target]);
  if(ids){
    await db.query('delete from collection_places where collection_id=$1',[target]);
    await db.query('insert into collection_places select $1,id,pos from unnest($2::uuid[]) with ordinality t(id,pos)',[target,ids]);
  }
  await db.query('update assets set published=true where id=any($1)',[[b.avatar,b.cover].filter(Boolean)]);
}
revisions.post('/admin/revisions/:id',guard,admin,async(req,res)=>{
  const {approve,reason,date,verified,linksVerified}=z.object({linksVerified:z.boolean().optional(),approve:z.boolean(),reason:note.optional(),date:z.string().optional(),verified:z.boolean().optional()}).parse(req.body);
  const actor=res.locals.actor.id;
  await transaction(async db=>{
    await db.query("select pg_advisory_xact_lock(hashtext('rmap_publish'))");
    const c=(await db.query("select * from revisions where id=$1 and status='pending' for update",[uuid.parse(req.params.id)])).rows[0];
    check(c,'Yêu cầu không còn chờ duyệt',409);
    check(c.actor!==actor,'Không được tự duyệt',403);
    if(approve){
      check(verified,'Cần xác minh nguồn và nội dung');
      const original=await authorize(db,c);
      const before=c.kind==='place' && c.original ? {menu_url:original?.menu_url ?? null,google_photos_url:null,...c.original} : c.original;
      check(isDeepStrictEqual(original,before),'Phiên bản đã thay đổi, cần gửi lại',409);
      if(c.kind==='place' && c.operation==='save' && moved(original,c.body) && (c.body.menu_url || c.body.google_photos_url))
        check(linksVerified,'Cần kiểm tra lại liên kết cho địa chỉ mới');
      await publish(db,c,original,date,actor);
    } else check(reason,'Cần lý do từ chối');
    const status=approve?'approved':'rejected';
    await db.query('update revisions set status=$1,reason=$2,decided_by=$3,decided_at=now() where id=$4',[status,reason,actor,c.id]);
    await db.query('insert into change_log(entity_type,entity_id,actor,before_json,after_json,reason) values($1,$2,$3,$4,$5,$6)',
      [c.kind,c.target,actor,c.original,{revision:c.id,status,body:c.body,date},reason]);
  });
  if(approve) await invalidateCatalogCache();
  res.sendStatus(204);
});
