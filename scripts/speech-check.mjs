import {execFileSync} from 'node:child_process'
import {mkdtempSync,rmSync,mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {Ear} from '../src/ear.mjs'
import {parse} from '../src/intent.mjs'

const dir=mkdtempSync(join(tmpdir(),'maityo-local-voice-'))
try{
  const ear=await Ear.open('.cache/voice')
  const holdout=process.argv.includes('--holdout')
  const shortcuts=process.argv.includes('--shortcuts')
  const prompts=shortcuts?['show numbers','click number two','zoom in','clear numbers','scroll down a little','a bit more','show workflows','run workflow brief pack','run workflow quick edit','run workflow slide outline','run workflow action list','describe this image']:holdout?['what does this button do','i already clicked it','collect the laundry','please do not press anything','we need to stop soon','he likes the other one','i saw a bluebird','my meeting is at noon','circle the headline','scroll up','click bold','stop now','make a spreadsheet','read the selection','undo that','show me the controls']:
    ['show me the second paragraph','scroll down','no the other one','stop','make a presentation','click the blue button','make it shorter','show me the first paragraph']
  const failures=[]
  const cache=join('.cache',shortcuts?'shortcuts':holdout?'holdout':'synthetic')
  mkdirSync(cache,{recursive:true})
  const speakers=process.argv.includes('--extended')?['Samantha','Daniel','Rishi']:['Samantha']
  for(const speaker of speakers){
  for (const sentence of prompts) {
    const file=join(dir,'voice.aiff')
    const target=join(cache,speaker+'-'+sentence.replaceAll(' ','_')+'.f32')
    execFileSync('/usr/bin/say',['-v',speaker,'-o',file,sentence])
    const data=execFileSync('ffmpeg',['-loglevel','error','-i',file,'-f','f32le','-ac','1','-ar','16000','-'])
    if (!data.length) throw Error('macOS did not supply audio for the synthetic test.')
    writeFileSync(target,data)
    if(holdout)continue
    const padded=new Float32Array(data.length/4+32000)
    padded.set(new Float32Array(data.buffer,data.byteOffset,data.length/4))
    ear.reset()
    let result='',first
    for(let i=0;i<padded.length;i+=1600){
      const step=ear.accept(padded.subarray(i,i+1600))
      if(step) first ??= i/16000
      if(step?.final) result=step.text
    }
    if(!shortcuts||result!==sentence)console.log(JSON.stringify({speaker,sentence,result,firstPartialAt:first}))
    if (result!==sentence&&(!shortcuts||JSON.stringify(parse(result))!==JSON.stringify(parse(sentence)))) failures.push(sentence)
  }
  }
  if(holdout)console.log('Prepared holdout samples:',prompts.length*speakers.length)
  else console.log(prompts.length*speakers.length-failures.length,'of',prompts.length*speakers.length,shortcuts?'synthetic shortcut intents':'verbatim synthetic commands')
  if(failures.length) process.exitCode=1
}finally{rmSync(dir,{recursive:true,force:true})}
