export function el(tag, attrs = {}, ...children) {
  const node=document.createElement(tag);
  for (const [key,value] of Object.entries(attrs)) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'className') node.className=value;
    else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2).toLowerCase(),value);
    else node.setAttribute(key,value === true ? '' : String(value));
  }
  for(const child of children.flat(Infinity)) if(child !== null && child !== undefined && child !== false) node.append(child);
  return node;
}
const paths = {
  bag:'M5 7h14l1 14H4L5 7Zm4 2V6a3 3 0 0 1 6 0v3',
  arrow:'M20 12H4m6-6-6 6 6 6',
  plus:'M5 12h14M12 5v14',
  truck:'M1 18h3m4 0h8m4 0h3v-6l-4-5h-4v10M2 14V4h13v4M1 8h7m-7 3h4M8 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm12 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
  shield:'M12 2c3 2 6 3 9 3v7c0 5-6 9-9 10-3-1-9-5-9-10V5c3 0 6-1 9-3ZM8 12l3 3 5-6',
  sprout:'M12 21v-5C12 8 6 8 2 8q0 9 10 8ZM12 14C11 4 17 3 22 3q0 10-10 11ZM6 21h12',
  box:'M12 2l10 5v10l-10 5-10-5V7l10-5ZM2 7l10 5 10-5M12 12v10M7 5l10 5v4',
  trash:'M4 6h16M9 6V3h6v3m-9 0 1 15h10l1-15m-8 4v7m4-7v7',
  message:'M21 4 3 11l7 3 3 7 8-17ZM10 14 21 4',

  down:'M12 4v16m-7-7 7 7 7-7',
  cake:'M3 19h18V9L8 4 3 9v10ZM3 9h18M3 14h18M9 5V2',
  cold:'M5 8h14l-2 13H7L5 8Zm-1 0h16m-7 0 2-5 4-1M6 13q3-2 6 0t6 0',
  grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  search:'M21 21l-5-5 M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0Z',
  clock:'M12 6v6l4 2 M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z',
  pin:'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  star:'m12 2 2.3 7.7L22 12l-7.7 2.3L12 22l-2.3-7.7L2 12l7.7-2.3L12 2Z',
  list:'M4 5h16M4 12h16M4 19h16',
  leaf:'M4 20 16 8M6 18C0 6 14 6 21 3c0 12-5 19-15 15Z',
  cup:'M3 9h13v6a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5V9Zm13 1h2a3 3 0 0 1 0 6h-2M6 4v2m4-3v3m4-2v2',
  close:'m6 6 12 12M18 6 6 18',info:'M12 11v5m0-9v.1 M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z',
  phone:'M5 3h4l2 5-3 2c1 3 3 5 6 6l2-3 5 2v4c0 2-1 3-3 2C10 20 4 14 3 6c0-2 0-3 2-3Z',
};
export function icon(name, size=20) {
  const namespace='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(namespace,'svg');
  for(const [k,v] of Object.entries({width:size,height:size,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':1.65,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'})) svg.setAttribute(k,String(v));
  const path=document.createElementNS(namespace,'path');path.setAttribute('d',paths[name]);svg.append(path);return svg;
}
const embeddedImages = JSON.parse(document.getElementById('sample-images')?.textContent || '{}');
export function picture(src, alt='', className='', eager=false) {
  if (!src) return el('span',{className:'picture-placeholder '+className,'aria-hidden':'true'},icon('leaf',32));
  const image=el('img',{src:embeddedImages[src] || src,alt,className,loading:eager?'eager':'lazy',decoding:'async',fetchpriority:eager?'high':'auto'});
  image.addEventListener('error',()=>image.replaceWith(el('span',{className:'picture-placeholder '+className,'aria-hidden':'true'},icon('leaf',32))),{once:true});
  return image;
}
export function modal(title, content) {
  const heading=el('h2',{id:'dialog-title'},title);
  const close=el('button',{className:'icon-button',type:'button','aria-label':'بستن'},icon('close'));
  const notice=document.querySelector('.connection-notice:not([hidden])')?.textContent || '';
  const dialog=el('dialog',{className:'menu-dialog','aria-labelledby':'dialog-title'},el('div',{className:'dialog-head'},heading,close),
    el('p',{className:'dialog-notice warn',role:'status',hidden:!notice},notice),content);
  const origin=document.activeElement;
  document.body.append(dialog);
  dialog.addEventListener('close',()=>{dialog.remove();if(origin?.isConnected) origin.focus({preventScroll:true});},{once:true});
  close.onclick=()=>dialog.close();
  dialog.addEventListener('click',event=>{if(!dialog.dataset.busy && event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom) dialog.close();}});
  dialog.showModal();
  close.focus({preventScroll:true});
  return dialog;
}
