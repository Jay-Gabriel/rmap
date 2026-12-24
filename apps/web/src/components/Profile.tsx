import React,{useState} from 'react';
import {router} from 'expo-router';
import {Image} from 'react-native';
import {ArrowLeft,Share2,Play,ChevronRight,UserRound} from 'lucide-react';
import {galleryCss} from './galleryCss';
import type {Place,VideoCard} from '../data/mockData';

const background=require('../../assets/chibi/watercolor-map-bg.jpg');
const cat=require('../../assets/chibi/cat-peek.png');
export const profileCss=`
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
.rm .tabs{flex-wrap:nowrap;overflow:auto;padding:8px 0;border-bottom:1px solid var(--line);margin:12px 0;white-space:nowrap}
.rm .tabs button{color:#67493c;padding:0 16px}
.rm .tabs .active{color:#a8351c}
.rm .chip{display:inline-flex;align-items:center;gap:6px;font-weight:600;background:#ffeddf;padding:7px 12px;border-radius:20px;color:#943a22;font-size:14px}
.rm .toast{position:fixed;bottom:22px;left:50%;transform:translateX(-50%);background:#35271f;color:white;border-radius:18px;padding:12px 20px;z-index:5}
.rm input,.rm select,.rm textarea{font:inherit;border:1px solid #dac8b7;background:white;color:inherit;min-height:44px;border-radius:12px;padding:10px;width:100%;min-width:0}
.rm label{display:block;min-height:44px;margin:12px 0;font-weight:600}
.rm input[type=checkbox]{min-height:auto;width:20px;height:20px;vertical-align:middle;accent-color:#ba4225}
.rm .stack{display:grid;gap:14px}
.rm nav button{justify-content:flex-start;width:100%}
.rm .compact{display:none}
.rm .thumb{width:112px;height:86px;border-radius:14px;object-fit:cover}
.rm .preview{overflow-wrap:anywhere;white-space:pre-line}
@media(max-width:760px){
.rm{font-size:14px}
.rm main{padding-top:14px}
.rm .pad,.rm .card{padding:16px}
.rm .box,.rm .card{border-radius:18px}
.rm h2{font-size:18px}
.rm .grid{grid-template-columns:minmax(0,1fr)}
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
  const gallery=title==='Reviewer'||title==='Chi nhánh';
  return <div className={gallery?'rm gallery':'rm'}><style>{profileCss}{gallery&&galleryCss}</style><header><div>
    <button aria-label="Quay lại" onClick={back??(()=>router.canGoBack()?router.back():router.replace('/'))}><ArrowLeft size={19}/> {!gallery&&<span className="wide">Quay lại</span>}</button>
    {gallery?<><button aria-label="Bản đồ RMap" onClick={()=>router.push('/')}><Image source={require('../../assets/chibi/rmap-logo.png')} resizeMode="contain" style={{width:100,height:46}}/></button>
      <div className="row wide links">{['Khám phá','Bộ sưu tập','Đã lưu'].map((label,i)=><button key={label} onClick={()=>router.push(['/', '/?tab=collections','/?tab=saved'][i])}>{label}</button>)}</div>
      </>:<div className="row"><strong className="accent">RMap</strong> · {title}</div>}
    <div className="row">{action}{title!=="Quản lý"&&<button aria-label="Chia sẻ" onClick={share}><Share2 size={18}/><span className="wide">Chia sẻ</span></button>}{gallery&&<button aria-label="Quản lý" onClick={()=>router.push('/manage')}><UserRound size={20}/></button>}</div>
  </div></header><main>{children}</main>{message && <div role="status" className="toast">{message}</div>}</div>;
}
export function Art({src,tile}:{src?:string;tile?:number}){
  const [failed,setFailed]=useState('');
  return <span className="frame" aria-hidden="true">{src&&failed!==src?<img className="photo" src={src} alt="" onError={()=>setFailed(src)}/>:
    tile!=null?<><span className="sprite"><Image source={require('../../assets/gallery.webp')} resizeMode="stretch"
      style={{position:'absolute',width:'200%',height:'400%',left:tile%2?'-100%':0,top:('-'+Math.floor(tile/2)*100+'%') as `${number}%`}}/></span><span className="credit">Ảnh minh họa</span></>:
    <><Image source={background} resizeMode="cover" style={{position:'absolute',inset:0,opacity:.65}}/>
      <Image source={cat} resizeMode="contain" style={{width:'36%',height:'90%'}}/></>}</span>;
}
export function PlaceArt({place}:{place:Place}){
  const demo=/^bbbbbbb([1-5])-bbbb-bbbb-bbbb-bbbbbbbbbbb\1$/.exec(place.id);
  return <Art src={place.coverImageUrl} tile={demo?[1,2,3,5,6][Number(demo[1])-1]:undefined}/>;
}
export function Notice({text}:{text:string}){
  return <div className="box pad" role="status">{text} <button onClick={()=>location.reload()}>Thử lại</button></div>;
}
export function Clip({place,v,author=false}:{place:Place;v:VideoCard;author?:boolean}){
  const demo=/^740000000000000000([1-7])$/.exec(v.video_key);
  return <article className="clip">
    <a aria-label={'Xem TikTok · '+v.note} href={v.tiktokUrl} target="_blank" rel="noreferrer">
      <Art tile={demo?Number(demo[1])-1:undefined}/><span className="play"><Play size={19} fill="white"/></span>
    </a>
    <button onClick={()=>router.push(author?'/reviewers/'+v.reviewerSlug:'/places/'+place.id+'?reviewer='+v.reviewerSlug)}>
      {author?v.reviewerName:place.name}<ChevronRight size={16}/></button>
    <p>{v.note}</p><small>Đăng {v.postedAt.split('-').reverse().join('/')}</small>
  </article>;
}
