import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,writeFile,readFile,readdir,stat,rm,link,symlink} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {canStartCapture,saveReviewedFile,sessionGuard,screenGrantMs} from '../src/session-guard.mjs'
import {Broker} from '../src/broker.mjs'

test('a cold permission check gets extra time without extending an action or retrying it',async t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  for(const op of ['status','list','perform','inspect']){
    const broker=new Broker('unused')
    let writes=0
    broker.child={stdin:{write(){writes++}},kill(){}}
    const failed=assert.rejects(broker.request({op}),/disconnected/)
    await Promise.resolve()
    t.mock.timers.tick(4800)
    assert.equal(!!broker.child,op==='status'||op==='list')
    t.mock.timers.tick(10200)
    await failed
    assert.equal(writes,1)
  }
})

async function setup(t){
  const folder=await mkdtemp(join(tmpdir(),'maityo-reviewed-file-'))
  t.after(()=>rm(folder,{recursive:true,force:true}))
  const filePath=join(folder,'Brief.md')
  const subject={serial:0,epoch:1,visible:true}
  const current=sessionGuard(subject,subject,()=>subject.visible)
  const save=render=>saveReviewedFile({filePath},'md',render,current)
  return {folder,filePath,subject,current,save}
}
test('a pending dialog does not regain authority on reconnect, Stop or hidden UI',()=>{
  const state={serial:1,epoch:2,visible:true}
  for(const prop of ['serial','epoch','visible']){
    const current=sessionGuard(state,state,()=>state.visible)
    assert.equal(current(),true)
    if(prop==='visible')state.visible=false
    else state[prop]++
    assert.equal(current(),false)
  }
})
test('a delayed screen grant expires before the selected window is returned',()=>{
  const d={key:'doc',serial:4,capture:'view',streaming:false}
  const grant={id:'45',serial:4,capture:'view',until:9000}
  assert(canStartCapture(grant,d,9000-screenGrantMs))
  assert(canStartCapture(grant,d,8999))
  for(const now of [0,9000,9001])assert(!canStartCapture(grant,d,now))
  for(const change of [{key:null},{serial:5},{capture:'next'},{streaming:true}])
    assert(!canStartCapture(grant,{...d,...change},8000))
  assert(!canStartCapture(null,d,8000))
  assert(!canStartCapture({...grant,until:NaN},d,8000))
})
test('cancel or stale dialog never starts rendering or leaves a file',async t=>{
  const {save,subject,current,folder}=await setup(t)
  const fail=()=>assert.fail('Stale permission used')
  assert.equal(await saveReviewedFile({canceled:true},'md',fail,current),false)
  subject.epoch++
  assert.equal(await save(fail),false)
  assert.deepEqual(await readdir(folder),[])
})
test('Stop during rendering, failed rendering and concurrent edits preserve existing output',async t=>{
  const {filePath,subject,save,folder}=await setup(t)
  await writeFile(filePath,'original')
  await assert.rejects(save(async()=>{throw Error('render stopped')}),/render stopped/)
  assert.equal(await readFile(filePath,'utf8'),'original')
  await assert.rejects(save(async()=>{await writeFile(filePath,'new from editor');return 'discard'}),/changed/)
  assert.equal(await save(async()=>{subject.serial++;return 'discard'}),false)
  assert.equal(await readFile(filePath,'utf8'),'new from editor')
  assert.deepEqual(await readdir(folder),['Brief.md'])
})
test('save refuses linked destinations without changing their target',async t=>{
  const {filePath,folder,save}=await setup(t)
  const other=join(folder,'untouched.md')
  await writeFile(other,'original')
  await link(other,filePath)
  await assert.rejects(save(async()=>'overwrite'),/regular/)
  if(process.platform!=='win32'){
    const alias=join(folder,'alias.md')
    await symlink(other,alias)
    await assert.rejects(saveReviewedFile({filePath:alias},'md',async()=>'overwrite',()=>true),/regular/)
  }
  assert.equal(await readFile(other,'utf8'),'original')
})
test('current export creates or replaces a regular file and cleans up on late cancellation',async t=>{
  const {save,filePath,folder}=await setup(t)
  assert(await save(async()=>'hello'))
  assert(await save(async()=>'updated'))
  if(process.platform!=='win32')assert.equal((await stat(filePath)).mode&0o077,0)
  let checks=0
  assert.equal(await saveReviewedFile({filePath},'md',async()=>'discard',()=>++checks<5),false)
  assert.equal(await readFile(filePath,'utf8'),'updated')
  assert.deepEqual(await readdir(folder),['Brief.md'])
})
