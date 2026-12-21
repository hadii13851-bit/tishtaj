import {asInteger, menuUrl, safeLink} from './menu.js';
function field(value, max, label, required = false) {
  const clean = String(value ?? '').trim();
  if (required && !clean) throw new Error(label + ' را وارد کنید.');
  if (clean.length > max) throw new Error(label + ' بیش از اندازه بلند است.');
  return clean;
}
export function categoryValues(input) {
  return {name:field(input.name, 90, 'نام دسته', true), description:field(input.description, 400, 'توضیح دسته'),
    sort_order:asInteger(input.sort_order, 'ترتیب نمایش', 100000), is_active:Boolean(input.is_active)};
}
export function productValues(input) {
  if (!input.category_id) throw new Error('دستهٔ محصول را انتخاب کنید.');
  const price = asInteger(input.price, 'قیمت', 999999999);
  const discount = String(input.discount_price ?? '').trim() ? asInteger(input.discount_price, 'قیمت ویژه') : null;
  if (!price || discount === 0) throw new Error('قیمت محصول باید بزرگ‌تر از صفر باشد.');
  if (discount !== null && discount >= price) throw new Error('قیمت ویژه باید کمتر از قیمت اصلی باشد.');
  return {pack:field(input.pack,50,'وزن بسته',true),stock:asInteger(input.stock,'تعداد بسته',100000),
    name:field(input.name,120,'نام محصول',true), description:field(input.description,800,'توضیح محصول'), category_id:input.category_id,
    price, discount_price:discount, sort_order:asInteger(input.sort_order,'ترتیب نمایش',100000),
    is_active:Boolean(input.is_active), is_available:Boolean(input.is_available), is_featured:Boolean(input.is_featured)};
}
export function settingsValues(input) {
  const result = {shipping_fee:input.shipping_fee==null || input.shipping_fee==='' ? null : asInteger(input.shipping_fee,'هزینه ارسال',99999999),
    name:field(input.name,100,'نام فروشگاه',true), accepting:Boolean(input.accepting)};
  for (const [k,max,label] of [['description',600,'توضیح'],['address',350,'نشانی'],['opening_hours',160,'ساعت کاری'],['phone',32,'تلفن']]) result[k]=field(input[k],max,label);
  if (result.phone && !/^[+\d۰-۹٠-٩ ()-]{5,32}$/.test(result.phone)) throw new Error('شمارهٔ تماس را بررسی کنید.');
  for (const [key,label] of [['instagram_url','اینستاگرام'],['map_url','نقشه'],['public_menu_url','فهرست عمومی']]) {
    const raw = field(input[key],800,label);
    const valid = key === 'public_menu_url' ? menuUrl(raw) : safeLink(raw);
    if (raw && !valid) throw new Error('نشانی ' + label + ' را با https و دامنهٔ معتبر وارد کنید.' + (key === 'public_menu_url' ? ' فقط نشانی اصلی سایت را وارد کنید.' : ''));
    result[key]=valid || null;
  }
  return result;
}
