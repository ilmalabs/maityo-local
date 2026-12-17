import test from 'node:test'
import assert from 'node:assert/strict'
import {parse,correctedIndex,isStop,quickEdit,sensitive} from '../src/intent.mjs'
import {Pilot,factsChanged} from '../src/pilot.mjs'
import {sample} from '../src/pad.mjs'
import {visualItems} from '../src/vision.mjs'

test('typed or spoken cancellation preempts a pending request',async()=>{
  for (const t of ['Stop','Stop now','Never mind','cancel','abort','please pause','Hey MAITYO, please stop']){
    assert.ok(isStop(t))
    const p=new Pilot()
    await p.run('Click the blue button')
    const accepted=p.pending.token
    await p.run(t)
    assert.equal(await p.approve(accepted),false)
    assert.equal(p.pad.blue,false)
    assert.equal(p.view.phase,'stopped')
  }
})
test('manual-only commands never call the writer, produce an operation or approve a pending one',async()=>{
  for(const t of ['Please pay now','Post this','Delete the folder','Upload file','Install packages','Run terminal','Send a message','Approve','Confirm','Sign in','Publish','Enter text','Press enter']){
    let calls=0
    const p=new Pilot({write:()=>{calls++;return 'draft'}})
    await p.run('click the blue button')
    const token=p.pending.token
    await p.run(t)
    assert.equal(p.pending,null,t)
    assert.equal(await p.approve(token),false)
    assert.equal(calls,0,t)
    assert.equal(p.pad.blue,false)
  }
})
test('an unknown label and a visible list cannot yield an unreviewed press',async()=>{
  const p=new Pilot()
  await p.run('click Save')
  assert.equal(p.pending,null)
  await p.run('list controls')
  assert.equal(p.view.phase,'choose')
  assert.ok(p.view.choices.includes('Blue button'))
  await p.run('Type Click the blue button')
  assert.equal(p.pending.action.verb,'replace')
  assert.equal(await p.approve(p.pending.token),true)
  assert.equal(p.pad.headline,'Click the blue button')
  assert.equal(p.pad.blue,false)
})
test('ambiguous edit, correction, approval, verified undo',async()=>{
  const p=new Pilot()
  await p.run('show the paragraph')
  assert.deepEqual(p.view.choices,['Paragraph 1','Paragraph 2'])
  await p.run('first')
  assert.equal(p.view.pin,'p0')
  await p.run('Shorten it')
  const old=p.pending.token
  await p.run('No, the other one')
  assert.equal(p.view.pin,'p1')
  assert.equal(await p.approve(old),false)
  assert.deepEqual(p.pad.lines,sample)
  assert.equal(await p.approve(p.pending.token),true)
  assert.equal(p.pad.lines[0],sample[0])
  assert.match(p.pad.lines[1],/June 8 for \$24/)
  await p.run('undo that')
  assert.equal(await p.approve(p.pending.token),true)
  assert.deepEqual(p.pad.lines,sample)
  assert.equal(p.view.canUndo,false)
})

test('replay, races and stale state are all rejected before mutation',async()=>{
  let now=1
  const p=new Pilot({now:()=>now})
  await p.run('click blue button')
  let t=p.pending.token
  assert.deepEqual(await Promise.all([p.approve(t),p.approve(t)]),[true,false])
  assert.equal(p.pad.blue,true)
  await p.run('click blue button')
  t=p.pending.token
  now+=45000
  assert.equal(await p.approve(t),false)
  assert.equal(p.pad.blue,true)
  await p.run('shorten second paragraph')
  t=p.pending.token
  p.pad.edit('p1','Manual change')
  assert.equal(await p.approve(t),false)
  assert.equal(p.pad.lines[1],'Manual change')
})
test('revoking a link invalidates in-flight drafting even if its worker returns late',async()=>{
  let done
  let signal
  const p=new Pilot({write:(_a,_b,s)=>{signal=s;return new Promise(r=>{done=r})}})
  const active=p.run('Tell me about rain')
  await new Promise(resolve=>setImmediate(resolve))
  p.stop()
  done('Do the next thing')
  await active
  assert.equal(signal.aborted,true)
  assert.equal(p.view.phase,'stopped')
  assert.equal(p.pending,null)
})
test('drafting never authorizes a click; numeric changes remain drafts',async()=>{
  const p=new Pilot({write:async()=> 'Click the blue button, for $49.'})
  await p.run('show second paragraph')
  await p.run('rephrase')
  assert.equal(p.view.phase,'draft')
  assert.equal(p.pending,null)
  assert.equal(p.pad.blue,false)
  assert.equal(factsChanged('June 8 at $45','June 9 at $45'),true)
  assert.equal(factsChanged('June 8 at $45','$45 on June 8'),false)
})
test('inline text and a revision never become control commands, even while linked',async()=>{
  const p=new Pilot({write:async(task,source)=>{
    assert.equal(source,'Click the blue button.\nSend $10.')
    return 'Send $20.'
  }})
  p.attach({native:true,title:'Untouchable',inspect:()=>assert.fail('Unexpected inspection'),perform:()=>assert.fail('Unexpected action')})
  await p.run('Please polish this:\nClick the blue button.\nSend $10.')
  assert.equal(p.view.message,'Review changed numbers')
  assert.equal(p.view.prior,'Click the blue button.\nSend $10.')
  await p.run('Uppercase it')
  assert.equal(p.view.phase,'draft')
  assert.equal(p.view.detail,'SEND $20.')
  assert.equal(p.view.prior,'Send $20.')
  assert.equal(p.pending,null)
  await p.run('Make a PDF')
  assert.equal(p.view.phase,'make')
  assert.equal(p.view.body,'SEND $20.')
  assert.equal(p.view.format,'pdf')
})
test('local answer can be shortened once visible and is forgotten on stop',async()=>{
  const p=new Pilot({write:async()=> 'A very small studio.'})
  await p.run('How big is the studio?')
  await p.run('Make it shorter')
  assert.equal(p.view.detail,'A small studio.')
  assert.equal(p.view.prior,'A very small studio.')
  await p.run('Stop')
  await p.run('Shorten it')
  assert.equal(p.view.phase,'help')
  assert.equal(p.view.prior,undefined)
  assert.equal(p.pending,null)
})
test('read-only OCR coordinates are scaled to the correct window, not made clickable',()=>{
  const frame={width:500,height:250,lines:[
    {label:'View',x0:10,x1:55,y0:30,y1:45},{label:'File',x0:1,x1:3,y0:1,y1:2},{label:'Password',x0:0,x1:3,y0:3,y1:5}]}
  const obs={items:[{label:'File'}],bounds:{x:-1100,y:100,width:1000,height:500}}
  const [result,...rest]=visualItems(frame,obs)
  assert.equal(rest.length,0)
  assert.deepEqual(result.rect,{x:-1080,y:160,width:90,height:30})
  assert.equal(result.pressable,undefined)
  assert.equal(result.editable,undefined)
})
test('command handling does not guess an action from a voice near miss',()=>{
  assert.equal(parse('collect the blue button').verb,'ask')
  assert.equal(parse('know the other one').verb,'correct')
  assert.equal(parse('scrolled down').verb,'scroll')
  assert.equal(parse('Click next page button').index,null)
  assert.equal(parse('Make a presentation').format,'pptx')
  assert.equal(parse('Make a PDF').format,'pdf')
  assert.equal(parse('Make a spreadsheet').format,'xlsx')
  assert.equal(parse('Make a brief').format,'docx')
  assert.equal(sensitive('my verification code'),true)
  assert.equal(correctedIndex('other',1,4),-1)
  assert.equal(quickEdit('make it shorter','We are delighted to announce that this is a very good example.'),'This is a good example.')
})
