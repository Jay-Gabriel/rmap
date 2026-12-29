import {router,useLocalSearchParams} from 'expo-router';
import {useState} from 'react';
import {Baby,BookmarkSimple,Car,Clock,Copy,MapPin,MapTrifold,NavigationArrow,PawPrint,Tag,Wind} from '@phosphor-icons/react';
import {api,useRMapStore} from '../../src/lib/rmapStore';
import {formatPlacePriceFull,getPlaceHoursBadge,getPriceSourceNote} from '../../src/lib/placeMeta';
import {isSafeHttpsUrl} from '../../src/lib/safeUrl';
import {loadSavedPlaces,persistSavedPlaces} from '../../src/lib/savedPlaces';
import {DitherAvatar} from '../../src/components/DitherAvatar';
import {Clip,Notice,Page,PlaceArt} from '../../src/components/Profile';

const icons={airConditioning:Wind,carParking:Car,kidsPlayArea:Baby,petFriendly:PawPrint};
const amenities={airConditioning:'Điều hòa',carParking:'Bãi ô tô',kidsPlayArea:'Khu trẻ em',petFriendly:'Thú cưng'};
const reasons={wrong_branch:'Sai chi nhánh',closed:'Đóng cửa',price_or_name_changed:'Thay đổi giá hoặc tên',broken_video:'Video lỗi',other:'Khác'};
export default function Branch(){
  const {id,reviewer,collection}=useLocalSearchParams<{id:string;reviewer?:string;collection?:string}>();
  const {places,getReviewerBySlug,getPlaceById,error,loading}=useRMapStore();
  const p=getPlaceById(id);
  const [saved,setSaved]=useState(()=>loadSavedPlaces().data);
  const [msg,setMsg]=useState('');
  const [open,setOpen]=useState(false);
  const [busy,setBusy]=useState(false);
  const [requestId,setId]=useState('');
  if(!p)return <Page title="Chi nhánh"><Notice text={error||(loading?'Đang tải…':'Chi nhánh không còn khả dụng')}/></Page>;
  const clips=[...p.videoCards].sort((a,b)=>Number(b.reviewerSlug===reviewer)-Number(a.reviewerSlug===reviewer));
  const authors=[...new Set(clips.map(v=>v.reviewerSlug))];
  const others=places.filter(o=>o.brandName===p.brandName && o.id!==p.id);
  const map=new URLSearchParams({place:p.id});
  if(reviewer) map.set('reviewer',reviewer);
  if(collection) map.set('collection',collection);
  function save(){
    if(!p)return;
    const next=loadSavedPlaces().data;
    if(next[p.id]==='liked')delete next[p.id];
    else next[p.id]=next[p.id]?'liked':'interested';
    setSaved({...next});
    setMsg(persistSavedPlaces(next)?'':'Chỉ lưu tạm trên thiết bị');
  }
  const mapsUrl='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(p.mapsQuery);
  const priceInfo=formatPlacePriceFull(p);
  const hoursInfo=getPlaceHoursBadge(p);
  const safeMenuUrl=isSafeHttpsUrl(p.menuUrl)?p.menuUrl.trim():null;
  const safePhotosUrl=isSafeHttpsUrl(p.googlePhotosUrl)?p.googlePhotosUrl.trim():null;
  return <Page title="Chi nhánh" action={<button onClick={save} aria-label="Lưu"><BookmarkSimple size={18} weight={saved[p.id]?'fill':'regular'} color={saved[p.id]?'#F25433':'#575550'}/>{saved[p.id]==='liked'?'Thích':saved[p.id]?'Đã lưu':'Lưu'}</button>}>
    <div className="bento">
      <div className="lead">
        <div className="hero">
          <PlaceArt place={p}/>
          <div><strong>{{cafe:'Cà phê',restaurant:'Nhà hàng',fast_food:'Đồ ăn nhanh'}[p.category]} · {p.area}</strong>
            <h1>{p.brandName} · {p.branchLabel}</h1></div>
        </div>
        <div className="rail">
          <div className="row">
            <div className="row faces">{authors.slice(0,4).map(slug=>{
              const r=getReviewerBySlug(slug);
              return r&&<button className="avatar" aria-label={r.name} key={slug} onClick={()=>router.push('/reviewers/'+slug)}>
                <DitherAvatar seed={r.slug} src={r.avatarUrl||null} size={36} alt={r.name}/></button>;
            })}</div>
            <button onClick={()=>document.getElementById('reviews')?.scrollIntoView()}>{clips.length} video từ {authors.length} reviewer</button>
          </div>
          <p style={{margin:'8px 0 14px'}}>{p.summaryText}</p>
      <div className="row">{p.purposeTags.map(t=><span className="chip" key={t}>{({'hoc-lam-viec':'Học/Làm việc','hen-ho':'Hẹn hò','tu-tap':'Tụ tập','chup-anh':'Chụp ảnh','gia-dinh':'Gia đình','nhau-dem':'Nhậu đêm'} as Record<string,string>)[t]??t}</span>)}</div>
        </div>
      </div>
      <aside className="panel details">
        <h2>Thông tin chi nhánh</h2>
        <div><MapPin/><span>{p.address}</span><button title="Sao chép địa chỉ" aria-label="Sao chép địa chỉ" onClick={async()=>{try{await navigator.clipboard.writeText(p.address);setMsg('Đã sao chép địa chỉ')}catch{setMsg('Không sao chép được')}}}><Copy size={18}/></button></div>
        <div><Clock/><span style={{color:hoursInfo.tone==='open'?'#17703A':hoursInfo.tone==='closed'?'#A15C07':'#7C7973',fontWeight:hoursInfo.tone==='unknown'?400:600}}>{hoursInfo.detailLabel}</span></div>
        <div><Tag/><span style={{color:priceInfo.known?'#161615':'#7C7973',fontWeight:priceInfo.known?600:400}}>{priceInfo.text}</span></div>
        <small>{getPriceSourceNote(p)}</small>
        <div className="row" style={{marginTop:0}}>
          {safeMenuUrl&&<a className="outline" target="_blank" rel="noopener noreferrer" href={safeMenuUrl}>Xem thực đơn ↗</a>}
          <a className="outline" target="_blank" rel="noopener noreferrer" href={safePhotosUrl||mapsUrl}>
            {safePhotosUrl?'Ảnh & menu Maps ↗':'Ảnh trên Maps ↗'}
          </a>
        </div>
        <h3>Tiện ích</h3>
        <div className="features">{(Object.keys(icons) as (keyof typeof icons)[]).map(k=>{
          const Icon=icons[k];
          return <span key={k}><Icon/>{amenities[k]}<b data-value={p.amenities[k]}>{{yes:'Có',no:'Không',unknown:'Chưa rõ'}[p.amenities[k]]}</b></span>;
        })}</div>
        <div className="row">{p.directionsEnabled?<a className="primary" target="_blank" rel="noreferrer" href={mapsUrl}><NavigationArrow size={17} weight="fill"/>Chỉ đường</a>:<small>Tạm ngừng chỉ đường</small>}
          {p.shopeefoodUrl&&<a className="outline" href={p.shopeefoodUrl} target="_blank" rel="noreferrer">ShopeeFood ↗</a>}
          <button className="outline" onClick={()=>router.push('/?'+map)}><MapTrifold size={17}/>Xem bản đồ</button>
        </div>
      </aside>
    </div>
    <section id="reviews" style={{scrollMarginTop:72}}><div className="row"><h2>Video review TikTok</h2></div>
      <div className="tiles">{clips.map(v=><Clip key={v.id} place={p} v={v} author/>)}</div></section>
    {!!others.length&&<section><h2>Chi nhánh cùng thương hiệu</h2><div className="grid">{others.map(o=><button className="card" key={o.id} onClick={()=>router.push('/places/'+o.id+(reviewer?'?reviewer='+encodeURIComponent(reviewer):''))}>
      <PlaceArt place={o}/><h3>{o.name} →</h3><small>{o.address}</small></button>)}</div></section>}
    <section><button onClick={()=>{setOpen(!open);setId(crypto.randomUUID())}}>Báo thông tin sai</button>
      {open&&<form className="box pad" onSubmit={async e=>{
        e.preventDefault();if(busy)return;
        setBusy(true);
        try{await api('/reports',{requestId,placeId:p.id,reason:new FormData(e.currentTarget).get("reason"),note:new FormData(e.currentTarget).get("note")});setOpen(false);setMsg('Đã gửi báo sai')}
        catch{setMsg('Chưa gửi được, vui lòng thử lại')}finally{setBusy(false)}
      }}>
        <label>Lý do<select name="reason">{Object.entries(reasons).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
        <label>Ghi chú<textarea name="note" maxLength={1000}/></label><button disabled={busy} className="primary">Gửi báo sai</button></form>}
    </section>
    {msg&&<button role="status" className="toast" onClick={()=>setMsg('')}>{msg} ×</button>}
  </Page>;
}
