import {useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {HashRouter,Navigate,Route,Routes} from 'react-router-dom';
import {getClient} from '../services/client.js';
import {login,logout,membership} from '../services/auth.js';
import {appPath,config} from '../lib/config.js';
import Dashboard from './Dashboard.jsx';
import './panel.css';

async function bounded(task, ms) {
  let timer;
  try {
    return await Promise.race([task, new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(new Error('پاسخ به‌موقع نرسید. اتصال را بررسی و صفحه را تازه‌سازی کنید.')),ms);
    })]);
  } finally {clearTimeout(timer);}
}
function Login() {
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  async function submit(event) {
    event.preventDefault();if(busy)return;
    const data=new FormData(event.currentTarget);setError('');setBusy(true);
    try{await bounded(login(data.get('email'),data.get('password')),16000);}catch(e){setError(e.message);}finally{setBusy(false);}
  }
  return <main className="auth-page"><section className="auth-card"><img className="brand-mark" alt="" src={appPath('admin/mark.svg')}/>
    <h1>ورود مدیر فروشگاه</h1><p>برای مدیریت محصولات با حساب فروشگاه وارد شوید.</p>
    <form onSubmit={submit}><label>ایمیل<input type="email" name="email" required autoComplete="username" dir="ltr"/></label>
      <label>رمز عبور<input type="password" name="password" required autoComplete="current-password" dir="ltr"/></label>
      {error&&<p role="alert" className="form-error">{error}</p>}
      <button disabled={busy} className="primary">{busy?'در حال ورود…':'ورود'}</button></form>
    <a className="back-link" href={appPath()}>بازگشت به فهرست مشتری</a></section></main>;
}
function AdminGate() {
  const [state,setState]=useState(config.connected?'loading':'unconfigured');
  const [attempt,setAttempt]=useState(0),[failure,setFailure]=useState('');
  useEffect(()=>{
    document.title='مدیریت تیشتاج';
    if(!config.connected)return;
    let alive=true,sequence=0;
    async function check(session){
      const step=++sequence;
      try{const role=await bounded(membership(session),40000);if(alive && step===sequence){setState(role);setFailure('');}}
      catch(e){if(alive && step===sequence){setFailure(e.message);setState('error');}}
    }
    let client;
    try {client=getClient();} catch {
      setFailure('دسترسی به محل ذخیرهٔ نشست مرورگر ممکن نشد. تنظیمات مرورگر را بررسی کنید.');
      setState('error');return;
    }
    const startup=setTimeout(()=>{
      if(alive && !sequence){setFailure('بررسی نشست طول کشید. دوباره تلاش کنید.');setState('error');}
    },16000);
    // Return synchronously from the SDK callback before using the SDK again.
    let timer;
    const {data}=client.auth.onAuthStateChange((_event,session)=>{
      clearTimeout(timer);
      timer=setTimeout(()=>{if(alive)void check(session);},0);
    });
    return ()=>{alive=false;clearTimeout(startup);clearTimeout(timer);data.subscription.unsubscribe();};
  },[attempt]);
  async function leave(){try{await logout();setState('guest');}catch(e){setFailure(e.message);}}
  if(state==='guest')return <Routes><Route path="/admin/login" element={<Login/>}/><Route path="*" element={<Navigate to="/admin/login" replace/>}/></Routes>;
  if(state==='admin')return <Routes><Route path="/admin/login" element={<Navigate to="/admin" replace/>}/><Route path="/admin/*" element={<Dashboard onLogout={leave} authError={failure}/>}/></Routes>;
  const labels={loading:'در حال بررسی دسترسی…',unconfigured:'اتصال پنل هنوز تنظیم نشده است.',denied:'این حساب دسترسی مدیریت فروشگاه ندارد.',error:failure};
  return <main className="full-state"><img src={appPath('admin/mark.svg')} className="brand-mark" alt=""/><h1>{labels[state]}</h1>
    {state==='unconfigured'&&<p>نشانی پروژه و کلید عمومی آن را طبق راهنمای راه‌اندازی وارد کنید.</p>}
    {state==='denied'&&<button className="secondary" onClick={leave}>خروج از حساب</button>}
    {state==='error'&&<button className="primary" onClick={()=>{setState('loading');setAttempt(x=>x+1);}}>تلاش دوباره</button>}
    {state==='denied'&&failure&&<p role="alert">{failure}</p>}<a className="back-link" href={appPath()}>فهرست مشتری</a></main>;
}
export function startAdmin(root) {createRoot(root).render(<HashRouter><AdminGate/></HashRouter>);}
