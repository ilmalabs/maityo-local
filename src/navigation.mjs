// This grammar accepts a whole utterance, never the contents of a target or a model reply.
// Shortcuts name an accessible control. They are NOT system-wide key combinations.
const small='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ')
const numbers=[...small]
for(const tens of ['twenty','thirty','forty'])numbers.push(tens,...small.slice(1,10).map(n=>tens+' '+n))
export const badgeLimit=32
export const badgeTTL=20000
export const repeatTTL=15000
const shortcuts=new Map([
  ['go back','back'],['go forward','forward'],['go to the next tab','next tab'],['switch to the next tab','next tab'],
  ['go to the previous tab','previous tab'],['switch to the previous tab','previous tab'],
  ...['zoom in','zoom out','next tab','previous tab','next page','previous page','next slide','previous slide',
    'fit to page','fit to width','show sidebar','hide sidebar','back to top'].map(n=>[n,n])
])

export function navigation(s){
  if(/^(show|display|number|label)( (me|the|all))* (numbers|numbered controls|control numbers)$/.test(s)||s==='number controls'||s==='number the controls')return {verb:'numbers'}
  if(/^(?:clear|hide|dismiss) (?:the )?(?:numbers|badges)$/.test(s))return {verb:'clear'}
  const pick=s.match(/^(?:(click|press|tap|point to|highlight|choose|show) (?:on )?)?(number )?(.+)$/)
  if(pick){
    const [,request,prefix,value]=pick
    const n=/^[1-9]\d?$/.test(value)?Number(value):numbers.indexOf(value)
    if(n>0 && (request||prefix))return {verb:'pick',number:n,activate:/^(click|press|tap)$/.test(request)}
    if(n>0)return {verb:'correct',index:n-1}
    if(prefix||/^(?:click|press|tap) (?:on )?(?:number\b|\d|zero\b)/.test(s))return {verb:'badPick'}
  }
  if(shortcuts.has(s))return {verb:'press',query:shortcuts.get(s),exact:true}
  if(/^(again|once more|repeat scroll|scroll again|a little more|a bit more|scroll a little more)$/.test(s))return {verb:'repeatScroll',small:/little|bit/.test(s)}
  if(/^(?:scroll(?:ed)?|page) (up|down)(?: a little| a little bit| a bit| one step)?$/.test(s))return {verb:'scroll',direction:s.includes(' down')?'down':'up',small:/little|bit/.test(s)}
}

const overlaps=(a,b)=>Math.abs(a.x-b.x)<26&&Math.abs(a.y-b.y)<24
const validRect=r=>r&&[r.x,r.y,r.width,r.height].every(Number.isFinite)&&r.width>=6&&r.height>=6

// Work in display points. Skip badges that would obscure a neighbour or refer
// outside the selected window. The overlay never needs titles, labels or IDs.
export function numbered(items,windowRect,work,convert=r=>r){
  if(!windowRect)return items.slice(0,badgeLimit).map(item=>({item}))
  if(!validRect(windowRect)||!validRect(work))return []
  const left=Math.max(windowRect.x,work.x),top=Math.max(windowRect.y,work.y)
  const right=Math.min(windowRect.x+windowRect.width,work.x+work.width)
  const bottom=Math.min(windowRect.y+windowRect.height,work.y+work.height)
  if(right-left<24||bottom-top<24)return []
  const ordered=items.filter(item=>validRect(item.rect)).map(item=>({item,r:convert(item.rect)}))
    .filter(({r})=>validRect(r)&&r.x+r.width/2>=left&&r.x+r.width/2<right&&r.y+r.height/2>=top&&r.y+r.height/2<bottom)
    .sort((a,b)=>a.r.y-b.r.y||a.r.x-b.r.x)
  const shown=[]
  for(const {item,r} of ordered){
    const point={x:Math.round(Math.min(right-12,Math.max(left+12,r.x+5))),y:Math.round(Math.min(bottom-12,Math.max(top+12,r.y+r.height/2)))}
    if(shown.some(p=>overlaps(p,point)))continue
    shown.push({...point,item})
    if(shown.length===badgeLimit)break
  }
  return shown
}
