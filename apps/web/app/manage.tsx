import {useState,useEffect} from 'react';
import {router} from 'expo-router';
import {api,API,useRMapStore} from '../src/lib/rmapStore';
import {Page,Notice} from '../src/components/Profile';
import {Editor,kinds,Preview,type Fields,type Kind,type Edit} from '../src/components/Editor';

const states:Record<string,string>={pending:'Chờ duyệt',draft:'Bản nháp',approved:'Đã duyệt',rejected:'Từ chối'};
const defaults:Record<Kind,Fields>={reviewer:{},video:{},collection:{hidden:false,placeIds:[]},
  place:{price_min_vnd:null,price_max_vnd:null,price_unit:null,purpose_tags:[],operating_status:'open',
    amenities_json:{car_parking:'unknown',air_conditioning:'unknown',kids_play_area:'unknown',pet_friendly:'unknown'}}};
function Review({item,choices,refresh}:{item:Fields;choices:Fields[];refresh:(msg:string)=>void}){
  const [date,setDate]=useState(item.original?.tiktok_url===item.body.tiktok_url?item.original?.posted_at??'':'');
  const [reason,setReason]=useState('');
  const [verified,verify]=useState(false);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  async function decide(approve:boolean){
    setBusy(true);
    try{await api('/admin/revisions/'+item.id,{approve,date,reason,verified});refresh(approve?'Đã duyệt':'Đã từ chối')}
    catch(e){setError((e as Error).message);setBusy(false)}
  }
  return <details className="box pad"><summary style={{cursor:'pointer',minHeight:44}}>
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
      <button disabled={busy||!reason.trim()} onClick={()=>decide(false)}>Từ chối</button>
      <button className="primary" disabled={busy||!verified} onClick={()=>decide(true)}>Duyệt và công khai</button>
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
  const {places,reviewers,error:catalogError}=useRMapStore();
  const [data,setData]=useState<Fields>();
  const [tab,setTab]=useState('home');
  const [edit,setEdit]=useState<Edit>();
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
  if(!data||error||catalogError)return <Page title="Quản lý"><Notice text={error||catalogError||'Đang tải…'}/></Page>;
  const {owned,history,me,choices,queue}=data;
  const tabs:Record<string,string>={home:'Tổng quan',...(owned.reviewer.length?{reviewer:'Hồ sơ',collection:'Bộ sưu tập',video:'Video review'}:{}),
    ...(owned.place.length?{place:'Chi nhánh'}:{}),history:'Yêu cầu duyệt',...(me.admin?{review:'Kiểm duyệt',invite:'Mời đối tác'}:{})};
  const kind=tab as Kind;
  const profile=owned.reviewer.find((r:Fields)=>r.id===scope);
  function change(next:string){setEdit(undefined);setTab(next);set('')}
  function begin(item?:Fields,remove=false){
    document.querySelector('.rm')?.scrollTo(0,0);
    setEdit({kind,scope:kind==='place'?item?.id??owned.place[0].id:scope,target:item?.id,
      operation:remove?'remove':'save',body:item??defaults[kind]});
    set('');
  }
  return <Page title="Quản lý"><div className="manage">
    <nav><div className="box pad">{Object.entries(tabs).map(([k,v])=><button key={k} className={tab===k?'active':''} onClick={()=>change(k)}>{v}</button>)}</div></nav>
    <div><select className="compact" aria-label="Menu quản lý" value={tab} onChange={e=>change(e.target.value)}>
      {Object.entries(tabs).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>
      <div className="row spread"><div className="row">{profile?.avatar&&<img src={API+'/media/'+profile.avatar} alt="" style={{width:40,height:40,borderRadius:24,objectFit:'cover'}}/>}<small style={{overflowWrap:'anywhere'}}>{me.email}</small></div>
      <button onClick={async()=>{try{await api('/auth/logout',{});location.reload()}catch{set('Không đăng xuất được, thử lại')}}}>Đăng xuất</button></div>
      {message&&<p className="chip" role="status">{message}</p>}
      {edit?<Editor edit={edit} places={places} choices={choices} finish={msg=>msg?refresh(msg):setEdit(undefined)}/>:<div className="stack">
        {tab==='home'&&<div className="box pad stack"><h1>Quản lý hồ sơ</h1><p>Nội dung đang công khai được giữ nguyên trong lúc chờ duyệt.</p>
          {Object.entries(tabs).filter(([k])=>k!=='home').map(([k,v])=><button className="outline" key={k} onClick={()=>change(k)}>{v} →</button>)}</div>}
        {tab==='invite'&&<Invite targets={[...reviewers,...choices]}/>}
        {tab==='review'&&<><h2>Kiểm duyệt</h2>{queue.filter((r:Fields)=>r.status!=='draft').map((r:Fields)=><Review key={r.id} item={r} choices={choices} refresh={refresh}/>)}</>}
        {tab==='history'&&<><h2>Yêu cầu duyệt</h2>{!history.length&&'Chưa có yêu cầu.'}
          {history.map((r:Fields)=><div className="box pad" key={r.id}><h3>{kinds[r.kind as Kind]} · {states[r.status]}</h3>
            <small>{new Date(r.submitted).toLocaleString('vi-VN')}</small><p>{r.reason}</p>
            <Preview body={r.body} choices={choices}/>
            {['draft','rejected'].includes(r.status)&&!history.some((v:Fields)=>v.parent===r.id)&&
              <button onClick={()=>setEdit({kind:r.kind,parent:r.id,target:r.original?.id,scope:r.scope,operation:r.operation,body:r.body})}>Sửa và gửi lại</button>}</div>)}</>}
        {owned[kind]&&<>
          {kind!=='place'&&owned.reviewer.length>1&&<label>Reviewer<select value={scope} onChange={e=>setScope(e.target.value)}>
            {owned.reviewer.map((r:Fields)=><option key={r.id} value={r.id}>{r.name}</option>)}</select></label>}
          <div className="row spread"><h2>{tabs[kind]}</h2>
          {kind!=='reviewer'&&<button className="primary" onClick={()=>begin()}>Thêm {tabs[kind].toLowerCase()}</button>}</div>
          {profile&&kind!=='place'&&<button onClick={()=>router.push('/reviewers/'+profile.slug)}>Xem trang công khai →</button>}
          {owned[kind].filter((r:Fields)=>kind==='place'||(r.reviewer_id??r.id)===scope).map((r:Fields)=>
            <div key={r.id} className="box pad"><h3>{r.name??r.title??(r.brand_name?r.brand_name+' · '+r.branch_label:r.note||r.tiktok_url)}</h3>
              <p className="preview">{r.address??r.description??r.tiktok_url??r.tiktok_handle}</p>
              {kind==='place'&&<button onClick={()=>router.push('/places/'+r.id)}>Xem trang công khai</button>}
              <button onClick={()=>begin(r)}>Sửa</button>{kind!=='reviewer'&&<button onClick={()=>begin(r,true)}>Yêu cầu gỡ</button>}
            </div>)}
        </>}
      </div>}
    </div>
  </div></Page>;
}
