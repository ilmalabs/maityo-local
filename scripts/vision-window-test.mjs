import assert from 'node:assert/strict'
import {once} from 'node:events'
import {WebSocket,WebSocketServer} from 'ws'
import {syntheticAudio} from './voice-window-test.mjs'

// The only window here is the test fixture. Simulate both services, including
// a real WebSocket handshake on a random local port. No external models or mic.
export async function exerciseVision({visual,pilot,machine,desktop},{js,click,check,shot}){
  assert.ok(visual,'Only the isolated QA profile exposes this test handle.')
  assert.equal(visual.provider,null)
  const server=new WebSocketServer({host:'127.0.0.1',port:0})
  await once(server,'listening')
  const before=visual.options
  const frames=[]
  const requested=[]
  const isJPEG=value=>typeof value==='string'&&Buffer.from(value,'base64').subarray(0,2).toString('hex')==='ffd8'
  const start=async id=>{
    await click('#visual-tools button.link')
    await check('!!document.querySelector("#page [data-service]")')
    if(id==='ollama')await shot('14-vision')
    await click('[data-service="'+id+'"]')
    await check('!!document.querySelector("#visual-tools .ghost:not(:disabled)")',9000)
    assert.equal(visual.provider,id)
    await click('#visual-tools .ghost')
  }
  try{
    let closed=false
    server.on('connection',client=>{
      client.on('error',()=>{})
      client.on('close',()=>{closed=true})
      client.on('message',data=>{
        const msg=JSON.parse(data)
        if(msg.type==='session.init'){
          assert.equal(msg.payload.use_tts,false)
          client.send(JSON.stringify({type:'session.created',mode:'full_duplex'}))
          return
        }
        assert.equal(msg.type,'input.append')
        assert.equal(msg.input.video_frames.length,1)
        frames.push([Buffer.from(msg.input.audio,'base64').length,isJPEG(msg.input.video_frames[0])])
        client.send(JSON.stringify({type:'response.output.delta',response_id:'test',text:'Click Bold'}))
      })
    })
    visual.options={
      get:async(path,body)=>{
        requested.push(path)
        if(path==='/health')return {status:'ok',engine:'comni',opensky_local:true}
        assert.equal(body.model,'qwen3-vl:2b-instruct')
        if(path==='/api/show')return {capabilities:['vision']}
        assert.equal(path,'/api/generate')
        assert.equal(body.images.length,1)
        assert.ok(isJPEG(body.images[0]))
        return {done:true,response:'Market Report. Click Bold.'}
      },
      Socket:class extends WebSocket {
        constructor(url,opts){
          assert.equal(url,'ws://127.0.0.1:9060/backend')
          super('ws://127.0.0.1:'+server.address().port+'/backend',opts)
        }
      }
    }
    await syntheticAudio(js)
    await start('ollama')
    await check('document.getElementById("response").innerText.includes("Market Report. Click Bold.")')
    assert.equal(pilot.view.phase,'draft')
    assert.ok(!pilot.pending)
    assert.deepEqual(requested,['/api/show','/api/show','/api/generate'])
    await start('minicpm')
    await check('document.getElementById("caption").textContent==="Click Bold"',18000)
    assert.ok(!pilot.pending)
    assert.deepEqual(frames[0],[64000,true])
    await click('#endVision')
    await check('qaDest.stream.getAudioTracks()[0].readyState==="ended"&&!document.getElementById("caption").textContent')
    await js('qaAudio.close();true')
    assert.ok(!machine.ear&&!visual.live&&!visual.provider&&!desktop.visual)
    for(let i=0;!closed&&i<50;i++)await new Promise(r=>setTimeout(r,20))
    assert.ok(closed)
    console.log('Simulated local image answer and captions: JPEG + 16 kHz, text only, no click, stream and mic released.')
  }finally{
    visual.options=before
    for(const conn of server.clients)conn.terminate()
    server.close()
    await js('delete navigator.mediaDevices.getUserMedia;true')
  }
}
