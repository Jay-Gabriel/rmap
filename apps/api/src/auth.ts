import {Router,type Request,type RequestHandler} from 'express';
import {createHash,randomBytes} from 'node:crypto';
import {createRemoteJWKSet,jwtVerify} from 'jose';
import {createTransport} from 'nodemailer';
import {z} from 'zod';
import {canDemo,openDemo,profiles} from './demo.js';
import {env} from './config/env.js';
import {pgPool} from './db/postgres.js';
import {check,transaction,uuid} from './common.js';

const {GOOGLE_CLIENT_ID:client_id, GOOGLE_CLIENT_SECRET:client_secret, GOOGLE_CALLBACK:redirect_uri,SMTP_URL,MAIL_FROM}=process.env;
const keys=createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));
const random=()=>randomBytes(32).toString('hex');
const digest=(value:string)=>createHash('sha256').update(value).digest('hex');
const cookie=(req:Request,key:string)=>req.headers.cookie?.split(/; */).find(c=>c.startsWith(key+'='))?.slice(key.length+1)??'';
const options={httpOnly:true,secure:env.isProd,sameSite:env.cookieSameSite,path:'/v1'};
export const auth=Router();
export const guard:RequestHandler=async(req,res,next)=>{
  res.set('Cache-Control','no-store');
  const raw=cookie(req,'rmap');
  check(raw,'Cần đăng nhập bằng tài khoản được mời',401);
  const token=digest(raw);
  const {rows:[actor]}=await pgPool.query(`select a.id,a.email,a.admin from sessions s join accounts a on a.id=s.actor
    where token=$1 and expires>now() and ($2 or coalesce(a.subject,'') not like 'demo:%')`,[token,canDemo(req)]);
  check(actor,'Cần đăng nhập bằng tài khoản được mời',401);
  res.locals.actor=actor;
  next();
};
export const admin:RequestHandler=(_,res,next)=>{
  check(res.locals.actor.admin,'Chỉ dành cho quản trị viên',403);
  next();
};
auth.get('/auth/demo',(req,res)=>{
  res.set('Cache-Control','no-store').json(canDemo(req)?profiles.map(({id,label})=>({id,label})):[]);
});
auth.post('/auth/demo',async(req,res)=>{
  check(canDemo(req),'Không tìm thấy',404);
  const token=random();
  await openDemo(req.body?.id,digest(token),digest(cookie(req,'rmap')));
  res.cookie('rmap',token,{...options,maxAge:8*3600000}).sendStatus(204);
});
auth.get('/auth/google',(_,res)=>{
  check(client_id && redirect_uri && client_secret,'Chưa cấu hình Google',503);
  const state=random();
  res.cookie('oauth',state,{...options,maxAge:600000});
  res.redirect('https://accounts.google.com/o/oauth2/v2/auth?'+new URLSearchParams({
    client_id,redirect_uri,response_type:'code',scope:'openid email',state,nonce:digest(state),prompt:'select_account'
  }));
});
auth.get('/auth/callback',async(req,res)=>{
  try{
    const state=cookie(req,'oauth');
    res.clearCookie('oauth',options);
    check(state && state===req.query.state && typeof req.query.code==='string','Phiên đăng nhập không hợp lệ',403);
    check(client_id && redirect_uri && client_secret,'Chưa cấu hình Google',503);
    const exchange=await fetch('https://oauth2.googleapis.com/token',{method:'POST',signal:AbortSignal.timeout(10000),
      body:new URLSearchParams({client_id,client_secret,redirect_uri,grant_type:'authorization_code',code:req.query.code})});
    check(exchange.ok,'Mã đăng nhập hết hạn',401);
    const {payload}=await jwtVerify((await exchange.json()).id_token,keys,{
      issuer:['accounts.google.com','https://accounts.google.com'],audience:client_id,algorithms:['RS256'],requiredClaims:['exp','sub','iat']});
    check(payload.email_verified===true && typeof payload.email==='string' && payload.nonce===digest(state),'Email chưa xác thực',403);
    const token=random();
    await signIn(payload.email.toLowerCase(),payload.sub!,token);
    res.cookie('rmap',token,{...options,maxAge:8*3600000});
    res.redirect(`${env.webBaseUrl}/manage`);
  }catch(err:any){
    if(!err?.public) console.error('OAuth callback error',err?.code??err?.name);
    const msg=err?.public && typeof err.message==='string'?err.message:'Đăng nhập thất bại, vui lòng thử lại.';
    res.redirect(`${env.webBaseUrl}/manage?authError=${encodeURIComponent(msg)}`);
  }
});
export async function signIn(email:string,sub:string,token:string){
  await transaction(async db=>{
    const {rows:invites}=await db.query('select * from invitations where email=$1 and accepted is null and expires>now() for update',[email]);
    const {rows:[account]}=await db.query('select * from accounts where email=$1 for update',[email]);
    check(account?.admin || account?.subject===sub || invites.length,'Email chưa được mời',403);
    check(!account?.subject || account.subject===sub,'Tài khoản không khớp',403);
    const {rows:[actor]}=await db.query(`insert into accounts(email,subject) values($1,$2)
      on conflict(email) do update set subject=excluded.subject where accounts.subject is null or accounts.subject=excluded.subject returning id`,[email,sub]);
    check(actor,'Tài khoản không khớp',403);
    for(const i of invites){
      await db.query('insert into grants values($1,$2,$3) on conflict do nothing',[actor.id,i.kind,i.target]);
      await db.query('update invitations set accepted=now() where id=$1',[i.id]);
    }
    await db.query('delete from sessions where expires<=now()');
    await db.query("insert into sessions values($1,$2,now()+interval '8 hours')",[digest(token),actor.id]);
  });
}
auth.post('/auth/logout',guard,async(req,res)=>{
  await pgPool.query('delete from sessions where token=$1',[digest(cookie(req,'rmap'))]);
  res.clearCookie('rmap',options).sendStatus(204);
});
auth.get('/me',guard,async(_,res)=>{
  res.json({...res.locals.actor,grants:(await pgPool.query('select kind,target from grants where actor=$1',[res.locals.actor.id])).rows});
});
auth.post('/admin/invites',guard,admin,async(req,res)=>{
  const {email,kind,target}=z.object({email:z.email().toLowerCase(),kind:z.enum(['reviewer','place']),target:uuid}).parse(req.body);
  const table=kind==='reviewer'?'reviewers':'places';
  check((await pgPool.query('select 1 from '+table+' where id=$1',[target])).rowCount,'Không tìm thấy hồ sơ');
  check(SMTP_URL && MAIL_FROM,'Chưa cấu hình email',503);
  await transaction(async db=>{
    await db.query('insert into invitations(email,kind,target,invited_by) values($1,$2,$3,$4)',[email,kind,target,res.locals.actor.id]);
    await createTransport(SMTP_URL).sendMail({from:MAIL_FROM,to:email,subject:'Lời mời quản lý RMap',
      text:'Đăng nhập bằng Google với email này trong vòng 7 ngày tại '+(process.env.WEB_BASE_URL||env.corsOrigin)+'/manage'});
  });
  res.sendStatus(201);
});
