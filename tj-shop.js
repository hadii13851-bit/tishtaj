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
  listCatalog('tj_products', 'id,title,description,category_id,pack,price,discount_price,stock,quote_available,image_path,sort_order,is_active,is_available,is_featured', signal),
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
const digits=value=>String(value).trim().replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c)).replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c))
const mobile=x=>digits(x.value).replace(/[\s-]/g,'')
const ticketPattern=/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i
const mobilePattern=/^09[0-9]{9}$/
function line(label,value){
 const row=el('div');row.className='checkout-total-row';
 row.append(el('span',label),el('strong',value));return row
}
function totalPanel(subtotal,shipping){
 const panel=el('div');panel.className='checkout-totals';
 panel.append(line('جمع کالاها',money(subtotal)),line('هزینهٔ ارسال',shipping==null?'پس از هماهنگی':money(shipping)));
 if(shipping!=null)panel.append(line('جمع نهایی',money(subtotal+shipping)));
 else panel.append(el('small','جمع نهایی پس از تعیین هزینهٔ ارسال مشخص می‌شود.'));
 return panel
}
function setBusy(busy){
 box.dataset.busy=busy?'true':'';
 const close=box.firstElementChild;if(close)close.disabled=busy
}
box.addEventListener('cancel',event=>{if(box.dataset.busy==='true')event.preventDefault()})

function track(){
 const b=show('پیگیری سفارش')
 if(!key)return b.append(msg)
 setBusy(false)
 const note=el('p','کد پیگیری و شماره موبایلی را بنویسید که هنگام سفارش وارد کرده‌اید.')
 const form=el('form')
 const code=field(form,'کد پیگیری','text',lastOrder()),phone=field(form,'موبایل خریدار','tel')
 code.dir='ltr';code.required=true;code.maxLength=36;code.autocomplete='off';phone.dir='ltr';phone.required=true;phone.maxLength=14;phone.autocomplete='tel'
 const out=el('div');out.setAttribute('role','status');out.setAttribute('aria-live','polite')
 const submit=el('button','بررسی وضعیت');submit.type='submit'
 form.append(submit)
 const statuses=['جدید','تأیید شده','در حال آماده‌سازی','ارسال شده','تحویل شده']
 form.onsubmit=async event=>{
  event.preventDefault();if(submit.disabled)return
  out.replaceChildren()
  const ticket=digits(code.value).toLowerCase(),number=mobile(phone)
  if(!ticketPattern.test(ticket)||!mobilePattern.test(number)){out.append(el('p','کد پیگیری معتبر و موبایل ۱۱ رقمی را بررسی کنید.'));return}
  submit.disabled=true;submit.textContent='در حال بررسی…'
  try{
   const r=await api('rpc/tj_track',{ticket,mobile:number})
   if(!r){out.append(el('p','سفارشی با این مشخصات پیدا نشد.'));return}
   out.append(el('h3','وضعیت: '+r.status))
   const shipping=r.shipping===null?null:Number(r.shipping),total=Number(r.total)
   if(Number.isFinite(total)&&(shipping===null||Number.isFinite(shipping)))out.append(totalPanel(shipping===null?total:total-shipping,shipping))
   const idx=statuses.indexOf(r.status)
   if(idx>=0){const steps=el('ol');steps.className='tracking-steps';statuses.forEach((status,i)=>{
    const step=el('li',status);if(i<idx)step.className='done';if(i===idx)step.setAttribute('aria-current','step');steps.append(step)
   });out.append(steps)}
   if(r.postal)out.append(el('p','کد مرسوله: '+r.postal))
  }catch(e){out.append(el('p',e.message))}
  finally{submit.disabled=false;submit.textContent='بررسی وضعیت'}
 }
 b.append(note,form,out)
}
function checkout(items,fee,getTicket,clear){
 const b=show('ثبت سفارش')
 setBusy(false)
 if(!live||!settings.accepting)return b.append(live?'پذیرش سفارش فعلاً بسته است.':msg)
 if(!items.length||items.length>40)return b.append('سبد خرید باید بین ۱ تا ۴۰ نوع بسته داشته باشد.')
 const subtotal=items.reduce((sum,item)=>sum+item.price*item.qty,0)
 const summary=el('div');summary.className='checkout-review'
 summary.append(el('h3','خلاصه سبد خرید'))
 for(const item of items){
  const row=el('div');row.className='checkout-line';
  const description=el('span',item.name+' · '+item.pack+' × '+Number(item.qty).toLocaleString('fa-IR'))
  row.append(description,el('strong',money(item.price*item.qty)));summary.append(row)
 }
 summary.append(totalPanel(subtotal,fee))
 const payment=el('p','ثبت این سفارش پرداخت آنلاین نیست. پس از ثبت، پرداخت با فروشنده هماهنگ می‌شود.')
 payment.className='checkout-payment'
 b.append(summary,payment)
 const form=el('form');const fieldset=el('fieldset');fieldset.className='checkout-fields';form.append(fieldset)
 const name=field(fieldset,'نام و نام خانوادگی'),phone=field(fieldset,'شماره موبایل','tel')
 const location=el('div');location.className='checkout-location'
 const province=field(location,'استان'),city=field(location,'شهر');fieldset.append(location)
 const address=field(fieldset,'نشانی دقیق (خیابان، کوچه، پلاک و واحد)','textarea')
 const postal=field(fieldset,'کد پستی ۱۰ رقمی','text')
 for(const input of [name,phone,province,city,address,postal])input.required=true
 name.maxLength=80;name.minLength=3;name.autocomplete='name';phone.dir='ltr';phone.maxLength=14;phone.autocomplete='tel'
 province.maxLength=60;province.autocomplete='address-level1';city.maxLength=80;city.autocomplete='address-level2';
 address.minLength=10;address.maxLength=320;address.autocomplete='street-address';address.rows=3
 postal.dir='ltr';postal.inputMode='numeric';postal.maxLength=10;postal.autocomplete='postal-code'
 const error=el('p');error.className='checkout-error';error.setAttribute('role','alert')
 const submit=el('button','ثبت نهایی سفارش');submit.type='submit';submit.className='checkout-submit'
 form.append(error,submit);b.append(form)
 const basket=items.map(x=>({id:productId(x.id),price:x.price,qty:x.qty}))
 form.onsubmit=async event=>{
  event.preventDefault();if(submit.disabled)return
  error.textContent=''
  const buyer=name.value.trim(),number=mobile(phone),zip=digits(postal.value),street=address.value.trim(),region=province.value.trim(),town=city.value.trim();
  const destination='استان '+region+'، شهر '+town+'، '+street+'، کد پستی '+zip
  if(buyer.length<3||buyer.length>80||!mobilePattern.test(number)||region.length<2||town.length<2||street.length<10||!/^\d{10}$/.test(zip)||destination.length>500){
   error.textContent='نام، موبایل ۱۱ رقمی، استان، شهر، نشانی کامل و کد پستی ۱۰ رقمی را بررسی کنید.';return
  }
  submit.disabled=true;fieldset.disabled=true;setBusy(true);submit.textContent='در حال ثبت سفارش…'
  const ticket=getTicket()
  try{localStorage.setItem('tjLast',ticket)}catch{}
  try{
   await api('rpc/tj_checkout',{buyer,destination,mobile:number,ticket,basket,fee})
   clear();setBusy(false)
   const done=show('سفارش ثبت شد')
   done.append(el('p','کد پیگیری را نگه دارید. پرداخت هنوز انجام نشده است.'))
   const code=field(done,'کد پیگیری','text',ticket);code.readOnly=true;code.dir='ltr'
   done.append(button('کپی کد',async()=>{if(navigator.clipboard)await navigator.clipboard.writeText(ticket);else{code.select();throw Error('کد را از قسمت بالا کپی کنید.')}}),button('پیگیری سفارش',track))
  }catch(e){
   error.textContent=e.message+' کد پیگیری این درخواست: '+ticket
  }finally{
   setBusy(false);fieldset.disabled=false;submit.disabled=false;submit.textContent='ثبت نهایی سفارش'
  }
 }
}
function links(){
 const nav=el('nav');nav.className='tjbar'
 nav.append(button('پیگیری سفارش',track),el('small',!live?'پیش‌نمایش • قیمت‌ها نمونه‌اند':settings.accepting?'پرداخت پس از هماهنگی':'پذیرش سفارش بسته است'))
 return nav
}
return {catalog,links,checkout,track,imageUrl}
})()
