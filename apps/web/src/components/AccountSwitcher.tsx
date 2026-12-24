import {router} from 'expo-router';
export function AccountSwitcher(_: {variant?:string}){
  return <button onClick={()=>router.push('/manage')} style={{background:'#fff2e9',border:'1px solid #ebcaba',color:'#893923',
    borderRadius:24,padding:'0 16px',minHeight:44,fontWeight:700,cursor:'pointer'}}>Quản lý hồ sơ</button>;
}
