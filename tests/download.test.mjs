import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,readdir,readFile,writeFile,rm,symlink} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {choices,GiB,models,voice,reserve,approvedURL,verified,install} from '../src/download.mjs'

test('hardware tiers respect installed RAM, CPU/GPU policy and storage',()=>{
  const recommend=(total,acceleration='metal',disk=128*GiB,installed=[])=>choices({total:total*GiB,acceleration,disk},installed).find(m=>m.recommended)?.tier
  assert.equal(recommend(4),undefined)
  assert.equal(recommend(6),'Pocket')
  assert.equal(recommend(8),'Light')
  assert.equal(recommend(16),'Daily')
  assert.equal(recommend(24),'Studio')
  assert.equal(recommend(64),'Studio')
  assert.equal(recommend(64,'cpu'),'Light')
  assert.equal(recommend(64,'vulkan'),'Daily')
  assert.equal(recommend(64,'metal',reserve+models[0].bytes-1),undefined)
  assert.equal(recommend(64,'metal',reserve+models[0].bytes),'Pocket')
  assert.equal(recommend(8,'cpu',0,[models[0].id]),'Pocket')
  assert.equal(recommend(64,'metal',NaN),undefined)
})
test('all language and speech weights use pinned revisions, sizes and hashes',()=>{
  const all=[...models,...voice.files.map(m=>({...voice,...m}))]
  assert.equal(new Set(all.map(m=>m.file)).size,all.length)
  for(const m of all){
    assert.match(m.revision,/^[0-9a-f]{40}$/)
    assert.match(m.sha256,/^[0-9a-f]{64}$/)
    assert.equal(m.license,'Apache-2.0')
    assert.ok(m.bytes>0)
  }
})
test('never follow a redirect to arbitrary hosts or insecure protocols',()=>{
  for(const target of ['http://huggingface.co/m','https://x.hf.co.example','https://huggingface.co@evil.test/a','https://hf.co:999/a','file:///tmp','https://evil-hf.co/a'])assert.throws(()=>approvedURL(target))
  assert.equal(approvedURL('https://cas-bridge.xethub.hf.co/a').hostname,'cas-bridge.xethub.hf.co')
})

const payload=Buffer.from('local weights')
const entry={...models[0],bytes:payload.length,sha256:createHash('sha256').update(payload).digest('hex')}
async function setup(t){
  const folder=await mkdtemp(join(tmpdir(),'maityo-weights-'))
  t.after(()=>rm(folder,{recursive:true,force:true}))
  return folder
}
test('download verifies exact bytes once and works offline after install',async t=>{
  const dir=await setup(t)
  let calls=0
  const request=async(_url,options)=>{
    calls++
    assert.equal(options.redirect,'manual')
    return calls===1?new Response(null,{status:302,headers:{location:'https://hf.co/cdn/download'}}):new Response(payload)
  }
  const f=await install(dir,entry,{request})
  assert.ok(await verified(f,entry))
  assert.equal(await install(dir,entry,{request}),f)
  assert.equal(calls,2)
  assert.deepEqual(await readdir(dir),[entry.file])
})

test('failed requests, invalid digests and oversized streams keep the previous file intact',async t=>{
  const dir=await setup(t)
  const old=Buffer.from('previous')
  const file=join(dir,entry.file)
  await writeFile(file,old)
  for(const response of [
    new Response('malformed'),new Response(Buffer.alloc(payload.length)),
    new Response(Buffer.alloc(1024)),new Response('',{status:503}),
    new Response(null,{status:307,headers:{location:'https://example.org/model'}})
  ]){
    await assert.rejects(()=>install(dir,entry,{request:async()=>response,retryMs:0}))
    assert.deepEqual(await readFile(file),old)
    assert.deepEqual(await readdir(dir),[entry.file])
  }
  await assert.rejects(()=>install(dir,{...entry,file:'../outside.gguf'}))
})
test('a broken connection resumes at the verified stream offset, including after redirect',async t=>{
  const dir=await setup(t)
  const ranges=[],events=[]
  const part=5
  const file=await install(dir,entry,{retryMs:1,progress:(n,k)=>events.push([n,k]),request:async (url,opts)=>{
    ranges.push(opts.headers.Range)
    if(ranges.length===1)return new Response(payload.subarray(0,part))
    if(ranges.length===2)return new Response(null,{status:307,headers:{location:'https://cdn.hf.co/file'}})
    return new Response(payload.subarray(part),{status:206,headers:{'content-range':'bytes 5-12/13'}})
  }})
  assert.deepEqual(ranges,[undefined,'bytes=5-','bytes=5-'])
  assert.ok(events.some(([n,k])=>n===5&&k===1))
  assert.ok(await verified(file,entry))
  assert.deepEqual(await readFile(file),payload)
})
test('an ignored or inconsistent range never replaces the existing model',async t=>{
  const dir=await setup(t)
  await writeFile(join(dir,entry.file),'keep me')
  for(const next of [new Response(payload),new Response(payload.subarray(4),{status:206,headers:{'content-range':'bytes 4-12/13'}})]){
    let calls=0
    await assert.rejects(()=>install(dir,entry,{retryMs:1,request:async()=>++calls===1?new Response(payload.subarray(0,5)):next}),/range/)
    assert.equal(calls,2)
    assert.deepEqual(await readdir(dir),[entry.file])
    assert.equal(await readFile(join(dir,entry.file),'utf8'),'keep me')
  }
})
test('a stalled body gets only two retries, then the partial file is discarded',async t=>{
  const dir=await setup(t)
  let calls=0
  await assert.rejects(()=>install(dir,entry,{retryMs:1,idleMs:20,request:async()=>{
    calls++
    return new Response(new ReadableStream({start(){}}))
  }}))
  assert.equal(calls,3)
  assert.deepEqual(await readdir(dir),[])
})
test('cancel during reconnect stops immediately without starting the next request',async t=>{
  const dir=await setup(t)
  const c=new AbortController()
  let n=0
  await assert.rejects(()=>install(dir,entry,{signal:c.signal,request:async()=>{
    n++
    throw TypeError('connection lost')
  },progress:(_count,attempt)=>{if(attempt)c.abort()}}),{name:'AbortError'})
  assert.equal(n,1)
  assert.deepEqual(await readdir(dir),[])
})
test('an interrupted transfer leaves no partial weights',async t=>{
  const dir=await setup(t)
  const c=new AbortController()
  const response=new Response(new ReadableStream({start(stream){stream.enqueue(payload.subarray(0,4))}}))
  await assert.rejects(()=>install(dir,entry,{request:async()=>response,signal:c.signal,progress:()=>c.abort()}),{name:'AbortError'})
  assert.deepEqual(await readdir(dir),[])
})
test('a symlink cannot masquerade as a verified download',{skip:process.platform==='win32'},async t=>{
  const dir=await setup(t)
  const source=join(dir,'source')
  await writeFile(source,payload)
  const file=join(dir,entry.file)
  await symlink(source,file)
  assert.equal(await verified(file,entry),false)
})
