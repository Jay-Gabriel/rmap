import {Router,raw} from 'express';
import {randomUUID} from 'node:crypto';
import {lookup} from 'node:dns/promises';
import {get} from 'node:https';
import ipaddr from 'ipaddr.js';
import sharp from 'sharp';
import {AwsClient} from 'aws4fetch';
import {check,uuid} from './common.js';
import {guard} from './auth.js';
import {pgPool} from './db/postgres.js';

const limit=5*1024*1024;
async function download(source:string){
  const url=URL.canParse(source)?new URL(source):null;
  check(url && url.protocol==='https:' && !url.username && !url.password && !url.port && source.length<=1500,'URL ảnh HTTPS không hợp lệ');
  const {address}=await lookup(url.hostname,{family:4}).catch(()=>({address:''}));
  check(address && ipaddr.parse(address).range()==='unicast','Không thể tải từ địa chỉ này');
  return new Promise<Buffer>((resolve,reject)=>{
    const stream=get(url,{signal:AbortSignal.timeout(8000),family:4,lookup:(_,__,done)=>done(null,address,4)},r=>{
      if(r.statusCode!==200){r.destroy();reject(new Error());return;}
      const chunks:Buffer[]=[];
      let size=0;
      r.on('data',(chunk:Buffer)=>{
        size+=chunk.length;
        if(size>limit) r.destroy(new Error());
        else chunks.push(chunk);
      }).on('error',reject).on('end',()=>resolve(Buffer.concat(chunks)));
    });
    stream.on('error',reject);
  }).catch(()=>{throw Object.assign(new Error('Không tải được ảnh hoặc quá 5 MB'),{status:400,public:true})});
}
async function storage(id:string,body?:Buffer){
  const {S3_ACCESS_KEY:accessKeyId,S3_SECRET_KEY:secretAccessKey,S3_BUCKET,S3_ENDPOINT,S3_REGION}=process.env;
  check(accessKeyId && secretAccessKey && S3_ENDPOINT && S3_BUCKET,'Chưa cấu hình kho ảnh',503);
  const client=new AwsClient({accessKeyId,secretAccessKey,service:'s3',region:S3_REGION||'us-east-1',retries:1});
  const response=await client.fetch(S3_ENDPOINT+'/'+S3_BUCKET+'/'+id+'.webp',{
    method:body?'PUT':'GET',body:body?new Uint8Array(body):undefined,signal:AbortSignal.timeout(12000)});
  check(response.ok,'Kho ảnh chưa sẵn sàng',503);
  return response;
}
export const media=Router();
media.post('/media',guard,raw({type:['image/jpeg','image/png','image/webp'],limit}),async(req,res)=>{
  check(req.headers['x-image-rights']==='confirmed','Cần xác nhận quyền sử dụng');
  const source=Buffer.isBuffer(req.body)?null:req.body?.url;
  check(source===null?Buffer.isBuffer(req.body):typeof source==='string');
  const data=source===null?req.body:await download(source);
  const decoder=sharp(data,{limitInputPixels:25000000,failOn:'error'});
  const info=await decoder.metadata().catch(()=>null);
  check(info && ['jpeg','png','webp'].includes(info.format),'Chỉ nhận JPG, PNG, WebP hợp lệ');
  const output=await decoder.rotate().resize({width:1800,height:1800,fit:'inside',withoutEnlargement:true}).webp().toBuffer().catch(()=>null);
  check(output,'Tệp ảnh bị hỏng');
  const id=randomUUID();
  await storage(id,output);
  await pgPool.query('insert into assets(id,actor,source) values($1,$2,$3)',[id,res.locals.actor.id,source??'Tải từ thiết bị']);
  res.status(201).json({id});
});
media.get('/media/:id',async(req,res,next)=>{
  const asset=(await pgPool.query('select * from assets where id=$1',[uuid.parse(req.params.id)])).rows[0];
  check(asset,'Không tìm thấy ảnh',404);
  res.locals.asset=asset;
  if(asset.published) return next();
  await guard(req,res,next);
},async(_,res)=>{
  const {asset,actor}=res.locals;
  check(asset.published || actor?.admin || actor?.id===asset.actor,'Không có quyền xem ảnh',403);
  res.type('webp').send(Buffer.from(await (await storage(asset.id)).arrayBuffer()));
});
