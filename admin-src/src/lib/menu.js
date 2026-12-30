const persianNumbers = new Intl.NumberFormat('fa-IR');
export function number(value) { return persianNumbers.format(value); }

export function normalizeSearch(value = '') {
  return String(value).normalize('NFKC').toLowerCase().replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d))
    .replace(/[\u064b-\u065f\u0670\u0640]/g, '').replace(/[\s\u200c\u200d]+/g, ' ').trim();
}

export function asInteger(value, label, maximum = 2147483647) {
  const clean = String(value ?? '').trim().replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
    .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
  if (!/^\d+$/.test(clean) || Number(clean) > maximum) throw new Error(label + ' باید عدد صحیح و در محدودهٔ مجاز باشد.');
  return Number(clean);
}

export function safeLink(raw) {
  if (!raw) return '';
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
  } catch { return ''; }
}

export function menuUrl(raw) {
  const value = safeLink(raw);
  if (!value) return '';
  const url = new URL(value);
  const host = url.hostname;
  if (!/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}$/i.test(host) ||
      /(?:^|\.)(?:localhost|local|internal|test|invalid|example|home|lan)$/.test(host) ||
      /(?:^|\.)example\.(?:com|net|org)$/.test(host) || url.port || url.search || url.hash) return '';
  return url.href;
}
