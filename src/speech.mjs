import catalog from './catalog.json' with {type:'json'}
import {join} from 'node:path'
import {present,verified,install} from './download.mjs'
const model=catalog.whisper
const files=model.files.map(file=>({...file,repo:model.repo,revision:model.revision}))
export const pack={id:model.id,name:model.name,bytes:files.reduce((s,f)=>s+f.bytes,0)}
export const languages={auto:'Auto-detect',en:'English',es:'Español',fr:'Français',de:'Deutsch',it:'Italiano',pt:'Português',
  ko:'한국어',ja:'日本語',zh:'中文',hi:'हिन्दी',ar:'العربية',nl:'Nederlands',ru:'Русский',tr:'Türkçe',id:'Bahasa Indonesia',vi:'Tiếng Việt'}
export async function packPresent(folder,check=present){
  for(const item of files)if(!await check(join(folder,item.file),item))return false
  return true
}
export async function packFiles(folder){
  if(!await packPresent(folder,verified))throw Error('Incomplete speech pack.')
  return files.map(item=>join(folder,item.file))
}
export async function installPack(folder,{signal,progress,request}){
  let base=0
  for(const file of files){
    signal.throwIfAborted()
    await install(folder,file,{signal,request,progress:(n,attempt)=>progress(base+n,attempt)})
    base+=file.bytes
  }
}

// 16 kHz mono, 100 ms frames. Bound the utterance, keep a 300 ms pre-roll,
// and discard (never execute) a request that ran past the time limit.
export class Utterances {
  constructor(){this.reset()}
  reset(){
    this.parts=[]
    this.leading=[]
    this.active=0
    this.quiet=0
    this.skipping=false
  }
  take(frame){
    if(!(frame instanceof Float32Array)||frame.length!==1600)return null
    let energy=0
    for(const v of frame){
      if(!Number.isFinite(v)||Math.abs(v)>1.1){this.reset();return null}
      energy+=v*v
    }
    const speaking=energy>0.048
    this.quiet=speaking?0:this.quiet+1
    if(this.skipping){
      if(this.quiet>=6)this.reset()
      return null
    }
    if(!this.active&&!speaking){
      if(this.leading.length===3)this.leading.shift()
      this.leading.push(frame)
      return null
    }
    if(speaking)this.active++
    this.parts.push(frame)
    if(this.parts.length>200){
      this.reset()
      this.skipping=true
      return {tooLong:true}
    }
    if(this.quiet<6)return null
    const chunks=[...this.leading,...this.parts]
    const enough=this.active>=2
    this.reset()
    if(!enough)return null
    const samples=new Float32Array(1600*(chunks.length+1))
    chunks.forEach((c,i)=>samples.set(c,1600*(i+1)))
    return {samples}
  }
}
