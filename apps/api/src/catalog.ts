import {menuLink,photoLink} from './branchLinks.js';
import {legacyLinks} from './legacy.js';
import {Router} from 'express';
import {z} from 'zod';
import {pgPool} from './db/postgres.js';
import {redisClient} from './db/redis.js';
import {check,legacy,transaction,uuid} from './common.js';

const CATALOG_CACHE_KEY = 'rmap:catalog:v1';
const CATALOG_CACHE_TTL_SEC = 20;

const days=['sun','mon','tue','wed','thu','fri','sat'];
function hours(schedule:any, status:string) {
  const now=new Date(Date.now()+7*3600000);
  const day=now.getUTCDay(), clock=now.toISOString().slice(11,16);
  const weekly=schedule?.weekly;
  const today:string[][]=weekly?.[days[day]]??[];
  const previous:string[][]=weekly?.[days[(day+6)%7]]??[];
  const overnight=previous.some(([a,b])=>a>b && clock<b);
  return {
    openingHoursText:status==='open'?today.map(pair=>pair.join(' – ')).join(', ')||null:
      status==='temporarily_closed'?'Tạm đóng':'Đã đóng cửa',
    isOpenNow:status!=='open'?false:overnight?true:!today.length?null:
      today.some(([a,b])=>a<=clock && (b<a || clock<b))
  };
}

function loadCatalog(){
  return transaction(async db=>{
    await db.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const authors=(await db.query(`select id,slug,name,tiktok_handle as handle,area as city,bio,avatar,cover,verified,featured
      from reviewers where status='published' order by name`)).rows;
    const cards=(await db.query(`select v.id,v.place_id,v.reviewer_id,r.slug as "reviewerSlug",
      v.video_key,r.name as "reviewerName",r.tiktok_handle as "reviewerHandle",v.tiktok_url as "tiktokUrl",
      v.note,to_char(v.posted_at,'YYYY-MM-DD') as "postedAt"
      from live_clips v join reviewers r on v.reviewer_id=r.id order by posted_at desc,v.id`)).rows;
    const places=(await db.query('select * from public_places_summary order by id')).rows.map(p=>({
      id:p.id,name:p.name,brandName:p.brand_name,branchLabel:p.branch_label,category:p.category,
      shortStreet:p.address.split(',')[0],foodCategory:p.category==='cafe'?'cafe':'food',
      area:p.area,address:p.address,lat:p.lat,lng:p.lng,distanceMeters:null,mapsQuery:p.maps_query,
      directionsEnabled:p.directions_enabled && p.operating_status==='open',
      ...hours(p.opening_hours_json,p.operating_status),
      priceMinVnd:p.price_min_vnd,priceMaxVnd:p.price_max_vnd,priceUnit:p.price_unit,
      summaryText:p.summary_text??'',purposeTags:p.purpose_tags,
      amenities:{carParking:p.amenities_json.car_parking,airConditioning:p.amenities_json.air_conditioning,
        kidsPlayArea:p.amenities_json.kids_play_area,petFriendly:p.amenities_json.pet_friendly},
      menuUrl:p.branch_links_verified ? menuLink.safeParse(p.menu_url).data ?? null : null,
      googlePhotosUrl:p.branch_links_verified ? photoLink.safeParse(p.google_photos_url).data ?? null : null,
      shopeefoodUrl:p.shop_verified && /^https:\/\/(www\.)?shopeefood\.vn\//.test(p.shopeefood_url)?p.shopeefood_url:null,
      cover:p.cover,coverImageUrl:p.cover_image_url??'',reasonHint:'',
      verifiedAt:p.verified_at.toLocaleDateString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}),
      videoCards:cards.filter(v=>v.place_id===p.id)
    }));
    const collections=(await db.query(`select c.id,c.reviewer_id,c.slug,c.title,c.description,c.cover,
      coalesce(array_agg(cp.place_id order by cp.position) filter(where exists(
        select 1 from public_places_summary p join live_clips v on v.place_id=p.id
        where p.id=cp.place_id and v.reviewer_id=c.reviewer_id)),'{}') as "placeIds"
      from collections c left join collection_places cp on cp.collection_id=c.id
      where c.status='published' and not c.removed group by c.id order by c.id`)).rows;
    const reviewers=authors.map(r=>{
      const reviewed=places.filter(p=>p.videoCards.some(v=>v.reviewer_id===r.id));
      const published=collections.filter(c=>c.reviewer_id===r.id);
      return {...r,legacyLinks:legacyLinks(r.id,reviewed.map(p=>p.id),published),featuredPlaceId:reviewed.find(p=>p.id===r.featured)?.id,
        placeCount:reviewed.length,videoCount:new Set(cards.filter(v=>v.reviewer_id===r.id &&
          reviewed.some(p=>p.id===v.place_id)).map(v=>v.video_key)).size,
        collections:published.map(c=>({...c,iconKey:'coffee'}))};
    });
    return {places,reviewers};
  });
}

type CatalogCacheClient = Pick<typeof redisClient, 'status' | 'get' | 'setex' | 'del'>;

export function createCatalogCache<T>(
  loader: () => Promise<T>,
  cache: CatalogCacheClient = redisClient,
  ttlSec = CATALOG_CACHE_TTL_SEC,
) {
  return {
    async get(): Promise<T> {
      if (cache.status === 'ready') {
        try {
          const cached = await cache.get(CATALOG_CACHE_KEY);
          if (cached) return JSON.parse(cached) as T;
        } catch {
          // fail-open to Postgres
        }
      }
      const data = await loader();
      if (cache.status === 'ready') {
        try {
          await cache.setex(CATALOG_CACHE_KEY, ttlSec, JSON.stringify(data));
        } catch {
          // fail-open
        }
      }
      return data;
    },
    async invalidate(): Promise<void> {
      if (cache.status !== 'ready') return;
      try {
        await cache.del(CATALOG_CACHE_KEY);
      } catch {
        // fail-open
      }
    },
  };
}

const catalogCache = createCatalogCache(loadCatalog);
export const catalog = () => catalogCache.get();
export const invalidateCatalogCache = () => catalogCache.invalidate();

export const publicApi=Router();
publicApi.get('/catalog',async (_,res)=>{res.json(await catalog())});
publicApi.get('/reviewers/:slug',async (req,res)=>{
  const r=(await catalog()).reviewers.find(r=>r.slug===req.params.slug);
  check(r,'Không tìm thấy reviewer',404);
  res.json(r);
});
publicApi.get('/places',async (req,res)=>{
  const {reviewer,collection,q}=req.query;
  const {places,reviewers}=await catalog();
  const r=reviewers.find(r=>r.slug===reviewer);
  const c=r?.collections.find((c:{id:string;slug:string})=>[c.id,c.slug].includes(String(collection)))??r?.legacyLinks.find((c:{slug:string})=>c.slug===collection);
  res.json(places.filter(p=>(!reviewer || p.videoCards.some(v=>v.reviewerSlug===reviewer)) &&
    (!collection || c?.placeIds.includes(p.id)) &&
    (!q || (p.name+' '+p.address).toLowerCase().includes(String(q).toLowerCase()))));
});
publicApi.get('/places/:id',async (req,res)=>{
  const place=(await catalog()).places.find(p=>p.id===legacy(req.params.id));
  check(place,'Chi nhánh không còn khả dụng',404);
  res.json(place);
});
publicApi.post('/places/resolve',async (req,res)=>{
  const ids=z.array(z.string().max(36)).max(500).parse(req.body?.ids);
  const {places}=await catalog();
  res.json(ids.map(id=>({id,place:places.find(p=>p.id===legacy(id))??null})));
});
publicApi.post('/reports',async (req,res)=>{
  const data=z.object({requestId:uuid,placeId:uuid,reason:z.enum(['wrong_branch','closed','price_or_name_changed','broken_video','other']),
    note:z.string().max(1000)}).parse(req.body);
  await pgPool.query('insert into reports(request_id,place_id,reason,note) values($1,$2,$3,$4) on conflict do nothing',
    [data.requestId,data.placeId,data.reason,data.note]);
  res.sendStatus(201);
});
