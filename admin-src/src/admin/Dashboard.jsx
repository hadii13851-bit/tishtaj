import Market from './Market.jsx';import {TrendingUp} from 'lucide-react';
import {appPath} from '../lib/config.js';
import {useCallback,useEffect,useRef,useState} from 'react';
import {NavLink,useLocation,Navigate} from 'react-router-dom';
import Orders from './Orders.jsx';
import {Package,ClipboardList,Layers,LayoutDashboard,Settings as SettingsIcon,QrCode,LogOut,Plus,Pencil,Trash2} from 'lucide-react';
import {availability,deleteRow,loadAdminData} from '../services/adminData.js';
import {imageUrl} from '../services/publicMenu.js';
import {normalizeSearch,number} from '../lib/menu.js';
import {confirmRemoval} from './confirm.js';
import ContentEditor from './ContentEditor.jsx';
import Settings from './Settings.jsx';
import QrPanel from './QrPanel.jsx';
const tabs=[
  ['','نمای کلی',LayoutDashboard],['market','رصد بازار و مدیریت سود',TrendingUp],['orders','سفارش‌ها',ClipboardList],['products','محصولات',Package],['categories','دسته‌ها',Layers],
  ['settings','تنظیمات فروشگاه',SettingsIcon],['qr','کد QR',QrCode],
];
function Summary({data}) {
  const {products,categories}=data;
  const activeCategories=new Set(categories.filter(c=>c.is_active).map(c=>c.id));
  const visible=products.filter(p=>p.is_active&&activeCategories.has(p.category_id));
  const available=visible.filter(p=>p.is_available&&p.stock>0);
  const stats=[['کل بسته‌ها',products.length],['قابل فروش',available.length],
    ['ناموجود (در فروشگاه)',visible.length-available.length],['قابل نمایش',visible.length],
    ['دسته‌ها',categories.length],['پیشنهاد ویژه',products.filter(p=>p.is_featured).length]];
  return <dl className="stats">{stats.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{number(value)}</dd></div>)}</dl>;
}
function Records({table,data,onEdit,onRemove,onToggle,working}) {
  const [query,setQuery]=useState('');const [filter,setFilter]=useState('all');const product=table==='products';const name=product?'محصول':'دسته';
  const categories=new Map(data.categories.map(c=>[c.id,c.name]));
  const categoryState=new Map(data.categories.map(c=>[c.id,c.is_active]));
  const sellable=row=>product&&row.is_active&&categoryState.get(row.category_id)&&row.is_available&&row.stock>0;
  const visible=row=>row.is_active&&(!product||categoryState.get(row.category_id));
  const rows=data[table].filter(row=>{
    const haystack=normalizeSearch([row.name,row.pack,product?categories.get(row.category_id):''].filter(Boolean).join(' '));
    return normalizeSearch(query).split(/\s+/).every(word=>haystack.includes(word)) &&
      (filter==='all'||filter==='available'&&sellable(row)||filter==='out'&&visible(row)&&!sellable(row)||filter==='hidden'&&!visible(row));
  });
  return <><div className="records-tools"><label className="search-field"><input type="search" aria-label={'جست‌وجوی '+name} placeholder={'جست‌وجوی '+name} value={query} onChange={e=>setQuery(e.target.value)}/></label>
    {product&&<label className="record-filter">وضعیت<select aria-label="فیلتر وضعیت محصول" value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">همه</option><option value="available">قابل فروش</option><option value="out">ناموجود (نمایش داده می‌شود)</option><option value="hidden">مخفی</option></select></label>}
    <button className="primary" disabled={working || (product && !data.categories.length)} onClick={()=>onEdit(null)}><Plus size={17}/>افزودن {name}</button></div>
    {product&&!data.categories.length&&<p className="warn">ابتدا از بخش دسته‌ها یک دسته بسازید.</p>}
    {!rows.length&&<p className="empty-state">موردی برای نمایش وجود ندارد.</p>}
    <ul className="record-list">{rows.map(row=><li key={row.id}>
      <div className="record-info"><strong>{row.name}{row.pack ? ' · '+row.pack+' · موجودی '+number(row.stock) : ''}</strong><small>{product?categories.get(row.category_id)+' • '+number(row.discount_price??row.price)+' تومان':'ترتیب '+number(row.sort_order)}
        {!row.is_active?' • غیرفعال':''}{row.is_featured?' • پیشنهاد ویژه':''}</small></div>
      <div className="record-controls">{product&&<button className={'availability '+(sellable(row)?'in-stock':'out-stock')} disabled={working}
        aria-label={'تغییر موجودی '+row.name+' '+row.pack} aria-pressed={Boolean(sellable(row))} onClick={()=>row.stock<=0||!visible(row)?onEdit(row):onToggle(row)}
        title={row.stock<=0?'تعداد را در ویرایش محصول تنظیم کنید':!visible(row)?'محصول یا دسته پنهان است':'تغییر وضعیت عرضه'}>{!visible(row)?'مخفی':sellable(row)?'موجود':'ناموجود'}</button>}
        <button className="edit-action" aria-label={'ویرایش '+row.name} disabled={working} onClick={()=>onEdit(row)}><Pencil size={17}/></button>
        <button className="edit-action delete" aria-label={'حذف '+row.name} disabled={working} onClick={()=>onRemove(row)}><Trash2 size={17}/></button></div></li>)}</ul></>;
}
export default function Dashboard({onLogout,authError}) {
  const path=useLocation().pathname.replace(/\/$/,'');
  const section=path.slice('/admin'.length).replace(/^\//,'');
  const tab=tabs.find(([id])=>id===section);
  const [data,setData]=useState(null),[editor,setEditor]=useState(null);
  const [error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
  const version=useRef(0),working=useRef(false);
  const reload=useCallback(async()=>{
    const active=++version.current;
    try{const next=await loadAdminData();if(active===version.current){setData(next);setError('');}}
    catch(e){if(active===version.current)setError(e.message);}
  },[]);
  useEffect(()=>{void reload();const invalidate=()=>{version.current++;};return invalidate;},[reload]);
  function saved(message){setEditor(null);setNotice(message);void reload();}
  async function act(operation,message){
    if(working.current)return;working.current=true;setBusy(true);setError('');setNotice('');
    try{const result=await operation();setNotice(result?.warning||message);}
    catch(e){setError(e.message);working.current=false;setBusy(false);return;}
    await reload();working.current=false;setBusy(false);
  }
  async function remove(row){
    if(section==='categories'&&data.products.some(p=>p.category_id===row.id)){
      setError('این دسته محصول دارد. ابتدا محصولات را به دستهٔ دیگری منتقل کنید.');return;
    }
    if(await confirmRemoval('«'+row.name+'» حذف شود؟ این کار قابل بازگشت نیست.'))void act(()=>deleteRow(section,row),'حذف شد.');
  }
  if(!tab)return <Navigate to="/admin" replace/>;
  return <div className="admin-layout"><header className="panel-header"><div className="wrap">
    <div className="brand"><img className="brand-mark" alt="" src={imageUrl(data?.settings.logo_path)||appPath('admin/mark.svg')}/><bdi>{data?.settings.name||'تیشتاج'}</bdi></div>
    <div className="actions"><a href={appPath()} className="secondary">فهرست مشتری</a><button type="button" className="secondary" onClick={onLogout}><LogOut size={17}/>خروج</button></div></div></header>
    <div className="wrap panel-frame"><nav className="panel-nav" aria-label="مدیریت فروشگاه">{tabs.map(([id,label,Icon])=>
      <NavLink key={id} end to={'/admin'+(id?'/'+id:'')} onClick={()=>{setNotice('');setEditor(null);}}><Icon size={18}/>{label}</NavLink>)}</nav>
    <main className="panel-main min-w-0"><div className="panel-title"><h1>{tab[1]}</h1><button className="text-button" disabled={busy} onClick={reload}>تازه‌سازی</button></div>
      {(error||authError)&&<p className="form-error" role="alert">{error||authError}</p>}
      {notice&&<p className="success" role="status">{notice}</p>}
      {!data&&!error&&<p className="skeleton loading-panel" role="status">در حال دریافت اطلاعات…</p>}
      {data&&section===''&&<Summary data={data}/>}
      {data&&['products','categories'].includes(section)&&<Records key={section} table={section} data={data} working={busy}
        onEdit={record=>{setNotice('');setEditor({table:section,record});}} onRemove={remove}
        onToggle={row=>act(()=>availability(row),'موجودی به‌روزرسانی شد.')}/>}
      {data&&section==='market'&&<Market data={data} onSaved={saved}/>}
      {data&&section==='orders'&&<Orders refresh={data} onChange={saved}/>}
      {data&&section==='settings'&&<Settings key={data.settings.revision} record={data.settings} onSaved={saved}/>}
      {data&&section==='qr'&&<QrPanel settings={data.settings}/>}
    </main></div>
    {editor&&<ContentEditor {...editor} categories={data.categories} onClose={()=>setEditor(null)} onSaved={saved}/>}
  </div>;
}
