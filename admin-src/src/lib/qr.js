import QRCode from '../vendor/qr/index.js';
import correction from '../vendor/qr/QRErrorCorrectLevel.js';
import {menuUrl} from './menu.js';
const quietZone=4;
export function qrMatrix(input) {
  const url=menuUrl(input);
  if(!url)throw new Error('نشانی فهرست عمومی معتبر نیست.');
  const qr=new QRCode(0,correction.M);
  qr.addData(url);qr.make();return qr.modules;
}
export function makeQrImages(input) {
  const matrix=qrMatrix(input),units=matrix.length+quietZone*2;
  const canvas=document.createElement('canvas');
  canvas.width=2048;canvas.height=2048;
  const ctx=canvas.getContext('2d');if(!ctx)throw new Error('ساخت تصویر ممکن نشد.');
  ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#211b17';
  const pixel=v=>Math.round((v+quietZone)*canvas.width/units);
  const commands=[];
  matrix.forEach((row,y)=>row.forEach((dark,x)=>{
    if(!dark)return;
    ctx.fillRect(pixel(x),pixel(y),pixel(x+1)-pixel(x),pixel(y+1)-pixel(y));
    commands.push('M'+(x+quietZone)+' '+(y+quietZone)+'h1v1h-1z');
  }));
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="2048" viewBox="0 0 '+units+' '+units+'" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="white"/><path fill="#211b17" d="'+commands.join('')+'"/></svg>';
  return {png:canvas.toDataURL('image/png'),svg};
}
