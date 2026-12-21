import {collectPages} from './pagination.js';
import {getClient} from './client.js';
import {config} from '../lib/config.js';
import {commitImageChanges} from './imageChanges.js';
import {notifyMenuUpdate} from './menuUpdates.js';
import {compressImage, MAX_IMAGE_BYTES} from '../lib/images.js';
function databaseError(error) {
  const messages={
    '23503':'این مورد به دسته یا سفارش تأییدشده مرتبط است. ابتدا وابستگی آن را بررسی کنید.',
    '23514':'یکی از مقادیر با محدودیت پایگاه داده سازگار نیست.',
    '23505':'این مورد قبلاً ثبت شده است.',
    '42501':'مجوز انجام این کار را ندارید.',
    PGRST116:'این مورد تغییر کرده یا حذف شده است. فهرست را تازه‌سازی کنید.',
  };
  const failure=new Error(messages[error?.code]||'پاسخ قطعی از سرور دریافت نشد. اتصال را بررسی و فهرست را تازه‌سازی کنید.');
  failure.definite=Object.hasOwn(messages,error?.code);
  return failure;
}
const tables = {products:'tj_products', categories:'tj_categories', cafe_settings:'tj_settings'};
const viewProduct = ({title, ...row}) => ({...row, name:title});

async function pages(table) {
  return collectPages(async (offset, size, requestCount) => {
    const selection = requestCount ? {count:'exact'} : {};
    const {data, error, count} = await getClient().from(tables[table]).select('*', selection)
      .order('sort_order').order('id').range(offset, offset + size - 1);
    if (error) throw databaseError(error);
    return {rows:data, total:count};
  });
}
export async function loadAdminData() {
  const [products,categories,settings]=await Promise.all([pages('products'),pages('categories'),
    getClient().from(tables.cafe_settings).select('*').eq('id',true).single()]);
  if(settings.error)throw databaseError(settings.error);
  return {products:products.map(viewProduct),categories,settings:{...settings.data,shipping_fee:settings.data.shipping}};
}
function atVersion(builder,record) {return builder.eq('id',record.id).eq('revision',record.revision);}
async function saveRow(table,original,values) {
  const client=getClient().from(tables[table]);
  const payload = {...values};
  if (table === 'products') {
    if (Object.hasOwn(payload,'name')) {
      payload.title = payload.name;
      delete payload.name;
    }
    if (!original) {
      payload.editor_id = payload.id;
      delete payload.id;
    }
  }
  if (table === 'cafe_settings' && Object.hasOwn(payload,'shipping_fee')) {
    payload.shipping = payload.shipping_fee;
    delete payload.shipping_fee;
  }
  const query=original?atVersion(client.update(payload),original):client.insert(payload);
  const {data,error}=await query.select().single();
  if(error)throw databaseError(error);
  notifyMenuUpdate();
  return data;
}
export async function availability(product) {return saveRow('products',product,{is_available:!product.is_available});}
export async function saveCategory(original,values) {return saveRow('categories',original,values);}
async function upload(file,folder,limit,onProgress) {
  const blob=file?.blob || await compressImage(file,limit);
  if (blob.type !== 'image/webp' || !blob.size || blob.size > MAX_IMAGE_BYTES) throw new Error('فایل آمادهٔ ارسال معتبر نیست.');
  const path=folder+'/'+crypto.randomUUID()+'.webp';
  const {data,error}=await getClient().auth.getSession();
  if(error || !data.session) throw new Error('برای ارسال عکس دوباره وارد پنل شوید.');
  await new Promise((resolve,reject)=>{
    const xhr=new XMLHttpRequest();
    xhr.open('POST',config.endpoint+'/storage/v1/object/'+config.bucket+'/'+path);
    xhr.timeout=90000;
    xhr.setRequestHeader('apikey',config.key);
    xhr.setRequestHeader('Authorization','Bearer '+data.session.access_token);
    xhr.setRequestHeader('Content-Type','image/webp');
    xhr.setRequestHeader('Cache-Control','max-age=31536000');
    xhr.setRequestHeader('x-upsert','false');
    onProgress?.(0);
    xhr.upload.onprogress=event=>{if(event.lengthComputable)onProgress?.(Math.round(event.loaded*100/event.total));};
    xhr.onload=()=>{if(xhr.status>=200 && xhr.status<300){onProgress?.(100);resolve();}
      else reject(new Error('ارسال عکس تأیید نشد. مجوز مدیر و مخزن عکس را بررسی کنید.'));};
    xhr.onerror=xhr.ontimeout=xhr.onabort=()=>reject(new Error('ارسال عکس کامل نشد. اتصال را بررسی کنید.'));
    xhr.send(blob);
  });
  return path;
}
async function removeUnused(paths) {
  const keys=[...new Set(paths.filter(p=>/^(products|cafe)\/[0-9a-f-]{36}\.webp$/.test(p)))];
  if(!keys.length) return true;
  try {
    const {error,data}=await getClient().storage.from(config.bucket).remove(keys);
    return !error && data?.length===keys.length;
  } catch{return false;}
}
export function saveWithImages(table, original, values, changes, onProgress) {
  return commitImageChanges(original, values, changes, {
    upload: (column, selection) => upload(selection, table === 'products' ? 'products' : 'cafe',
      column === 'cover_path' ? 1440 : column === 'logo_path' ? 384 : 960,onProgress),
    save: payload => saveRow(table, original, payload),
    removeUnused,
  });
}
export async function deleteRow(table,record) {
  const {error}=await atVersion(getClient().from(tables[table]).delete(),record).select('id').single();
  if(error)throw databaseError(error);
  notifyMenuUpdate();
  const clean=await removeUnused([record.image_path]);
  return {warning:clean?'':'محصول حذف شد. پاک‌سازی تصویر نیاز به بررسی دارد.'};
}
