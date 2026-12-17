import {createWorker, OEM, PSM} from 'tesseract.js'
import english from '@tesseract.js-data/eng'
import {isAbsolute,join} from 'node:path'
import {access} from 'node:fs/promises'
import {key,sensitive} from './intent.mjs'

// One local worker, local language data, never a CDN. Return bounded text boxes only.
export async function reader(){
  if(!english.langPath||!isAbsolute(english.langPath))throw Error('Local language data unavailable.')
  await access(join(english.langPath,'eng.traineddata.gz'))
  const worker=await createWorker('eng',OEM.LSTM_ONLY,{langPath:english.langPath,
    gzip:true,cacheMethod:'none',logger:()=>{},errorHandler:()=>{}})
  await worker.setParameters({tessedit_pageseg_mode:PSM.SPARSE_TEXT})
  return {
    close:()=>worker.terminate(),
    async read(image){
      const {data}=await worker.recognize(image,{}, {text:true,blocks:true})
      const lines=[]
      for(const b of data.blocks||[]) for(const p of b.paragraphs||[]) for(const line of p.lines||[]){
        const label=line.text.trim()
        if (sensitive(label)) return {blocked:true,lines:[]}
        if(label && line.confidence>=55 && lines.length<80){
          lines.push({label:label.slice(0,180),...line.bbox})
        }
      }
      return {lines}
    }
  }
}

export function visualItems(frame,obs){
  const base=obs.bounds, found=[]
  const labels=new Set(obs.items.map(e=>key(e.label)))
  for (const {label,x0,x1,y0,y1} of frame.lines) {
    if(!key(label)||labels.has(key(label))||sensitive(label))continue
    const rect={x:base.x+base.width*x0/frame.width,y:base.y+base.height*y0/frame.height,
       width:base.width*(x1-x0)/frame.width,height:base.height*(y1-y0)/frame.height}
    found.push({id:'ocr'+found.length,role:'label',label,rect,text:label,visual:true})
  }
  return found
}
