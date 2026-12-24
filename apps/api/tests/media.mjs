import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const base=process.env.EXPO_PUBLIC_API_URL;
assert.equal(new URL(base).hostname,'localhost');
const cookie='rmap='+readFileSync(process.env.E+'/may.cookie','utf8').trim();
const origin=process.env.CORS_ORIGIN;
async function upload(body,status,rights=true){
  const res=await fetch(base+'/media',{method:'POST',body,headers:{cookie,origin,'X-Image-Rights':rights?'confirmed':'',
    'Content-Type':typeof body==='string'?'application/json':'image/png'}});
  console.log('Upload',body.length,res.status);
  assert.equal(res.status,status);
  return res.json();
}
const png=readFileSync('../web/assets/chibi/cat-jump.png');
await upload(png,400,false);
await upload(Buffer.from('bad image'),400);
await upload(Buffer.alloc(5242881),413);
await upload(JSON.stringify({url:'https://127.0.0.1/image.png'}),400);
const {id}=await upload(png,201);
assert.equal((await fetch(base+'/media/'+id)).status,401);
const image=await fetch(base+'/media/'+id,{headers:{cookie}});
assert.equal(image.headers.get('content-type'),'image/webp');
assert.ok((await image.arrayBuffer()).byteLength);
console.log('PASS private media');
