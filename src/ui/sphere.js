const sphere=document.querySelector('#sphere')
const canvas=sphere.querySelector('canvas')
const ctx=canvas.getContext('2d')
const motion=matchMedia('(prefers-reduced-motion: reduce)')
const tau=2*Math.PI
let px=0,py=0,amp=0,loud=0,x=0,y=0,frame=0,t=0,running=false,frozen=false
document.addEventListener('pointermove',e=>{
  const r=sphere.getBoundingClientRect()
  px=Math.min(1,Math.max(-1,(e.clientX-r.left-r.width/2)/120))
  py=Math.min(1,Math.max(-1,(e.clientY-r.top-r.height/2)/85))
})
document.addEventListener('pointerleave',()=>{px=py=0})
export function volume(value){loud=Math.min(1,value*8)}
export function still(value){frozen=value;refresh()}
export function refresh(){
  if(!running){running=true;requestAnimationFrame(draw)}
}
function draw(ms){
  running=false
  if(document.hidden||!sphere.offsetWidth)return
  const reduced=motion.matches||frozen, small=document.body.classList.contains('orb')
  if(!reduced)refresh()
  if(!reduced && ms-frame<1000/(small?17:30))return
  const delta=Math.min(60,ms-frame)*.001
  t+=reduced?0:delta*(.52+amp*2.5)
  frame=ms
  x+=((reduced?0:px)-x)*.1;y+=((reduced?0:py)-y)*.1
  amp+=(loud-amp)*.32
  const c=ctx
  c.setTransform(1,0,0,1,0,0)
  c.clearRect(0,0,440,360)
  c.translate(220,180)
  const k=(small?2.32:2.02)*(1+.024*Math.sin(t*2)+.1*amp)
  c.scale(k,k)
  c.rotate(-.36+x*.21+Math.sin(t*.7)*.22)
  const glow=(u,v,r,colors)=>{
    const g=c.createRadialGradient(u,v,0,u,v,r)
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
    c.fillStyle=g
    c.beginPath();c.arc(u,v,r,0,tau);c.fill()
  }
  glow(0,0,87,['#555cff88','#6074ff55','#617aff00'])
  c.save()
  c.beginPath();c.arc(0,0,60,0,tau);c.clip()
  glow(13*x,-6,85,['#0e1440','#1820a6','#586cfa','#adbfff'])
  c.globalCompositeOperation='screen'
  glow(25+7*Math.sin(t),-30,45,['#5eaeff','#364aff00'])
  glow(-24,25+6*Math.sin(t),47,['#533ce6','#5e26ea00'])
  // Parallels on a twisting sphere. Front/back intensity gives the ribbons depth.
  for(let n=0;n<68;n++){
    const u=(n-34)/35, p=Math.asin(u)
    const r=Math.cos(p)*59
    c.beginPath()
    for(let a=0;a<=132;a++){
      const v=tau*a/132, vx=r*Math.cos(v), z=r*Math.sin(v)
      const h=59*u+7*Math.cos(2*v+3*u+t)*Math.cos(p)**2
      const angle=.7*Math.sin(vx*.044+.5*t)+.89*u+.25*Math.sin(t)+.3*y
      const yy=h*Math.cos(angle)+z*Math.sin(angle)
      if(!a)c.moveTo(vx,yy)
      else c.lineTo(vx,yy)
    }
    c.lineWidth=.45+.38*(1+Math.cos(u*13-t))
    c.strokeStyle='rgba('+(u<-.2?'66,189,255,':u<.3?'112,111,255,':'179,73,250,')+
      (.065+.23*Math.pow(.5+.5*Math.cos(u*12+1.5*t),2))+')'
    c.stroke()
  }
  glow(-26,-39,21,['#baeaffaa','#4167f000'])
  glow(39,15,33,['#5b8aff88','#493bfa00'])
  c.restore()
  c.strokeStyle='#c2dfff82'
  c.lineWidth=.65
  c.beginPath();c.arc(0,0,59.8,0,tau);c.stroke()
  for(let i=0;i<38;i++){
    const a=i*2.399+t*(i%4===0?-.18:.12)
    const r=66+12*Math.sin(i*21.2+t*.63)+i%3*6
    if(r<62) continue
    c.fillStyle='rgba(122,152,255,'+(.2+.46*(1+Math.sin(t+i))*.5)+')'
    c.beginPath();c.arc(Math.sin(a)*r,Math.cos(a)*r, .4+(i%3)*.26,0,tau);c.fill()
  }
}
new ResizeObserver(refresh).observe(sphere)
motion.addEventListener('change',refresh)
document.addEventListener('visibilitychange',refresh)
refresh()
