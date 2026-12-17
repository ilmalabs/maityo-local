import {Captions,checkService,describe} from './eyes.mjs'

// Per-view grant. It cannot survive a disconnect, screen lock, renderer failure
// or a new capture, and cannot enable microphone access on its own.
export class VisualSession {
  constructor({desktop,emit,onEnd,options={}}){
    Object.assign(this,{desktop,emit,onEnd,options})
    desktop.keepFrame=()=>!!this.provider
    desktop.onEndView=()=>this.clear()
  }
  clear(reason){
    this.setup?.abort()
    this.setup=null
    this.session=this.provider=null
    this.desktop.visual=null
    this.live?.end()
    this.live=null
    this.onEnd(reason)
    this.emit('caption',{off:true,reason})
  }
  async arm(provider){
    this.clear()
    const d=this.desktop
    if(!d.streaming||!d.key)return false
    const session=d.capture
    const control=this.setup=new AbortController()
    await checkService(provider,control.signal,this.options.get)
    if(control.signal.aborted||session!==d.capture||!d.streaming)return false
    this.session=session
    this.provider=provider
    d.visual=null
    return true
  }
  read(name){
    if(this.provider!==name||this.session!==this.desktop.capture)throw Error('Visual access is off.')
    return this.desktop.picture()
  }
  async look(task,signal){
    if(this.provider!=='ollama')throw Error('Enable vision first.')
    const link=AbortSignal.any([this.setup.signal,signal])
    return describe(task,()=>this.read('ollama'),link,this.options.get)
  }
  async begin(){
    if(this.live||this.provider!=='minicpm')return false
    const client=this.live=new Captions({...this.options,
      read:()=>this.read('minicpm'),
      show:text=>{if(client===this.live)this.emit('caption',{text})},
      fail:message=>{if(client===this.live)this.clear(message)}
    })
    try{
      await client.open()
      if(client!==this.live)return false
      this.read('minicpm')
      return true
    }catch{
      if(client===this.live)this.clear('Local captions could not start. Check the service and current view.')
      return false
    }
  }
}
