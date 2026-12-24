import assert from 'node:assert/strict';
import {once} from 'node:events';

assert.equal(new URL(process.env.DATABASE_URL).pathname,'/rmap_profile_dev');
assert.equal(new URL(process.env.DATABASE_URL).hostname,'localhost');
process.env.NODE_ENV='development';
process.env.RMAP_DEMO_LOGIN='1';
const {createApp}=await import('../dist/app.js');
const {pgPool}=await import('../dist/db/postgres.js');
const {redisClient}=await import('../dist/db/redis.js');
const server=createApp().listen(0,'127.0.0.1');
await once(server,'listening');
const root='http://127.0.0.1:'+server.address().port+'/v1';
let cookie='';
function call(path,body){
  return fetch(root+path,{method:body?'POST':'GET',headers:{cookie,
    Origin:process.env.CORS_ORIGIN||'http://localhost:8081','Content-Type':'application/json'},
    body:JSON.stringify(body)});
}
try{
  for(const id of ['', 'x'.repeat(2048),'unknown']){
    assert.equal((await call('/auth/demo',{id})).status,400);
  }
  for(const [id,expected] of [['may',1],['an',1],['owner',2],['admin',0]]){
    const res=await call('/auth/demo',{id});
    assert.equal(res.status,204);
    cookie=res.headers.get('set-cookie').split(';')[0];
    const me=await (await call('/me')).json();
    assert.equal(me.admin,id==='admin');
    assert.equal(me.grants.length,expected);
    assert.equal((await call('/admin/revisions')).status,id==='admin'?200:403);
    process.env.RMAP_DEMO_LOGIN='0';
    assert.equal((await call('/me')).status,401);
    process.env.RMAP_DEMO_LOGIN='1';
    assert.equal((await call('/auth/logout',{})).status,204);
    assert.equal((await call('/me')).status,401);
    console.log('PASS',id,'grants, admin access, feature off, logout');
  }
  for(const mode of ['production','test']){
    process.env.NODE_ENV=mode;
    assert.deepEqual(await (await call('/auth/demo')).json(),[]);
    assert.equal((await call('/auth/demo',{id:'admin'})).status,404);
    console.log('PASS disabled in',mode);
  }
} finally {
  server.close();redisClient.disconnect();await pgPool.end();
}
