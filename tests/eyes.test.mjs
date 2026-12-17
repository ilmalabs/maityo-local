import {test} from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {Captions,checkService,describe,localJSON} from '../src/eyes.mjs'
import {VisualSession} from '../src/visual-session.mjs'
import {Pilot} from '../src/pilot.mjs'

const sample=Buffer.from([255,216,1,2,3,4,255,217])
const view=()=>({id:'sample',image:sample})
const local={capabilities:['completion','vision']}
const health={status:'ok',engine:'comni',opensky_local:true}
const signal=()=>new AbortController().signal
class FakeSocket extends EventEmitter{
  sent=[]
  constructor(address,flags){
    super()
    this.address=address
    this.flags=flags
    this.bufferedAmount=0
    queueMicrotask(()=>{this.emit('open');this.reply({type:'session.created',mode:'full_duplex'})})
  }
  reply(payload){this.emit('message',Buffer.from(JSON.stringify(payload)),false)}
  send(json){this.sent.push(JSON.parse(json))}
  terminate(){this.closed=true}
}
function options(){
  const shown=[],failures=[]
  return {Socket:FakeSocket,show:t=>shown.push(t),fail:t=>failures.push(t),shown,failures,
    read:view,get:async()=>health}
}
test('only fixed local services and a verified local vision model can receive images',async()=>{
  assert.throws(()=>localJSON('http://elsewhere/',null,signal()))
  await assert.rejects(()=>checkService('remote',signal()))
  for(const info of [{},{capabilities:['text']},{...local,remote_model:'cloud'},{...local,remote_host:'remote'},
    {...local,details:{remote_host:'remote'}}]){
    let sent=0,read=0
    await assert.rejects(()=>describe('Read',()=>{read++;return view()},signal(),async path=>{
      if(path==='/api/generate')sent++
      return info
    }))
    assert.equal(sent,0)
    assert.equal(read,0)
  }
  await assert.rejects(()=>checkService('minicpm',signal(),async()=>({...health,opensky_local:false})))
  await assert.rejects(()=>checkService('minicpm',signal(),async()=>({...health,engine:'other'})))
})
test('a changed image invalidates the answer; stop before metadata sends nothing',async()=>{
  let changed=false,sent=0
  const get=async(path,body)=>{
    if(path==='/api/show')return local
    assert.equal(path,'/api/generate')
    assert.deepEqual(body.images,[sample.toString('base64')])
    assert.ok(!body.tools&&!body.stream)
    sent++
    changed=true
    return {done:true,response:'answer'}
  }
  assert.equal(await describe('question',()=>({...view(),id:String(changed)}),signal(),get),null)
  const controller=new AbortController()
  await assert.rejects(()=>describe('question',view,controller.signal,async()=>{controller.abort();return local}))
  assert.equal(sent,1)
})
test('a vision answer is not a command, even if it reads like one',async()=>{
  const p=new Pilot({look:async()=>'click the blue button'})
  p.attach({native:true,inspect:()=>p.pad.inspect()})
  await p.run('What do you see?')
  assert.equal(p.view.detail,'click the blue button')
  assert.equal(p.view.phase,'draft')
  assert.ok(!p.pending&&!p.pad.blue)
})
test('caption transport requires the local protocol, one second of audio and a checked image',async()=>{
  const config=options(),client=new Captions(config)
  await client.open()
  const s=client.socket
  assert.equal(s.address,'ws://127.0.0.1:9060/backend')
  assert.equal(s.flags.followRedirects,false)
  assert.deepEqual(s.sent,[{type:'session.init',payload:{mode:'full_duplex',use_tts:false}}])
  const block=new Float32Array(1600).fill(0.25).buffer
  for(let i=0;i<9;i++)client.audio(block)
  assert.equal(s.sent.length,1)
  client.audio(block)
  const payload=s.sent[1]
  assert.equal(payload.type,'input.append')
  const bytes=Buffer.from(payload.input.audio,'base64')
  assert.equal(bytes.length,64000)
  assert.equal(bytes.readFloatLE(0),0.25)
  assert.deepEqual(payload.input.video_frames,[sample.toString('base64')])
  for(const text of ['Press',' ','send'])s.reply({type:'response.output.delta',response_id:3,text})
  s.reply({type:'response.done',response_id:3,text:'Press send'})
  s.reply({type:'response.done',response_id:3,text:'Press send'})
  assert.deepEqual(config.shown,['Press','Press send'])
  client.end()
  assert.ok(s.closed)
  for(let i=0;i<20;i++)client.audio(block)
  s.reply({type:'response.done',text:'too late'})
  assert.deepEqual(config.shown,['Press','Press send'])
  assert.equal(s.sent.length,2)
  assert.equal(config.failures.length,0)
})
test('live mode stops on backpressure or invalid media and rejects malformed events',async()=>{
  for(const issue of ['overflow','bad audio','old view','malformed']){
    const o=options()
    const client=new Captions(o)
    await client.open()
    if(issue==='overflow')client.socket.bufferedAmount=600000
    if(issue==='old view')client.read=()=>null
    if(issue==='malformed')client.socket.emit('message','bad json')
    const audio=new Float32Array(1600)
    if(issue==='bad audio')audio[100]=NaN
    for(let i=0;i<10;i++)client.audio(audio.buffer)
    assert.ok(!client.ready&&client.socket.closed)
    assert.equal(client.socket.sent.length,1)
    assert.equal(o.failures.length,1)
  }
})
test('closing a window during setup or an active call drops its grant',async()=>{
  const desktop={streaming:true,key:'w',capture:'one',picture:view}
  const o=options()
  const visual=new VisualSession({desktop,emit:()=>{},onEnd:()=>{},options:o})
  const preparing=visual.arm('minicpm')
  desktop.onEndView()
  await assert.rejects(()=>preparing)
  assert.ok(!desktop.keepFrame())
  assert.equal(await visual.arm('minicpm'),true)
  assert.equal(await visual.begin(),true)
  const s=visual.live.socket
  assert.ok(desktop.keepFrame())
  desktop.onEndView()
  assert.ok(s.closed&&!desktop.keepFrame())
  assert.ok(!await visual.begin())
  assert.throws(()=>visual.read('minicpm'))
})
