import {router,useLocalSearchParams} from 'expo-router';
import {useState} from 'react';
import {Bookmark,Navigation} from 'lucide-react';
import {api,useRMapStore} from '../../src/lib/rmapStore';
import {loadSavedPlaces,persistSavedPlaces} from '../../src/lib/savedPlaces';
import {Clip,Notice,Page,Poster} from '../../src/components/Profile';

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
  if(!p)return <Page title="Chi nhánh"><Notice text={error||(loading?'Đang tải…':'Chi nhánh không còn khả dụng')}/></Page>;
  const clips=[...p.videoCards].sort((a,b)=>Number(b.reviewerSlug===reviewer)-Number(a.reviewerSlug===reviewer));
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
  const prices=[p.priceMinVnd,p.priceMaxVnd].filter(n=>n!=null).map(n=>n!.toLocaleString('vi-VN')+'đ');
  return <Page title="Chi nhánh" action={<button onClick={save} aria-label="Lưu"><Bookmark size={18} fill={saved[p.id]?'currentColor':'none'}/>{saved[p.id]==='liked'?'Thích':saved[p.id]?'Đã lưu':'Lưu'}</button>}>
    <div className="box">{p.coverImageUrl&&<Poster src={p.coverImageUrl}/>}
      <div className="pad stack">
        <div><small>{{cafe:'Cà phê',restaurant:'Nhà hàng',fast_food:'Đồ ăn nhanh'}[p.category]} · {p.area}</small>
        <h1>{p.brandName} <span className="accent">· {p.branchLabel}</span></h1>
        <div className="row">{p.address}<button onClick={async()=>{try{await navigator.clipboard.writeText(p.address);setMsg('Đã sao chép địa chỉ')}catch{setMsg('Không sao chép được')}}}>Sao chép địa chỉ</button></div></div>
        <div className="row">{p.openingHoursText&&<span className="chip">{p.openingHoursText}</span>}
          {p.isOpenNow===true&&<span className="chip">Đang mở</span>} <span>{prices.length?prices.join(' – ')+(p.priceUnit?' / '+unit[p.priceUnit]:''):'Chưa rõ giá'}</span>
        </div>
        <small>Kiểm tra lần cuối {p.verifiedAt} · Giá trong clip có thể đã thay đổi.</small>
        <div className="row">{p.directionsEnabled?<a className="primary" target="_blank" rel="noreferrer" href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(p.mapsQuery)}><Navigation size={18}/>Chỉ đường</a>:<small>Tạm ngừng chỉ đường</small>}
          {p.shopeefoodUrl&&<a className="outline" href={p.shopeefoodUrl} target="_blank" rel="noreferrer">ShopeeFood ↗</a>}
          <button className="outline" onClick={()=>router.push('/?'+map)}>Xem bản đồ</button>
        </div>
      </div>
    </div>
    <section className="box pad stack"><h2>Giới thiệu & tiện ích</h2><p>{p.summaryText}</p>
      <div className="row">{p.purposeTags.map(t=><span className="chip" key={t}>{({'hoc-lam-viec':'Học/Làm việc','hen-ho':'Hẹn hò','tu-tap':'Tụ tập','chup-anh':'Chụp ảnh','gia-dinh':'Gia đình','nhau-dem':'Nhậu đêm'} as Record<string,string>)[t]??t}</span>)}</div>
      <div className="row">{Object.entries(p.amenities).map(([k,v])=><span key={k} className="chip">{amenities[k as keyof typeof amenities]} · {{yes:'Có',no:'Không',unknown:'Chưa rõ'}[v]}</span>)}</div>
    </section>
    <section><div className="row"><h2>{clips.length} video từ {new Set(clips.map(c=>c.reviewerSlug)).size} reviewer</h2></div>
      <div className="box">{clips.map(v=><Clip key={v.id} place={p} v={v} author/>)}</div></section>
    {!!others.length&&<section><h2>Chi nhánh cùng thương hiệu</h2>{others.map(o=><button key={o.id} onClick={()=>router.push('/places/'+o.id+(reviewer?'?reviewer='+encodeURIComponent(reviewer):''))}>{o.name} →</button>)}</section>}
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
