import type {Request} from 'express';
import {env} from './config/env.js';
import {check,transaction} from './common.js';

const local = ['localhost','127.0.0.1','[::1]'];
export function canDemo(req:Request) {
  if (process.env.NODE_ENV !== 'development' || process.env.RMAP_DEMO_LOGIN !== '1') return false;
  const db = new URL(env.databaseUrl);
  return local.includes(db.hostname) && db.pathname === '/rmap_profile_dev'
    && local.includes(new URL(env.corsOrigin).hostname)
    && ['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '');
}

export const profiles = [
  {id:'may', label:'Reviewer · Mây Đi Chơi', reviewer:'11111111-1111-1111-1111-111111111111'},
  {id:'an', label:'Reviewer · An Ghé Qua', reviewer:'22222222-2222-2222-2222-222222222222'},
  {id:'owner', label:'Chủ quán · Hiên Nắng'},
  {id:'admin', label:'Quản trị viên'},
];

export async function openDemo(id:unknown, token:string, previous:string) {
  const profile = profiles.find(p=>p.id===id);
  check(profile,'Chọn tài khoản mẫu hợp lệ');
  const email = 'demo-'+profile.id+'@example.invalid';
  await transaction(async db=>{
    const {rows:[actor]} = await db.query(
      `insert into accounts(email,subject,admin) values($1,$2,$3)
       on conflict(email) do update set admin=excluded.admin
       where accounts.subject=excluded.subject returning id`,
      [email,'demo:'+profile.id,profile.id==='admin']);
    check(actor,'Tài khoản mẫu bị trùng',409);
    if(profile.reviewer){
      const result=await db.query('select id from reviewers where id=$1',[profile.reviewer]);
      check(result.rowCount,'Thiếu hồ sơ mẫu',409);
      await db.query("insert into grants values($1,'reviewer',$2) on conflict do nothing",[actor.id,profile.reviewer]);
    } else if(profile.id==='owner'){
      await db.query(`insert into grants select $1,'place',id from places
        where id in ('bbbbbbb1-bbbb-bbbb-bbbb-bbbbbbbbbbb1','bbbbbbb2-bbbb-bbbb-bbbb-bbbbbbbbbbb2')
        on conflict do nothing`,[actor.id]);
    }
    await db.query('delete from sessions where token=$1 or expires<=now()',[previous]);
    await db.query("insert into sessions values($1,$2,now()+interval '8 hours')",[token,actor.id]);
  });
}
