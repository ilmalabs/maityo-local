import {fileURLToPath} from 'node:url'
import {install,models, verified,choices,space} from '../src/download.mjs'
import os from 'node:os'
import {writeFile} from 'node:fs/promises'
import {join} from 'node:path'
const personal=process.argv.includes('--install-recommended')
const apple=process.platform==='darwin'
const appData=apple?join(os.homedir(),'Library','Application Support'):process.env.APPDATA
if(personal&&(!appData||!['win32','darwin'].includes(process.platform)))throw Error('Use a Mac or Windows computer.')
const folder=personal?join(appData,'MAITYO Local','models'):fileURLToPath(new URL('../.cache/qa-models/',import.meta.url))
const model=personal?choices({total:os.totalmem(),disk:await space(folder),acceleration:apple&&os.arch()==='arm64'?'metal':'cpu'}).find(m=>m.recommended):models[0]
if(!model||personal&&!process.argv.includes('--confirm='+model.id))throw Error('Recheck fit and confirm by ID. Suggested: '+(model?.id||'built-in only'))
const file=join(folder,model.file)
if(process.argv.includes('--download')) {
  let last = -1
  await install(folder,model,{progress: n=>{
    const pct=Math.floor(n/model.bytes*10)
    if (last!==pct) console.log(model.name,(last=pct)*10+'%')
  }})
}
if (!await verified(file,model)) throw Error('Model unavailable. Pass --download to install Pocket in .cache/qa-models.')
console.log('SHA256 checked',model.file)
if(personal){
  // Never replace preferences for a returning user.
  await writeFile(join(folder,'..','local-settings.json'),JSON.stringify({model:model.id}),{flag:'wx',mode:0o600}).catch(e=>{
    if(e.code!=='EEXIST')throw e
    console.log('Existing preferences kept. Activate the model from the Models panel.')
  })
}
if (!process.argv.includes('--download-only')) {
  const {Writer} = await import('../src/writer.mjs')
  const writer = new Writer()
  try {
    const output = await writer.write({file,task:'Write only the event name and date.',source:'The Garden Room conference opens June 8.',notes:''})
    console.log(writer.device,output)
    if (!/garden/i.test(output) || !/june/i.test(output)) throw Error('Grounding smoke check failed')
  } finally {await writer.close()}
}
