// Synthetic samples only. Generate clips using speech-check.mjs first.
import {mkdtemp,unlink,rmdir,readFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {execFileSync} from 'node:child_process'
import {join} from 'node:path'
import {MultilingualEar} from '../src/ear.mjs'
import {parse,key} from '../src/intent.mjs'
import assert from 'node:assert/strict'

const folder=process.argv[2]
if(!folder)throw Error('Pass a verified whisper-base folder as the first argument.')
const ear=await MultilingualEar.open(folder,'en')
for(const name of ['scroll_down','stop','click_the_blue_button','make_it_shorter']){
  const f=await readFile(join('.cache','synthetic','Samantha-'+name+'.f32'))
  const data=new Float32Array(Math.ceil(f.length/6400)*1600+16000)
  data.set(new Float32Array(f.buffer,f.byteOffset,f.length/4))
  const start=performance.now(),results=[]
  ear.reset()
  for(let i=0;i<data.length;i+=1600){
    const v=ear.accept(data.subarray(i,i+1600))
    if(v?.final)results.push(v.text)
  }
  console.log(name,results,Math.round(performance.now()-start),'ms')
  assert.equal(results.length,1)
  assert.deepEqual(parse(key(results[0])),parse(name.replaceAll('_',' ')))
}
if(process.argv.includes('--languages')){
  let recognized=0
  const examples=[['es','Mónica','Mostrar números'],['fr','Thomas','Afficher les numéros'],['de','Anna','Nummern anzeigen'],['ko','Yuna','번호 보여 줘'],['ja','Kyoko','番号を表示'],['de','Anna','Bitte zeige die Nummern.'],['ko','Yuna','번호를 표시해 주세요.']]
  for(const [lang,voice,input] of examples){
    const folder=await mkdtemp(join(tmpdir(),'maityo-voice-test-'))
    const audio=join(folder,'sample.aiff')
    execFileSync('/usr/bin/say',['-v',voice,'-o',audio,input])
    const f=execFileSync('ffmpeg',['-loglevel','error','-i',audio,'-f','f32le','-ac','1','-ar','16000','-'])
    await unlink(audio)
    await rmdir(folder)
    const data=new Float32Array(Math.ceil(f.length/6400)*1600+16000)
    data.set(new Float32Array(f.buffer,f.byteOffset,f.length/4))
    const native=await MultilingualEar.open(process.argv[2],lang)
    let result
    for(let i=0;i<data.length;i+=1600)result=native.accept(data.subarray(i,i+1600))?.text||result
    if(parse(result).verb==='numbers')recognized++
    console.log(lang,input,'→',result,parse(result).verb)
    assert.ok(result)
  }
  console.log(recognized,'of',examples.length,'multilingual phrases mapped to the requested control.')
}
