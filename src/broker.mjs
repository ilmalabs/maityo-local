import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'

// One bounded NDJSON channel, no eval, arbitrary command line, shell or server.
export class Broker {
  constructor(file,onLost=()=>{}) {
    this.native=true
    this.file=file
    this.onLost=onLost
    this.queue=Promise.resolve()
  }
  ensure(){
    if(this.child) return
    const child=spawn(this.file,[],{stdio:['pipe','pipe','ignore'],windowsHide:true,shell:false})
    this.child=child
    const fail=()=>{
      if(this.child===child) {
        this.close()
        this.onLost()
      }
    }
    child.on('exit',fail)
    child.on('error',fail)
    child.stdin.on('error',fail)
    const lines=createInterface({input:child.stdout,crlfDelay:Infinity})
    lines.on('line',line=>{
      if(this.child!==child) return
      if(!this.waiting||line.length>1_000_000) return fail()
      let result
      try { result=JSON.parse(line) }catch{ return fail() }
      const {resolve,reject,timer}=this.waiting
      this.waiting=null
      clearTimeout(timer)
      if(result?.ok===true) resolve(result.data)
      else reject(new Error(result.error==='permission'?'permission':'Window unavailable.'))
    })
  }
  request(msg) {
    this.ensure()
    const child=this.child
    const send=()=>new Promise((resolve,reject)=>{
      if(this.child!==child) return reject(Error('Ended.'))
      // First launch may include OS validation of the helper and permission probes.
      // Allow startup time only for discovery, never for an approved action.
      const discovery=msg.op==='status'||msg.op==='list'
      const timer=setTimeout(()=>{this.close();this.onLost()},discovery?15000:4800)
      this.waiting={resolve,reject,timer}
      child.stdin.write(JSON.stringify(msg)+'\n')
    })
    const task=this.queue.then(send)
    this.queue=task.catch(()=>{})
    return task
  }
  async inspect() {
    const state=await this.request({op:'inspect'})
    if(state.key!==this.key||state.protected) throw Error('Window unavailable.')
    return state
  }
  async link(ref) {
    const state=await this.request({op:'link',ref})
    if(!state || state.key!==ref || state.protected) throw Error('Choose a window without protected content.')
    this.key=ref
    this.title=state.title
    return state
  }
  async perform(lease,action){
    if (!this.key||this.key!==lease.key) throw Error('Window disconnected.')
    return this.request({op:'perform',key:lease.key,revision:lease.revision,action})
  }
  close(){
    this.key=null
    const child=this.child
    this.child=null
    if(this.waiting){
      clearTimeout(this.waiting.timer)
      this.waiting.reject(Error('Window disconnected.'))
      this.waiting=null
    }
    child?.kill()
  }
}
