import {router,useLocalSearchParams} from 'expo-router';
import {useState} from 'react';
import {Map,ArrowRight,MapPin,CheckCircle} from 'lucide-react';
import {media,useRMapStore} from '../../src/lib/rmapStore';
import {Clip,Notice,Page,Poster} from '../../src/components/Profile';

export default function Reviewer(){
  const {slug}=useLocalSearchParams<{slug:string}>();
  const {places,getReviewerBySlug,error,loading}=useRMapStore();
  const [tab,setTab]=useState(0);
  const r=getReviewerBySlug(slug);
  if(!r)return <Page title="Reviewer"><Notice text={error||(loading?'Đang tải…':'Không tìm thấy reviewer')}/></Page>;
  const list=places.filter(p=>p.videoCards.some(v=>v.reviewerSlug===slug));
  const clips=list.flatMap(place=>place.videoCards.filter(v=>v.reviewerSlug===slug).map(v=>({place,v})))
    .sort((a,b)=>b.v.postedAt.localeCompare(a.v.postedAt));
  const videos=[...new globalThis.Map(clips.map(entry=>[entry.v.video_key,entry])).values()];
  const featured=list.find(p=>p.id===r.featuredPlaceId);
  const map='/?reviewer='+encodeURIComponent(slug);
  function choose(index:number){
    setTab(index);
    requestAnimationFrame(()=>document.querySelector('.rm .tabs')?.scrollIntoView({block:'start'}));
  }
  return <Page title="Reviewer" back={()=>router.canGoBack()?router.back():router.replace('/')}>
    <div className="box">
      <Poster src={media(r.cover)}/>
      <div className="pad">
        <div className="avatar">{r.avatarUrl?<img className="photo" src={r.avatarUrl} alt=""/>:r.name[0]}</div>
        <div className="row spread">
          <div><h1>{r.name} {r.verified&&<CheckCircle aria-label="Đã xác minh" size={22}/>}</h1>
            <p className="sub">{r.handle} · {r.city}</p></div>
          <a className="outline" href={'https://www.tiktok.com/'+r.handle} target="_blank" rel="noreferrer">Xem TikTok ↗</a>
        </div>
        {r.bio&&<p>{r.bio}</p>}
        <div className="row spread" style={{marginTop:16}}>
          <div className="row"><button onClick={()=>choose(1)}>{list.length} quán đã review</button>
          <button onClick={()=>choose(3)}>{videos.length} video</button>
          <button onClick={()=>choose(2)}>{r.collections.length} bộ sưu tập</button></div>
          <button className="primary" disabled={!list.length} onClick={()=>router.push(map)}><Map size={18}/>Xem {list.length} quán trên bản đồ</button>
        </div>
      </div>
    </div>
    <div className="tabs" style={{scrollMarginTop:68}}>{['Tổng quan','Quán đã review','Bộ sưu tập','Video'].map((t,i)=>
      <button key={t} aria-pressed={tab===i} className={tab===i?'active':''} onClick={()=>setTab(i)}>{t}</button>)}</div>
    {tab===0 && featured && <button onClick={()=>router.push('/places/'+featured.id+'?reviewer='+slug)}>Quán nổi bật · {featured.name} →</button>}
    {tab===1 && <section className="grid">{list.map(p=><button key={p.id} className="card" onClick={()=>router.push('/places/'+p.id+'?reviewer='+slug)}>
      <MapPin color="#c04529"/><h3>{p.name}</h3><small>{p.address}</small><span className="accent">Xem chi nhánh →</span></button>)}
      {!list.length && 'Chưa có quán đã review.'}</section>}
    {(tab===0||tab===2)&&<section>
      <div className="row spread"><h2>Bộ sưu tập của {r.name}</h2>{!tab&&<button onClick={()=>choose(2)}>Xem tất cả →</button>}</div>
      <div className="grid">{r.collections.slice(0,tab?undefined:3).map(c=>
        <button className="card" key={c.id} disabled={!c.placeIds.length} onClick={()=>router.push(map+'&collection='+c.slug)}>
          {c.coverImageUrl&&<img src={c.coverImageUrl} alt="" className="photo" style={{height:150,borderRadius:16}}/>}
          <span className="chip">{c.placeIds.length} quán</span><h3>{c.title}</h3><small>{c.description}</small>
          <span className="row accent">{c.placeIds.length?'Xem bản đồ':'Bộ trống, chọn bộ khác'}<ArrowRight size={16}/></span>
        </button>)}
        {!r.collections.length&&'Chưa có bộ sưu tập công khai.'}</div>
    </section>}
    {(tab===0||tab===3)&&<section><div className="row spread"><h2>Video review{tab?'':' gần đây'}</h2>
      {!tab&&<button onClick={()=>choose(3)}>Xem tất cả →</button>}</div>
      <div className="box">{videos.slice(0,tab?undefined:4).map(({v,place})=><Clip key={v.id} place={place} v={v}/>)}
      {!videos.length&&<p className="pad">Chưa có video.</p>}</div></section>}
  </Page>;
}
