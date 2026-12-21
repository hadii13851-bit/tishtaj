import {useState} from 'react';
import {settingsValues} from '../lib/validation.js';
import {saveWithImages} from '../services/adminData.js';
import ImageField from './ImageField.jsx';
import {Field,SaveBar,Toggle} from './FormParts.jsx';
export default function Settings({record,onSaved}) {
  const [draft,setDraft]=useState(record),[images,setImages]=useState({});
  const [pending,setPending]=useState({});
  const preparing=Object.values(pending).some(Boolean);
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  const [progress,setProgress]=useState(null);
  async function save(event) {
    event.preventDefault();if(busy || preparing)return;setBusy(true);setError('');setProgress(null);
    try{const {warning}=await saveWithImages('cafe_settings',record,settingsValues(draft),images,setProgress);onSaved(warning||'اطلاعات فروشگاه ذخیره شد.');}
    catch(e){setError(e.message);}finally{setBusy(false);}
  }
  const specs=[['name','نام فروشگاه',100],['description','معرفی کوتاه',600],['opening_hours','ساعات کار',160],['phone','شمارهٔ تماس',32],['shipping_fee','هزینهٔ ارسال (تومان، خالی برای استعلام)',10],['address','نشانی',350],
    ['instagram_url','نشانی اینستاگرام',800],['map_url','پیوند نقشه',800],['public_menu_url','نشانی اصلی محصولات برای کد QR',800]];
  return <form className="settings-form" onSubmit={save}><fieldset className="form-grid" disabled={busy}>
    {specs.map(([k,label,max])=><Field key={k} label={label} value={draft[k]??''} maxLength={max} area={k==='description'||k==='address'} required={k==='name'}
      dir={k.endsWith('_url')||k==='phone'?'ltr':'rtl'} onChange={value=>setDraft(p=>({...p,[k]:value}))}/>)}
    <Toggle label="پذیرش سفارش" checked={draft.accepting} onChange={accepting=>setDraft(p=>({...p,accepting}))}/>
    <div className="field-pair">{[['logo_path','نشان فروشگاه'],['cover_path','عکس جلد']].map(([key,label])=><ImageField key={key} label={label} path={record[key]}
      limit={key==='cover_path'?1440:384} onPreparing={value=>setPending(p=>({...p,[key]:value}))}
      change={images[key]} onChange={file=>setImages(p=>({...p,[key]:file}))}/>)}</div></fieldset><SaveBar progress={progress} busy={busy} preparing={preparing} error={error}/></form>;
}
