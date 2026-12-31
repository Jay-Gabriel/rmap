import { requestMapDirections } from '../../src/lib/routing';
import {router,useLocalSearchParams} from 'expo-router';
import {useEffect,useState} from 'react';
import {Baby,BookmarkSimple,Car,Clock,Copy,MapPin,MapTrifold,NavigationArrow,PawPrint,Tag,Wind} from '@phosphor-icons/react';
import {api,useRMapStore} from '../../src/lib/rmapStore';
import {loadSavedPlaces,persistSavedPlaces} from '../../src/lib/savedPlaces';
import {trackEvent} from '../../src/lib/tracking';
import {Clip,Notice,Page,PlaceArt} from '../../src/components/Profile';

const icons={airConditioning:Wind,carParking:Car,kidsPlayArea:Baby,petFriendly:PawPrint};
const amenities={airConditioning:'Điều hòa',carParking:'Bãi ô tô',kidsPlayArea:'Khu trẻ em',petFriendly:'Thú cưng'};
const reasons={wrong_branch:'Sai chi nhánh',closed:'Đóng cửa',price_or_name_changed:'Thay đổi giá hoặc tên',broken_video:'Video lỗi',other:'Khác'};
const unit:Record<string,string>={dish:'món',drink:'đồ uống',person:'người'};
export default function Branch(){
  const {id,reviewer,collection}=useLocalSearchParams<{id:string;reviewer?:string;collection?:string}>();
  const {places,getPlaceById,error,loading}=useRMapStore();
  const p=getPlaceById(id);
  const [saved,setSaved]=useState(()=>loadSavedPlaces().data);
  const [msg,setMsg]=useState('');
  const [open,setOpen]=useState(false);
  const [busy,setBusy]=useState(false);
  const [requestId,setId]=useState('');
  useEffect(()=>{if(p?.id)trackEvent('place_view',{placeId:p.id,metadata:{area:p.area,category:p.category}});},[p?.id]);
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
    trackEvent('save_place',{placeId:p.id,metadata:{state:next[p.id]??'removed'}});
  }
  const mapsUrl='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(p.mapsQuery);
  const prices=[p.priceMinVnd,p.priceMaxVnd].filter(n=>n!=null).map(n=>n!.toLocaleString('vi-VN')+'đ');
  const known=(Object.keys(icons) as (keyof typeof icons)[]).filter(k=>['yes','no'].includes(p.amenities[k]));
  const unverified=!p.verifiedAt || p.verifiedAt==='chưa xác minh';
  const summary=p.summaryText?.trim();
  const showSummary=summary && !/^GV\d+\s*·|^Bản thử nội bộ/.test(summary);
  return <Page title="Chi nhánh" mapUrl={'/?'+map} action={<button onClick={save} aria-label="Lưu"><BookmarkSimple size={18} weight={saved[p.id]?'fill':'regular'} color={saved[p.id]?'#F25433':'#575550'}/>{saved[p.id]==='liked'?'Thích':saved[p.id]?'Đã lưu':'Lưu'}</button>}>
    <div className="intro">
      <div>
        <span className="eyebrow">{{cafe:'Cà phê',restaurant:'Nhà hàng',fast_food:'Đồ ăn nhanh'}[p.category]} &nbsp;/&nbsp; {p.area}</span>
        <h1>{p.brandName || p.name}</h1>
        <div className="address"><MapPin/><span>{p.address}</span><button title="Sao chép địa chỉ" aria-label="Sao chép địa chỉ" onClick={async()=>{try{await navigator.clipboard.writeText(p.address);setMsg('Đã sao chép địa chỉ')}catch{setMsg('Không sao chép được')}}}><Copy size={18}/></button></div>
      </div>
      <div className="row actions">{p.directionsEnabled?<button className="primary" onClick={()=>{
        trackEvent('directions_click',{placeId:p.id});
        requestMapDirections(p.id);
        router.push('/?place='+encodeURIComponent(p.id)+'&directions=1');
      }}><NavigationArrow size={17} weight="fill"/>Chỉ đường</button>:<small>Tạm ngừng chỉ đường</small>}
          {p.shopeefoodUrl&&<a className="outline" href={p.shopeefoodUrl} target="_blank" rel="noreferrer" onClick={()=>trackEvent('external_link_click',{placeId:p.id,metadata:{target:'shopeefood'}})}>ShopeeFood ↗</a>}
          <button className="outline" onClick={()=>router.push('/?'+map)}><MapTrifold size={17}/>Xem bản đồ</button>
        </div>
    </div>
    {(showSummary || p.openingHoursText || prices.length>0 || known.length>0 || p.purposeTags.length>0) &&
      <div className="facts">
        {showSummary && <p>{summary}</p>}
        {p.openingHoursText && <span><Clock/>{p.openingHoursText}{p.isOpenNow===true && <strong>Đang mở</strong>}</span>}
        {prices.length>0 && <span><Tag/>{prices.join(' – ')}{p.priceUnit && ' / '+unit[p.priceUnit]}</span>}
        {known.map(k=>{
          const Icon=icons[k];
          return <span key={k}><Icon/>{p.amenities[k]==='no'?'Không có ':''}{amenities[k]}</span>;
        })}
        {p.purposeTags.length>0 && <div className="row">{p.purposeTags.map(t=><span className="chip" key={t}>{({'hoc-lam-viec':'Học/Làm việc','hen-ho':'Hẹn hò','tu-tap':'Tụ tập','chup-anh':'Chụp ảnh','gia-dinh':'Gia đình','nhau-dem':'Nhậu đêm'} as Record<string,string>)[t]??t}</span>)}</div>}
      </div>}
    <div className="row" style={{marginTop:12}}>
      {p.menuUrl&&<a className="outline" target="_blank" rel="noopener noreferrer" href={p.menuUrl} onClick={()=>trackEvent('external_link_click',{placeId:p.id,metadata:{target:'menu'}})}>Xem menu ↗</a>}
      <a className="outline" target="_blank" rel="noopener noreferrer" href={p.googlePhotosUrl||mapsUrl} onClick={()=>trackEvent('external_link_click',{placeId:p.id,metadata:{target:'google_maps'}})}>
        {p.googlePhotosUrl?'Ảnh Google Maps ↗':'Mở Google Maps ↗'}
      </a>
    </div>
    <section id="reviews">
      <div className="heading"><h2>Video TikTok</h2><span>{clips.length} video · {authors.length} người đăng</span></div>
      <div className="tiles">{clips.map(v=><Clip key={v.id} place={p} v={v} author/>)}</div>
    </section>
    {!!others.length&&<section><h2>Chi nhánh cùng thương hiệu</h2><div className="grid">{others.map(o=><button className="card" key={o.id} onClick={()=>router.push('/places/'+o.id+(reviewer?'?reviewer='+encodeURIComponent(reviewer):''))}>
      <PlaceArt place={o}/><h3>{o.name} →</h3><small>{o.address}</small></button>)}</div></section>}
    <section>
      <footer>
        <span>{unverified?'Vị trí theo ghim TikTok, chưa xác minh tại quán.':'Kiểm tra lần cuối '+p.verifiedAt+'. Giá trong clip có thể đã thay đổi.'}</span>
        <button aria-expanded={open} onClick={()=>{setOpen(!open);setId(crypto.randomUUID())}}>Báo thông tin sai</button>
      </footer>
      {open&&<form className="box pad" onSubmit={async e=>{
        e.preventDefault();if(busy)return;
        setBusy(true);
        const fd=new FormData(e.currentTarget),reason=String(fd.get("reason")??''),note=fd.get("note");
        try{await api('/reports',{requestId,placeId:p.id,reason,note});trackEvent('report_submit',{placeId:p.id,metadata:{reason}});setOpen(false);setMsg('Đã gửi báo sai')}
        catch{setMsg('Chưa gửi được, vui lòng thử lại')}finally{setBusy(false)}
      }}>
        <label>Lý do<select name="reason">{Object.entries(reasons).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
        <label>Ghi chú<textarea name="note" maxLength={1000}/></label><button disabled={busy} className="primary">Gửi báo sai</button></form>}
    </section>
    {msg&&<button role="status" className="toast" onClick={()=>setMsg('')}>{msg} ×</button>}
  </Page>;
}
