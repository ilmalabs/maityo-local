import {randomUUID} from 'node:crypto'
import {lstat,open,rename,unlink} from 'node:fs/promises'
import {dirname,extname,isAbsolute,join} from 'node:path'

// The UI may be hidden, locked, stopped or attached to another window while
// the OS has a dialog open. Reopening the panel must not revive an old grant.
export function sessionGuard(desktop,pilot,visible){
  const {serial}=desktop, {epoch}=pilot
  return ()=>desktop.serial===serial && pilot.epoch===epoch && visible()
}

export const screenGrantMs=4000
export function canStartCapture(ticket,desktop,now=Date.now()){
  return !!ticket && !!desktop.key && !desktop.streaming &&
    ticket.serial===desktop.serial && ticket.capture===desktop.capture &&
    typeof ticket.id==='string' && /^\d+$/.test(ticket.id) &&
    Number.isFinite(ticket.until) && now<ticket.until && ticket.until-now<=screenGrantMs
}

async function previous(file){
  try{
    const s=await lstat(file,{bigint:true})
    if(!s.isFile()||s.nlink!==1n)throw Error('Choose a regular unlinked file.')
    return [s.dev,s.ino,s.size,s.mtimeNs,s.ctimeNs].join(':')
  }catch(e){
    if(e.code==='ENOENT')return null
    throw e
  }
}

// Write to a private sibling first. A failed render, cancellation or stale
// file picker must not truncate the file the user had previously saved.
export async function saveReviewedFile(target,format,render,current){
  if(!current()||target.canceled)return false
  const file=target.filePath
  if(typeof file!=='string'||!isAbsolute(file)||extname(file).toLowerCase()!=='.'+format)
    throw Error('Please keep the file extension.')
  const original=await previous(file)
  if(!current())return false
  const bytes=await render()
  if(!current())return false
  const part=join(dirname(file),'.maityo-'+randomUUID()+'.part')
  const handle=await open(part,'wx',0o600)
  let published=false
  try{
    try{
      if(!current())return false
      await handle.writeFile(bytes)
      await handle.sync()
    }finally{await handle.close()}
    if(!current())return false
    if(await previous(file)!==original)throw Error('The selected file changed. Choose it again.')
    if(!current())return false
    await rename(part,file)
    published=true
    return true
  }finally{
    if(!published)await unlink(part).catch(e=>{if(e.code!=='ENOENT')throw e})
  }
}
