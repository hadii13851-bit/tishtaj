const {url = '', key = ''} = globalThis.TishtajConfig || {};
const adminRoot = new URL('./', document.baseURI);
const storefront = new URL('../', adminRoot);

export function appPath(path = '') {
  return new URL(path, storefront).href;
}

export const config = Object.freeze({
  endpoint: url,
  key,
  connected: /^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url) && /^sb_publishable_[A-Za-z0-9_-]+$/.test(key),
  publicMenuUrl: storefront.href,
  bucket: 'tishtaj-images',
});
