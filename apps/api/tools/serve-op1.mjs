import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import express from 'express';
import {z} from 'zod';
import {database,stage,preview} from './op1.mjs';

const input=JSON.parse(readFileSync(process.argv[2],'utf8'));
const db=await database();
await stage(db,input);
const catalog=await preview(db);
const app=express();
const dist=fileURLToPath(new URL('../../web/dist/',import.meta.url));
const host='127.0.0.1:4187';
app.use((req,res,next)=>{
  if(req.headers.host!==host || (req.headers.origin && req.headers.origin!=='http://'+host))
    return res.sendStatus(403);
  next();
});
app.use(express.json({limit:'12kb'}));
app.get('/v1/catalog',(_,res)=>res.json(catalog));
const resolve=id=>catalog.places.find(p=>p.id===id)??null;
app.post('/v1/places/resolve',(req,res)=>{
  const ids=z.array(z.string().max(36)).max(500).safeParse(req.body?.ids);
  if(!ids.success)return res.sendStatus(400);
  res.json(ids.data.map(id=>({id,place:resolve(id)})));
});
app.post('/v1/reports',async(req,res)=>{
  const parsed=z.object({requestId:z.guid(),placeId:z.guid(),note:z.string().max(1000),
    reason:z.enum(['wrong_branch','closed','price_or_name_changed','broken_video','other'])}).safeParse(req.body);
  if(!parsed.success || !resolve(parsed.data.placeId))return res.sendStatus(400);
  const {requestId,placeId,reason,note}=parsed.data;
  await db.query('insert into reports(request_id,place_id,reason,note) values($1,$2,$3,$4) on conflict do nothing',
    [requestId,placeId,reason,note]);
  res.sendStatus(201);
});
app.use('/v1',(_,res)=>res.sendStatus(404));
app.use(express.static(dist));
app.get('/{*path}',(_,res)=>res.sendFile(dist+'index.html'));
app.listen(4187,'127.0.0.1',()=>console.log('http://'+host));
