import {Image} from 'react-native';
import {Plus, MapPin, Pencil, Trash2, ArrowUpRight, PlayCircle} from 'lucide-react';
import {Dashboard, Cover, icons} from '../src/components/Dashboard';
import {useState,useEffect} from 'react';
import {router} from 'expo-router';
import {api,API,useRMapStore} from '../src/lib/rmapStore';
import {Page,Notice} from '../src/components/Profile';
import {Editor,kinds,Preview,type Fields,type Kind,type Edit} from '../src/components/Editor';

const states:Record<string,string>={pending:'Chờ duyệt',draft:'Bản nháp',approved:'Đã duyệt',rejected:'Đã từ chối'};
const defaults:Record<Kind,Fields>={reviewer:{},video:{},collection:{hidden:false,placeIds:[]},
  place:{price_min_vnd:null,price_max_vnd:null,price_unit:null,purpose_tags:[],operating_status:'open',
    amenities_json:{car_parking:'unknown',air_conditioning:'unknown',kids_play_area:'unknown',pet_friendly:'unknown'}}};
function Review({item,choices,refresh}:{item:Fields;choices:Fields[];refresh:(msg:string)=>void}){
  const [date,setDate]=useState(item.original?.tiktok_url===item.body.tiktok_url?item.original?.posted_at??'':'');
  const [reason,setReason]=useState('');
  const [verified,verify]=useState(false);
  const [linksVerified,verifyLinks]=useState(false);
  const recheckLinks=item.kind==='place' && item.operation==='save' && item.original &&
    (item.body.menu_url || item.body.google_photos_url) &&
    ['lat','lng','address'].some(k=>item.original[k]!==item.body[k]);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  async function decide(approve:boolean){
    setBusy(true);
    try{await api('/admin/revisions/'+item.id,{approve,date,reason,verified,linksVerified});refresh(approve?'Đã duyệt':'Đã từ chối')}
    catch(e){setError((e as Error).message);setBusy(false)}
  }
  return <details className="box pad"><summary>
    {states[item.status]} · {kinds[item.kind as Kind]} · {item.email} · {new Date(item.submitted).toLocaleString('vi-VN')}</summary>
    <p>{item.operation==='remove'?'Yêu cầu gỡ':'Đề xuất cập nhật'} · {item.target}</p>
    <div className="grid"><div>Hiện tại<Preview body={item.original??{}} choices={choices}/></div>
      <div>Đề xuất<Preview body={item.body} choices={choices}/></div></div>
    <p className="preview">Nguồn ảnh {item.sources.join(', ')}</p>
    {item.reason&&<p>{item.reason}</p>}
    {item.status==='pending'&&<>
      {item.kind==='video'&&item.operation==='save'&&<label>Ngày đăng đã đối chiếu<input type="date" value={date} onChange={e=>setDate(e.target.value)}/></label>}
      <label>Lý do từ chối hoặc ghi chú<textarea value={reason} onChange={e=>setReason(e.target.value)}/></label>
      <label><input type="checkbox" checked={verified} onChange={e=>verify(e.target.checked)}/> Đã đối chiếu nguồn, tác giả, quyền ảnh, địa chỉ và liên kết liên quan</label>
      {recheckLinks && <label><input type="checkbox" checked={linksVerified} onChange={e=>verifyLinks(e.target.checked)}/>
        Đã kiểm tra lại liên kết menu và ảnh cho vị trí mới</label>}
      <button disabled={busy||!reason.trim()} onClick={()=>decide(false)}>Từ chối</button>
      <button className="primary" disabled={busy||!verified||(recheckLinks&&!linksVerified)} onClick={()=>decide(true)}>Duyệt và công khai</button>
      <p role="alert">{error}</p>
    </>}
  </details>;
}
function Invite({targets}:{targets:Fields[]}){
  const [message,set]=useState('');
  const [busy,lock]=useState(false);
  return <form className="box pad" onSubmit={async e=>{
    e.preventDefault();lock(true);
    const data=new FormData(e.currentTarget);
    const [kind,target]=String(data.get('target')).split('/');
    try{await api('/admin/invites',{email:data.get('email'),kind,target});set('Đã gửi lời mời')}
    catch(e){set((e as Error).message)}finally{lock(false)}
  }}><h2>Mời đối tác</h2>
    <label>Email Google<input name="email" type="email" required/></label>
    <label>Quyền quản lý<select name="target" required><option value="">Chọn hồ sơ</option>
      {targets.map(t=><option key={t.id} value={(t.slug?'reviewer':'place')+'/'+t.id}>{t.slug?'Reviewer':'Chi nhánh'} · {t.name}</option>)}</select></label>
    <button className="primary" disabled={busy}>Gửi lời mời</button><p role="status">{message}</p></form>;
}

function Login(){
  const [profiles,setProfiles]=useState<{id:string;label:string}[]|null>(null);
  const [busy,setBusy]=useState('');
  const [error,setError]=useState('');
  useEffect(()=>{
    if(!__DEV__){setProfiles([]);return}
    api('/auth/demo').then(setProfiles).catch(()=>setError('Không tải được danh sách đăng nhập.'));
  },[]);
  async function login(id:string){
    setBusy(id);setError('');
    try{
      await api('/auth/demo',{id});
      await api('/me');
      location.reload();
    }catch{
      setError('Đăng nhập chưa thành công. Vui lòng thử lại.');
      setBusy('');
    }
  }
  return <Page title="Đối tác"><div className="box pad stack" style={{maxWidth:480,margin:'6vh auto'}}>
    <h1>Đăng nhập RMap</h1>
    {!profiles ? <Notice text={error||'Đang tải…'}/> : profiles.length ? <>
      <small>Chọn tài khoản mẫu để thử. Thay đổi được lưu trong cơ sở dữ liệu thử.</small>
      {profiles.map(({id,label})=><button key={id} disabled={!!busy} className="outline" onClick={()=>login(id)}>
        {busy===id?'Đang đăng nhập…':label}
      </button>)}
      {error&&<p role="alert">{error}</p>}
    </> : <>
      <p>Dùng email Google đã được quản trị viên mời.</p>
      <a className="primary" href={API+'/auth/google'}>Đăng nhập bằng Google</a>
    </>}
    <button onClick={()=>router.replace('/')}>← Về bản đồ</button>
  </div></Page>;
}

export default function Manage(){
  const {places,reviewers,error:catalogError,loading}=useRMapStore();
  const [data,setData]=useState<Fields>();
  const [tab,setTab]=useState('home');
  const [edit,setEdit]=useState<Edit>();
  const [filter,setFilter]=useState('');
  const [scope,setScope]=useState('');
  const [message,set]=useState('');
  const [error,fail]=useState('');
  async function refresh(msg=''){
    set(msg);setEdit(undefined);
    try{
      const me=await api('/me');
      const managed=await api('/manage');
      const queue=me.admin?await api('/admin/revisions'):[];
      setData({...managed,me,queue});
      setScope(old=>old||managed.owned.reviewer[0]?.id||'');
    }catch(e){fail((e as Fields).status===401?'login':(e as Error).message)}
  }
  useEffect(()=>{refresh()},[]);
  if(error==='login')return <Login/>;
  if(!data||error||catalogError||loading)return <Page title="Quản lý"><Notice text={error||catalogError||'Đang tải…'}/></Page>;
  const {owned,history,me,choices,queue}=data;
  const tabs:Record<string,string>={home:'Tổng quan',...(owned.reviewer.length?{reviewer:'Hồ sơ',collection:'Bộ sưu tập',video:'Video review'}:{}),
    ...(owned.place.length?{place:'Chi nhánh'}:{}),history:'Yêu cầu duyệt',...(me.admin?{review:'Kiểm duyệt',invite:'Mời đối tác'}:{})};
  const kind=tab as Kind;
  const profile=owned.reviewer.find((r:Fields)=>r.id===scope);
  function top(){document.querySelector('.dash main')?.scrollTo(0,0)}
  function change(next:string,status=''){top();setFilter(status);setEdit(undefined);setTab(next);set('')}
  function begin(item?:Fields,remove=false){
    top();
    setEdit({kind,scope:kind==='place'?item?.id??owned.place[0].id:scope,target:item?.id,
      operation:remove?'remove':'save',body:item??defaults[kind]});
    set('');
  }
  const mine=(key:Kind):Fields[]=>owned[key].filter((r:Fields)=>key==='place'||(r.reviewer_id??r.id)===scope);
  const rows=owned[kind]?mine(kind):[];
  const branch=owned.place[0];
  const role=me.admin?'Quản trị viên':profile?'Reviewer':'Chủ quán';
  const name=profile?.name??branch?.brand_name??(me.admin?'RMap':me.email);
  const publicPlace=places.find(p=>owned.place.some((o:Fields)=>o.id===p.id));
  const href=profile?'/reviewers/'+profile.slug:publicPlace?'/places/'+publicPlace.id:undefined;
  const reviewed=places.filter(p=>p.videoCards.some(v=>v.reviewer_id===scope));
  const pending=(list:Fields[])=>list.filter(r=>r.status==='pending').length;
  const activity:Fields[]=me.admin?queue:history;
  const filtered=(list:Fields[])=>list.filter(r=>!filter||r.status===filter);
  const metrics:[string,string,number,string?][]=[];
  if(profile)metrics.push(['place','Quán đã review',reviewed.length],['collection','Bộ sưu tập',mine('collection').length],
    ['video','Video review',new Set(mine('video').map(v=>v.tiktok_url.split('/video/')[1])).size]);
  if(branch)metrics.push(['place','Chi nhánh',owned.place.length]);
  if(me.admin)metrics.push(['review','Đã duyệt',queue.filter((r:Fields)=>r.status==='approved').length,'approved'],
    ['history','Đã từ chối',queue.filter((r:Fields)=>r.status==='rejected').length,'rejected']);
  metrics.push(['history','Chờ duyệt',pending(activity),'pending']);
  const descriptions:Record<string,string>={
    home:me.email,collection:'Sắp xếp các quán đã review theo chủ đề.',video:'Quản lý liên kết TikTok theo từng chi nhánh.',
    place:'Cập nhật địa chỉ, giờ mở cửa và tiện ích.',reviewer:'Thông tin hiển thị trên trang cá nhân.',
    history:'Theo dõi bản nháp và phản hồi của quản trị viên.',review:'Đối chiếu nội dung trước khi công khai.'
  };
  async function logout(){
    try{await api('/auth/logout',{});location.reload()}catch{set('Không đăng xuất được, thử lại')}
  }
  function actions(item:Fields){
    return <div className="row">
      <button className="outline" onClick={()=>begin(item)}><Pencil size={16}/>Sửa</button>
      {kind!=='reviewer'&&<button onClick={()=>begin(item,true)}><Trash2 size={16}/>Yêu cầu gỡ</button>}
    </div>;
  }
  function empty(label:string){
    return <div className="box empty">
      <Image source={require('../assets/chibi/cat-jump.png')} resizeMode="contain" style={{width:100,height:78}}/>
      <p className="sub">{label}</p>
    </div>;
  }
  return <Dashboard {...{tabs,tab,change,logout,name,role,href}} avatar={profile?.avatar}>
    {message&&<p className="chip notice" role="status">{message}</p>}
    {edit?<Editor edit={edit} places={places} choices={choices} finish={msg=>{top();return msg?refresh(msg):setEdit(undefined)}}/>:
    <div className="stack">
      {tab!=='invite'&&<div className="heading">
        <div><h1>{tabs[tab]}</h1><small>{descriptions[tab]}</small></div>
        {owned[kind]&&kind!=='reviewer'&&<button className="primary" onClick={()=>begin()}><Plus size={19}/>Thêm {tabs[kind].toLowerCase()}</button>}
      </div>}
      {profile&&owned.reviewer.length>1&&<label>Reviewer<select value={scope} onChange={e=>setScope(e.target.value)}>
        {owned.reviewer.map((r:Fields)=><option key={r.id} value={r.id}>{r.name}</option>)}</select></label>}
      {tab==='home'&&<>
        <div className="metrics">{metrics.map(([key,label,count,status])=>{
          const Icon=icons[key];
          function openMetric(){
            if(key==='place'&&profile&&label==='Quán đã review')router.push('/?reviewer='+encodeURIComponent(profile.slug));
            else change(status?(me.admin?'review':'history'):key,status);
          }
          return <button className="box metric" key={label} onClick={openMetric}>
            <Icon/><b>{count}</b><span className="sub">{label}</span>
          </button>;
        })}</div>
        <div className="row spread"><h2>Hoạt động gần đây</h2>
          <button onClick={()=>change(me.admin?'review':'history')}>Xem tất cả <ArrowUpRight size={16}/></button></div>
        {!activity.length?empty('Chưa có yêu cầu nào.'): <div className="box">
          {activity.slice(0,5).map(r=><div key={r.id} className="record">
            <div><h3>{r.body.title||r.body.name||r.body.branch_label||r.body.note||kinds[r.kind as Kind]}</h3>
              <small>{kinds[r.kind as Kind]} · {new Date(r.submitted).toLocaleString('vi-VN')}</small></div>
            <span className="chip">{states[r.status]}</span>
          </div>)}
        </div>}
      </>}
      {tab==='invite'&&<Invite targets={[...reviewers,...choices]}/>}
      {(tab==='history'||tab==='review')&&<div className="row">
        <button className={!filter?'active':''} onClick={()=>setFilter('')}>Tất cả</button>
        {Object.entries(states).filter(([k])=>tab==='history'||k!=='draft').map(([k,label])=>
          <button key={k} className={filter===k?'active':''} onClick={()=>setFilter(k)}>{label}</button>)}
      </div>}
      {tab==='review'&&(!filtered(queue).length?empty('Chưa có yêu cầu cần kiểm duyệt.'):
        filtered(queue).map((r:Fields)=><Review key={r.id} item={r} choices={choices} refresh={refresh}/>))}
      {tab==='history'&&(!filtered(history).length?empty('Chưa có yêu cầu.'):filtered(history).map((r:Fields,i)=>
        <details className="box pad" key={r.id} open={i===0}><summary>{kinds[r.kind as Kind]} · {states[r.status]} · {new Date(r.submitted).toLocaleString('vi-VN')}</summary>
          <p>{r.reason}</p><Preview body={r.body} choices={choices}/>
          {['draft','rejected'].includes(r.status)&&!history.some((v:Fields)=>v.parent===r.id)&&
            <button onClick={()=>{top();setEdit({kind:r.kind,parent:r.id,target:r.original?.id,scope:r.scope,operation:r.operation,body:r.body})}}>Sửa và gửi lại</button>}
        </details>))}
      {owned[kind]&&!rows.length&&empty('Chưa có '+tabs[kind].toLowerCase()+'.')}
      {kind==='collection'&&<div className="tiles">{rows.map(r=>{
        const visible=reviewers.find(a=>a.id===scope)?.collections.find(c=>c.id===r.id);
        const members=reviewed.filter(p=>r.placeIds.includes(p.id));
        return <article key={r.id} className="box collection-tile">
          <Cover item={r} visible={!!visible} coffee={members[0]?.category==='cafe'}/>
          <div className="tile-body">
            <div className="row spread"><h2>{r.title}</h2><span className="chip"><MapPin size={15}/>{members.length} quán</span></div>
            <p className="sub">{r.description}</p>
            <footer>{actions(r)}
              {visible&&<button aria-label={'Xem bản đồ '+r.title} title="Xem bản đồ"
                onClick={()=>router.push('/?'+new URLSearchParams({reviewer:profile.slug,collection:visible.slug}))}><ArrowUpRight size={20}/></button>}
            </footer>
          </div>
        </article>;
      })}</div>}
      {kind!=='collection'&&rows.length>0&&<div className="box">{rows.map(r=>{
        const place=choices.find((p:Fields)=>p.id===r.place_id);
        return <div className="record" key={r.id}>
          <div><h3>{r.name??place?.name??(r.brand_name?r.brand_name+' · '+r.branch_label:'Video review')}</h3>
            <small>{r.address??r.note??r.tiktok_handle}</small>
            {kind==='video'&&<small>{r.posted_at} · {states[r.status]??(places.some(p=>p.videoCards.some(v=>v.id===r.id))?'Công khai':'Chưa công khai')}</small>}
            {kind==='reviewer'&&<p>{r.area} · {r.bio}</p>}
          </div>
          {kind==='video'&&/^https:\/\/(www\.)?tiktok\.com\//.test(r.tiktok_url)&&<a href={r.tiktok_url} target="_blank" rel="noreferrer"><PlayCircle size={18}/>Xem TikTok</a>}
          {kind==='place'&&(places.some(p=>p.id===r.id)?
            <button onClick={()=>router.push('/places/'+r.id)}>Xem trang công khai <ArrowUpRight size={16}/></button>:<span className="chip">Chưa công khai</span>)}
          {actions(r)}
        </div>;
      })}</div>}
    </div>}
  </Dashboard>;
}
