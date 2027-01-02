import {useState} from 'react';
import {isSafeHttpsUrl} from '../lib/safeUrl';
import {api,media} from '../lib/rmapStore';
import type {Place} from '../data/mockData';

export const kinds={reviewer:'Hồ sơ',collection:'Bộ sưu tập',video:'Video review',place:'Chi nhánh'};
export type Kind=keyof typeof kinds;
export type Fields=Record<string,any>;
export type Edit={kind:Kind;scope:string;target?:string;parent?:string;body:Fields;operation:'save'|'remove'};
const labels:Record<string,string>={name:'Tên hiển thị',tiktok_handle:'TikTok (@...)',area:'Khu vực',bio:'Giới thiệu',featured:'Quán nổi bật',
  title:'Tên bộ sưu tập',description:'Mô tả',hidden:'Ẩn bộ',placeIds:'Các quán',place_id:'Chi nhánh',note:'Ghi chú',tiktok_url:'Link TikTok gốc',
  brand_name:'Thương hiệu',branch_label:'Tên chi nhánh',address:'Địa chỉ',lat:'Vĩ độ',lng:'Kinh độ',category:'Loại hình',
  operating_status:'Hoạt động',price_min_vnd:'Giá từ (đ)',price_max_vnd:'Giá đến (đ)',price_unit:'Đơn vị',
  menu_url:'Link menu',google_photos_url:'Link ảnh Google Maps',
  summary_text:'Giới thiệu',purpose_tags:'Mục đích',shopeefood_url:'Link ShopeeFood',avatar:'Ảnh đại diện',cover:'Ảnh bìa',
  amenities_json:'Tiện ích',opening_hours_json:'Giờ mở cửa',posted_at:'Ngày đăng'};
function describeObject(key:string,value:Fields){
  if(key==='amenities_json'){
    const names:Record<string,string>={air_conditioning:'Điều hòa',car_parking:'Bãi ô tô',kids_play_area:'Khu trẻ em',pet_friendly:'Thú cưng'};
    return Object.entries(value).map(([k,v])=>names[k]+' '+(v==='yes'?'có':v==='no'?'không':'chưa rõ')).join(' · ');
  }
  if(key==='opening_hours_json'){
    return ['mon','tue','wed','thu','fri','sat','sun'].map((day,i)=>(i===6?'CN':'T'+(i+2))+' '+(value.weekly?.[day]?.map((pair:string[])=>pair.join('–')).join(', ')||'—')).join(' · ');
  }
  return JSON.stringify(value);
}
export function Preview({body,choices=[]}:{body:Fields;choices?:Fields[]}){
  return <div className="box pad preview">{Object.entries(body).map(([k,v])=>{
    if(!labels[k])return null;
    const describe=(id:string)=>choices.find(c=>c.id===id)?.name??id;
    return <div key={k}><strong>{labels[k]} </strong>
      {v==null?'—':['avatar','cover'].includes(k)?<img className="thumb" src={media(v)} alt={labels[k]}/>:
        Array.isArray(v)?v.map(describe).join(', '):typeof v==='boolean'?(v?'Có':'Không'):
        ['place_id','featured'].includes(k)?describe(v):typeof v==='object'?describeObject(k,v):
        (k==='menu_url' || k==='google_photos_url') && isSafeHttpsUrl(v)?
          <a href={v} rel="noopener noreferrer" target="_blank" style={{maxWidth:'100%',display:'inline'}}>{v} ↗</a>:
        k==='tiktok_url' && /^https:\/\/www\.tiktok\.com\//.test(v)?<a href={v} rel="noreferrer" target="_blank">{v}</a>:String(v)}
    </div>;
  })}</div>;
}
function Picture({name,value,onChange,lock}:{name:string;value:string;onChange:(v:string|null)=>void;lock:(b:boolean)=>void}){
  const [old]=useState(value);
  const [url,setUrl]=useState('');
  const [rights,setRights]=useState(false);
  const [error,setError]=useState('');
  async function send(file?:File){
    if(!rights)return;
    try{
      lock(true);setError('');
      if(file && file.size>5242880)throw new Error('Ảnh vượt quá 5 MB');
      const result=await api('/media',file?undefined:{url},file);
      onChange(result.id);setUrl('');
    }catch(e){setError((e as Error).message)}finally{lock(false)}
  }
  return <div className="box pad"><h3>{labels[name]}</h3>
    <div className="row">{old&&old!==value&&<>Ảnh cũ<img alt="Hiện tại" className="thumb" src={media(old)}/></>}
      {value?<><img className="thumb" alt="Xem trước" src={media(value)}/><button onClick={()=>onChange(null)}>Gỡ ảnh</button></>:'Chưa có ảnh'}</div>
    <label><input type="checkbox" checked={rights} onChange={e=>setRights(e.target.checked)}/> Tôi có quyền sử dụng ảnh này</label>
    <label>Chọn ảnh JPG, PNG, WebP tối đa 5 MB<input disabled={!rights} type="file" accept="image/jpeg,image/png,image/webp"
      onChange={e=>{const f=e.target.files?.[0];if(f)send(f);e.target.value=''}}/></label>
    <label>Hoặc URL ảnh HTTPS<input value={url} onChange={e=>setUrl(e.target.value)}/></label>
    <button className="outline" disabled={!rights||!url} onClick={()=>send()}>Tải ảnh từ URL</button>
    {error&&<p role="alert">{error}</p>}</div>;
}

export function Editor({edit,places,choices,finish}:{edit:Edit;places:Place[];choices:Fields[];finish:(message?:string)=>void}){
  const [body,setBody]=useState<Fields>(edit.body);
  const [busy,lock]=useState(false);
  const [preview,show]=useState(false);
  const [error,setError]=useState('');
  const [id]=useState(()=>crypto.randomUUID());
  const [query,search]=useState('');
  const [aiBusy,setAiBusy]=useState(false);
  const [aiReasons,setAiReasons]=useState<string[]>([]);
  const [tagsKey,setTagsKey]=useState(0);
  async function suggestWithAi(){
    if(!body.brand_name||!body.address||!body.category){setError('Điền tên thương hiệu, địa chỉ và loại hình trước khi gọi AI.');return;}
    setAiBusy(true);setError('');
    try{
      const notes=places.find(p=>p.id===edit.target)?.videoCards.map(v=>(v.note??'').trim().slice(0,300)).filter(Boolean).slice(0,15)??[];
      const res=await api('/manage/ai-suggest',{
        brand_name:body.brand_name,branch_label:body.branch_label??'',category:body.category,
        address:body.address,notes,price_min_vnd:body.price_min_vnd??null,price_max_vnd:body.price_max_vnd??null,
      },undefined,45000);
      setBody(b=>({...b,summary_text:res.summary_text,purpose_tags:res.purpose_tags,amenities_json:res.amenities_json}));
      setTagsKey(k=>k+1);
      setAiReasons(res.reasons??[]);
    }catch(e){setError((e as Error).message||'Không gọi được AI gợi ý.');}finally{setAiBusy(false);}
  }
  const reviewed=places.filter(p=>p.videoCards.some(v=>v.reviewer_id===edit.scope));
  const update=(key:string,value:unknown)=>setBody(b=>({...b,[key]:value}));
  const field=(k:string,type='text')=><label key={k}>{labels[k]}<input type={type} value={body[k]??''} step={type==='number'?'any':undefined} maxLength={k==='menu_url'||k==='google_photos_url'?2048:1200}
    onChange={e=>update(k,type==='number'?(e.target.value?Number(e.target.value):null):e.target.value||null)}/></label>;
  const select=(k:string,items:Record<string,string>)=><label>{labels[k]}<select value={body[k]??''} onChange={e=>update(k,e.target.value||null)}>
    <option value="">Chọn…</option>{Object.entries(items).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>;
  const picture=(name:string)=><Picture name={name} value={body[name]} lock={lock} onChange={v=>update(name,v)}/>;
  async function send(status:string){
    lock(true);setError('');
    try{
      await api('/manage/revisions',{...edit,id,body,status});
      finish(status==='draft'?'Đã lưu nháp':'Đã gửi duyệt');
    }catch(e){setError(e instanceof TypeError || (e as Error).name==='TimeoutError'?'Chưa nhận được phản hồi. Kiểm tra kết nối và thử lại.':(e as Error).message.replace(/Kiểm tra lại (\w+)/,(_,k)=>'Kiểm tra lại '+(labels[k]??k)));lock(false)}
  }
  const ids:string[]=body.placeIds??[];
  return <div className="box pad stack"><h2>{edit.operation==='remove'?'Yêu cầu gỡ · ':''}{kinds[edit.kind]}</h2>
    {(preview||edit.operation==='remove')&&<Preview body={body} choices={choices}/>}
    <fieldset hidden={preview||edit.operation==='remove'} disabled={busy} style={{minWidth:0,border:0,padding:0}}>
    {edit.kind==='reviewer'&&<>{field('name')}{field('tiktok_handle')}{field('area')}{field('bio')}
      {select('featured',Object.fromEntries(reviewed.map(p=>[p.id,p.name])))}
      {picture('avatar')}{picture('cover')}</>}
    {edit.kind==='collection'&&<>{field('title')}{field('description')}
      <label><input type="checkbox" checked={!!body.hidden} onChange={e=>update('hidden',e.target.checked)}/> Ẩn bộ sưu tập</label>
      <h3>Quán đã review</h3>{!reviewed.length&&'Hãy gắn video và chờ duyệt trước.'}
      {[...ids,...reviewed.map(p=>p.id).filter(id=>!ids.includes(id))].map((id,i)=><div key={id} className="row">
        <label><input type="checkbox" checked={ids.includes(id)} onChange={()=>update('placeIds',ids.includes(id)?ids.filter(v=>v!==id):[...ids,id])}/>
        {reviewed.find(p=>p.id===id)?.name??'Quán không còn khả dụng'}</label>
        {i>0&&i<ids.length&&<button onClick={()=>{const copy=[...ids];copy.splice(i,1);copy.splice(i-1,0,id);update('placeIds',copy)}}>↑ Lên</button>}
      </div>)}{picture('cover')}</>}
    {edit.kind==='video'&&<>{field('tiktok_url','url')}
      <label>Tìm tên hoặc địa chỉ<input value={query} onChange={e=>search(e.target.value)}/></label>
      {select('place_id',Object.fromEntries(choices.filter(p=>p.id===body.place_id || (p.name+' '+p.address).toLowerCase().includes(query.toLowerCase())).map(p=>[p.id,p.name+' · '+p.address])))}
      {field('note')}<small>Admin sẽ đối chiếu bài gốc và ngày đăng trước khi công khai.</small></>}
    {edit.kind==='place'&&<>
      <div className="grid">{field('brand_name')}{field('branch_label')}{field('address')}{field('area')}
        {field('lat','number')}{field('lng','number')}{select('category',{cafe:'Cà phê',restaurant:'Nhà hàng',fast_food:'Đồ ăn nhanh'})}
        {select('operating_status',{open:'Hoạt động',temporarily_closed:'Tạm đóng',permanently_closed:'Đóng cửa'})}
        {field('price_min_vnd','number')}{field('price_max_vnd','number')}{select('price_unit',{dish:'Món',drink:'Đồ uống',person:'Người'})}</div>
      <div className="grid">{field('menu_url','url')}{field('google_photos_url','url')}</div>
      <small>Dùng link HTTPS của đúng chi nhánh. Mở thử ảnh Google Maps trước khi gửi.</small>
      <div className="row" style={{alignItems:'center',gap:10}}>
        <button type="button" className="outline" disabled={busy||aiBusy} onClick={suggestWithAi}>
          {aiBusy?'Đang tạo gợi ý AI…':'AI gợi ý tóm tắt & nhãn'}
        </button>
      </div>
      {aiReasons.length>0 && <div className="box pad"><small>Lý do gợi ý (kiểm tra trước khi gửi duyệt): {aiReasons.join(' · ')}</small></div>}
      {field('summary_text')}{field('shopeefood_url','url')}
      <label>Mục đích, cách nhau bằng dấu phẩy<input key={tagsKey} defaultValue={body.purpose_tags?.join(', ')} onChange={e=>update('purpose_tags',e.target.value.split(',').map(v=>v.trim()).filter(Boolean))}/></label>
      <h3>Tiện ích</h3><div className="grid">{Object.entries({car_parking:'Bãi ô tô',air_conditioning:'Điều hòa',kids_play_area:'Khu trẻ em',pet_friendly:'Thú cưng'}).map(([k,name])=>
        <label key={k}>{name}<select value={body.amenities_json?.[k]??'unknown'} onChange={e=>update('amenities_json',{...body.amenities_json,[k]:e.target.value})}>
          <option value="unknown">Chưa rõ</option><option value="yes">Có</option><option value="no">Không</option></select></label>)}</div>
      <h3>Giờ mở cửa</h3><small>Ví dụ 07:30-12:00, 14:00-22:00. Để trống nếu chưa rõ.</small>
      <div className="grid">{['mon','tue','wed','thu','fri','sat','sun'].map((day,i)=>{
        const weekly=body.opening_hours_json?.weekly??{};
        return <label key={day}>{i===6?'Chủ nhật':'Thứ '+(i+2)}<input defaultValue={weekly[day]?.map((pair:string[])=>pair.join('-')).join(', ')}
          onChange={e=>update('opening_hours_json',{tz:'Asia/Ho_Chi_Minh',weekly:{...weekly,[day]:e.target.value?e.target.value.split(',').map(v=>v.trim().split('-')):[]}})}/></label>;
      })}</div>{picture('cover')}</>}
    </fieldset>
    {error&&<p role="alert" className="accent">{error}</p>}
    <div className="row"><button onClick={()=>finish()} disabled={busy}>Hủy</button>
      <button onClick={()=>send('draft')} disabled={busy}>Lưu nháp</button>
      {edit.operation==='save'&&<button onClick={()=>show(!preview)}>{preview?'Chỉnh sửa':'Xem trước'}</button>}
      <button className="primary" disabled={busy} onClick={()=>send('pending')}>{edit.operation==='remove'?'Xác nhận gửi yêu cầu gỡ':'Gửi duyệt'}</button></div>
  </div>;
}
