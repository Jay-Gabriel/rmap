import {Image} from 'react-native';
import {router} from 'expo-router';
import {LayoutDashboard, UserRound, FolderHeart, Clapperboard, Store, ClipboardList, ShieldCheck,
  UserPlus, Map, LogOut, ExternalLink, type LucideIcon} from 'lucide-react';
import {media} from '../lib/rmapStore';
import {profileCss} from './Profile';
import type {Fields} from './Editor';

export const icons:Record<string,LucideIcon>={
  home:LayoutDashboard,reviewer:UserRound,collection:FolderHeart,video:Clapperboard,
  place:Store,history:ClipboardList,review:ShieldCheck,invite:UserPlus
};
const css=`
.rm.dash{display:grid;grid-template-rows:76px minmax(0,1fr);grid-template-columns:240px minmax(0,1fr);overflow:hidden}
.dash header{grid-column:1/-1;display:flex;align-items:center;background:#fffefa;padding-right:clamp(20px,3vw,56px);gap:20px}
.dash .brand{width:240px;justify-content:flex-start;padding-left:28px}
.dash header>div{width:auto;padding:0;margin:0;gap:12px}
.dash header .identity{margin-left:auto}
.dash .who{display:grid;line-height:1.4;max-width:25vw}
.dash .who>*{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dash .portrait{width:44px;height:44px;border-radius:50%;background:#ffe2ca;display:grid;place-items:center;color:#963520;overflow:hidden;font-weight:700}
.dash nav{background:#fffefa;display:flex;flex-direction:column;padding:28px 16px 20px;border-right:1px solid var(--line);gap:6px;overflow:auto}
.dash nav button{color:#695244;gap:14px;padding:13px 16px;min-height:50px}
.dash nav .active{background:#ffe5d5;color:#ae351c}
.dash nav .foot{margin-top:auto;padding-top:28px}
.dash nav .foot button:last-child{border-top:1px solid var(--line);border-radius:0}
.dash main{width:100%;min-width:0;margin:0;padding:clamp(24px,3vw,56px);overflow:auto;overflow-wrap:anywhere}
.dash main .stack{grid-template-columns:minmax(0,1fr);align-content:start;gap:20px}
.dash main>.stack>.box{min-width:0}
.dash .heading{display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap}
.dash .heading h1{line-height:1.3;margin-bottom:6px}
.dash .metrics,.dash .tiles{display:grid;gap:20px;grid-template-columns:repeat(auto-fit,minmax(min(205px,100%),1fr))}
.dash .tiles{grid-template-columns:repeat(auto-fit,minmax(min(max(310px,24% - 16px),100%),1fr))}
.dash .metric{align-items:flex-start;flex-direction:column;padding:22px;color:inherit;gap:8px}
.dash .metric b{font-size:32px;line-height:1.15}
.dash .metric svg{color:#bb4025}
.dash .box{border-radius:20px}
.dash .record{display:flex;align-items:center;gap:16px;padding:18px 22px;flex-wrap:wrap}
.dash .record+.record{border-top:1px solid var(--line)}
.dash .record>div:first-child{flex:1 1 260px;min-width:0}
.dash .record small{display:block}
.dash .badge{font-weight:600;display:inline-flex;align-items:center;gap:7px;color:#38604b;background:#e3f2e5;font-size:13px;padding:5px 12px;border-radius:24px}
.dash .badge:before{content:'';width:7px;height:7px;border-radius:50%;background:currentColor}
.dash .muted{background:#f5eee6;color:#775a47}
.dash .collection-tile{display:flex;flex-direction:column;min-width:0}
.dash .cover{height:clamp(155px,13vw,224px);position:relative;display:flex;justify-content:center;align-items:center;overflow:hidden}
.dash .cover .badge{position:absolute;top:16px;right:16px;background:#fffefa}
.dash .illustrated{background:radial-gradient(circle at 50% 90%,#fff7dc 0 36%,transparent 36.3%),linear-gradient(125deg,#ffcfb3,#ffe8bb)}
.dash .collection-tile:nth-child(even) .illustrated{background:radial-gradient(circle at 50% 90%,#ffffe6 0 36%,transparent 36.3%),linear-gradient(125deg,#bddfc9,#edf0c2)}
.dash .tile-body{padding:22px;flex:1;display:flex;flex-direction:column;gap:10px}
.dash .tile-body h2{font-size:21px}
.dash .tile-body footer{margin-top:auto;padding-top:15px;border-top:1px solid var(--line);display:flex;align-items:center;justify-content:space-between}
.dash .tile-body p{margin-bottom:12px}
.dash .empty{text-align:center;padding:44px 16px}
.dash .empty>div{margin:auto}
.dash .mobile-actions{display:none}
.dash summary{cursor:pointer;min-height:44px}
.dash summary::marker{color:var(--coral)}
.dash .compact{margin-bottom:18px}
.dash .notice{margin-bottom:18px}
@media(max-width:960px){
 .rm.dash{grid-template-columns:minmax(0,1fr);grid-template-rows:68px minmax(0,1fr)}
 .dash nav,.dash .desktop-label{display:none}
 .dash .compact{display:block}
 .dash .mobile-actions{display:flex}
 .dash header{gap:8px;padding:0 14px}
 .dash .brand{padding:0;width:auto}
 .dash .identity{gap:6px}
 .dash .who{max-width:32vw;font-size:13px}
 .dash .who small{font-size:12px}
 .dash .portrait{width:34px;height:34px}
 .dash main{padding:18px 14px 60px}
 .dash .metrics{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
 .dash .metric{padding:14px}
 .dash .record{padding:16px;gap:8px}
 .dash .tile-body{padding:16px}
 .dash .heading{gap:12px}
 .dash .heading .primary{width:100%}
}
@media(max-width:430px){
 .dash header{gap:2px;padding:0 6px}
 .dash header .identity{gap:4px}
 .dash .who{max-width:26vw}
 .dash .mobile-actions button{padding:0}
}
`;

type ShellProps={
  tabs:Record<string,string>; tab:string; change:(key:string)=>void; logout:()=>void;
  name:string; role:string; avatar?:string; href?:string; children:React.ReactNode;
};
export function Dashboard({tabs,tab,change,logout,name,role,avatar,href,children}:ShellProps){
  const map=()=>router.replace('/');
  return <div className="rm dash"><style>{profileCss+css}</style>
    <header>
      <button className="brand" aria-label="RMap · Về bản đồ" onClick={map}>
        <Image source={require('../../assets/chibi/rmap-logo.png')} resizeMode="contain" style={{width:86,height:42}}/>
      </button>
      <strong className="desktop-label">Quản lý</strong>
      <div className="identity">
        {href&&<button aria-label="Xem trang công khai" onClick={()=>router.push(href)}>
          <span className="desktop-label">Xem trang công khai</span><ExternalLink size={18}/>
        </button>}
        <span className="portrait">{avatar?<img alt="" src={media(avatar)} className="photo"/>:name[0]}</span>
        <span className="who"><strong title={name}>{name}</strong><small>{role}</small></span>
      </div>
      <div className="mobile-actions"><button aria-label="Đăng xuất" onClick={logout}><LogOut size={19}/></button></div>
    </header>
    <nav aria-label="Quản lý">
      {Object.entries(tabs).map(([key,label])=>{
        const Icon=icons[key];
        return <button key={key} className={key===tab?'active':''} aria-current={key===tab?'page':undefined}
          onClick={()=>change(key)}><Icon size={20}/>{label}</button>;
      })}
      <div className="foot">
        <button onClick={map}><Map size={20}/>Về bản đồ</button>
        <button onClick={logout}><LogOut size={20}/>Đăng xuất</button>
      </div>
    </nav>
    <main>
      <select className="compact" aria-label="Menu quản lý" value={tab} onChange={e=>change(e.target.value)}>
        {Object.entries(tabs).map(([key,label])=><option key={key} value={key}>{label}</option>)}
      </select>
      {children}
    </main>
  </div>;
}

export function Cover({item,coffee,visible}:{item:Fields;coffee:boolean;visible:boolean}){
  const illustration=coffee?require('../../assets/food/iced-coffee.png'):require('../../assets/food/com-tam.png');
  return <div className={'cover'+(item.cover?'':' illustrated')}>
    {item.cover?<img src={media(item.cover)} alt="" className="photo"/>:
      <Image source={illustration} resizeMode="contain" style={{width:'80%',height:'85%'}}/>}
    <span className={'badge'+(visible?'':' muted')}>{visible?'Công khai':'Đang ẩn'}</span>
  </div>;
}
