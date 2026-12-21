import {useEffect, useId, useRef, useState} from 'react';
import {compressImage} from '../lib/images.js';
import {number} from '../lib/menu.js';
import {imageUrl} from '../services/publicMenu.js';
import {confirmRemoval} from './confirm.js';

export default function ImageField({label, path, change, onChange, onPreparing, limit=960}) {
  const descriptionId = useId();
  const picker = useRef(null);
  const sequence = useRef(0);
  const [preview, setPreview] = useState('');
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => () => { sequence.current++; }, []);
  useEffect(() => {
    if (!change?.blob) { setPreview(''); return; }
    const url = URL.createObjectURL(change.blob);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [change]);

  async function select(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const request = ++sequence.current;
    setError(''); setWorking(true); onPreparing(true);
    try {
      const blob = await compressImage(file, limit);
      if (request === sequence.current) onChange({blob});
    } catch (failure) {
      if (request === sequence.current) setError(failure.message);
    } finally {
      if (request === sequence.current) {
        setWorking(false); onPreparing(false);
        if (picker.current) picker.current.value = '';
      }
    }
  }

  async function remove() {
    if (path && !await confirmRemoval('عکس فعلی پس از ذخیره از این محصول یا بخش برداشته شود؟')) return;
    onChange(path ? null : undefined);
    setError('');
  }

  const src = change === null ? '' : preview || imageUrl(path);
  return <fieldset className="image-field">
    <legend>{label}</legend>
    {src && <img className="editor-photo" src={src} alt={'پیش‌نمایش '+label}/>}
    <label className="upload-label">{src ? 'انتخاب عکس جایگزین' : 'انتخاب عکس از دستگاه'}
      <input ref={picker} type="file" aria-label="انتخاب تصویر" aria-describedby={descriptionId}
        accept="image/jpeg,image/png,image/webp,.jpeg,.jpg,.png,.webp" onChange={select}/>
    </label>
    <small id={descriptionId}>گالری گوشی یا فایل رایانه · JPG، PNG یا WebP تا ۱۶ مگابایت</small>
    <span role="status">{working ? 'در حال آماده‌سازی عکس…' : change?.blob
      ? 'عکس آمادهٔ ذخیره است ('+number(Math.ceil(change.blob.size/1024))+' کیلوبایت).'
      : change === null ? 'پس از ذخیره، این بخش بدون عکس نمایش داده می‌شود.' : ''}</span>
    <div className="actions">
      {src && <button className="text-button" type="button" disabled={working} onClick={remove}>برداشتن تصویر</button>}
      {change !== undefined && <button className="text-button" type="button" disabled={working}
        onClick={() => {onChange(undefined); setError('');}}>لغو تغییر عکس</button>}
    </div>
    {error && <p role="alert" className="form-error">{error}</p>}
  </fieldset>;
}
