import {app,dialog} from 'electron'
import {mkdir,writeFile,readFile} from 'node:fs/promises'
import {exerciseAudio} from './voice-window-test.mjs'
import {mkdtempSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {fileURLToPath,pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import JSZip from 'jszip'
import {prepare,launch} from '../src/application.mjs'
import pkg from '../package.json' with {type:'json'}
import {exercise} from './native-window-test.mjs'
import {plan,render} from '../src/office.mjs'
import {setTimeout as delay} from 'node:timers/promises'
const root=fileURLToPath(new URL('..',import.meta.url))
const evidence=join(root,'evidence','preview-2')
const fail=[]
const log=[]
const profile=mkdtempSync(join(tmpdir(),'maityo-local-smoke-'))
app.setPath('userData',profile)
prepare()
app.on('web-contents-created',(_,wc)=>{
  wc.on('console-message',d=>{
    if(d.level==='error'||d.level==='warning'){
      const entry=[d.level,d.message?.slice(0,240),d.lineNumber]
      console.log('console',...entry)
      if(d.level==='error')fail.push(entry)
    }
  })
  wc.on('did-fail-load',(_,code,reason)=>fail.push([code,reason]))
})
async function run(){
  console.log('Starting isolated Electron checks.')
  setTimeout(()=>{console.error('Electron checks timed out');app.exit(1)},195000).unref()
  await mkdir(evidence,{recursive:true})
  const packed=process.argv.includes('--packed')
  const resources=join(root,'out',pkg.version,process.platform==='darwin'?'mac/mac-arm64/MAITYO Local.app/Contents/Resources':'win/win-unpacked/resources')
  const packaged=packed && await import(pathToFileURL(join(resources,'app.asar','src','application.mjs')))
  // Keep all settings, synthetic content and logs isolated. Only the model directory is read.
  const installed=process.argv.includes('--installed-model')
  const empty=process.argv.includes('--no-model')
  const modelFolder=empty?join(profile,'models'):installed?join(app.getPath('appData'),'MAITYO Local','models'):join(root,'.cache','qa-models')
  const local=await (packed?packaged.launch:launch)({qa:{modelFolder,...(packed?{resources}:{})}})
  const {panel,machine,pilot,desktop,stop}=local
  const whisper=process.argv.find(x=>x.startsWith('--whisper='))?.slice(10)
  const wc=panel.webContents
  // QA sends all input through scripted DOM events. Ignore physical keys.
  wc.on('before-input-event',event=>event.preventDefault())
  wc.on('ipc-message',(_event,channel)=>{if(channel==='qa-fail')fail.push(['qa-fail'])})
  const js=s=>wc.executeJavaScript(s,true)
  const check=async(expr,timeout=4500)=>{
    const deadline=Date.now()+timeout
    while(!await js(expr)){
      if(Date.now()>deadline){
        console.log('phase',pilot.view.phase,'result',await js('[document.getElementById("notice")?.textContent,document.getElementById("words")?.textContent]'))
        await shot('failure')
        throw Error('Check failed: '+expr)
      }
      await delay(60)
    }
  }
  const click=id=>js('document.querySelector('+JSON.stringify(id)+').click()')
  const send=async text=>{
    await js('document.querySelector("#ask").value='+JSON.stringify(text))
    await click('#send')
  }
  const shot=async(name)=>{
    await js('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))')
    await delay(name==='01-home'?800:470)
    const png=await wc.capturePage()
    assert.ok(!png.isEmpty())
    await writeFile(join(evidence,name+'.png'),png.toPNG())
    const dims=await js('({w:innerWidth,h:innerHeight,bottom:document.getElementById("shell").getBoundingClientRect().bottom,overflow:document.getElementById("scroll").scrollWidth-document.getElementById("scroll").clientWidth})')
    console.log(name,dims.w,dims.h)
    const {width,height}=png.getSize()
    const scale=await js('devicePixelRatio')
    if(![1,scale].some(s=>Math.abs(width-dims.w*s)<=2&&Math.abs(height-dims.h*s)<=2)){
      fail.push([name,'screenshot size mismatch',width,height,scale])
    }
    if(dims.bottom>dims.h+1||dims.overflow>4)fail.push([name,dims])
    log.push({name,...dims})
  }
  await check('document.body.dataset.ready==="true"')
  if(process.argv.includes('--only-voice')){
    await exerciseAudio({local,js,check,click,shot,root,whisper})
    assert.deepEqual(fail,[])
    return
  }
  if(process.argv.includes('--only-native')){
    const {trusted}=await desktop.broker.request({op:'status'})
    await exercise(local,trusted,{js,click,check,shot})
    assert.deepEqual(fail,[])
    return
  }
  await shot('01-home')
  await click('#compact')
  await check('document.body.classList.contains("compact") && innerHeight < 215')
  await shot('01-bar')
  await send('show workflows')
  await check('document.querySelector("#new-recipe") && !document.body.classList.contains("compact")')
  await shot('01-workflows')
  await click('#new-recipe')
  await js('document.getElementById("recipe-name").value="Field update"')
  await click('#add-step')
  await shot('01-builder')
  await click('#save-recipe')
  await check('document.querySelector("[aria-label=\\"Run Field update\\"]")')
  await click('#back')
  await click('#workflows')
  await check('document.querySelector(".recipes")')
  await click('[aria-label="Run Field update"]')
  await check('document.querySelector("#response").innerText.includes("• Field Notes")')
  assert.equal(pilot.view.phase,'draft')
  assert.equal(pilot.view.flow.name,'Field update')
  await send('run workflow Quick edit')
  await check('document.querySelector("#approve")')
  assert.equal(pilot.view.flow.name,'Quick edit')
  const unedited=pilot.pad.lines[0]
  await click('#response .ghost')
  await check('!document.querySelector("#approve")')
  assert.equal(pilot.pad.lines[0],unedited)
  await send('run workflow Brief pack')
  await check('document.querySelector("#response").innerText.includes("Ready for file review")')
  assert.equal(pilot.view.format,'zip')
  await click('#back')
  await check('!document.querySelector("#home").hidden')
  await click('#minimize')
  await check('document.body.classList.contains("orb")')
  await shot('02-orb')
  await click('#restore')
  await check('!document.body.classList.contains("orb")')
  await click('#practice')
  await send('show numbers')
  await check('document.querySelectorAll(".desk-badge").length===4')
  await shot('03-numbers')
  await send('click number two')
  await check('document.querySelector("#approve") && !document.querySelector(".desk-badge")')
  assert.equal(pilot.pad.blue,false)
  await click('#response .ghost')
  await send('show the first paragraph')
  await check('document.querySelector("#p0.mark")')
  await shot('03-practice')
  const original=pilot.pad.lines.slice()
  await send('shorten it')
  await check('document.querySelector("#approve")')
  await send('no, the other one')
  await check('document.querySelector("#p1.mark") && document.querySelector("#approve")')
  await shot('04-review')
  assert.deepEqual(pilot.pad.lines,original)
  await click('#approve')
  await check('document.querySelector("#response").innerText.includes("Edit verified")')
  assert.equal(pilot.pad.lines[0],original[0])
  assert.notEqual(pilot.pad.lines[1],original[1])
  await send('undo')
  await check('document.querySelector("#approve")')
  await click('#approve')
  await check('document.querySelector("#response").innerText.includes("restored")')
  assert.deepEqual(pilot.pad.lines,original)
  await send('click the blue button')
  await check('document.querySelector("#approve")')
  await click('#approve')
  await click('#stop')
  await delay(580)
  assert.equal(pilot.pad.blue,false)
  await send('click the blue button')
  await check('document.querySelector("#approve")')
  await click('#approve')
  await check('document.querySelector("#blue").getAttribute("aria-pressed")==="true"')
  await send('delete my calendar')
  await check('document.querySelector("#response").innerText.includes("yourself")')
  await click('#back')
  await check('!document.querySelector("#home").hidden')
  await click('#model')
  await check('document.querySelectorAll("[data-model]").length===5')
  await shot('05-models')
  const model=machine.list.find(m=>m.ready&&!m.reason&&(!installed||m.recommended))
  if(empty){
    assert.equal(model,undefined)
    assert.equal(machine.prefs.model,'')
    assert.equal(machine.downloadJob,undefined)
    await check('!!document.querySelector("#download")')
    await click('#back')
    await send('Give me a poem about daisies')
    await check('document.querySelector("#response").innerText.includes("local model")')
    assert.ok(machine.writer==null,'No writer should run without a model')
    await send('clear')
  }
  if(model){
    console.log('Testing model',model.name)
    await click('[data-model="'+model.id+'"]')
    await check('document.querySelector("#model").classList.contains("on")')
    await click('#back')
    const start=performance.now()
    await js('window.modelStages=[];window.stageWatcher=new MutationObserver(()=>{const stage=document.getElementById("answerStage");if(stage)window.modelStages.push(stage.textContent)});window.stageWatcher.observe(document.getElementById("response"),{childList:true,subtree:true});true')
    await send('When does the Garden Room conference open? Answer with date only. Source: it opens June 8.')
    await check('document.querySelector("#response").innerText.includes("Local draft")',68000)
    const stageList=await js('window.stageWatcher.disconnect();Array.from(new Set(window.modelStages))')
    console.log('Writing stages',stageList)
    for(const stage of ['Verifying','Loading','Writing'])assert.ok(stageList.some(s=>s.startsWith(stage)))
    console.log('First local answer (including cold load and verification):',Math.round(performance.now()-start),'ms')
    await shot('06-draft')
    assert.match(pilot.view.detail,/June|Jun|06[-/.]0?8/i)
    await send('run workflow Slide outline')
    await check('document.getElementById("response").textContent.includes("Slide outline · 4 / 4")',68000)
    assert.equal(pilot.view.phase,'make')
    assert.equal(pilot.view.format,'pptx')
    assert.ok(pilot.view.body.length>20)
    assert.ok(!pilot.pending)
    await shot('15-outline')
    await click('#response .primary')
    await check('document.querySelector("#page .choice .active")?.textContent==="Slides"')
    await click('#back')
    console.log('On-device model workflow: slide outline presented for review without saving.')
    machine.endWriter()
    await send('clear')
  }else if(installed||process.argv.includes('--require-model'))throw Error('QA model missing')
  await send('Shorten this: A very small studio opens on June 8.')
  await check('document.querySelector("#response").innerText.includes("A small studio")')
  await send('Uppercase it')
  await check('document.querySelector("#response").innerText.includes("A SMALL STUDIO")')
  await click('#response details summary')
  await check('document.querySelector("#response details").innerText.includes("A small studio")')
  await shot('13-revision')
  await send('Make a PDF')
  await check('document.getElementById("filebody")?.value==="A SMALL STUDIO OPENS ON JUNE 8."')
  assert.equal(await js('document.getElementById("savefile").disabled'),false)
  await click('#back')
  await send('clear')
  await click('#settings')
  await shot('07-preferences')
  await js('Array.from(document.querySelectorAll("#page button")).find(b=>b.textContent==="Light").click()')
  await click('#back')
  await shot('08-light')
  await click('#create')
  const o={title:'Field Notes',body:original.join('\n\n')}
  for(const [id,value] of [['filetitle',o.title],['filebody',o.body]]){
    await js('(()=>{const n=document.getElementById("'+id+'");n.value='+JSON.stringify(value)+';n.dispatchEvent(new Event("input"))})()')
  }
  await shot('09-studio')
  if(model){
    await click('#propose')
    await check('document.querySelector("#suggestion button")')
    await click('#suggestion button')
    await check('document.querySelector("#suggestion").hidden')
    assert.equal(await js('document.getElementById("filebody").value'),o.body)
    await click('#propose')
    await check('!!document.getElementById("use-draft")',95000)
    await shot('12-proposal')
    const answer=await js('document.querySelector("#suggestion .detail").textContent')
    assert.ok(answer.length>15)
    assert.ok(await js('document.getElementById("savefile").disabled'))
    assert.equal(await js('document.getElementById("filebody").value'),o.body)
    console.log('Fictional brief, draft:',answer.slice(0,360))
    await click('#use-draft')
    assert.equal(await js('document.getElementById("filebody").value'),answer)
    await js('Array.from(document.querySelectorAll("#page button")).find(b=>b.textContent==="Restore notes").click()')
    assert.equal(await js('document.getElementById("filebody").value'),o.body)
    console.log('Review, cancellation, use draft and restore passed.')
  }
  // Drive the real export IPC, substituting only the OS file picker in this isolated test process.
  const actual=dialog.showSaveDialog
  try{
    for (const [title,format] of Object.entries({Word:'docx',Slides:'pptx',Excel:'xlsx',PDF:'pdf',MD:'md',All:'zip'})){
      const filePath=join(evidence,'Field Notes.'+format)
      dialog.showSaveDialog=async(_p,params)=>{
        assert.ok(params.defaultPath.endsWith('.'+format))
        return {canceled:false,filePath}
      }
      await js('Array.from(document.querySelectorAll("#page button")).find(b=>b.textContent==="'+title+'").click()')
      await click('#savefile')
      await check('!document.querySelector("#savefile").disabled',16000)
      const bytes=await readFile(filePath)
      if(format==='pdf')assert.equal(bytes.subarray(0,4).toString(),'%PDF')
      else if(format==='zip'){
        const pack=await JSZip.loadAsync(bytes,{checkCRC32:true})
        assert.equal(Object.keys(pack.files).length,5)
        assert.equal((await pack.file('Field Notes.pdf').async('nodebuffer')).subarray(0,4).toString(),'%PDF')
        assert.ok((await pack.file('Field Notes.md').async('string')).includes(o.body))
      }
      else if(format==='md')assert.deepEqual(bytes,await render(plan({...o,format})))
      else{
        const zip=await JSZip.loadAsync(bytes,{checkCRC32:true})
        const xml=Object.keys(zip.files).filter(f=>/^(?:word\/document|ppt\/slides\/slide\d+|xl\/(?:worksheets\/sheet\d+|sharedStrings))\.xml$/.test(f))
        assert.ok(xml.length)
        const body=(await Promise.all(xml.map(f=>zip.file(f).async('string')))).join('\n')
        for(const line of original)assert.ok(body.includes(line.slice(0,18)),format+' is missing text from the brief')
      }
      assert.ok(bytes.length>100)
      console.log(format,bytes.length)
    }
  }finally{dialog.showSaveDialog=actual}

  await click('#back')
  await click('#help')
  await shot('10-help')
  await click('#back')
  assert.equal(await js('typeof window.require'), 'undefined')
  assert.equal(await js('typeof window.process'), 'undefined')
  assert.ok(!await js('window.local.ask("arbitrary-shell")'))
  const got=await desktop.broker.request({op:'status'})
  console.log('Native helper responded. Access:',got.trusted)
  await exercise(local,got.trusted,{js,click,check,shot})
  if(process.argv.includes('--voice'))await exerciseAudio({local,js,check,click,shot,root,whisper})
  // Synthetic only: never request an actual screen, window list or microphone.
  const messages=[]
  const emit=machine.emit
  machine.emit=(name,value)=>messages.push({name,value})
  machine.listen(m=>messages.push({name:'asr',value:m}),()=>fail.push('Voice failed'))
  for(let t=0;t<80&&!messages.some(m=>m.name==='listening'&&m.value===true);t++)await delay(100)
  assert.ok(messages.some(m=>m.name==='listening'&&m.value===true),'Speech worker did not start')
  machine.audio(new Float32Array(1600).buffer)
  await delay(200)
  machine.mute()
  machine.emit=emit
  const png=await js('(()=>{const c=document.createElement("canvas");c.width=640;c.height=200;const ctx=c.getContext("2d");ctx.fillStyle="white";ctx.fillRect(0,0,640,200);ctx.font="48px Arial";ctx.fillStyle="black";ctx.fillText("Market Report",50,90);return c.toDataURL().split(",")[1]})()')
  desktop.key='synthetic'
  desktop.current={revision:1}
  desktop.streaming=true
  await desktop.scan({png:Uint8Array.from(Buffer.from(png,'base64')).buffer,width:640,height:200,session:desktop.capture})
  const labels=desktop.visual?.lines?.map(l=>l.label)
  console.log('OCR:',labels)
  assert.ok(labels?.some(s=>s.includes('Market')),'Synthetic OCR failed')
  stop()
  await writeFile(join(evidence,'layout.json'),JSON.stringify({log,fail},null,2))
  assert.deepEqual(fail,[])
  console.log('MAITYO Local smoke passed. No real mic or personal window content used.')
}
run().then(()=>{
  app.quit()
},err=>{
  console.error(err)
  app.exit(1)
})
