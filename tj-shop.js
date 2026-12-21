window.TJ=(()=>{
const {url,key}=window.TishtajConfig||{}
let token='',live=false,settings, page=0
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
async function api(path,data,method=data?'POST':'GET',auth=false,signal){
 if(!url||!key)throw Error(msg)
 const headers={apikey:key,'Content-Type':'application/json'}
 if(auth)headers.Authorization='Bearer '+token
 if(method==='PATCH')headers.Prefer='return=representation'
 const controller=signal?null:new AbortController()
 const timer=controller?setTimeout(()=>controller.abort(),15000):null
 let res
 try{
  res=await fetch(url+(path.startsWith('auth/')?'/':'/rest/v1/')+path,{method,headers,body:JSON.stringify(data),cache:'no-store',signal:signal||controller.signal})
 }catch{
  throw Error('ارتباط با سرور برقرار نشد. اینترنت را بررسی کنید و دوباره تلاش کنید.')
 }finally{
  clearTimeout(timer)
 }
 if(!res.ok){
  if(auth&&res.status===401){
   token=''
   throw Error('نشست مدیریت پایان یافته است. پنل را ببندید و دوباره وارد شوید.')
  }
  if(path==='auth/v1/token?grant_type=password'){
   const error=await res.json().catch(()=>({}))
   const code=error.error_code||error.code
   if(code==='invalid_credentials')throw Error('ایمیل یا رمز عبور درست نیست.')
   if(code==='email_not_confirmed')throw Error('ایمیل حساب هنوز تأیید نشده است.')
   if(res.status===429)throw Error('تعداد تلاش‌ها زیاد شده است. کمی صبر کنید و دوباره تلاش کنید.')
   throw Error('سرور ورود را کامل نکرد. لطفاً دوباره تلاش کنید.')
  }
  throw Error(path==='rpc/tj_checkout'?'ثبت تأیید نشد. قیمت، موجودی یا شرایط فروش ممکن است تغییر کرده باشد. ابتدا کد را پیگیری کنید.':'درخواست انجام نشد. اتصال و دسترسی حساب را بررسی کنید.')
 }
 if(res.status===204)return
 const result=await res.json()
 if(method==='PATCH'&&!result.length)throw Error('تغییر ذخیره نشد. فهرست را تازه کنید.')
 return result
}
const productId=id=>Number(id.slice(-12))
async function catalog(template,signal){
 const [rows,[cfg]]=await Promise.all([
  api('tj_products?select=id,price,stock',undefined,'GET',false,signal),
  api('tj_settings?select=accepting,shipping&id=eq.true',undefined,'GET',false,signal)
 ])
 const products=new Map(rows.map(row=>[row.id,row]))
 if(!cfg||!template.products.every(p=>products.has(productId(p.id))))throw Error(msg)
 settings=cfg;live=true
 return {...template,accepting:cfg.accepting,settings:{...template.settings,shipping_fee:cfg.shipping},products:template.products.map(p=>{
  const product=products.get(productId(p.id))
  return {...p,price:product.price,discount_price:null,stock:product.stock}
 })}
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
 out.textContent=r?[r.status,money(r.total),r.postal&&'کد مرسوله '+r.postal].filter(Boolean).join(' • '):'سفارشی با این مشخصات پیدا نشد.'
 }),out)
}
function checkout(items,fee,getTicket,clear){
 const b=show('ثبت سفارش')
 if(!live||!settings.accepting)return b.append(live?'پذیرش سفارش فعلاً بسته است.':msg)
 b.append(el('p','جمع با ارسال '+money(items.reduce((n,x)=>n+x.price*x.qty,fee))+' • پرداخت پس از هماهنگی با فروشنده'))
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
async function login(){
 if(token){
  try{await dashboard();return}
  catch{token=''}
 }
 const b=show('ورود مدیر')
 if(!key)return b.append(msg)
 const form=el('form'), result=el('p'), submit=el('button','ورود')
 const email=field(form,'ایمیل','email'),password=field(form,'رمز عبور','password')
 email.required=password.required=true
 email.autocomplete='username'
 password.autocomplete='current-password'
 submit.type='submit'
 result.setAttribute('role','status')
 form.append(submit,result)
 b.append(form)
 form.onsubmit=async event=>{
  event.preventDefault()
  submit.disabled=true
  result.textContent='در حال بررسی حساب…'
  try{
   const session=await api('auth/v1/token?grant_type=password',{email:email.value.trim(),password:password.value})
   password.value=''
   if(!session?.access_token)throw Error('سرور ورود را کامل نکرد. لطفاً دوباره تلاش کنید.')
   if(!box.open||!box.contains(form))return
   token=session.access_token
   if(!await api('rpc/tj_manager',{},'POST',true))throw Error('این حساب دسترسی مدیریت ندارد.')
   if(!box.open||!box.contains(form)){token='';return}
   page=0
   await dashboard()
  }catch(error){
   token=''
   if(box.contains(form))result.textContent=error.message
  }finally{submit.disabled=false}
 }
}
const get=path=>api(path,undefined,'GET',true)
const save=async(path,data)=>{await api(path,data,'PATCH',true);alert('ذخیره شد')}
async function dashboard(products=false){
 const currentView=box.firstChild
 const wasOpen=box.open
 const orders=products?null:await get('tj_orders?order=created_at.desc&limit=21&offset='+page*20)
 if(!token||box.firstChild!==currentView||(wasOpen&&!box.open))return
 const b=show('مدیریت تیشتاج')
 b.append(button('سفارش‌ها',()=>{page=0;return dashboard()}),button('قیمت و موجودی',()=>dashboard(true)),button('خروج',()=>{api('auth/v1/logout?scope=local',{},'POST',true).catch(()=>{});token='';box.close();box.replaceChildren()}))
 if(products){
 const [cfg]=await get('tj_settings')
 const fee=field(b,'هزینه ارسال به تومان','number',cfg.shipping),active=field(b,'پذیرش سفارش','checkbox')
 active.checked=cfg.accepting
 b.append(button('ذخیره تنظیمات',()=>save('tj_settings?id=eq.true',{shipping:fee.valueAsNumber,accepting:active.checked})))
 for(const p of await get('tj_products?order=id')){
 const card=el('article');b.append(card);card.append(el('strong',p.title))
 const price=field(card,'قیمت به تومان','number',p.price),stock=field(card,'موجودی','number',p.stock)
 card.append(button('ذخیره محصول',async()=>{await save('tj_products?id=eq.'+p.id+'&stock=eq.'+p.stock+'&price=eq.'+p.price,{price:price.valueAsNumber,stock:stock.valueAsNumber});await dashboard(true)}))
 }return
 }
 const rows=orders
 if(!rows.length)b.append(el('p','هنوز سفارشی ثبت نشده است.'))
 for(const r of rows.slice(0,20)){
 const c=el('article'),status=el('select');b.append(c)
 c.append(el('strong',r.customer+' • '+money(r.total)),el('p',new Date(r.created_at).toLocaleString('fa-IR')),el('p',r.code),el('p',r.phone+' • '+r.address),el('p',r.items.map(x=>x.title+' × '+x.qty+' • '+money(x.price*x.qty)).join(' / ')),el('p','ارسال '+money(r.shipping)))
 for(const s of ['جدید','تأیید شده','در حال آماده‌سازی','ارسال شده','تحویل شده','لغو شده'])status.append(el('option',s))
 status.value=r.status;c.append(status)
 const postal=field(c,'کد مرسوله','text',r.postal)
 c.append(button('ذخیره وضعیت',async()=>{
 if(status.value==='لغو شده'&&r.status!==status.value&&!confirm('سفارش لغو و موجودی برگردانده شود؟ لغو قطعی است.'))return
 await save('tj_orders?code=eq.'+r.code+'&status=eq.'+encodeURIComponent(r.status),{postal:postal.value.trim(),status:status.value});await dashboard()
 }))
 }
 if(page)b.append(button('قبلی',()=>{page--;return dashboard()}))
 if(rows.length>20)b.append(button('بعدی',()=>{page++;return dashboard()}))
}
function links(){
 const nav=el('nav');nav.className='tjbar'
 nav.append(button('پیگیری سفارش',track),el('small',!live?'پیش‌نمایش • قیمت‌ها نمونه‌اند':settings.accepting?'پرداخت پس از هماهنگی':'پذیرش سفارش بسته است'))
 return nav
}
return {catalog,links,checkout,track,login}
})()
