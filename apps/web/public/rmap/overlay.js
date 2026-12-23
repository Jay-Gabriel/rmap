import {saigon} from './saigon.js'
export function mountRMap(map,options={}){
const host=document.createElement('div')
host.style.cssText='position:absolute;inset:0;pointer-events:none;overflow:hidden'
map.getCanvas().after(host)
const root=host.attachShadow({mode:'open'})
const sheet=document.createElement('style')
sheet.textContent=`#art{position:absolute;inset:0}#art{pointer-events:none;overflow:hidden}.pic{position:absolute;transform:translate(-50%,-80%);filter:drop-shadow(0 3px 2px #64361822)}.pic img{width:100%;display:block}.spot{border:0;padding:0;background:none;cursor:pointer;pointer-events:auto}.spot span{position:absolute;top:92%;left:50%;transform:translateX(-50%);white-space:nowrap;max-width:185px;text-overflow:ellipsis;overflow:hidden;background:#fffaf0;border-radius:16px;padding:4px 9px;font:600 12px system-ui;color:#593123}.spot:hover span{background:#ffdbbf}.cat{transform:translate(-50%,-71%);transition:left .3s,top .3s}.cat:after{content:"";position:absolute;background:#ff6748;border:2px solid white;border-radius:50%;width:10px;height:10px;left:calc(50% - 7px);top:65%}
`
const art=document.createElement('div');art.id='art';root.append(sheet,art)
const flags={trees:true,land:true,kitty:true,...options},$=k=>({checked:flags[k]})
const images=Object.fromEntries(["ben-thanh","notre-dame","tree","blossom","building","run","peek","paws"].map(k=>[k,new URL('./assets/'+k+'.png',import.meta.url).href]))
const landmarks=options.landmarks??saigon
for(const [,,key] of landmarks) if(/^[a-z0-9_-]*$/i.test(key)) images[key]=new URL('./assets/'+key+'.png',import.meta.url).href
let cat=options.cat??map.getCenter().toArray(),points=[],disposed=false
const project=p=>map.project(p),unproject=(x,y)=>map.unproject([x,y]).toArray(),live=true
function move(){for(let [el,p] of points){let a=project(p);el.style.left=a.x+'px';el.style.top=a.y+'px'}}
function paint(){
 if(disposed||!map.getLayer('rmap-local-poi'))return;const innerWidth=host.clientWidth,innerHeight=host.clientHeight;
 art.replaceChildren();points=[];let used=[],zoom=live?map.getZoom():14.4
 function place(p,key,size,name,force=false){
 let a=project(p);if(a.x< -50||a.x>innerWidth+50||a.y<0||a.y>innerHeight+50)return
 if(name&&used.some(b=>b.label&&Math.abs(a.x-b.x)<165&&Math.abs(a.y-b.y)<100))return; if(!force&&used.some(b=>Math.hypot(a.x-b.x,a.y-b.y)<(size+b.size)*.49+12))return
 used.push({...a,size,label:!!name});let el=document.createElement(name?'button':'div');if(name)el.type='button';el.className='pic'+(name?' spot':'')+(key==='run'?' cat':'');el.style.width=size+'px';let im=new Image();im.src=images[key];im.alt='';el.append(im)
 if(name){let t=document.createElement('span');t.textContent=name;el.append(t);el.onclick=()=>{options.onPlace?.({name,coordinates:p});cat=p;paint()}}
 art.append(el);points.push([el,p])}
 if($('kitty').checked){place(cat,'run',72,null,true);let c=project(cat);place(unproject(c.x+49,c.y+21),'paws',48,null,true)}
 if($('land').checked&&zoom>=12){
 for(let [a,b,key,n] of landmarks)place([a,b],key,Math.min(142,Math.max(86,innerWidth*.105))*Math.min(1,zoom/14),n,false)
 if(live){let count=0
 for(let f of map.queryRenderedFeatures({layers:['rmap-local-poi']})){
 let p=f.geometry.coordinates,n=f.properties['name:vi']||f.properties.name
 if(!n||f.geometry.type!=='Point'||landmarks.some(([a,b])=>Math.hypot(a-p[0],b-p[1])<.0017)||used.some(a=>Math.hypot(a.x-project(p).x,a.y-project(p).y)<190))continue
 place(p,'building',64,n);if(++count>=Math.max(2,innerWidth/310))break
 }}}
 if($('trees').checked){
 if(live&&zoom>=11){
 let step=zoom>15?57:45
 for(let v=26;v<innerHeight;v+=step)for(let u=18;u<innerWidth;u+=step){
 let a=u+12*Math.sin(u+v),b=v+10*Math.cos(u-v);if(!map.queryRenderedFeatures([a,b],{layers:['green','trees','garden']}).length)continue
 place(unproject(a,b),(u+v)%7===0?'blossom':'tree',39+10*Math.sin(u*v))
 }}}
 move()}

function click(e){if(options.followClick!==false&&!e.originalEvent?.target?.closest?.('button,.maplibregl-marker')){cat=e.lngLat.toArray();paint()}}
const events={idle:paint,move:move,click,resize:paint}
for(const [n,fn] of Object.entries(events))map.on(n,fn)
paint()
return {setCat(p){cat=p;paint()},setVisible(key,value){flags[key]=value;paint()},destroy(){disposed=true;for(const [n,fn] of Object.entries(events))map.off(n,fn);host.remove();points=[]}}
}