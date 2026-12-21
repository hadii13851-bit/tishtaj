// Read dimensions before asking a phone to decode the full image.
function jpegSize(bytes, view) {
  let index = 2;
  while (index + 4 < bytes.length) {
    if (bytes[index++] !== 0xff) break;
    while (bytes[index] === 0xff) index++;
    const marker = bytes[index++];
    if (marker === 0xd9 || marker === 0xda) break;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (index + 2 > bytes.length) break;
    const length = view.getUint16(index);
    if (length < 2 || index + length > bytes.length) break;
    if (length >= 7 && [0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)) {
      return {type:'image/jpeg', height:view.getUint16(index+3), width:view.getUint16(index+5)};
    }
    index += length;
  }
}

export function readImageHeader(buffer) {
  const b = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const text = start => String.fromCharCode(...b.subarray(start, start+4));
  if (b.length >= 24 && [137,80,78,71,13,10,26,10].every((v,i)=>b[i] === v) && text(12) === 'IHDR') {
    return {type:'image/png', width:view.getUint32(16), height:view.getUint32(20)};
  }
  if (b.length >= 4 && b[0] === 255 && b[1] === 216) return jpegSize(b, view);
  if (b.length < 25 || text(0) !== 'RIFF' || text(8) !== 'WEBP') return;
  if (text(12) === 'VP8X' && b.length >= 30) {
    const size = i => 1 + b[i] + (b[i+1]<<8) + (b[i+2]<<16);
    return {type:'image/webp', width:size(24), height:size(27)};
  }
  if (text(12) === 'VP8L' && b[20] === 0x2f) {
    const value = view.getUint32(21,true);
    return {type:'image/webp', width:1+(value & 16383), height:1+((value >>> 14) & 16383)};
  }
  if (text(12) === 'VP8 ' && b.length >= 30 && b[23] === 0x9d && b[24] === 1 && b[25] === 0x2a) {
    return {type:'image/webp', width:view.getUint16(26,true) & 16383, height:view.getUint16(28,true) & 16383};
  }
}
