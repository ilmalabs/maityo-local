// Electron uses device-independent points. Keep the tag inside its display while
// preserving the anchor even near a corner or on a monitor with a negative origin.
export function badgeLayout(points){
  if(!points.length||!points.every(p=>Number.isInteger(p.x)&&Number.isInteger(p.y)))return
  const xs=points.map(p=>p.x),ys=points.map(p=>p.y)
  const x=Math.min(...xs)-12,y=Math.min(...ys)-12
  const width=Math.max(...xs)-x+12,height=Math.max(...ys)-y+12
  if(width>12000||height>12000)return
  return {bounds:{x,y,width,height},badges:points.map((p,i)=>({x:p.x-x,y:p.y-y,number:i+1}))}
}
export function placement(r,work,caption=''){
  if(![r.x,r.y,r.width,r.height].every(Number.isFinite)||r.width<1||r.height<1||r.width>12000||r.height>12000)return
  const left=Math.max(work.x,Math.floor(r.x)-5),right=Math.min(work.x+work.width,Math.ceil(r.x+r.width)+5)
  const top=Math.max(work.y,Math.floor(r.y)-5),bottom=Math.min(work.y+work.height,Math.ceil(r.y+r.height)+5)
  if(left>=right||top>=bottom)return
  const width=Math.min(work.width,Math.max(right-left+28,Math.min(390,Math.ceil(caption.length*8.6)+44),96))
  const x=Math.max(work.x,Math.min(left-14,work.x+work.width-width))
  const above=top-work.y>=42
  const y=Math.max(work.y,top-(above?42:14))
  const height=Math.min(work.y+work.height-y,bottom-y+(above?14:42))
  const tagTop=above?top-y-37:Math.max(3,Math.min(height-31,bottom-y+7))
  return {bounds:{x,y,width,height},style:{left:left-x,top:top-y,width:right-left,height:bottom-top},
    tagTop,tagLeft:Math.max(4,Math.min(left-x,width-Math.min(width-4,caption.length*9+32)))}
}
