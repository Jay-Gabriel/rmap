import React,{useState} from 'react';
import {router} from 'expo-router';
import {Image} from 'react-native';
import {ArrowLeft,Share2,Play,ChevronRight} from 'lucide-react';
import type {Place,VideoCard} from '../data/mockData';

const background=require('../../assets/chibi/watercolor-map-bg.jpg');
const cat=require('../../assets/chibi/cat-peek.png');
const css=`
.rm{height:100%;overflow:auto;background:#fff9f1;color:#35271f;font:15px/1.55 'Be Vietnam Pro',Arial,sans-serif;--coral:#bb4025;--line:#eedecd}
.rm *{box-sizing:border-box}
.rm main,.rm header>div{width:min(1100px,94%);margin:auto}
.rm main{padding:24px 0 80px}
.rm header{background:#fffdf9ed;position:sticky;top:0;z-index:3;border-bottom:1px solid var(--line);backdrop-filter:blur(12px)}
.rm .row,.rm header>div,.rm .tabs{display:flex;align-items:center;flex-wrap:wrap;gap:10px}
.rm header>div,.rm .spread{justify-content:space-between}
.rm header>div{padding:9px 0;flex-wrap:nowrap}
.rm a,.rm button{font:inherit;color:var(--coral);font-weight:600;border:0;background:none;text-decoration:none;cursor:pointer;min-height:44px;min-width:44px;display:inline-flex;align-items:center;justify-content:center;gap:7px;padding:8px;border-radius:14px}
.rm button:hover,.rm a:hover,.rm .active{background:#ffe7d9}
.rm button:disabled{opacity:.54;cursor:default}
.rm .primary{background:#c04529;color:white;padding:12px 20px;border-radius:28px}
.rm .primary:hover{background:#95351f}
.rm .outline{border:1px solid #e9cebd;padding:10px 16px;border-radius:26px}
.rm .box,.rm .card{background:#fffefa;border:1px solid var(--line);border-radius:24px;overflow:hidden;box-shadow:0 5px 16px #7c351008}
.rm .card{color:inherit;text-align:left;display:flex;flex-direction:column;align-items:flex-start;justify-content:flex-start;padding:20px;gap:8px;min-width:0;font-weight:400}
.rm .grid{display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(min(290px,100%),1fr))}
.rm .grid>*{min-width:0}
.rm .pad{padding:24px}
.rm h1,.rm h2,.rm h3,.rm p{margin:0;overflow-wrap:anywhere}
.rm h1{font-size:clamp(25px,3vw,36px);letter-spacing:-.04em}
.rm h2{font-size:22px;letter-spacing:-.03em}
.rm h3{font-size:17px}
.rm section{margin-top:24px}
.rm section>.row:first-child{margin-bottom:12px}
.rm small,.rm .sub{font-size:14px;color:#715d50}
.rm .accent{color:var(--coral);font-weight:bold}
.rm .poster{position:relative;overflow:hidden;pointer-events:none;background:linear-gradient(115deg,#ffd7b7,#fff0ce);height:160px;display:flex;align-items:center;align-items:flex-end;justify-content:flex-end;padding:0 8%}
.rm .poster img,.rm .photo{width:100%;height:100%;object-fit:cover}
.rm .poster>img{position:absolute;inset:0}
.rm .avatar{width:105px;height:105px;margin-top:-60px;position:relative;border-radius:50%;border:5px solid white;background:#ffeadc;display:grid;place-items:center;font-size:36px;color:#983d25;font-weight:700;overflow:hidden}
.rm .tabs{flex-wrap:nowrap;overflow:auto;padding:8px 0;border-bottom:1px solid var(--line);margin:12px 0;white-space:nowrap}
.rm .tabs button{color:#67493c;padding:0 16px}
.rm .tabs .active{color:#a8351c}
.rm .chip{display:inline-flex;align-items:center;gap:6px;font-weight:600;background:#ffeddf;padding:7px 12px;border-radius:20px;color:#943a22;font-size:14px}
.rm .toast{position:fixed;bottom:22px;left:50%;transform:translateX(-50%);background:#35271f;color:white;border-radius:18px;padding:12px 20px;z-index:5}
.rm .clip{display:grid;grid-template-columns:48px 1fr auto;align-items:center;gap:16px;padding:18px 24px;border-bottom:1px solid var(--line)}
.rm .clip:last-child{border:0}
.rm .play{background:#ffeadb;border-radius:50%;width:46px;height:46px;display:grid;place-items:center;color:var(--coral)}
.rm input,.rm select,.rm textarea{font:inherit;border:1px solid #dac8b7;background:white;color:inherit;min-height:44px;border-radius:12px;padding:10px;width:100%;min-width:0}
.rm label{display:block;min-height:44px;margin:12px 0;font-weight:600}
.rm input[type=checkbox]{min-height:auto;width:20px;height:20px;vertical-align:middle;accent-color:#ba4225}
.rm .stack{display:grid;gap:14px}
.rm .manage{display:grid;grid-template-columns:230px minmax(0,1fr);gap:24px}
.rm nav button{justify-content:flex-start;width:100%}
.rm .compact{display:none}
.rm .thumb{width:112px;height:86px;border-radius:14px;object-fit:cover}
.rm .preview{overflow-wrap:anywhere;white-space:pre-line}
@media(max-width:760px){
.rm{font-size:14px}
.rm main{padding-top:14px}
.rm .pad,.rm .card{padding:16px}
.rm .box,.rm .card{border-radius:18px}
.rm .poster{height:128px}
.rm h2{font-size:18px}
.rm .grid,.rm .manage{grid-template-columns:minmax(0,1fr)}
.rm .clip{grid-template-columns:36px 1fr;padding:16px;gap:8px}
.rm .clip>a{grid-column:2;justify-self:start;padding:0}
.rm .play{width:34px;height:34px}
.rm header>div,.rm .row{gap:6px}
.rm .wide,.rm nav{display:none}
.rm .compact{display:block}
.rm header button{padding:4px}
.rm .tabs{gap:2px}
.rm .tabs button{padding:0 12px}
}`;
export function Page({title,children,action,back}:{title:string;children:React.ReactNode;action?:React.ReactNode;back?:()=>void}){
  const [message,set]=useState('');
  async function share(){
    try{await navigator.clipboard.writeText(location.href);set('Đã sao chép liên kết')}
    catch{set('Không sao chép được. Hãy dùng thanh địa chỉ.')}
    setTimeout(()=>set(''),3000);
  }
  return <div className="rm"><style>{css}</style><header><div>
    <button aria-label="Quay lại" onClick={back??(()=>router.canGoBack()?router.back():router.replace('/'))}><ArrowLeft size={19}/> <span className="wide">{title==='Reviewer'?'Bản đồ':'Quay lại'}</span></button>
    <div className="row"><strong className="accent">RMap</strong> · {title}</div>
    <div className="row">{action}{title!=="Quản lý"&&<button aria-label="Chia sẻ" onClick={share}><Share2 size={18}/><span className="wide">Chia sẻ</span></button>}</div>
  </div></header><main>{children}</main>{message && <div role="status" className="toast">{message}</div>}</div>;
}
export function Poster({src}:{src?:string}){
  return <div className="poster">{src?<img alt="" src={src}/>:<><Image source={background} resizeMode="cover" style={{position:'absolute',left:0,top:0,width:"100%",height:"100%",opacity:0.55}}/>
      <Image source={cat} resizeMode="contain" style={{width:120,height:106}}/></>}</div>;
}
export function Notice({text}:{text:string}){
  return <div className="box pad" role="status">{text} <button onClick={()=>location.reload()}>Thử lại</button></div>;
}
export function Clip({place,v,author=false}:{place:Place;v:VideoCard;author?:boolean}){
  return <div className="clip"><span className="play"><Play size={18}/></span><div>
    <button style={{padding:0,minHeight:44,textAlign:'left'}} onClick={()=>router.push(author?'/reviewers/'+v.reviewerSlug:'/places/'+place.id+'?reviewer='+v.reviewerSlug)}>
      {author?v.reviewerName:place.name}<ChevronRight size={16}/></button>
    <p>{v.note}</p><small>Đăng {v.postedAt.split('-').reverse().join('/')}</small>
  </div><a className="outline" href={v.tiktokUrl} target="_blank" rel="noreferrer">Xem TikTok ↗</a></div>;
}
