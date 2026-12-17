import {screen,nativeImage,desktopCapturer,utilityProcess} from 'electron'
import {randomUUID} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {Broker} from './broker.mjs'
import {visualItems} from './vision.mjs'
import {numbered} from './navigation.mjs'
import {frameId,fresh,maxFrameAge} from './frames.mjs'
import {sensitive} from './intent.mjs'

const within=(p,r)=>p.x>=r.x&&p.x<=r.x+r.width&&p.y>=r.y&&p.y<=r.y+r.height

export class Desktop {
  constructor({file,pilot,emit,frame,mark,stop}){
    this.serial=0
    this.pilot=pilot
    this.emit=emit
    this.frame=frame
    this.mark=mark
    this.stop=stop
    this.broker=new Broker(file,()=>{
      if(this.key)this.stop('Window connection ended. Select a window again.')
    })
    this.native=true
  }
  async list(){
    const {trusted}=await this.broker.request({op:'status'})
    if(!trusted) return {trusted:false,windows:[]}
    const {windows}=await this.broker.request({op:'list'})
    return {trusted:true,windows}
  }
  async link(ref){
    this.end(true)
    const n=this.serial
    const obs=await this.broker.link(ref)
    if(this.serial!==n) return
    this.key=ref
    this.current=obs
    this.touch()
    this.pilot.attach(this)
    this.emit('target',{title:obs.title,safe:true,native:true})
    this.poll=setInterval(()=>this.watch(),700)
    this.pointTimer=setInterval(()=>this.pointer(),100)
  }
  touch(){ this.lastUse=Date.now() }
  toScreen(r){
    return process.platform==='win32'?screen.screenToDipRect(null,{
      x:Math.round(r.x),y:Math.round(r.y),width:Math.round(r.width),height:Math.round(r.height)
    }):r
  }
  async inspect(){
    if(!this.key) throw Error('Link a window first.')
    const obs=await this.broker.inspect()
    if(obs.key!==this.key||obs.title!==this.current.title) throw Error('Window changed.')
    this.current=obs
    if(this.visual?.lines.length && fresh(this.visual,this.capture,obs.revision)){
      return {...obs,items:[...obs.items,...visualItems(this.visual,obs)]}
    }
    return obs
  }
  perform(lease,action){ return this.broker.perform(lease,action) }
  number(items,obs){
    const rect=this.toScreen(obs.bounds)
    const work=screen.getDisplayMatching(rect).workArea
    return numbered(items,rect,work,r=>this.toScreen(r))
  }
  atPointer(obs){
    const p=screen.getCursorScreenPoint()
    if(within(p,this.frame())||!within(p,this.toScreen(obs.bounds)))return []
    return obs.items.filter(e=>e.rect&&!e.protected&&e.role!=='scroll'&&within(p,this.toScreen(e.rect)))
      .sort((a,b)=>a.rect.width*a.rect.height-b.rect.width*b.rect.height)
  }
  pointer(){
    const point=screen.getCursorScreenPoint(), prior=this.lastPoint
    this.lastPoint=point
    if(!prior||!this.key||within(point,this.frame())||!['thinking','review'].includes(this.pilot.view.phase)) return
    if(Math.hypot(point.x-prior.x,point.y-prior.y)>12&&within(point,this.toScreen(this.current.bounds))){
      this.stop('You took over. Select the window again to continue.')
    }
  }
  async watch(){
    if(!this.key||this.polling||this.pilot.view.phase==='acting')return
    if(Date.now()-this.lastUse>5*60*1000) return this.stop('Window disconnected after five minutes of inactivity.')
    const before=this.current,epoch=this.pilot.epoch
    const serial=this.serial
    this.polling=true
    try{
      const obs=await this.inspect()
      if(serial!==this.serial||this.pilot.view.phase==='acting')return
      if(epoch===this.pilot.epoch&&obs.active&&obs.idleMs<800&&['review','thinking'].includes(this.pilot.view.phase)){
        return this.stop('You took over. Nothing else will run.')
      }
      if(before.revision!==obs.revision){
        if(this.visual?.revision!==obs.revision)this.visual=null
        if(epoch===this.pilot.epoch){
          this.mark()
          this.pilot.changed()
        }
      }
    }catch{
      if(this.serial===serial) this.stop('The chosen window changed, closed, or contains protected controls.')
    }finally{this.polling=false}
  }
  async allowCapture(){
    if(!this.key||this.streaming)return false
    this.stopCapture(undefined,false)
    const serial=this.serial,capture=this.capture
    const {id}=await this.broker.request({op:'capture'})
    if(!id || this.serial!==serial||this.capture!==capture || !/^\d+$/.test(id))return false
    this.ticket={id,serial,until:Date.now()+4000,capture:this.capture}
    return true
  }
  async beginCapture(){
    const gate=this.ticket
    this.ticket=null
    if(!gate||Date.now()>gate.until||gate.serial!==this.serial) return null
    const sources=await desktopCapturer.getSources({types:['window'],thumbnailSize:{width:0,height:0},fetchWindowIcons:false})
    const matches=sources.filter(s=>s.id.split(':')[1]===gate.id)
    if(matches.length!==1||this.serial!==gate.serial||gate.capture!==this.capture)return null
    const {id}=await this.broker.request({op:'capture'})
    if(this.serial!==gate.serial||gate.capture!==this.capture||id!==gate.id)return null
    this.streaming=true
    this.emit('vision',{on:true,count:0,session:this.capture})
    return matches[0]
  }

  picture(){
    const v=this.visual
    if(!this.streaming||!this.key||!this.current||!v?.png||!fresh(v,this.capture,this.current.revision)||
      this.current.items.some(i=>i.protected||sensitive(i.label)||i.selected&&sensitive(i.text)))
      throw Error('Wait for a fresh, non-sensitive preview.')
    if(!v.jpeg){
      const raw=nativeImage.createFromBuffer(Buffer.from(v.png))
      if(raw.isEmpty())throw Error('Bad preview.')
      const size=raw.getSize()
      v.jpeg=(size.width>1024?raw.resize({width:1024}):raw).toJPEG(81)
    }
    return {image:v.jpeg,id:v.session+':'+v.revision+':'+v.hash}
  }
  async scan({png,width,height,session}={},seen=Date.now()){
    if(!this.streaming||!this.key||!session||session!==this.capture)return
    const hash=frameId(png,width,height)
    if(!hash)return this.stopCapture('This window could not be read. Try a smaller window.')
    const revision=this.current.revision
    const same=v=>v?.hash===hash&&v.session===session&&v.revision===revision
    if(same(this.visual)&&fresh(this.visual,session,revision)){
      this.visual.seen=seen
      return
    }
    this.visual=null
    if(this.reading){
      if(same(this.reading)){
        this.reading.seen=seen
        this.queued=null
      }else this.queued={png,width,height,session,seen,revision}
      return
    }
    const packet=this.reading={hash,revision,seen,width,height,session}
    try{
      const ocr=this.ocr??=utilityProcess.fork(fileURLToPath(new URL('./read-frame.mjs',import.meta.url)),[],{serviceName:'MAITYO · Text recognition',stdio:'ignore'})
      const id=randomUUID()
      const result=await new Promise((resolve,reject)=>{
        const receive=data=>{if(data.id===id) done(data)}
        const exit=()=>done(null)
        const done=data=>{
          clearTimeout(timer)
          ocr.off('message',receive)
          ocr.off('exit',exit)
          data&&!data.error?resolve(data):reject(Error('OCR unavailable.'))
        }
        const timer=setTimeout(exit,12000)
        ocr.on('message',receive)
        ocr.on('exit',exit)
        ocr.postMessage({id,png})
      })
      if(session!==this.capture||ocr!==this.ocr||!this.streaming)return
      if(result.blocked) return this.stop('Stopped because the window might contain private information.')
      if(this.queued||!fresh(packet,session,this.current.revision))return
      this.visual={...packet,lines:result.lines,...(this.keepFrame?.()?{png}:{})}
      this.emit('vision',{on:true,checked:true,count:result.lines.length,picture:!!this.visual.png})
    }catch{
      if(session===this.capture&&this.streaming)this.stopCapture('Live reading unavailable. You can still use the window controls.')
    }finally{
      if(this.reading===packet){
        const next=this.queued
        this.reading=this.queued=null
        if(next&&fresh(next,this.capture,this.current?.revision))await this.scan(next,next.seen)
      }
    }
  }
  pin(view){
    if(this.key&&view.badges?.length)return this.mark(this.toScreen(this.current.bounds),view)
    if(!this.key||!view.pin)return this.mark()
    const item=[...this.current.items,...(this.visual?visualItems(this.visual,this.current):[])].find(e=>e.id===view.pin)
    if(!item?.rect)return this.mark()
    this.mark(this.toScreen(item.rect),view)
  }
  stopCapture(reason,notify=true){
    this.capture=randomUUID()
    this.ticket=this.visual=this.queued=this.reading=null
    this.streaming=false
    this.ocr?.kill()
    this.ocr=null
    this.onEndView?.()
    if(notify)this.emit('vision',{on:false,reason})
  }
  end(keepProcess=false){
    this.serial++
    this.stopCapture()
    this.lastPoint=null
    this.key=this.current=null
    clearInterval(this.poll)
    clearInterval(this.pointTimer)
    this.mark()
    if(!keepProcess)this.broker.close()
  }
}
