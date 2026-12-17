import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {Workflows,recipe} from '../src/workflows.mjs'
import {Pilot} from '../src/pilot.mjs'
import {parse} from '../src/intent.mjs'
import {frameId,fresh,maxFrameAge} from '../src/frames.mjs'

const item={name:'Weekly notes',steps:['tidy','bullets'],out:'pdf'}
test('recipes only accept structured steps and discard extraneous inputs',()=>{
  assert.deepEqual(recipe({...item,text:'not stored',desktop:'not stored'}),item)
  for(const bad of [{name:' '},{name:'API key'},{name:'foo!!'},{steps:[]},{steps:['send']},
    {steps:new Array(3)},{steps:['constructor']},{steps:['type hello']},{steps:Array(6).fill('tidy')},
    {out:'__proto__'},{out:'run'}])assert.throws(()=>recipe({...item,...bad}))
  assert.equal(parse('Run workflow weekly notes.').name,'weekly notes')
  assert.equal(parse('run commands').verb,'manual')
})
test('local workflows persist, serialize edits and protect built-ins',async()=>{
  const folder=await mkdtemp(join(tmpdir(),'maityo-recipes-'))
  const a=new Workflows(folder)
  await a.load()
  await Promise.all([a.edit({value:item}),a.edit({value:{...item,name:'Other'}})])
  await assert.rejects(()=>a.edit({value:{...item,name:'weekly NOTES'}}))
  await assert.rejects(()=>a.edit({value:{...item,name:'Brief pack'}}))
  await assert.rejects(()=>a.edit({remove:true,original:'Quick edit'}))
  const b=new Workflows(folder)
  await b.load()
  assert.equal(b.list().items.length,2)
  const p=new Pilot({workflows:b})
  await p.run('run workflow weekly notes')
  assert.equal(p.view.phase,'make')
  assert.ok(p.view.body.startsWith('• '))
  assert.equal(p.view.format,'pdf')
  assert.ok(!(await readFile(b.file,'utf8')).includes('Field Notes'))
  await b.edit({original:item.name,value:{...item,name:'Edited'}})
  await b.edit({original:'Edited',remove:true})
  assert.equal(b.list().items.length,1)
  await writeFile(b.file,'malformed')
  const c=new Workflows(folder)
  await c.load()
  assert.ok(c.blocked)
  await assert.rejects(()=>c.edit({value:item}))
  assert.equal(await readFile(b.file,'utf8'),'malformed')
})
test('one reviewed edit, not an unattended sequence',async()=>{
  const p=new Pilot(),source=p.pad.lines[0]
  await p.run('run workflow quick edit')
  const token=p.pending.token
  assert.equal(p.pad.lines[0],source)
  assert.ok(await p.approve(token))
  assert.notEqual(p.pad.lines[0],source)
  assert.equal(await p.approve(token),false)
  await p.run('run workflow brief pack')
  assert.equal(p.view.format,'zip')
  await p.run('run workflow slide outline')
  assert.equal(p.view.phase,'model')
})
test('a later stop discards even an uncancellable model response',async()=>{
  let done,started
  const ready=new Promise(resolve=>{started=resolve})
  const p=new Pilot({write:()=>new Promise(res=>{done=res;started()})})
  const running=p.run('run workflow action list')
  await ready
  p.stop()
  done('click blue button')
  await running
  assert.equal(p.view.phase,'stopped')
  assert.ok(!p.pending&&!p.pad.blue)
})
test('selection needed in external apps, never treat model output as commands',async()=>{
  const p=new Pilot({write:async()=>'click blue button'})
  p.attach({native:true,inspect:()=>p.pad.inspect()})
  await p.run('run workflow action list')
  assert.equal(p.view.phase,'info')
  p.attach()
  await p.run('run workflow action list')
  assert.equal(p.view.body,'click blue button')
  assert.ok(!p.pad.blue&&!p.pending)
  p.write=async()=>{p.pad.edit('p0','Changed');return 'Changed'}
  await p.run('run workflow action list')
  assert.equal(p.view.phase,'paused')
})
test('frame digest checks dimensions, tiny changes, revision and expiry',()=>{
  const png=Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABAQMAAAAl21bKAAAAA1BMVEUAAACnej3aAAAAAXRSTlMAQObYZgAAAApJREFUCNdjYAAAAAIAAeIhvDMAAAAASUVORK5CYII=','base64'))
  const id=frameId(png.buffer,1,1)
  assert.ok(id)
  assert.equal(frameId(png.buffer,2,1),null)
  png[57]^=1
  assert.notEqual(frameId(png.buffer,1,1),id)
  const f={session:'session',revision:5,seen:900}
  assert.ok(fresh(f,'session',5,1000))
  for(const args of [['other',5,900],['session',6,900],['session',5,899],['session',5,900+maxFrameAge]])
    assert.ok(!fresh(f,...args))
})
