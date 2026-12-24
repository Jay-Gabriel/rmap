import assert from 'node:assert/strict';
import {once} from 'node:events';

process.env.CORS_ORIGIN='http://localhost:8081';
const {createApp}=await import('../dist/app.js');
const {pgPool}=await import('../dist/db/postgres.js');
const {redisClient}=await import('../dist/db/redis.js');
try {
  for(const mode of ['development','production']){
    process.env.NODE_ENV=mode;
    const server=createApp().listen(0,'127.0.0.1');
    await once(server,'listening');
    try {
      for(const port of [8081,8082,8083]){
        const origin='http://localhost:'+port;
        const allowed=port===8081 || (mode==='development' && port===8082);
        const url='http://127.0.0.1:'+server.address().port+'/v1/auth/demo';
        const res=await fetch(url,{method:'OPTIONS',headers:{origin,'Access-Control-Request-Method':'POST'}});
        assert.equal(res.headers.get('access-control-allow-origin'),allowed?origin:null);
        if(allowed) assert.equal(res.headers.get('access-control-allow-credentials'),'true');
        const post=await fetch(url,{method:'POST',headers:{origin,'Content-Type':'application/json'},body:'{"id":""}'});
        assert.equal(post.status===403,!allowed);
        console.log('PASS',mode,origin,post.status);
      }
    } finally {server.close()}
  }
} finally {await pgPool.end();redisClient.disconnect()}
