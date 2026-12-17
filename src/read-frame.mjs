import {reader} from './vision.mjs'
const port=process.parentPort
let ocr
port.on('message',async ({data:{png,id}})=>{
  try{
    ocr??=await reader()
    const result=await ocr.read(Buffer.from(png))
    port.postMessage({id,...result})
  }catch{
    port.postMessage({id,error:true})
  }
})
