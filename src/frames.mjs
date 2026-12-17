import {createHash} from 'node:crypto'

// Exact comparison: a changed digit, checkbox or password hint must invalidate
// an old result even if every other pixel is identical.
export function frameId(png,width,height){
  if(!(png instanceof ArrayBuffer)||png.byteLength<33||png.byteLength>4194304||
     !Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>1600||height>1200)return null
  const b=Buffer.from(png)
  if(b.readUInt32BE(0)!==0x89504e47||b.readUInt32BE(4)!==0x0d0a1a0a||b.readUInt32BE(8)!==13||
    b.readUInt32BE(12)!==0x49484452||b.readUInt32BE(16)!==width||b.readUInt32BE(20)!==height)return null
  return createHash('sha256').update(b).digest('hex')
}
export const maxFrameAge=3800
export function fresh(frame,session,revision,now=Date.now()){
  return !!frame&&frame.session===session&&frame.revision===revision&&
    now>=frame.seen&&now-frame.seen<maxFrameAge
}
