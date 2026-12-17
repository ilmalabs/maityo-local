import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Utterances,pack,packPresent} from '../src/speech.mjs'
import {parse,isStop} from '../src/intent.mjs'
import {Parts} from '../src/parts.mjs'

const frame=v=>new Float32Array(1600).fill(v)
test('Whisper buffers short voice with bounded lead-in and ignores a click and idle noise',()=>{
  const voice=new Utterances()
  for(let i=0;i<50;i++)assert.equal(voice.take(frame(0.001)),null)
  voice.take(frame(0.9))
  for(let i=0;i<10;i++)assert.equal(voice.take(frame(0)),null)
  voice.take(frame(0.1))
  voice.take(frame(0.3))
  for(let i=0;i<5;i++)assert.equal(voice.take(frame(0)),null)
  const {samples}=voice.take(frame(0))
  assert.equal(samples.length,1600*12)
  assert.ok(samples[4*1600]>0.09)
  assert.equal(voice.take(frame(NaN)),null)
})
test('overlong speech discarded, never acted upon in two halves',()=>{
  const voice=new Utterances()
  for(let i=0;i<200;i++)assert.equal(voice.take(frame(0.1)),null)
  assert.deepEqual(voice.take(frame(0.1)),{tooLong:true})
  for(let i=0;i<18;i++)assert.equal(voice.take(frame(i<6?0.1:0)),null)
  assert.ok(!voice.skipping)
})
test('all pinned speech files must be present',async()=>{
  assert.equal(pack.bytes,160609290)
  assert.ok(!await packPresent('not-a-folder',async(_file,f)=>!f.file.includes('decoder')))
})
test('localized controls are whole phrases, not matches inside dictated content',()=>{
  for(const speech of ['Afficher les numéros.', '番号を表示', '번호를 표시해 주세요.', 'Mostrar números', 'Nummern anzeigen', 'नंबर दिखाओ']){
    assert.equal(parse(speech).verb,'numbers')
  }
  for(const s of ['Arrête !','멈춰','停止','रुको','Stop.'])assert.ok(isStop(s))
  for(const s of ['Do not stop.','Type 显示编号','Tell me about 번호 보여 줘','No mostrar números'])assert.notEqual(parse(s).verb,'numbers')
  assert.equal(parse('run work flow brief pack').name,'brief pack')
  assert.equal(parse('show work flows').verb,'workflows')
})
test('draft streaming deduplicates repeated and overlapping pieces, preserving intentional repeated words',()=>{
  const p=new Parts()
  assert.equal(p.append(0,'June'),'June')
  assert.equal(p.append(0,'June'),'')
  assert.equal(p.append(2,'ne 8 '),' 8 ')
  assert.equal(p.append(7,'June'),'June')
  assert.equal(p.value,'June 8 June')
  assert.equal(p.append(16,'out of order'),'')
  assert.ok(p.invalid)
  const other=new Parts()
  other.append(0,'ok')
  assert.equal(other.append(1,'no'),'')
  assert.ok(other.invalid)
})
