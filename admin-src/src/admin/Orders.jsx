import {useEffect, useState} from 'react';
import {getClient} from '../services/client.js';
import {asInteger, number} from '../lib/menu.js';
import {confirmRemoval} from './confirm.js';

const statuses = ['جدید','تأیید شده','در حال آماده‌سازی','ارسال شده','تحویل شده','لغو شده'];
const pageSize = 20;

function Order({order, onChange}) {
  const [status, setStatus] = useState(order.status);
  const [postal, setPostal] = useState(order.postal);
  const [shipping, setShipping] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const canQuote = order.shipping === null && !['ارسال شده','تحویل شده','لغو شده'].includes(order.status);

  async function save(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const changes = {status, postal:postal.trim()};
      if (canQuote && shipping.trim()) changes.shipping = asInteger(shipping,'هزینهٔ ارسال',99999999);
      if (order.shipping === null && changes.shipping === undefined && !['جدید','لغو شده'].includes(status)) {
        throw new Error('هزینهٔ توافقی ارسال را وارد کنید.');
      }
      if (status === 'لغو شده' && status !== order.status &&
          !await confirmRemoval('سفارش لغو و موجودی برگردانده شود؟ لغو قطعی است.')) return;
      let query = getClient().from('tj_orders').update(changes).eq('code',order.code)
        .eq('status',order.status).eq('postal',order.postal);
      query = order.shipping === null ? query.is('shipping',null) : query.eq('shipping',order.shipping);
      const {data, error} = await query.select('code').maybeSingle();
      if (error || !data) throw new Error('تغییر ذخیره نشد. سفارش‌ها را تازه کنید و دوباره تلاش کنید.');
      onChange('وضعیت سفارش ذخیره شد.');
    } catch (failure) {setError(failure.message);}
    finally {setBusy(false);}
  }

  return <details className="order">
    <summary>{order.customer} · {order.status} · {new Date(order.created_at).toLocaleString('fa-IR')}</summary>
    <p><bdi>{order.code}</bdi></p>
    <p><a href={'tel:'+order.phone}>{order.phone}</a> · {order.address}</p>
    {order.items.map(item=><p key={item.id}>{item.title} × {number(item.qty)} · {number(item.qty*item.price)} تومان</p>)}
    <strong>{order.shipping === null ? 'جمع کالاها' : 'جمع نهایی'} {number(order.total)} تومان</strong>
    <p>{order.shipping === null ? 'هزینهٔ ارسال پس از هماهنگی' : 'ارسال '+number(order.shipping)+' تومان'}</p>
    {error && <p className="form-error" role="alert">{error}</p>}
    <form onSubmit={save}><fieldset className="form-grid" disabled={busy}>
      {canQuote && <label>هزینهٔ توافقی ارسال (تومان)<input inputMode="numeric" value={shipping} onChange={e=>setShipping(e.target.value)}/></label>}
      <label>وضعیت سفارش <select value={status} onChange={e=>setStatus(e.target.value)} disabled={order.status==='لغو شده'}>
        {statuses.map(value=><option key={value}>{value}</option>)}
      </select></label>
      <label>کد مرسوله<input maxLength={60} value={postal} onChange={e=>setPostal(e.target.value)}/></label>
      <button className="primary" type="submit">{busy?'در حال ذخیره…':'ذخیرهٔ سفارش'}</button>
    </fieldset></form>
  </details>;
}

export default function Orders({refresh,onChange}) {
  const [rows,setRows]=useState(null);
  const [page,setPage]=useState(0);
  const [filter,setFilter]=useState('');
  const [error,setError]=useState(false);
  useEffect(()=>{
    let active=true;
    setRows(null);setError(false);
    let request=getClient().from('tj_orders').select('*').order('created_at',{ascending:false}).order('code');
    if(filter)request=request.eq('status',filter);
    request.range(page*pageSize,page*pageSize+pageSize).then(({data,error})=>{
        if(active){setRows(data);setError(Boolean(error));}
      });
    return ()=>{active=false;};
  },[refresh,page,filter]);
  return <section>
    <p>پرداخت را با خریدار هماهنگ کنید.</p>
    <label className="record-filter">وضعیت سفارش<select aria-label="فیلتر وضعیت سفارش" value={filter} onChange={event=>{setFilter(event.target.value);setPage(0);}}><option value="">همه سفارش‌ها</option>{statuses.map(status=><option key={status}>{status}</option>)}</select></label>
    {error?<p role="alert">دریافت سفارش‌ها انجام نشد. اتصال را بررسی کنید.</p>:!rows?<p role="status">در حال دریافت سفارش‌ها…</p>:<>
    {!rows.length && <p>{filter?'سفارشی با این وضعیت یافت نشد.':'هنوز سفارشی ثبت نشده است.'}</p>}
    {rows.slice(0,pageSize).map(row=><Order key={[row.code,row.status,row.postal,row.shipping].join('|')} order={row} onChange={onChange}/>)}
    <div className="actions">
      {page>0 && <button className="secondary" onClick={()=>setPage(page-1)}>صفحهٔ قبل</button>}
      {rows.length>pageSize && <button className="secondary" onClick={()=>setPage(page+1)}>صفحهٔ بعد</button>}
    </div></>}
  </section>;
}
