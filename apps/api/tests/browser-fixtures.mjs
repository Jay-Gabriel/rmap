import {Pool} from 'pg';
import {randomBytes,createHash} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const url=new URL(process.env.TEST_DATABASE_URL);
assert.ok(['127.0.0.1','localhost'].includes(url.hostname)&&url.pathname.endsWith('_test'));
const db=new Pool({connectionString:url.href});
try{
  await db.query(`update places set branch_links_verified=true,menu_url='https://example.invalid/menu/san-gach',
    google_photos_url='https://maps.app.goo.gl/SanGach' where id='bbbbbbb2-bbbb-bbbb-bbbb-bbbbbbbbbbb2'`);
  for(const [name,kind,target] of [['may','reviewer','11111111-1111-1111-1111-111111111111'],
    ['owner','place','bbbbbbb1-bbbb-bbbb-bbbb-bbbbbbbbbbb1'],['admin']]){
    const email=name+'@example.invalid';
    const token=randomBytes(32).toString('hex');
    const {rows:[user]}=await db.query(`insert into accounts(email,admin) values($1,$2)
      on conflict(email) do update set admin=excluded.admin returning id`,[email,name==='admin']);
    await db.query("insert into sessions values($1,$2,now()+interval '1 hour')",[createHash('sha256').update(token).digest('hex'),user.id]);
    if(kind)await db.query('insert into grants values($1,$2,$3) on conflict do nothing',[user.id,kind,target]);
    writeFileSync(process.env.E+'/'+name+'.cookie',token,{mode:0o600});
  }
}finally{await db.end()}
