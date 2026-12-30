import {useEffect,useState} from 'react'
import {getClient} from '../services/client'
import {notifyMenuUpdate} from '../services/menuUpdates'
import './market.css'
const names=['هزینه دستی هر بسته','زعفران قائنات','زعفران قائن','زعفران خراسان','گناباد • خرید از کشاورز','مشهد • مقیاس نامشخص']
const n=x=>Number(x).toLocaleString('fa-IR',{maximumFractionDigits:3})
const day=x=>new Date(x).toLocaleDateString('fa-IR',{timeZone:'Asia/Tehran'})
const range=x=>Array.isArray(x)?x:[x,x]
function Chart({rows,grade}){
 const points=rows.filter(r=>r.prices?.[grade]!=null)
 if(!points.length)return <p>هنوز نرخی ثبت نشده است.</p>
 const values=points.flatMap(r=>range(r.prices[grade])),lo=Math.min(...values),hi=Math.max(...values)
 const xy=(r,i,k)=>[(points.length===1?150:8+284*i/(points.length-1)),hi===lo?48:88-80*(range(r.prices[grade])[k]-lo)/(hi-lo)]
 return <><svg viewBox="0 0 300 96" role="img" aria-label="تغییر نرخ به ترتیب دریافت از چپ به راست">
 {[8,48,88].map(y=><path key={y} d={'M0 '+y+' H300'} stroke="#dfded4"/>)}
 {[0,1].map(k=><g key={k} fill={k?'#106454':'#ad721d'}><polyline fill="none" stroke={k?'#106454':'#ad721d'} strokeWidth="2" points={points.map((r,i)=>xy(r,i,k).join(',')).join(' ')}/>{points.map((r,i)=><circle key={i} cx={xy(r,i,k)[0]} cy={xy(r,i,k)[1]} r="3"/>)}</g>)}</svg>
 <small>{points.length===1?'اولین ثبت • نمودار با دریافت بعدی کامل می‌شود':'از چپ به راست • سبز سقف و طلایی کف نرخ'}</small>
 <div className="rateList">{points.slice().reverse().map((r,i)=><div key={i}><span>{day(r.fetched)}</span><b>{[...new Set(range(r.prices[grade]))].map(n).join(' تا ')}</b></div>)}</div></>
}
function Pricing({product:p,rule:r,history,onSaved}){
 const [src,S]=useState(r?.src??0),[grade,G]=useState(r?.grade||''),[busy,B]=useState(false),[error,E]=useState('')
 const [fields,F]=useState({grams:r?.grams??'',cost:r?.cost??'',packaging:r?.packaging??'',markup:r?.markup??''})
 const row=history.filter(h=>h.src===src).at(-1),q=row?.prices?.[grade]
 const base=src?(range(q)[1]*fields.grams/(src===4?4.608:1000)):+fields.cost
 const total=base+Number(fields.packaging),profit=total*fields.markup/100,price=Math.round(total+profit)
 const input=(key,label)=><label>{label}<input required type="number" step="any" min={key==='grams'?0.001:key==='cost'?1:0} max={key==='markup'?1000:key==='grams'?100000:999999999} value={fields[key]} onChange={e=>F({...fields,[key]:e.target.value})}/></label>
 async function save(stop){
 if(busy)return;B(true);E('')
 try{
 const {data,error}=await getClient().rpc('tj_market_save',{pid:p.id,rev:p.revision,version:r?.ver||0,settings:stop?null:{...fields,src,grade,grams:src?fields.grams:1,cost:src?0:fields.cost}})
 if(error)throw error
 if(data.error)return E(data.error)
 notifyMenuUpdate();onSaved(stop?'اتصال قطع شد. قیمت فعلی حفظ شد.':'قیمت فروش ثبت شد • '+n(data.price)+' تومان')
 }catch(e){E(e.message?.startsWith('rate:')?e.message.slice(5):'ثبت تأیید نشد. صفحه را تازه‌سازی کنید.')}finally{B(false)}
 }
 return <form onSubmit={e=>{e.preventDefault();save(false)}}>
 <p>قیمت فعلی {n(p.price)} تومان • {r?names[r.src]+' '+r.grade:'بدون تنظیم'}</p>
 {r?.note&&<p className="form-error">{r.note}</p>}
 <label>مبنای محاسبه<select value={src} onChange={e=>{S(+e.target.value);G('')}}>{names.slice(0,5).map((v,i)=><option key={i} value={i}>{v}</option>)}</select></label>
 {src?<><label>نوع زعفران<select required value={grade} onChange={e=>G(e.target.value)}><option value="">انتخاب نرخ</option>{Object.keys(row?.prices||{}).map(v=><option key={v}>{v}</option>)}</select></label>
 {input('grams','وزن خالص بسته (گرم)')}<small>{src===4?'سقف نرخ هر مثقال با وزن ۴٫۶۰۸ گرم استفاده می‌شود.':'نرخ عمده برای هر کیلوگرم است.'} پس از ذخیره، نرخ‌های جدید خودکار اعمال می‌شوند.</small></>:input('cost','هزینه کالا در این بسته (تومان)')}
 {input('packaging','هزینه بسته‌بندی (تومان)')}{input('markup','درصد سود روی مجموع هزینه‌ها')}
 {base>0&&fields.markup!==''&&fields.packaging!==''&&<p className="quote">هزینه کالا {n(base)} تومان<br/>با بسته‌بندی {n(total)} تومان<br/>سود پیش از گرد کردن {n(profit)} تومان<br/>قیمت فروش {n(price)} تومان<br/>سود پس از گرد کردن {n(price-total)} تومان</p>}
 {p.discount_price!=null&&<p>ابتدا قیمت ویژه را از ویرایش محصول بردارید.</p>}
 {error&&<p role="alert" className="form-error">{error}</p>}
 <button className="primary" disabled={busy||p.discount_price!=null||!!src&&!q}>ذخیره و اعمال فوری</button>
 {r&&<button type="button" className="secondary" disabled={busy} onClick={()=>save(true)}>لغو قیمت‌گذاری</button>}</form>
}
function RetailBenchmark({product,rows}){
 const r=Array.isArray(rows)?rows.find(x=>Number(x.product)===Number(product?.id)):null
 if(rows===null)return <p>در حال دریافت مقایسه خرده‌فروشی…</p>
 if(rows==='error')return <p className="form-error">دریافت مقایسه خرده‌فروشی ممکن نشد. تازه‌سازی کنید.</p>
 if(!r)return <p>هنوز برای این بسته حداقل دو قیمت خرده‌فروشی هم‌وزن و هم‌درجه ثبت نشده است. نرخ عمده جایگزین این مقایسه نیست.</p>
 const stale=r.quotes.some(q=>Date.now()-new Date(q.observed_at).getTime()>48*3600*1000)
 return <><p><b>{r.target_title} • {r.target_pack}</b></p>
 <p>تاریخ ثبت {day(r.published_at)} • {n(r.quote_count)} برند مستقل • {r.grade}</p>
 <div className="quote">میانه قیمت خرده‌فروشی {n(r.benchmark_toman)} تومان<br/>اختلاف قیمت‌گذاری نسبت به میانه {n(r.adjustment_pct)}٪<br/>قیمت ثبت‌شده فروش {n(r.price_toman)} تومان<br/>قیمت فعلی فروشگاه {n(r.current_price)} تومان</div>
 {(!r.matches_current||stale)&&<p className="form-error">{!r.matches_current?'قیمت یا بسته فعلی با آخرین مقایسه یکسان نیست. ':''}{stale?'نرخ‌ها بیش از ۴۸ ساعت عمر دارند؛ برای تغییر قیمت باید نرخ تازه ثبت شود.':''}</p>}
 <div className="rateList">{r.quotes.map(q=><div key={q.url}><span><a href={q.url} target="_blank" rel="noreferrer">{q.brand}</a> • {n(q.weight_g)} گرم</span><b>{n(q.price_toman)} تومان</b><small>{day(q.observed_at)}</small></div>)}</div>
 <small>این مبنا قیمت فروش بسته مشابه به مصرف‌کننده است، نه هزینه عمده یا سود خالص. به‌روزرسانی فقط با نرخ‌های تازه و قابل‌مقایسه ثبت می‌شود.</small></>
}
export default function Market({data,onSaved}){
 const [retail,setRetail]=useState(null)
 useEffect(()=>{let active=true;setRetail(null);getClient().rpc('tj_retail_panel').then(({data,error})=>{if(active)setRetail(error?'error':data)}).catch(()=>{if(active)setRetail('error')});return()=>{active=false}},[data])
 const [info,I]=useState(),[src,S]=useState(1),[grade,G]=useState(''),[id,P]=useState(data.products[0]?.id)
 useEffect(()=>{let active=true;I(null);getClient().rpc('tj_market_panel').then(({data,error})=>{if(active)I(error?'error':data)}).catch(()=>{if(active)I('error')});return()=>{active=false}},[data])
 if(!info||info==='error')return <p>{info?'دریافت نرخ‌ها ممکن نشد. تازه‌سازی کنید.':'در حال دریافت نرخ‌ها…'}</p>
 const rows=info.history.filter(h=>h.src===src),last=rows.at(-1),keys=[...new Set(rows.slice().reverse().flatMap(h=>Object.keys(h.prices||{})))],key=keys.includes(grade)?grade:keys[0]
 const p=data.products.find(x=>x.id===id)||data.products[0]
 return <div className="market"><section><h2>رصد بازار زعفران</h2>
 <label>منبع نرخ<select value={src} onChange={e=>{S(+e.target.value);G('')}}>{names.slice(1).map((x,i)=><option key={i} value={i+1}>{x}</option>)}</select></label>
 <label>نوع و درجه<select value={key||''} onChange={e=>G(e.target.value)}>{keys.map(k=><option key={k}>{k}</option>)}</select></label>
 <b>{src===5?'اعداد خام • فقط برای مشاهده':src===4?'تومان برای هر مثقال':'تومان برای هر کیلو'}</b>
 {last&&<p>تاریخ منبع {last.published?(src>3?day(last.published):last.published):'نامعلوم'} · <a href={last.link} target="_blank" rel="noreferrer">مشاهده منبع</a></p>}
 {!last?.prices?.[key]&&<p>در آخرین دریافت نرخ موجود نیست.</p>}
 <Chart rows={rows} grade={key}/></section>
 <section><h2>مدیریت سود (هزینه و نرخ عمده)</h2>{p&&<><label>محصول و وزن<select value={p.id} onChange={e=>P(+e.target.value)}>{data.products.map(x=><option key={x.id} value={x.id}>{x.name} • {x.pack}</option>)}</select></label>
 <Pricing key={p.id} product={p} history={info.history} rule={info.rules.find(x=>x.product===p.id)} onSaved={onSaved}/></>}</section><section><h2>مقایسه قیمت خرده‌فروشی</h2>{p&&<><label>محصول و وزن<select value={p.id} onChange={e=>P(+e.target.value)}>{data.products.map(x=><option key={x.id} value={x.id}>{x.name} • {x.pack}</option>)}</select></label><RetailBenchmark product={p} rows={retail}/></>}</section></div>
}
