import {app,utilityProcess} from 'electron'
import os from 'node:os'
import path from 'node:path'
import {randomUUID} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {readFile,writeFile,mkdir,rename} from 'node:fs/promises'
import {choices,models,space,install,present,GiB} from './download.mjs'
import {pack,packPresent,installPack,languages} from './speech.mjs'
import {Parts} from './parts.mjs'
const workerFile=fileURLToPath(new URL('./compute.mjs',import.meta.url))
const makeWorker=serviceName=>utilityProcess.fork(workerFile,[],{serviceName,stdio:'ignore'})

export class Machine {
  constructor(assets,emit,qa=false){
    this.voice=path.join(assets,'voice')
    this.data=app.getPath('userData')
    this.folder=qa?(qa.modelFolder||path.join(assets,'qa-models')):path.join(this.data,'models')
    this.file=path.join(this.data,'local-settings.json')
    this.packDir=path.join(this.folder,pack.id)
    this.emit=emit
    this.invalid=new Set()
    this.saveQueue=Promise.resolve()
    this.prefs={model:'',speed:'balanced',speak:false,notes:'',quick:false,speech:'english',language:'auto'}
  }
  async load(){
    await mkdir(this.data,{recursive:true,mode:0o700})
    try {this.values(JSON.parse(await readFile(this.file,'utf8')))}catch{}
    this.device={total:os.totalmem(),arch:os.arch(),cpu:os.cpus()[0]?.model??'Desktop',acceleration:'cpu'}
    const gpu=await app.getGPUInfo('basic').catch(()=>({}))
    if(process.platform==='darwin'&&os.arch()==='arm64') this.device.acceleration='metal'
    else if(process.platform==='win32' && gpu.gpuDevice?.some(g=>g.active&&[0x10de,0x1002].includes(g.vendorId))) this.device.acceleration='vulkan'
    await this.refresh()
  }
  values(cfg){
    const p=this.prefs
    if(['english','whisper','enhanced'].includes(cfg.speech))p.speech=cfg.speech
    if(typeof cfg.language==='string'&&Object.hasOwn(languages,cfg.language))p.language=cfg.language
    if(['deliberate','balanced','fast'].includes(cfg.speed)) p.speed=cfg.speed
    if(typeof cfg.quick==='boolean') p.quick=cfg.quick
    if(typeof cfg.speak==='boolean') p.speak=cfg.speak
    if(typeof cfg.notes==='string') p.notes=cfg.notes.slice(0,800)
    if(cfg.model==='' || models.some(m=>m.id===cfg.model)) p.model=cfg.model
  }
  save(config){
    const task=this.saveQueue.then(()=>this.persist(config))
    this.saveQueue=task.catch(()=>{})
    return task
  }
  async persist(config){
    if(['whisper','enhanced'].includes(config.speech)&&!this.pack.ready)throw Error('Install Whisper first.')
    if((config.speech!==undefined||config.language!==undefined)&&this.ear)this.mute()
    if(config.model && !this.list.some(m=>m.id===config.model&&m.ready&&!m.reason)) throw Error('Download this model first.')
    if(config.model!==undefined && config.model!==this.prefs.model) this.endWriter()
    this.values(config)
    const temp=this.file+'.'+randomUUID()
    await writeFile(temp,JSON.stringify(this.prefs),{mode:0o600})
    await rename(temp,this.file)
    this.emit('machine',this.state())
  }
  async refresh(){
    this.device.disk=await space(this.folder)
    this.pack={...pack,ready:!this.invalid.has(pack.id)&&await packPresent(this.packDir),languages}
    if(!this.pack.ready)this.prefs.speech='english'
    const files=await Promise.all(models.map(async m=>await present(path.join(this.folder,m.file),m)?m.id:null))
    this.list=choices(this.device,files.filter(id=>!this.invalid.has(id)))
      .map(m=>({...m,corrupt:this.invalid.has(m.id)}))
    if(!this.list.find(m=>m.id===this.prefs.model&&m.ready&&!m.reason)) this.prefs.model=''
  }
  state(){
    return {device:this.device,models:this.list,pack:this.pack,prefs:this.prefs,progress:this.progress}
  }
  async download(id){
    const speech=id===pack.id
    const model=speech?pack:models.find(m=>m.id===id)
    if(!model||this.downloadJob) throw Error('Check the current download first.')
    await this.refresh()
    const choice=this.list.find(x=>x.id===id)
    if(choice?.reason) throw Error(choice.reason)
    if(this.downloadJob)throw Error('Busy.')
    const controller=this.downloadJob=new AbortController()
    let last=-1
    this.progress={id,bytes:0}
    this.emit('machine',this.state())
    try {
      const options={signal:controller.signal,progress:(bytes,retry=0)=>{
        const value=Math.floor(500*bytes/model.bytes)
        if(value===last && retry===this.progress.retry)return
        last=value
        this.progress={id,bytes,retry}
        this.emit('progress',this.progress)
      }}
      if(speech)await installPack(this.packDir,options)
      else await install(this.folder,model,options)
      this.invalid.delete(id)
      await this.refresh()
      if(!controller.signal.aborted)await this.save(speech?{speech:'whisper'}:{model:id})
    }finally{
      this.downloadJob=this.progress=null
      this.emit('machine',this.state())
    }
  }

  endWriter(){
    clearTimeout(this.writerTTL)
    const worker=this.writer
    this.writer=null
    worker?.kill()
  }
  async write(task,source,signal){
    const model=this.prefs.model
    if(!model) return ''
    if(os.freemem()<0.35*GiB && process.platform==='win32') throw Error('Memory is low.')
    signal.throwIfAborted()
    clearTimeout(this.writerTTL)
    const worker=this.writer??=makeWorker('MAITYO · Local writing')
    const id=randomUUID()
    const parts=new Parts()
    return new Promise((resolve,reject)=>{
      let done=false
      const finish=(err,result)=>{
        if(done)return
        done=true
        clearTimeout(timer)
        worker.off('message',receive)
        worker.off('exit',exit)
        signal.removeEventListener('abort',cancel)
        if(err) {
          if(this.writer===worker) this.endWriter()
          reject(err)
        }else{
          this.writerTTL=setTimeout(()=>this.endWriter(),60000)
          resolve(result)
        }
      }
      const cancel=()=>finish(Error('Cancelled.'))
      const exit=()=>finish(Error('Local model stopped.'))
      const receive=msg=>{
        if(msg.id!==id)return
        if(msg.stage && !signal.aborted && this.writer===worker){
          this.emit('writerStage',msg.stage)
          return
        }
        if(msg.corrupt){
          this.invalid.add(model)
          this.refresh().then(()=>{
            this.emit('machine',this.state())
            this.emit('notice','Model file missing or damaged. Open Models to repair the download.')
          }).catch(()=>{})
        }
        if(msg.error) finish(Error(msg.error))
        else if(msg.final) finish(null,msg.text)
        else if(msg.chunk&&!signal.aborted&&this.writer===worker){
          const delta=parts.append(msg.offset,msg.chunk)
          if(delta)this.emit('chunk',delta)
        }
      }
      const timer=setTimeout(cancel,150000)
      signal.addEventListener('abort',cancel,{once:true})
      worker.on('message',receive)
      worker.on('exit',exit)
      worker.postMessage({kind:'write',id,model,folder:this.folder,task,source,
        notes:this.prefs.notes,fast:this.prefs.quick})
    })
  }
  listen(onVoice,onError,stopOnly=false,onIdle){
    this.mute(false)
    const whisper=!stopOnly&&this.prefs.speech!=='english'
    const enhanced=whisper&&this.prefs.speech==='enhanced'
    const id=this.voiceID=randomUUID()
    const r=this.ear=makeWorker('MAITYO · Offline voice')
    const fail=()=>{
      if(this.ear!==r)return
      this.mute()
      onError()
    }
    const resetIdle=()=>{
      clearTimeout(this.micIdle)
      this.micIdle=setTimeout(()=>{
        if(this.ear!==r)return
        this.mute()
        onIdle?.()
        this.emit('notice','Microphone turned off after five minutes without speech.')
      },300000)
    }
    this.voiceTimeout=setTimeout(fail,16000)
    r.on('exit',fail)
    r.on('message',m=>{
      if(r!==this.ear||m.id!==id) return
      if(m.tooLong){this.emit('notice','Please pause between phrases. Long speech was discarded.');return}
      if(m.error){
        if(whisper){
          this.invalid.add(pack.id)
          this.refresh().then(()=>this.emit('machine',this.state())).catch(()=>{})
        }
        return fail()
      }
      if(m.ready){
        clearTimeout(this.voiceTimeout)
        resetIdle()
        this.emit('listening',true)
      }
      if(m.text){resetIdle();onVoice(m)}
    })
    r.postMessage({kind:'listen',id,folder:whisper?this.packDir:this.voice,english:this.voice,whisper,enhanced,language:this.prefs.language})
  }
  audio(pcm){
    if(!this.ear||!(pcm instanceof ArrayBuffer)||pcm.byteLength!==6400)return
    this.ear.postMessage({id:this.voiceID,kind:'audio',buffer:pcm})
  }
  mute(notify=true){
    clearTimeout(this.voiceTimeout)
    clearTimeout(this.micIdle)
    const r=this.ear
    this.ear=null
    r?.kill()
    if(notify)this.emit('listening',false)
  }
  close(){
    this.mute()
    this.endWriter()
    this.downloadJob?.abort()
  }
}
