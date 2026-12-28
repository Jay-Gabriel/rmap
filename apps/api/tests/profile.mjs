import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {once} from 'node:events';
import {Pool} from 'pg';
import {createServer} from 'node:http';

const base=new URL(process.env.TEST_DATABASE_URL);
assert.ok(['localhost','127.0.0.1'].includes(base.hostname) && base.pathname.endsWith('_test'));
const pool=new Pool({connectionString:base.href});
const db='rmap_test_'+Date.now();
await pool.query('create database '+db);
base.pathname='/'+db;
process.env.DATABASE_URL=base.href;
const {createApp}=await import('../dist/app.js');
const {pgPool}=await import('../dist/db/postgres.js');
const {signIn}=await import('../dist/auth.js');
const {redisClient}=await import('../dist/db/redis.js');
const server=createServer(createApp()).listen(0,'127.0.0.1');
try{
  await once(server,'listening');
  const url='http://127.0.0.1:'+server.address().port+'/v1';
  for(const name of ['01_schema','02_seed','03_profiles','04_branch_links'])await pgPool.query(readFileSync('../../infra/postgres/'+name+'.sql','utf8'));
  const users={};
  for(const name of ['may','owner','admin']){
    const token=randomUUID();
    const {rows:[user]}=await pgPool.query('insert into accounts(email,admin) values($1,$2) returning id',[name+'@example.invalid',name==='admin']);
    await pgPool.query("insert into sessions values($1,$2,now()+interval '10 minutes')",[createHash('sha256').update(token).digest('hex'),user.id]);
    users[name]={token,id:user.id};
  }
  async function call(path,user,body,status=200){
    const res=await fetch(url+path,{method:body?'POST':'GET',headers:{cookie:'rmap='+users[user]?.token,
      origin:process.env.CORS_ORIGIN||'http://localhost:8081','Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
    const text=await res.text();
    if(status)assert.equal(res.status,status,path+' '+res.status+' '+text.slice(0,100));
    console.log(res.status,path);
    return status?text&&JSON.parse(text):res.status;
  }
  const {places,reviewers}=await call('/catalog');
  const may=reviewers.find(r=>r.slug==='may-di-choi'), other=reviewers.find(r=>r.id!==may.id);
  const [one,two]=places;
  assert.deepEqual([may.placeCount,may.videoCount,...may.collections.map(c=>c.placeIds.length)],[4,5,3,1]);
  console.log('Mây 4 places, 5 videos, 2 collections (3,1)');
  for(const c of may.collections)assert.equal((await call('/places?reviewer='+may.slug+'&collection='+c.slug)).length,c.placeIds.length);
  for(const [r,counts] of [[may,[2,2,1,2]],[other,[1,0,1]]]){
    assert.equal(r.legacyLinks.length,counts.length);
    for(const [i,link] of r.legacyLinks.entries()){
      const rows=await call('/places?reviewer='+r.slug+'&collection='+link.slug);
      assert.equal(rows.length,counts[i]);
      if(link.slug==='com-trua-sai-gon')assert.ok(rows[0].id.startsWith('bbbbbbb3'));
    }
  }
  assert.equal((await call('/places?reviewer=an-ghe-qua&collection=cafe-tron-nang')).length,0);
  assert.equal((await call('/places/bbbbbbb1')).id,one.id);
  await assert.rejects(signIn('unknown@example.invalid','uninvited',randomUUID()),{status:403});
  await pgPool.query("insert into grants values($1,'reviewer',$2),($3,'place',$4)",[users.may.id,may.id,users.owner.id,one.id]);
  const draft=(kind,body,target,scope=may.id)=>({kind,scope,body,target,operation:'save',status:'pending',id:randomUUID()});
  const send=(data,status=201,actor='may')=>call('/manage/revisions',actor,data,status);
  const decide=(id,status=204,actor='admin',extra={})=>call('/admin/revisions/'+id,actor,{approve:true,verified:true,...extra},status);
  await call('/manage',null,null,401);
  await send(draft('reviewer',{},other.id),403);
  await send(draft('place',{},two.id,one.id),403,'owner');
  await send(draft('video',{}),403,'owner');
  const {owned}=await call('/manage','may');
  const profile=owned.reviewer[0];
  for(const name of ['', 'x'.repeat(121)])await send(draft('reviewer',{...profile,name},may.id),400);
  const patch=draft('reviewer',{...profile,name:'Test Mây'},may.id);
  await send(patch);
  assert.equal((await call('/reviewers/'+may.slug)).name,may.name);
  await decide(patch.id,400,'admin',{approve:false});
  await decide(patch.id,204,'admin',{approve:false,reason:'Sửa tên'});
  const again={...patch,id:randomUUID(),parent:patch.id};
  await send(again);
  await pgPool.query('update accounts set admin=true where id=$1',[users.may.id]);
  await decide(again.id,403,'may');
  assert.deepEqual((await Promise.all([decide(again.id,0),decide(again.id,0)])).sort(),[204,409]);
  assert.equal((await call('/reviewers/'+may.slug)).name,'Test Mây');
  const video=owned.video.find(v=>v.place_id===two.id);
  await send(draft('video',video),409);
  await send(draft('video',{...video,tiktok_url:'https://example.com'}),400);
  const add=draft('video',{...video,tiktok_url:'https://www.tiktok.com/@maydichoi/video/123456789'});
  await send(add);await send({...add,id:randomUUID()},409);await decide(add.id,400);await decide(add.id,204,'admin',{date:'2025-03-10'});
  const newClip=(await call('/manage','may')).owned.video.find(v=>v.tiktok_url===add.body.tiktok_url);
  for(const v of [video,newClip]){
    const remove={...draft('video',{},v.id),operation:'remove'};
    await send(remove);await decide(remove.id);
  }
  assert.equal((await call('/places/resolve',null,{ids:[two.id]}))[0].place,null);
  const col=draft('collection',{title:'Test',placeIds:[one.id],hidden:false});
  await send(col);await decide(col.id);
  const place=(await call('/manage','owner')).owned.place[0];
  const menu='https://example.invalid/menu/bo-kenh';
  const photos='https://www.google.com/maps/place/Bo+Kenh/data=!10e5';
  const branch=body=>draft('place',{...place,...body},one.id,one.id);
  await pgPool.query('update places set menu_url=$1 where id=$2',[menu,one.id]);
  assert.equal((await call('/places/'+one.id)).menuUrl,null);
  for(const body of [
    {menu_url:'https://example.invalid/'+'x'.repeat(2048)}, {menu_url:'http://unsafe.invalid'},
    {menu_url:'javascript:alert(1)'}, {google_photos_url:'https://www.google.com.invalid/maps/place/x'},
    {google_photos_url:'https://www.google.com/url?q=x'}, {google_photos_url:'https://bad@maps.app.goo.gl/abc'}
  ]) await send(branch(body),400,'owner');
  const edit=branch({branch_label:'New',menu_url:menu,google_photos_url:photos});
  await send(edit,201,'owner');
  assert.equal((await send(edit,201,'owner')).id,edit.id);
  await send({...edit,body:{...edit.body,menu_url:null}},409,'owner');
  assert.equal((await call('/places/'+one.id)).googlePhotosUrl,null);
  await decide(edit.id);
  const published=await call('/places/'+one.id);
  assert.deepEqual([published.branchLabel,published.menuUrl,published.googlePhotosUrl],['New',menu,photos]);
  for(const change of [{lat:place.lat+0.001},{address:place.address+' A'}]){
    const move=branch({...change,menu_url:menu,google_photos_url:photos});
    await send(move,201,'owner');
    await decide(move.id,400);
    await decide(move.id,204,'admin',{linksVerified:true});
  }
  const clear=branch({menu_url:'  ',google_photos_url:null});
  await send(clear,201,'owner');await decide(clear.id);
  assert.equal((await call('/places/'+one.id)).menuUrl,null);
  const create=draft('place',{...place,branch_label:'Added'},undefined,one.id);
  await send(create,201,'owner');await decide(create.id);
  assert.equal((await call('/manage','owner')).owned.place.length,2);
  const conflict=draft('reviewer',profile,may.id);
  await send(conflict);
  await pgPool.query("update reviewers set name='Changed' where id=$1",[may.id]);
  await decide(conflict.id,409);
  const old=(await call('/manage','may')).owned.collection.find(c=>c.title==='Test');
  const hide=draft('collection',{...old,hidden:true},old.id);
  await send(hide);await decide(hide.id);
  assert.ok(!(await call('/reviewers/'+may.slug)).collections.some(c=>c.id===old.id));
  const remove={...draft('collection',{},old.id),operation:'remove'};
  await send(remove);await decide(remove.id);
  assert.ok(!(await call('/manage','may')).owned.collection.some(c=>c.id===old.id));
  assert.equal((await call('/places/'+one.id)).videoCards.length,2);
  console.log('PASS profile database integration');
}finally{
  server.close();redisClient.disconnect();await pgPool.end();
  await pool.query('drop database '+db);await pool.end();
}
