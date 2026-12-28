import React,{useState} from 'react';
import {router} from 'expo-router';
import {Image} from 'react-native';
import {ArrowLeft,CaretRight,Play,ShareNetwork,UserCircle} from '@phosphor-icons/react';
import {galleryCss} from './galleryCss';
import {publicAsset} from '../lib/rmapStore';
import type {Place,VideoCard} from '../data/mockData';

const background=require('../../assets/chibi/watercolor-map-bg.jpg');
const cat=require('../../assets/chibi/cat-peek.png');
export const profileCss=`
.rm{height:100%;overflow:auto;background:#FBF8F3;color:#161615;font:14.5px/1.55 'Be Vietnam Pro',system-ui,sans-serif;--coral:#F25433;--line:rgba(22,22,21,.08)}
.rm *{box-sizing:border-box}
.rm main,.rm header>div{width:min(1120px,94%);margin:auto}
.rm main{padding:20px 0 72px}
.rm header{background:rgba(255,255,255,.92);position:sticky;top:0;z-index:3;border-bottom:1px solid var(--line);backdrop-filter:blur(12px)}
.rm .row,.rm header>div,.rm .tabs{display:flex;align-items:center;flex-wrap:wrap;gap:10px}
.rm header>div,.rm .spread{justify-content:space-between}
.rm header>div{min-height:56px;padding:6px 0;flex-wrap:nowrap}
.rm a,.rm button{font:inherit;color:#161615;font-weight:600;border:0;background:none;text-decoration:none;cursor:pointer;min-height:40px;min-width:40px;display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:0 10px;border-radius:10px;transition:background-color 140ms ease,color 140ms ease}
.rm button:hover,.rm a:hover,.rm .active{background:#F3EEE7}
.rm button:disabled{opacity:.5;cursor:default}
.rm .primary{background:linear-gradient(#F25433,#E24626) padding-box,linear-gradient(#D94323 40%,#BA3216) border-box;border:1px solid transparent;color:#fff;padding:0 18px;border-radius:999px;box-shadow:inset 0 1px 0 rgba(255,255,255,.24),0 1px 1px rgba(22,22,21,.08),0 2px 6px -2px rgba(226,70,38,.28)}
.rm .primary:hover{filter:brightness(1.03);background:linear-gradient(#F25433,#E24626) padding-box,linear-gradient(#D94323 40%,#BA3216) border-box}
.rm .outline{background:linear-gradient(#fff,#FAF9F6) padding-box,linear-gradient(rgba(22,22,21,.1) 40%,rgba(22,22,21,.16)) border-box;border:1px solid transparent;color:#363532;padding:0 16px;border-radius:999px;box-shadow:inset 0 1px 0 #fff,0 1px 1px rgba(22,22,21,.03)}
.rm .outline:hover{color:#161615}
.rm .box,.rm .card{background:#FFFFFF;border:1px solid var(--line);border-radius:20px;overflow:hidden}
.rm .card{color:inherit;text-align:left;display:flex;flex-direction:column;align-items:flex-start;justify-content:flex-start;padding:16px;gap:8px;min-width:0;font-weight:400}
.rm .grid{display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(min(280px,100%),1fr))}
.rm .grid>*{min-width:0}
.rm .pad{padding:20px}
.rm h1,.rm h2,.rm h3,.rm p{margin:0;overflow-wrap:anywhere}
.rm h1{font-size:clamp(24px,2.8vw,34px);letter-spacing:-.03em}
.rm h2{font-size:19px;letter-spacing:-.02em}
.rm h3{font-size:16px}
.rm section{margin-top:20px}
.rm section>.row:first-child{margin-bottom:12px}
.rm small,.rm .sub{font-size:13px;color:#575550}
.rm .accent{color:var(--coral);font-weight:600}
.rm .tabs{flex-wrap:nowrap;overflow:auto;padding:4px 0;border-bottom:1px solid var(--line);margin:12px 0;white-space:nowrap}
.rm .tabs button{color:#575550;padding:0 14px}
.rm .tabs .active{color:#161615}
.rm .chip{display:inline-flex;align-items:center;gap:6px;font-weight:500;background:#F3EEE7;padding:5px 11px;border-radius:999px;color:#161615;font-size:13px}
.rm .toast{position:fixed;bottom:22px;left:50%;transform:translateX(-50%);background:#161615;color:#fff;border-radius:999px;padding:10px 18px;z-index:5;font-size:13.5px}
.rm input,.rm select,.rm textarea{font:inherit;border:1px solid rgba(22,22,21,.14);background:#fff;color:#161615;min-height:42px;border-radius:10px;padding:10px;width:100%;min-width:0}
.rm label{display:block;min-height:42px;margin:12px 0;font-weight:600}
.rm input[type=checkbox]{min-height:auto;width:18px;height:18px;vertical-align:middle;accent-color:#F25433}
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
export function Page({title,children,action,back,mapUrl}:{mapUrl?:string;title:string;children:React.ReactNode;action?:React.ReactNode;back?:()=>void}){
  const [message,set]=useState('');
  async function share(){
    try{await navigator.clipboard.writeText(location.href);set('Đã sao chép liên kết')}
    catch{set('Không sao chép được. Hãy dùng thanh địa chỉ.')}
    setTimeout(()=>set(''),3000);
  }
  const goBack=back??(()=>router.canGoBack()?router.back():router.replace('/'));
  const gallery=title==='Reviewer'||title==='Chi nhánh';
  const shareButton=<button aria-label="Chia sẻ" onClick={share}><ShareNetwork size={18}/><span className="wide">Chia sẻ</span></button>;
  return <div className={title==='Chi nhánh'?'rm gallery branch':gallery?'rm gallery':'rm'}><style>{profileCss}{gallery&&galleryCss}</style><header><div>
    {!mapUrl&&<button className="back" aria-label="Quay lại" onClick={goBack}><ArrowLeft size={19}/> <span className="wide">Quay lại</span></button>}
    {gallery?<><button className="logo" aria-label="Bản đồ RMap" onClick={()=>router.push('/')}><Image source={require('../../assets/chibi/rmap-logo.png')} resizeMode="contain" style={{width:102,height:34}}/></button>
      <div className="row wide links">{['Khám phá','Bộ sưu tập','Đã lưu'].map((label,i)=><button key={label} onClick={()=>router.push(['/', '/?tab=collections','/?tab=saved'][i])}>{label}</button>)}</div>
      </>:<div className="row"><strong className="accent">RMap</strong> · {title}</div>}
    <div className="row">
      {!mapUrl&&action}{!mapUrl&&title!=="Quản lý"&&shareButton}{gallery&&<button aria-label="Quản lý" onClick={()=>router.push('/manage')}><UserCircle size={20}/></button>}</div>
  </div></header><main>
    {mapUrl&&<div className="branch-tools">
      <button onClick={()=>router.replace(mapUrl)}><ArrowLeft size={19}/>Quay lại bản đồ</button>
      <div className="row">{action}{shareButton}</div>
    </div>}
    {children}</main>{message && <div role="status" className="toast">{message}</div>}</div>;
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
  const [failed,setFailed]=useState('');
  const cover=v.thumbnailUrl && failed!==v.thumbnailUrl ? v.thumbnailUrl : undefined;
  return <article className={cover?'clip with-cover':'clip'}>
    <a aria-label={'Xem TikTok · '+v.note} href={v.tiktokUrl} target="_blank" rel="noreferrer">
      {cover?<img src={cover} alt="" loading="lazy" className="photo" onError={()=>setFailed(cover)}/>:
        <Art src={demo?undefined:publicAsset(place.category==='cafe'?'/pins/drink.svg':'/pins/meal.svg')} tile={demo?Number(demo[1])-1:undefined}/>}<span className="play"><Play size={18} weight="fill"/></span>
    </a>
    <button onClick={()=>router.push(author?'/reviewers/'+v.reviewerSlug:'/places/'+place.id+'?reviewer='+v.reviewerSlug)}>
      {author?(v.reviewerName===v.reviewerSlug?'@'+v.reviewerSlug:v.reviewerName):place.name}
      {!author&&<CaretRight size={15} weight="bold"/>}</button>
    {(!author || (v.note!==place.shortStreet && v.note!==place.address)) && <p>{v.note}</p>}
    <small>{!author && 'Đăng '}{v.postedAt.split('-').reverse().join('/')}</small>
  </article>;
}
