window.TJ=(()=>{
const {url,key}=window.TishtajConfig||{}
let live=false,settings
const msg='اتصال فروشگاه هنوز تکمیل نشده است. لطفاً بعداً مراجعه کنید.'
const box=document.createElement('dialog')
box.className='tj'
document.body.append(box)
const el=(tag,text)=>{const a=document.createElement(tag);if(text!=null)a.textContent=text;return a}
const money=n=>Number(n).toLocaleString('fa-IR')+' تومان'
function button(label,fn){
 const b=el('button',label);b.type='button'
 b.onclick=async()=>{b.disabled=true;try{await fn()}catch(e){alert(e.message)}finally{b.disabled=false}}
 return b
}
function show(title){
 const body=el('section')
 box.replaceChildren(button('بستن ×',()=>box.close()),el('h2',title),body)
 if(!box.open)box.showModal()
 box.scrollTop=0
 return body
}
function field(parent,name,type='text',value=''){
 const label=el('label',name),input=el(type==='textarea'?'textarea':'input')
 input.type=type;input.value=value; label.append(input);parent.append(label);return input
}
async function api(path,data,method=data?'POST':'GET',signal){
 if(!url||!key)throw Error(msg)
 const read=method==='GET'
 const headers=read?{apikey:key}:{apikey:key,'Content-Type':'application/json'}
 const uncertain='نتیجهٔ ثبت سفارش مشخص نیست. پیش از ثبت مجدد، با کد پیگیری و موبایل وضعیت را بررسی کنید.'
 for(let attempt=0;attempt<(read?2:1);attempt++){
  const controller=new AbortController()
  const abort=()=>controller.abort()
  signal?.addEventListener('abort',abort,{once:true})
  const timer=setTimeout(abort,read?9000:15000)
  let status=0
  try{
   if(signal?.aborted)throw Error()
   const res=await fetch(url+'/rest/v1/'+path,{method,headers,body:JSON.stringify(data),cache:'no-store',signal:controller.signal})
   status=res.status
   if(!res.ok)throw Error()
   return await res.json()
  }catch{
   const temporary=!status||status===408||status>=500||status===200
   if(!read||attempt||!temporary||signal?.aborted){
    const message=path==='rpc/tj_checkout'?
     (temporary?uncertain:'ثبت تأیید نشد. قیمت، موجودی یا شرایط فروش ممکن است تغییر کرده باشد. ابتدا کد را پیگیری کنید.'):
     !navigator.onLine?'اینترنت قطع است. اتصال را بررسی کنید.':
     !status?'ارتباط با سرور فروشگاه برقرار نشد. دوباره تلاش کنید یا شبکه را تغییر دهید.':
     status===429?'تعداد درخواست‌ها زیاد است. کمی بعد دوباره تلاش کنید.':
     temporary?'سرور فروشگاه پاسخ معتبر نداد. کمی بعد دوباره تلاش کنید.':
     'سرور درخواست را نپذیرفت. با پشتیبانی فروشگاه تماس بگیرید.'
    throw Object.assign(Error(message),{shopMessage:message})
   }
  }finally{
   clearTimeout(timer)
   signal?.removeEventListener('abort',abort)
  }
  await new Promise(resolve=>setTimeout(resolve,400+Math.random()*300))
 }
}
const productId=id=>Number(id.slice(-12))
async function listCatalog(table, columns, signal) {
 const rows = [];
 const pageSize = 250;
 for (let offset = 0; ; offset += pageSize) {
  const page = await api(`${table}?select=${columns}&order=sort_order,id&limit=${pageSize}&offset=${offset}`, undefined, 'GET', signal);
  rows.push(...page);
  if (page.length < pageSize) return rows;
 }
}
function imageUrl(path) {
 if (/^media\/products\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$/.test(path)) return './' + path;
 if (/^data:image\/webp;base64,[A-Za-z0-9+/]+=*$/.test(path)) return path;
 if (!/^(products|cafe)\/[0-9a-f-]{36}\.webp$/.test(path)) return '';
 return url + '/storage/v1/object/public/tishtaj-images/' + path;
}
async function catalog(template, signal) {
 const [rows, categories, [cfg]] = await Promise.all([
  listCatalog('tj_products', 'id,title,description,category_id,pack,price,discount_price,stock,image_path,sort_order,is_active,is_available,is_featured', signal),
  listCatalog('tj_categories', 'id,name,description,sort_order,is_active', signal),
  api('tj_settings?select=accepting,shipping,name,description,opening_hours,phone,address,instagram_url,map_url,public_menu_url,logo_path,cover_path&id=eq.true', undefined, 'GET', signal)
 ]);
 if (!cfg) throw Error(msg);
 settings = cfg;
 live = true;
 return {
  ...template,
  accepting: cfg.accepting,
  settings: {...cfg, shipping_fee:cfg.shipping},
  categories,
  products: rows.map(({id, title, ...row})=>({
   ...row,
   id: '22222222-0000-4000-8000-' + String(id).padStart(12, '0'),
   name: title,
  })),
 };
}
function lastOrder(){try{return localStorage.getItem('tjLast')||''}catch{return ''}}
const mobile=x=>x.value.trim().replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c)).replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c))
function track(){
 const b=show('پیگیری سفارش')
 if(!key)return b.append(msg)
 const code=field(b,'کد پیگیری','text',lastOrder()),phone=field(b,'موبایل خریدار','tel'),out=el('p')
 b.append(button('بررسی وضعیت',async()=>{
 out.textContent=''
 if(!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(code.value.trim()))throw Error('کد پیگیری معتبر نیست.')
 const r=await api('rpc/tj_track',{ticket:code.value.trim(),mobile:mobile(phone)})
 out.textContent=r?[r.status,money(r.total)+(r.shipping===null?' (بدون هزینهٔ ارسال)':''),r.postal&&'کد مرسوله '+r.postal].filter(Boolean).join(' • '):'سفارشی با این مشخصات پیدا نشد.'
 }),out)
}
function checkout(items,fee,getTicket,clear){
 const b=show('ثبت سفارش')
 if(!live||!settings.accepting)return b.append(live?'پذیرش سفارش فعلاً بسته است.':msg)
 if(items.length>40)return b.append('در هر سفارش حداکثر ۴۰ نوع بسته قابل ثبت است.');
 const total=items.reduce((sum,item)=>sum+item.price*item.qty,fee??0);
 const quote=fee===null?'جمع کالاها '+money(total)+' • هزینهٔ ارسال پس از هماهنگی':'جمع با ارسال '+money(total);
 b.append(el('p',quote+' • پرداخت پس از هماهنگی با فروشنده'))
 const name=field(b,'نام و نام خانوادگی'),phone=field(b,'شماره موبایل','tel'),address=field(b,'استان، شهر، نشانی کامل و کد پستی','textarea')
 const basket=items.map(x=>({id:productId(x.id),price:x.price,qty:x.qty}))
 b.append(button('ثبت نهایی سفارش',async()=>{
 const buyer=name.value.trim(),destination=address.value.trim(),number=mobile(phone)
 if(buyer.length<3||buyer.length>80||destination.length<10||destination.length>500||!/^09[0-9]{9}$/.test(number))throw Error('نام، موبایل ۱۱ رقمی و نشانی کامل را وارد کنید.')
 const ticket=getTicket()
 try{localStorage.setItem('tjLast',ticket)}catch{}
 await api('rpc/tj_checkout',{buyer,destination,mobile:number,ticket,basket,fee})
 clear()
 const done=show('سفارش ثبت شد')
 done.append(el('p','کد پیگیری را نگه دارید. پرداخت هنوز انجام نشده است.'))
 field(done,'کد پیگیری','text',ticket).readOnly=true
 done.append(button('کپی کد',()=>navigator.clipboard.writeText(ticket)),button('پیگیری سفارش',track))
 }))
}
function links(){
 const nav=el('nav');nav.className='tjbar'
 nav.append(button('پیگیری سفارش',track),el('small',!live?'پیش‌نمایش • قیمت‌ها نمونه‌اند':settings.accepting?'پرداخت پس از هماهنگی':'پذیرش سفارش بسته است'))
 return nav
}
return {catalog,links,checkout,track,imageUrl}
})()
