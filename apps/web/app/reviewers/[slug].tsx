import {router,useLocalSearchParams} from 'expo-router';
import {useState} from 'react';
import {CaretRight,CheckCircle,MapTrifold} from '@phosphor-icons/react';
import {media,useRMapStore} from '../../src/lib/rmapStore';
import {DitherAvatar} from '../../src/components/DitherAvatar';
import {Clip,Notice,Page,Art,PlaceArt} from '../../src/components/Profile';

import {Image} from 'react-native';
const ideas=[
  ['hoc-lam-viec','Học và làm việc',require('../../assets/food/iced-coffee.png')],
  ['tu-tap','Hẹn hội bạn thân',require('../../assets/food/banh-mi.png')],
  ['hen-ho','Hẹn hò ngọt ngào',require('../../assets/food/cake.png')],
  ['gia-dinh','Bữa cơm gia đình',require('../../assets/food/com-tam.png')],
  ['chup-anh','Góc chụp ảnh đẹp',require('../../assets/food/matcha-iced.png')],
  ['nhau-dem','Ăn khuya',require('../../assets/food/noodles.png')]
] as const;
export default function Reviewer(){
  const {slug}=useLocalSearchParams<{slug:string}>();
  const {places,getReviewerBySlug,error,loading}=useRMapStore();
  const [tab,setTab]=useState(0);
  const [purpose,filter]=useState('');
  const r=getReviewerBySlug(slug);
  if(!r)return <Page title="Reviewer"><Notice text={error||(loading?'Đang tải…':'Không tìm thấy reviewer')}/></Page>;
  const list=places.filter(p=>p.videoCards.some(v=>v.reviewerSlug===slug));
  const clips=list.flatMap(place=>place.videoCards.filter(v=>v.reviewerSlug===slug).map(v=>({place,v})))
    .sort((a,b)=>b.v.postedAt.localeCompare(a.v.postedAt));
  const videos=[...new globalThis.Map(clips.map(entry=>[entry.v.video_key,entry])).values()];
  const featured=list.find(p=>p.id===r.featuredPlaceId);
  const map='/?reviewer='+encodeURIComponent(slug);
  const picks=ideas.map(([id,label,icon])=>({id,label,icon,count:list.filter(p=>p.purposeTags.includes(id)).length})).filter(i=>i.count);
  function choose(index:number,key=''){
    filter(key);
    setTab(index);
    requestAnimationFrame(()=>document.querySelector('.rm .tabs')?.scrollIntoView({block:'start'}));
  }
  return <Page title="Reviewer" back={()=>router.canGoBack()?router.back():router.replace('/')}>
    <div className="bento">
      <div className="lead">
        <div className="hero">
          <Art src={media(r.cover)} tile={r.id==='11111111-1111-1111-1111-111111111111'?0:r.id==='22222222-2222-2222-2222-222222222222'?7:undefined}/>
          <div><div className="row">
            <span className="avatar"><DitherAvatar seed={r.slug} src={r.avatarUrl||null} size={40} alt={r.name}/></span>
            <div><h1>{r.name} {r.verified&&<CheckCircle aria-label="Đã xác minh" size={22} weight="fill"/>}</h1>{r.handle} · {r.city}</div>
          </div>
          {r.bio&&<p>{r.bio}</p>}
          <a style={{marginTop:16}} href={'https://www.tiktok.com/'+r.handle} target="_blank" rel="noreferrer">Xem TikTok ↗</a></div>
        </div>
        <div className="row spread rail">
          <div className="row"><button onClick={()=>choose(1)}>{list.length} quán đã review</button>
          <button onClick={()=>choose(3)}>{videos.length} video</button>
          <button onClick={()=>choose(2)}>{r.collections.length} bộ sưu tập</button></div>
          <button className="primary" disabled={!list.length} onClick={()=>router.push(map)}><MapTrifold size={18} weight="fill"/>Xem {list.length} quán trên bản đồ</button>
        </div>
      </div>
      <aside className="panel ideas">
        <Image source={require('../../assets/chibi/title-cat.png')} accessibilityLabel="Nay đi đâu?" resizeMode="contain" style={{height:90,width:'100%'}}/>
        {picks.slice(0,4).map(i=><button key={i.id} onClick={()=>choose(1,i.id)}>
          <Image source={i.icon} resizeMode="contain" style={{width:'24%',height:72}}/>
          <span>{i.label}<small>{i.count} quán</small></span><CaretRight size={18} weight="bold"/>
        </button>)}
        {!picks.length&&<p>Chưa có gợi ý từ reviewer này.</p>}
      </aside>
    </div>
    <div className="tabs">{['Tổng quan','Quán đã review','Bộ sưu tập','Video'].map((t,i)=>
      <button key={t} aria-pressed={tab===i} className={tab===i?'active':''} onClick={()=>choose(i)}>{t}</button>)}</div>
    {tab===0 && featured && <section className="row spread box pad">
      <div><strong className="accent">Quán nổi bật</strong><h3>{featured.name}</h3><small>{featured.address}</small></div>
      <div className="row">{featured.directionsEnabled&&<a className="outline" target="_blank" rel="noreferrer" href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(featured.mapsQuery)}>Chỉ đường</a>}
        <button className="primary" onClick={()=>router.push('/places/'+featured.id+'?reviewer='+slug)}>Xem hồ sơ quán →</button></div>
    </section>}
    {tab===1&&purpose&&<button className="chip" onClick={()=>filter('')}>{picks.find(i=>i.id===purpose)?.label} ×</button>}
    {tab===1 && <section className="grid">{list.filter(p=>!purpose||p.purposeTags.includes(purpose)).map(p=><button key={p.id} className="card" onClick={()=>router.push('/places/'+p.id+'?reviewer='+slug)}>
      <PlaceArt place={p}/><h3>{p.name}</h3><small>{p.address}</small><span className="accent">Xem chi nhánh →</span></button>)}
      {!list.length && 'Chưa có quán đã review.'}</section>}
    {(tab===0||tab===2)&&<section>
      <div className="row spread"><h2>Bộ sưu tập của {r.name}</h2>{!tab&&<button onClick={()=>choose(2)}>Xem tất cả →</button>}</div>
      <div className="grid">{r.collections.slice(0,tab?undefined:4).map(c=>
        <button className="card" key={c.id} disabled={!c.placeIds.length} onClick={()=>router.push(map+'&collection='+c.slug)}>
          <Art src={c.coverImageUrl} tile={c.id==='aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaa1'?2:c.id==='aaaaaaa2-aaaa-aaaa-aaaa-aaaaaaaaaaa2'?3:undefined}/>
          <div className="row spread" style={{width:'100%'}}><h3>{c.title}</h3>
          <span className="row accent">{c.placeIds.length?c.placeIds.length+' quán · Xem bản đồ':'Bộ trống, chọn bộ khác'}<CaretRight size={15} weight="bold"/></span></div>
          {tab===2&&<small>{c.description}</small>}
        </button>)}
        {!r.collections.length&&'Chưa có bộ sưu tập công khai.'}</div>
    </section>}
    {(tab===0||tab===3)&&<section><div className="row spread"><h2>Video review TikTok</h2>
      {!tab&&<button onClick={()=>choose(3)}>Xem tất cả →</button>}</div>
      <div className="tiles">{videos.slice(0,tab?undefined:5).map(({v,place})=><Clip key={v.id} place={place} v={v}/>)}
      {!videos.length&&<p className="pad">Chưa có video.</p>}</div></section>}
  </Page>;
}
