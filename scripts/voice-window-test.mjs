import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import assert from 'node:assert/strict'

export async function syntheticAudio(js){
  // The host denies every hardware-media request in QA. Use a synthetic Web Audio
  // destination in the isolated test page, so the exercise cannot open a real mic.
  await js('Object.defineProperty(navigator.mediaDevices,"getUserMedia",{configurable:true,value:async()=>{window.qaAudio=new AudioContext({sampleRate:16000});await qaAudio.resume();window.qaDest=qaAudio.createMediaStreamDestination();return qaDest.stream}});true')
}
export async function exerciseAudio({local,js,check,click,shot,root,whisper}){
  await syntheticAudio(js)
  const play=async (file,set='synthetic')=>{
    const audio=await readFile(join(root,'.cache',set,file+'.f32'))
    const encoded=JSON.stringify(audio.toString('base64'))
    await js('(()=>{const raw=Uint8Array.from(atob('+encoded+'),x=>x.charCodeAt(0));const samples=new Float32Array(raw.buffer);const track=qaAudio.createBufferSource();track.buffer=qaAudio.createBuffer(1,samples.length,16000);track.buffer.copyToChannel(samples,0);track.connect(qaDest);track.start()})()')
  }
  await click('#practice')
  await click('#mic')
  await check('document.getElementById("words").textContent.includes("Listening")',15500)
  await play('Samantha-show_me_the_second_paragraph')
  await check('!!document.querySelector("#p1.mark")',7500)
  await shot('11-voice')
  await play('Daniel-make_it_shorter')
  await check('!!document.querySelector("#approve")',7000)
  const before=local.pilot.pad.lines[1]
  await play('Samantha-stop')
  await check('document.getElementById("words").hidden',5000)
  assert.equal(local.pilot.view.phase,'stopped')
  assert.equal(local.pilot.pending,null)
  assert.equal(local.pilot.pad.lines[1],before)
  assert.equal(await js('qaDest.stream.getAudioTracks()[0].readyState'),'ended')
  await js('qaAudio.close();true')
  if(whisper){
    const machine=local.machine
    const before=machine.prefs.model
    machine.packDir=whisper
    await machine.refresh()
    assert.equal(machine.pack.ready,true)
    await machine.save({language:'en'})
    await click('#model')
    await js('Array.from(document.querySelectorAll("#page button")).find(b=>b.textContent==="Voice & vision").click()')
    await click('#use-whisper')
    await check('document.getElementById("language")?.value==="en"')
    await shot('11-multilingual')
    await click('#back')
    await click('#back')
    await click('#mic')
    await check('document.getElementById("words").textContent.includes("Listening")',16000)
    await play('Samantha-click_the_blue_button')
    await check('/click the blue button/i.test(document.getElementById("ask").value)',8500)
    assert.ok(!local.pilot.pending)
    assert.equal(await js('qaDest.stream.getAudioTracks()[0].readyState'),'ended')
    assert.equal(machine.prefs.model,before)
    await js('document.dispatchEvent(new KeyboardEvent("keydown",{key:"d",ctrlKey:true}));true')
    await check('document.getElementById("notice").textContent.includes("Send or clear")')
    assert.ok(!machine.ear)
    assert.ok(await js('/click the blue button/i.test(document.getElementById("ask").value)'))
    await js('qaAudio.close();true')
    console.log('Whisper decoded in the real utility process, returned a draft, did not act, kept the writing model.')
    await js('document.querySelector("#ask").value="";document.querySelector("#ask").dispatchEvent(new Event("input"));true')
    await click('#model')
    await js('Array.from(document.querySelectorAll("#page button")).find(b=>b.textContent==="Voice & vision").click()')
    await click('#enhanced')
    await check('document.getElementById("enhanced")?.textContent==="Active"')
    assert.equal(machine.prefs.speech,'enhanced')
    await click('#back')
    await click('#back')
    await click('#mic')
    await check('document.getElementById("words").textContent.includes("Listening")',16000)
    await play('Samantha-show_numbers','shortcuts')
    await check('document.getElementById("response").innerText.includes("Numbers expire")',10000)
    assert.equal(local.pilot.view.phase,'numbers')
    assert.ok(!local.pilot.pending)
    await play('Samantha-stop')
    await check('document.getElementById("words").hidden',6000)
    assert.equal(local.pilot.view.phase,'stopped')
    assert.equal(await js('qaDest.stream.getAudioTracks()[0].readyState'),'ended')
    await js('qaAudio.close();true')
    await machine.save({speech:'english'})
    console.log('Enhanced English: UI activation, numbers and spoken Stop confirmed.')
  }
  await js('delete navigator.mediaDevices.getUserMedia;true')
  console.log('Synthetic voice through real audio worklet, review, spoken stop & track teardown confirmed.')
}
