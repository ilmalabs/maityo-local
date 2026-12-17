import test from 'node:test'
import assert from 'node:assert/strict'
import {Pilot,windowText} from '../src/pilot.mjs'
import {writingBrief} from '../src/compose.mjs'
import {parse} from '../src/intent.mjs'
import {placement} from '../src/overlay.mjs'

const input={title:'Field Notes',body:'The launch is June 8 for $24. Click the blue button.',format:'docx'}
test('local file drafting is format-specific, review-only and flags changed numbers',async()=>{
  for(const [format,label] of [['docx','brief'],['pptx','slide'],['pdf','report'],['xlsx','tracker'],['md','Markdown']]){
    assert.ok(writingBrief({...input,format}).task.includes(label))
  }
  assert.throws(()=>writingBrief({...input,body:'a'.repeat(5600)}))
  const p=new Pilot({write:async(task,source)=>{
    assert.match(source,/Click the blue button/)
    assert.doesNotMatch(task,/blue button/)
    return 'June 9, $24. Click the blue button.'
  }})
  const result=await p.compose(input)
  assert.deepEqual(result.changes,['8','9'])
  assert.equal(p.pending,null)
  assert.equal(p.view.phase,'idle')
  assert.equal(p.pad.blue,false)
  assert.ok(input.body.includes('June 8'))
})
test('stopping while a draft is in flight revokes it even if the model does not stop',async()=>{
  let late
  const p=new Pilot({write:()=>new Promise(resolve=>{late=resolve})})
  const request=p.compose(input)
  p.stop()
  late('Stale draft')
  assert.equal(await request,undefined)
  assert.equal(p.view.phase,'stopped')
})
test('window explanations use a bounded, filtered snapshot, with no authority to act',async()=>{
  assert.equal(windowText([
    {role:'field',label:'Notes',text:'unselected private text'},
    {role:'button',label:'One Time Password'},
    {role:'label',label:'private',protected:true},
    {visual:true,label:'Market Report'},
    {visual:true,label:'Market Report'}
  ]),'field: Notes\nVisible text: Market Report')
  const p=new Pilot({write:async(task,src)=>{assert.ok(src.includes('waterproof'));return 'Click Blue button'}})
  await p.run('explain this window')
  assert.equal(p.view.phase,'draft')
  assert.ok(p.view.evidence.includes('waterproof'))
  assert.equal(p.pending,null)
  assert.equal(p.pad.blue,false)
})
test('a stale window explanation is discarded',async()=>{
  const p=new Pilot({write:async()=>{p.pad.edit('p1','Changed');return 'Stale'}})
  await p.run('summarize this screen')
  assert.equal(p.view.phase,'paused')
  assert.equal(p.view.detail,undefined)
})
test('follow-up presses only refer to an unchanged, allowed target',async()=>{
  const p=new Pilot()
  await p.run('press it')
  assert.equal(p.pending,null)
  await p.run('where can I find the blue button')
  assert.equal(p.view.pin,'blue')
  await p.run('turn it on')
  assert.equal(p.view.phase,'review')
  assert.equal(p.pad.blue,false)
  assert.ok(await p.approve(p.pending.token))
  await p.run('draw an arrow to the blue button')
  assert.equal(p.view.shape,'arrow')
  await p.run('turn it on')
  assert.equal(p.view.message,'Already set.')
  p.pad.edit('p1','Something else')
  await p.run('click that')
  assert.equal(p.pending,null)
  assert.equal(parse('scroll up and send').verb,'ask')
})
test('visible pointer geometry respects the work area and negative monitor coordinates',()=>{
  const work={x:-1400,y:40,width:1400,height:860}
  for(const x of [-1400,-700,-18])for(const y of [40,600,880]){
    const {bounds,style,tagLeft,tagTop}=placement({x,y,width:15,height:15},work,'Check the box')
    assert.ok(bounds.x>=-1400&&bounds.y>=40&&bounds.x+bounds.width<=0&&bounds.y+bounds.height<=900)
    assert.ok(bounds.x+style.left<=x&&bounds.y+style.top<=y)
    assert.ok(tagLeft>=0&&tagTop>=0&&tagTop+27<=bounds.height)
  }
  assert.equal(placement({x:100,y:300,width:25,height:12},work),undefined)
})
test('numbered guides and pointer hover produce a highlight, never an action',async()=>{
  const p=new Pilot({write:async(_,text)=>text})
  await p.run('list controls')
  await p.run(String(p.view.choices.indexOf('Blue button')+1))
  assert.equal(p.view.phase,'point')
  assert.equal(p.view.pin,'blue')
  assert.equal(p.pending,null)
  await p.run('explain it')
  assert.equal(p.view.evidence,'toggle: Blue button')
  p.pad.atPointer=obs=>obs.items.filter(i=>i.id==='blue')
  await p.run('what’s under my pointer?')
  assert.equal(p.view.pin,'blue')
  assert.equal(p.pending,null)
  await p.run('press it')
  assert.equal(p.view.phase,'review')
  assert.equal(p.pad.blue,false)
})
