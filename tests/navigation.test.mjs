import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Pilot} from '../src/pilot.mjs'
import {parse} from '../src/intent.mjs'
import {numbered} from '../src/navigation.mjs'
import {badgeLayout} from '../src/overlay.mjs'

test('badges on the desk point once or require a separate one-time approval',async()=>{
  const p=new Pilot()
  await p.run('show numbers')
  assert.deepEqual(p.view.choices,['Headline','Blue button','Paragraph 1','Paragraph 2'])
  await p.run('four')
  assert.equal(p.view.pin,'p1')
  await p.run('click number two')
  assert.equal(p.pending,null)
  await p.run('show numbers')
  await p.run('click number two')
  assert.equal(p.pad.blue,false)
  const token=p.pending.token
  const results=await Promise.all([p.approve(token),p.approve(token)])
  assert.deepEqual(results,[true,false])
  assert.equal(p.pad.blue,true)
})

test('an expired number is not a label, a model prompt or a reusable permission',async()=>{
  let now=1000
  const p=new Pilot({now:()=>now,write:assert.fail})
  await p.run('show numbers')
  now+=20000
  await p.run('click 3')
  assert.equal(p.view.phase,'paused')
  assert.equal(p.pending,null)
  await p.run('show numbers')
  p.pad.edit('p0','updated')
  await p.run('click number three')
  assert.equal(p.pending,null)
  await p.run('show numbers')
  await p.run('click 3 and send')
  assert.equal(p.pending,null)
  await p.run('show numbers')
  p.stop()
  await p.run('click 3')
  assert.equal(p.pending,null)
})

test('no unsafe, synthetic OCR or protected press through a badge',async()=>{
  const p=new Pilot({write:assert.fail})
  p.attach({inspect:()=>({key:'q',revision:1,items:[
    {id:'s',label:'Send',pressable:true,role:'button'},
    {id:'v',label:'Zoom in',pressable:true,role:'button',visual:true},
    {id:'p',label:'Bold',protected:true,role:'button'},
    {id:'secret',label:'Password',role:'field'}
  ]}),perform:assert.fail})
  await p.run('show numbers')
  assert.deepEqual(p.view.choices,['Send'])
  await p.run('click 1')
  assert.equal(p.view.phase,'manual')
  assert.equal(p.pending,null)
})

test('overlapping badges and off-window targets are not numbered',()=>{
  const make=(x,y)=>({rect:{x,y,width:100,height:25}})
  const visible={x:-1000,y:0,width:600,height:300}
  const rows=numbered([make(-750,80),make(-945,12),make(-950,18),make(-920,305)],visible,visible)
  assert.equal(rows.length,2)
  const layout=badgeLayout(rows)
  assert.ok(layout.bounds.x<0)
  assert.deepEqual(Object.keys(layout.badges[0]),['x','y','number'])
  assert.equal(layout.badges[1].number,2)
})

test('again only replays a recent verified scroll as a new review',async()=>{
  let now=0,position=0
  const p=new Pilot({now:()=>now,write:assert.fail})
  p.attach({
    inspect:()=>({key:'q',revision:position,items:[{role:'scroll',label:'Page',id:'s',position}]}),
    perform:async(_lease,action)=>{
      position+=action.small?1:3
      return {verified:true}
    }
  })
  await p.run('again')
  assert.equal(p.pending,null)
  await p.run('scroll down')
  await p.approve(p.pending.token)
  await p.run('a little more')
  assert.equal(position,3)
  assert.equal(p.pending.action.small,true)
  await p.approve(p.pending.token)
  assert.equal(position,4)
  now=15000
  await p.run('again')
  assert.equal(p.pending,null)
})

test('browser-style shortcuts resolve an exact accessible control only',async()=>{
  const p=new Pilot({write:assert.fail})
  assert.equal(parse('zoom in').verb,'press')
  assert.equal(parse('go back').query,'back')
  assert.equal(parse('go back one edit').verb,'undo')
  assert.equal(parse('next tab').exact,true)
  p.attach({inspect:()=>({key:'q',revision:1,items:[
    {role:'button',label:'Next tab group',id:'n',pressable:true},
    {role:'button',label:'Zoom in',id:'z',pressable:true}
  ]})})
  await p.run('next tab')
  assert.equal(p.pending,null)
  await p.run('zoom in')
  assert.equal(p.pending.item.id,'z')
})
