// Keep recognition responsive even when a different process is loading a large GGUF.
import path from 'node:path'
import {models,verified} from './download.mjs'
const port=process.parentPort
let ear,writer,controller
port.on('message',async ({data:m})=>{
  const send = payload=>port.postMessage({id:m.id,...payload})
  try {
    if(m.kind==='listen'){
      const {Ear,MultilingualEar,EnhancedEar}=await import('./ear.mjs')
      ear=m.enhanced?await EnhancedEar.open(m.english,m.folder):
        m.whisper?await MultilingualEar.open(m.folder,m.language):await Ear.open(m.folder)
      send({ready:true})
    }else if(m.kind==='audio'){
      const result=ear?.accept(new Float32Array(m.buffer))
      if(result) send(result)
    }else if(m.kind==='write'){
      controller=new AbortController()
      const {signal}=controller
      const model=models.find(x=>x.id===m.model)
      if(!model) throw Error()
      const file=path.join(m.folder,model.file)
      const cold=writer?.file!==file
      if(cold)send({stage:'check'})
      if(cold && !await verified(file,model,signal)){
        return send({error:'Model verification failed.',corrupt:true})
      }
      if(cold)send({stage:'load'})
      const {Writer}=await import('./writer.mjs')
      writer??=new Writer()
      let offset=0
      const text=await writer.write({file,task:m.task,source:m.source,notes:m.notes,fast:m.fast,
        signal,onReady:()=>send({stage:'write'}),onTextChunk:chunk=>{
          if(!signal.aborted&&typeof chunk==='string'){send({chunk,offset});offset+=chunk.length}
        }})
      send({text,final:true,device:writer.device})
    }else if(m.kind==='abort') controller?.abort()
  }catch{
    send({error:m.kind==='write'?'The on-device model could not finish. Try a shorter selection or a smaller model.':'Local speech is unavailable. Check the voice pack or type a command.'})
  }
})
