import {useEffect,useMemo,useState} from 'react';
import type {Place,ReviewerProfile} from '../data/mockData';
import {injectRmapGlobalStyles} from '../styles/rmapWebCss';

export const BASE=typeof window!=='undefined'&&(window.location.pathname==='/rmap'||window.location.pathname.startsWith('/rmap/'))?'/rmap':'';
export const publicAsset=(path?:string)=>path&&path.startsWith('/')&&BASE&&!path.startsWith(BASE+'/')?BASE+path:(path||'');
export const API=process.env.EXPO_PUBLIC_OP1_PREVIEW === "1" ? BASE+"/v1" : process.env.EXPO_PUBLIC_API_URL || (__DEV__?'http://localhost:4000/v1':BASE+'/v1');
export const media=(id?:string|null)=>id?API+'/media/'+id:'';
export async function api(path:string,body?:unknown,file?:File,timeoutMs=20000) {
  const headers:Record<string,string>={};
  if(body || file) headers['Content-Type']=file?.type||'application/json';
  if(path==='/media') headers['X-Image-Rights']='confirmed';
  const response=await fetch(API+path,{credentials:'include',headers,method:body||file?'POST':'GET',
    body:file??JSON.stringify(body),signal:AbortSignal.timeout(timeoutMs)});
  const result=await response.json().catch(()=>null);
  if(!response.ok) throw Object.assign(new Error(result?.error || (response.status===413?'Ảnh quá 5 MB':'Không thể kết nối dịch vụ')),{status:response.status});
  if(!body && !file && !result) throw new Error('API chưa sẵn sàng');
  return result;
}
export function canonical(id:string){
  return /^bbbbbbb[1-6]$/.test(id)?id+'-bbbb-bbbb-bbbb-bbbbbbbbbbb'+id[7]:id;
}
export function useRMapStore(){
  const [data,setData]=useState<{places:Place[],reviewers:ReviewerProfile[]}|null>(null);
  const [error,setError]=useState('');
  useEffect(()=>{
    injectRmapGlobalStyles();
    let live=true;
    api('/catalog').then(value=>{
      if(!live)return;
      for(const p of value.places){
        p.coverImageUrl=media(p.cover)||publicAsset(p.coverImageUrl);
        for(const v of p.videoCards) if(v.thumbnailUrl) v.thumbnailUrl=publicAsset(v.thumbnailUrl);
      }
      for(const r of value.reviewers){
        r.avatarUrl=media(r.avatar);
        for(const c of r.collections) c.coverImageUrl=media(c.cover);
      }
      setData(value);
    }).catch(()=>{if(live)setError('Chưa tải được dữ liệu. Kiểm tra kết nối và thử lại.')});
    return ()=>{live=false};
  },[]);
  return useMemo(()=>{
    const {places,reviewers}=data??{places:[],reviewers:[]};
    return {places,reviewers,error,loading:!data && !error,
      getPlaceById:(id:string)=>places.find(p=>p.id===canonical(id)),
      getReviewerBySlug:(slug?:string|null)=>reviewers.find(r=>r.slug===slug)};
  },[data,error]);
}
