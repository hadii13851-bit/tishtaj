import {useEffect,useId,useRef} from 'react';
export function Field({label,value,onChange,area=false,...rest}) {
  const id=useId();const Input=area?'textarea':'input';
  return <label htmlFor={id}>{label}<Input id={id} value={value??''} onChange={e=>onChange(e.target.value)} {...rest}/></label>;
}
export function Toggle({label,checked,onChange}) {
  return <label className="check"><input type="checkbox" checked={Boolean(checked)} onChange={e=>onChange(e.target.checked)}/>{label}</label>;
}
export function EditorDialog({title,onCancel,children,busy}) {
  const ref=useRef(null),titleId=useId();
  useEffect(()=>{const dialog=ref.current;dialog.showModal();return ()=>dialog.close();},[]);
  return <dialog ref={ref} className="menu-dialog editor" aria-labelledby={titleId} onCancel={e=>{e.preventDefault();if(!busy)onCancel();}}>
    <div className="dialog-head"><h2 id={titleId}>{title}</h2><button className="secondary" disabled={busy} type="button" onClick={onCancel}>بستن</button></div>{children}</dialog>;
}
export function SaveBar({busy,error,onCancel,preparing=false,progress=null}) {
  return <>{busy && progress!==null && <p role="status"><progress aria-label="پیشرفت ارسال عکس" value={progress} max="100"/> {progress===100?'عکس ارسال شد. در حال ثبت تغییرات…':'ارسال عکس، '+progress.toLocaleString('fa-IR')+' درصد'}</p>}{error&&<p role="alert" className="form-error">{error}</p>}<div className="actions">
    <button className="primary" type="submit" disabled={busy || preparing}>{busy?'در حال ذخیره…':preparing?'در حال آماده‌سازی عکس…':'ذخیرهٔ تغییرات'}</button>
    {onCancel&&<button className="secondary" disabled={busy} type="button" onClick={onCancel}>انصراف</button>}</div></>;
}
