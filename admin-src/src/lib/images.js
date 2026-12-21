import {readImageHeader} from './imageHeader.js';

const MAX_INPUT_BYTES = 16 * 1024 * 1024;
const MAX_PIXELS = 64_000_000;
export const MAX_IMAGE_BYTES = 1024 * 1024;

export async function validateImage(file) {
  if (!file?.size || file.size > MAX_INPUT_BYTES) throw new Error('عکس باید حداکثر ۱۶ مگابایت باشد.');
  const header = readImageHeader(await file.arrayBuffer());
  const declared = (file.type || '').toLowerCase().replace('image/jpg', 'image/jpeg');
  if (!header || (declared && declared !== 'application/octet-stream' && declared !== header.type)) {
    throw new Error('یک عکس معتبر با فرمت JPG، PNG یا WebP انتخاب کنید.');
  }
  if (!header.width || !header.height || header.width * header.height > MAX_PIXELS) {
    throw new Error('ابعاد عکس قابل پردازش نیست. تصویری با حداکثر ۶۴ مگاپیکسل انتخاب کنید.');
  }
  return header;
}

async function decodePhoto(file, header, limit) {
  if (typeof createImageBitmap === 'function') {
    const options = {imageOrientation:'from-image', resizeQuality:'high'};
    if (Math.max(header.width, header.height) > limit) {
      // One resize axis preserves the aspect ratio of rotated camera images.
      options[header.width >= header.height ? 'resizeWidth' : 'resizeHeight'] = limit;
    }
    try {
      const image = await createImageBitmap(file, options);
      return {image, width:image.width, height:image.height, close:() => image.close()};
    } catch { /* Older mobile browsers can still decode through a native image element. */ }
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return {image, width:image.naturalWidth, height:image.naturalHeight, close:() => URL.revokeObjectURL(url)};
  } catch {
    URL.revokeObjectURL(url);
    throw new Error('این عکس خوانده نشد. یک فایل دیگر انتخاب کنید.');
  }
}

export async function compressImage(file, limit=960) {
  const header = await validateImage(file);
  const source = file.type === header.type ? file : file.slice(0, file.size, header.type);
  const decoded = await decodePhoto(source, header, limit);
  try {
    const ratio = Math.min(1, limit / Math.max(decoded.width, decoded.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(decoded.width * ratio));
    canvas.height = Math.max(1, Math.round(decoded.height * ratio));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('این مرورگر امکان آماده‌سازی عکس را ندارد.');
    context.drawImage(decoded.image, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.84, 0.69, 0.52]) {
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', quality));
      if (!blob || blob.type !== 'image/webp') throw new Error('برای آماده‌سازی عکس، مرورگر خود را به‌روز کنید.');
      if (blob.size <= MAX_IMAGE_BYTES) return blob;
    }
    throw new Error('عکس پس از فشرده‌سازی هنوز بزرگ است. تصویر کوچک‌تری انتخاب کنید.');
  } finally { decoded.close(); }
}
