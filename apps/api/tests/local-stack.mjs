// Smoke test for a freshly initialized, disposable local stack.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
import { Client } from 'pg';

const script = fileURLToPath(new URL('../tools/local-stack.mjs', import.meta.url));
const base = 'http://127.0.0.1:18086';
const get = path => fetch(base + path, {signal:AbortSignal.timeout(4000)});
const run = password => spawn(process.execPath,[script],{
  env:{...process.env,RMAP_LOCAL_PASSWORD:password},stdio:['ignore','pipe','pipe']
});
for (const invalid of ['', 'x'.repeat(129)]) {
  const rejected = run(invalid);
  assert.equal((await once(rejected,'exit'))[0],1);
}
const client = new Client({host:'127.0.0.1',port:15439,user:'rmap',
  database:'rmap_blank',password:process.env.RMAP_LOCAL_PASSWORD});
await client.connect();
try {
  for (const table of ['places','reviewers','video_cards','accounts']) {
    const result = await client.query('SELECT count(*)::int AS n FROM ' + table);
    assert.equal(result.rows[0].n,0,table);
  }
} finally { await client.end(); }

for (let round=1;round<=2;round++) {
  const child = run(process.env.RMAP_LOCAL_PASSWORD);
  const done = once(child,'exit');
  child.stderr.pipe(process.stderr);
  let ready = false;
  child.stdout.on('data',chunk=>{if (chunk.toString().includes(base)) ready=true;});
  try {
    for(let i=0;!ready && i<100 && child.exitCode===null;i++) await sleep(100);
    assert.ok(ready,'local server did not start');
    const health = await (await get('/health')).json();
    assert.equal(health.status,'ok');
    assert.equal(health.services.redis.ok,true);
    assert.match(health.services.postgres.postgisVersion,/^3\./);
    assert.deepEqual(await (await get('/v1/catalog')).json(),{places:[],reviewers:[]});
    assert.deepEqual(await (await get('/v1/auth/demo')).json(),[]);
    assert.equal((await get('/v1/manage')).status,401);
    assert.equal((await get('/v1/unknown')).status,404);
    assert.equal((await get('/_expo/missing.js')).status,404);
    const html = await (await get('/')).text();
    const asset = html.match(/src="(\/_expo\/[^"]+\.js)"/)?.[1];
    assert.ok(asset);
    assert.equal((await get(asset)).status,200);
    assert.equal(await (await get('/manage')).text(),html);
    console.log('PASS local stack round',round);
  } finally {
    child.kill('SIGTERM');
    const timer = setTimeout(()=>child.kill('SIGKILL'),6000);
    try { assert.equal((await done)[0],0); } finally { clearTimeout(timer); }
  }
}
