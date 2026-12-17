import {createHash, randomBytes} from 'node:crypto'
import {createReadStream} from 'node:fs'
import {mkdir, open, rename, statfs, lstat, unlink} from 'node:fs/promises'
import path from 'node:path'
import {Readable} from 'node:stream'
import {pipeline} from 'node:stream/promises'
import {setTimeout as delay} from 'node:timers/promises'
import catalog from './catalog.json' with {type:'json'}

export const {models, voice} = catalog
export const GiB = 1024 ** 3
export const reserve = 2 * GiB
export const GB = n => (n / 1e9).toFixed(n < 1e9 ? 2 : 1) + ' GB'

export function choices(device, installed = []) {
  const ram = Math.floor(device.total / GiB)
  const list = models.map(m => {
    const ready = installed.includes(m.id)
    const reason = ram < m.minRAM ? 'Needs ' + m.minRAM + ' GB RAM' :
      !ready && !(device.disk >= m.bytes + reserve) ? 'Free up storage' : ''
    return {...m, ready, reason, recommended: false}
  })
  // CPU-only computers get a smaller default even if they have plenty of RAM.
  const max = device.acceleration === 'metal' ? 9 : device.acceleration === 'vulkan' ? 4 : 2
  const pick = list.filter(m => !m.reason && m.parametersB <= max)
    .sort((a,b)=>b.parametersB-a.parametersB)[0]
  if (pick) pick.recommended = true
  return list
}

export async function space(folder) {
  await mkdir(folder, {recursive:true, mode:0o700})
  const s = await statfs(folder)
  return s.bavail * s.bsize
}

export async function present(file, entry) {
  const s = await lstat(file).catch(() => null)
  return !!s && s.isFile() && s.size === entry.bytes
}

export async function verified(file, entry, signal) {
  if (!await present(file, entry)) return false
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(file, {signal, highWaterMark:1024*1024})) hash.update(chunk)
  return hash.digest('hex') === entry.sha256
}

export function approvedURL(url) {
  const u = new URL(url)
  if (u.protocol !== 'https:' || u.username || u.password || u.port ||
      !['huggingface.co','hf.co'].some(d=>u.hostname===d || u.hostname.endsWith('.'+d))) {
    throw Error('The model host is not approved.')
  }
  return u
}

// Called only for catalog records in the main process. Neither URLs nor paths come from the window.
export async function install(folder, entry, {signal, progress = () => {}, request = fetch, idleMs=60000, retryMs=900} = {}) {
  const {file,repo,revision,bytes,sha256} = entry
  if (!/^[\w.-]+\.(gguf|txt|onnx|model)$/.test(file) || !/^[\w.-]+\/[\w.-]+$/.test(repo) ||
      !/^[a-f0-9]{40}$/.test(revision) || !/^[a-f0-9]{64}$/.test(sha256) || !Number.isSafeInteger(bytes) || bytes <= 0)
    throw Error('Invalid model record.')
  const dest = path.join(folder, file)
  const free = await space(folder)
  if (await verified(dest, entry, signal)) { progress(bytes); return dest }
  if (free < bytes + reserve) throw Error('Not enough free storage. Keep an extra 2 GB free.')
  const tmp = dest + '.' + randomBytes(10).toString('hex') + '.part'
  let created = false
  try {
    const origin=approvedURL('https://huggingface.co/' + repo + '/resolve/' + revision + '/' + file)
    const hash=createHash('sha256')
    let count=0
    // Only resume within the current installation. Keep the same stream and digest;
    // never trust random partial files or append a response that starts at byte zero.
    async function* chunks(){
      for(let attempt=0;attempt<3;attempt++){
        signal?.throwIfAborted()
        if(attempt){
          progress(count,attempt)
          await delay(retryMs*attempt,undefined,{signal})
        }
        const controller=new AbortController()
        const abort=signal?AbortSignal.any([signal,controller.signal]):controller.signal
        const timer=setTimeout(()=>controller.abort(),idleMs)
        let url=origin,response,retryable=false
        const headers={'Accept-Encoding':'identity'}
        if(count)headers.Range='bytes='+count+'-'
        try{
          for(let i=0;i<6;i++){
            abort.throwIfAborted()
            retryable=true
            response=await request(url,{signal:abort,redirect:'manual',headers})
            retryable=false
            if(![301,302,303,307,308].includes(response.status))break
            await response.body?.cancel()
            const next=response.headers.get('location')
            if(!next)throw Error('Missing redirect.')
            url=approvedURL(new URL(next,url))
          }
          const expected=count?'bytes '+count+'-'+(bytes-1)+'/'+bytes:null
          if(!response.body || response.status!==(count?206:200) ||
            response.headers.get('content-range')!==expected){
            await response.body?.cancel()
            throw Error('Invalid model response or range. Retry the download.')
          }
          retryable=true
          for await(const data of Readable.fromWeb(response.body,{signal:abort})){
            timer.refresh()
            retryable=false
            count+=data.length
            if(count>bytes)throw Error('Unexpected download size.')
            hash.update(data)
            progress(count)
            yield data
            retryable=true
          }
          if(count===bytes)return
          throw Error('Incomplete transfer.')
        }catch(err){
          signal?.throwIfAborted()
          if(!retryable||count>=bytes||attempt===2)throw err
        }finally{
          clearTimeout(timer)
          controller.abort()
        }
      }
    }
    const handle=await open(tmp,'wx',0o600)
    created=true
    try{
      await pipeline(chunks(),handle.createWriteStream(),{signal})
    }finally{await handle.close()}
    if(count!==bytes||hash.digest('hex')!==sha256)throw Error('Checksum mismatch. Nothing was installed.')
    signal?.throwIfAborted()
    await rename(tmp,dest)
    created = false
    return dest
  } finally {
    if (created) await unlink(tmp).catch(()=>{})
  }
}
