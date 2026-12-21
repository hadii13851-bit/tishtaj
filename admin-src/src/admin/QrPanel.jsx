import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {config} from '../lib/config.js';
import {menuUrl} from '../lib/menu.js';
export default function QrPanel({settings}) {
  const url=menuUrl(settings.public_menu_url||config.publicMenuUrl);
  const [codes,setCodes]=useState(null),[error,setError]=useState('');
  useEffect(()=>{
    let live=true,svgUrl='';
    setCodes(null);
    if(!url)return;
    async function generate(){
      try{
        const {makeQrImages}=await import('../lib/qr.js');
        const {png,svg}=makeQrImages(url);
        if(!live)return;svgUrl=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));setCodes({png,svg:svgUrl});setError('');
      }catch{if(live)setError('ساخت کد ناموفق بود. صفحه را تازه‌سازی کنید.');}
    }
    void generate();return()=>{live=false;if(svgUrl)URL.revokeObjectURL(svgUrl);};
  },[url]);
  if(!url)return <section className="empty-state"><h2>نشانی محصولات را مشخص کنید</h2><p>دامنهٔ نهایی فروشگاه را در تنظیمات وارد کنید تا کد قابل چاپ ساخته شود.</p><Link className="secondary-link" to="/admin/settings">رفتن به تنظیمات فروشگاه</Link></section>;
  return <section className="qr-panel"><p>مقصد کد</p><a href={url} target="_blank" rel="noopener noreferrer" dir="ltr">{url}</a>
    {error?<p role="alert" className="form-error">{error}</p>:codes?<><img src={codes.png} alt={'کد ورود به فهرست '+settings.name} width="232" height="232"/>
      <div className="actions"><a className="primary" download="tishtaj-store-qr.png" href={codes.png}>دریافت PNG</a><a className="secondary" download="tishtaj-store-qr.svg" href={codes.svg}>دریافت SVG</a></div>
      <p>کد را روی زمینهٔ سفید با عرض دست‌کم ۴ سانتی‌متر چاپ کنید. حاشیهٔ سفید را نگه دارید. پیش از چاپ تیراژ، یک نسخه را با دوربین دو گوشی اسکن کنید و نشانی و نام فروشگاه را بررسی کنید.</p></>:<p role="status">در حال ساخت کد…</p>}</section>;
}
