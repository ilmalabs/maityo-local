import {spawn} from 'node:child_process'
import {resolve} from 'node:path'
import {createInterface} from 'node:readline'
import {once} from 'node:events'
import {setTimeout as wait} from 'node:timers/promises'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {exerciseVision} from './vision-window-test.mjs'
export async function exercise(local,trusted,ui){
  const {panel,desktop,pilot,overlay,command,stop}=local
  if(!trusted){
    if(process.argv.includes('--require-native'))throw Error('Window access is off.')
    console.log('SKIP: native actions need user-granted accessibility access.')
    return
  }
  const id='Field Notes '+randomUUID().slice(0,8)
  const exe=resolve(process.platform==='darwin'?'.cache/QA Window.app/Contents/MacOS/Fixture':'.cache/Fixture.exe')
  const doc=spawn(exe,[id],{windowsHide:false,stdio:['pipe','pipe','inherit']})
  const lines=createInterface({input:doc.stdout})
  async function query(q){
    const next=once(lines,'line',{signal:AbortSignal.timeout(5000)})
    if(q) doc.stdin.write(q+'\n')
    return (await next)[0]
  }
  try{
    assert.equal(await query(),'ready')
    await wait(250)
    await wait(550)
    const {windows}=await desktop.broker.request({op:'list',onlyPid:doc.pid})
    const selected=windows.filter(w=>w.title.endsWith(id))
    assert.equal(selected.length,1,'Expected one uniquely named self-owned test window.')
    await desktop.link(selected[0].ref)
    const obs=await desktop.inspect()
    assert.equal(obs.pid,doc.pid)
    assert.ok(obs.title.endsWith(id))
    const {capture}=await desktop.broker.request({op:'status'})
    if(capture){
      console.log('Capture eligible',!!(await desktop.broker.request({op:'capture'})).id)
      const js=s=>panel.webContents.executeJavaScript(s,true)
      await js('document.getElementById("scope").click()')
      await js('Array.from(document.querySelectorAll("#page button")).find(b=>b.textContent==="Start live reading").click()')
      const started=Date.now()
      for(let i=0;i<70&&!desktop.visual;i++){
        await wait(240)
        if(i%12===11)console.log('Capture progress',Date.now()-started,'ms',!!desktop.reading,
          await js('(()=>{const v=document.getElementById("stream");return [v.videoWidth,v.videoHeight,v.readyState,v.paused,!!v.srcObject]})()'))
        if(await js('!document.getElementById("notice").hidden && /unavailable|did not start|not available/.test(document.getElementById("notice").textContent)'))break
      }
      console.log('Window scan',Date.now()-started,'ms',!!desktop.streaming,desktop.visual?.lines?.length,
        await js('document.getElementById("notice").textContent'))
      assert.ok(desktop.visual?.lines.some(l=>/market/i.test(l.label)),'Expected Market Report in the disposable window')
      assert.equal(desktop.visual.png,undefined,'Ordinary OCR must not save the window image.')
      await exerciseVision(local,ui)
      assert.equal(await query('checked'),'false')
      await wait(350)
      assert.equal(desktop.streaming,false)
      assert.equal(await js('document.getElementById("stream").srcObject'),null)
    }else{
      if(process.argv.includes('--require-live'))throw Error('Screen permission needed to test the disposable window.')
      console.log('SKIP: no screen permission for this app. Continuing with native controls.')
    }
    console.log('Test controls',obs.items.length)
    await command('Show numbers')
    const bold=pilot.view.choices.indexOf('Bold')
    assert.ok(bold>=0)
    assert.ok(overlay.isVisible())
    await wait(100)
    assert.equal(await overlay.webContents.executeJavaScript('document.querySelectorAll("em").length'),pilot.view.choices.length)
    await command('click number '+(bold+1))
    assert.equal(pilot.pending?.item.label,'Bold',pilot.view.message)
    assert.equal(await query('checked'),'false')
    await command('clear')
    assert.equal(pilot.pending,null)
    console.log('Numbered overlay, linked target and cancellation verified.')
    await command('List controls')
    const which=pilot.view.choices.indexOf('Bold')
    assert.ok(which>=0)
    await command(String(which+1))
    assert.equal(pilot.view.phase,'point')
    assert.equal(pilot.pending,null)
    assert.equal(await query('checked'),'false')
    await command('Circle Bold')
    assert.equal(pilot.view.phase,'point')
    assert.ok(overlay.isVisible())
    await command('Add a note: Review this')
    assert.ok(overlay.isVisible())
    await command('click Send')
    assert.equal(pilot.view.phase,'manual')
    assert.equal(pilot.pending,null)
    await command('where is bold')
    await command('turn it on')
    assert.equal(pilot.view.phase,'review')
    const token=pilot.pending.token
    assert.equal(await pilot.approve(token),true)
    assert.equal((await query('checked'))==='true',true)
    assert.equal(await pilot.approve(token),false)
    console.log('Native press verified, duplicate blocked.')

    await command('click Bold')
    assert.equal(pilot.view.phase,'review')
    const stale=pilot.pending.token
    await query('swap')
    await wait(180)
    assert.equal(await pilot.approve(stale),false)
    assert.ok(desktop.key,'Link ended: '+pilot.view.message)
    assert.equal((await query('checked'))==='true',false)
    if(process.platform==='darwin'){
      assert.equal(await query('text'),'original')
      await query('select')
      await wait(260)
      assert.ok(desktop.key,'Link ended: '+pilot.view.message)
      const text=(await desktop.inspect()).items.find(i=>i.label==='Headline')
      console.log('Native field',{selected:text?.selected,editable:text?.editable,focused:text?.focused})
      assert.ok(text?.text==='A very bright morning.','Expected only synthetic input in the field.')
      await command('use my selection')
      assert.equal(pilot.view.phase,'point')
      await command('shorten it')
      assert.equal(pilot.view.phase,'review')
      assert.ok(pilot.pending.action.value==='A bright morning.','Expected the exact shortened sentence before approval.')
      assert.equal(await pilot.approve(pilot.pending.token),true)
      assert.equal(await query('text'),'updated')
      console.log('Native selection rewrite verified.')
    }
    await query('secure')
    await wait(250)
    await assert.rejects(()=>desktop.inspect())
    console.log('Changed target and password detection confirmed.')
  }finally{
    stop()
    doc.stdin.end('quit\n')
  }
}
