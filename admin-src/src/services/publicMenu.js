import {appPath, config} from '../lib/config.js';

export function imageUrl(path) {
  if (!path) return '';
  if (/^media\/products\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$/.test(path)) return appPath(path);
  if (/^sample\/(saffron|jujube|pistachio|barberry)\.webp$/.test(path)) {
    const asset = path.includes('pistachio') ? 'slate.webp' : path.includes('barberry') ? 'velvet.webp' : path.slice(7);
    return appPath('media/' + asset);
  }
  if (/^data:image\/webp;base64,[A-Za-z0-9+/]+=*$/u.test(path)) return path;
  if (!config.connected || !/^(?:products|cafe)\/[0-9a-f-]{36}\.webp$/.test(path)) return '';
  return config.endpoint + '/storage/v1/object/public/' + config.bucket + '/' + path;
}
