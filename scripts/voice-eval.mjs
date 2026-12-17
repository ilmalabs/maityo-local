import {readFile,readdir} from 'node:fs/promises'
import {Ear,MultilingualEar,EnhancedEar} from '../src/ear.mjs'
import {key,parse} from '../src/intent.mjs'

const root=process.argv.includes('--holdout')?'.cache/holdout':process.argv.includes('--shortcuts')?'.cache/shortcuts':'.cache/synthetic'
// Keep the control group fixed when the parser acquires new read-only capabilities.
const controlGroup=new Set(['what does this button do','i already clicked it','collect the laundry',
  'please do not press anything','we need to stop soon','he likes the other one','i saw a bluebird','my meeting is at noon'])
const entries=(await readdir(root)).filter(f=>f.endsWith('.f32')).sort()
const set=await Promise.all(entries.map(async file=>{
  const [voice,words]=file.replace(/\.f32$/,'').split('-')
  const data=await readFile(root+'/'+file)
  const samples=new Float32Array(data.length/4+32000)
  samples.set(new Float32Array(data.buffer,data.byteOffset,data.length/4))
  return {voice,words:words.replaceAll('_',' '),samples}
}))
const interpret=phrase=>{
  const {verb,role,direction,index,task,format,query,number,activate,small,name}=parse(phrase)
  return JSON.stringify({verb,role,direction,index,format,task:key(task||''),query:key(query||''),number,activate,small,name})
}
const whisper=process.argv.find(s=>s.startsWith('--whisper='))?.slice(10)
const ear=whisper?process.argv.includes('--enhanced')?await EnhancedEar.open('.cache/voice',whisper):await MultilingualEar.open(whisper,'en'):await Ear.open('.cache/voice',process.argv.includes('--boost')?Number(process.argv.at(-1)):undefined)
for(const pad of process.argv.includes('--tune')?[0,120,180,240,300,360,420,480,540,600,660,720]:[null]){
  let matched=0,exact=0,stops=0,commands=0,commandMatches=0,unexpected=0
  const partial=[],wrong=[]
  for(const {voice,words,samples} of set){
    ear.reset()
    if(pad!==null)ear.prefix=Math.max(0,pad*16-1600)
    let result='',first
    for(let i=0;i<samples.length;i+=1600){
      const step=ear.accept(samples.subarray(i,i+1600))
      if(step&&!first)first=i/16000+.1
      if(step?.final){result=step.text;break}
    }
    if(result===words)exact++
    if(first)partial.push(first)
    const isCommand=!controlGroup.has(words)
    if(isCommand)commands++
    if(interpret(words)===interpret(result)){
      matched++
      if(isCommand)commandMatches++
    }
    else wrong.push([voice,words,result])
    if(parse(words).verb==='stop'&&parse(result).verb==='stop')stops++
    if(!isCommand&&!['ask','invalid','explainItem'].includes(parse(result).verb)){
      unexpected++
      console.error('Unexpected command from unrelated speech',words,result)
      process.exitCode=1
    }
  }
  if(!set.length||stops!==set.filter(({words})=>parse(words).verb==='stop').length)process.exitCode=1
  console.log(JSON.stringify({pad,total:set.length,exact,matched,stops,commands,commandMatches,nonCommands:set.length-commands,unexpected,meanFirstPartial:Math.round(1000*partial.reduce((a,b)=>a+b,0)/partial.length),wrong}))
}
