import {listPackage,extractFile,getRawHeader} from '@electron/asar'
import {getCurrentFuseWire} from '@electron/fuses'
import {createHash} from 'node:crypto'
import {readFile,readdir,access} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {verified,voice} from '../src/download.mjs'
import pkg from '../package.json' with {type:'json'}

function peX64(buf){
  assert.equal(buf.readUInt16LE(),0x5a4d,'Not a Windows binary')
  const pe=buf.readUInt32LE(0x3c)
  assert.equal(buf.readUInt32LE(pe),0x4550,'Invalid PE header')
  assert.equal(buf.readUInt16LE(pe+4),0x8664,'Not Windows x64')
}
function macho(buf){
  assert.equal(buf.readUInt32LE(),0xfeedfacf,'Not a Mach-O binary')
  assert.equal(buf.readUInt32LE(4),0x0100000c,'Not Apple Silicon')
}
export async function checkFiles(system){
  assert.ok(['mac','win'].includes(system))
  const mac=system==='mac'
  const bundle=resolve('out',pkg.version,system,mac?'mac-arm64/MAITYO Local.app':'win-unpacked')
  const dir=join(bundle,mac?'Contents/Resources':'resources')
  const executable=mac?bundle:join(bundle,'MAITYO Local.exe')
  const native=mac?macho:peX64
  const helper=mac?'LocalWindow':'LocalWindow.exe'
  const content=await readFile(join(dir,'native',system,helper))
  native(content)
  const archive=join(dir,'app.asar')
  const asarHash=createHash('sha256').update(getRawHeader(archive).headerString).digest('hex')
  const metadata=await readFile(mac?join(bundle,'Contents/Info.plist'):executable)
  assert.ok(metadata.includes(asarHash),'Stale or missing application integrity resource')
  if(!mac)peX64(metadata)
  const fuses=await getCurrentFuseWire(executable)
  for(const i of [0,2,3])assert.equal(fuses[i],48,'Unsafe enabled fuse '+i)
  for(const i of [4,5])assert.equal(fuses[i],49,'Missing ASAR fuse '+i)
  for(const m of [...voice.files,...voice.generated]){
    assert.ok(await verified(join(dir,'voice',m.file),m),'Missing or invalid speech file: '+m.file)
  }
  for(const f of ['LICENSE','THIRD_PARTY.md','Runtime.txt','licenses/Apache-2.0.txt','licenses/onnxruntime-1.28.2-ThirdPartyNotices.txt'])await access(join(dir,'notices',f))
  const files=listPackage(archive).map(f=>f.replace(/\\/g,'/').replace(/^\/+/,''))
  for(const item of ['src/main.mjs','src/ui/app.js','src/preload.cjs','node_modules/sherpa-onnx-node/package.json','node_modules/node-llama-cpp/package.json','node_modules/@tesseract.js-data/eng/index.js','node_modules/docx/package.json','node_modules/pptxgenjs/package.json']){
    assert.ok(files.includes(item),'Missing '+item)
  }
  assert.ok(files.includes('node_modules/ws/package.json'),'Local captions transport missing')
  const shipped=files.filter(f=>f.startsWith('src/')&&f!=='src/ui')
  const source=(await readdir('src',{recursive:true,withFileTypes:true})).filter(e=>e.isFile()).map(e=>join(e.parentPath,e.name).replaceAll('\\','/'))
  assert.deepEqual(shipped.sort(),source.sort(),'Application files do not match the source tree')
  for(const f of source)assert.ok(extractFile(archive,f).equals(await readFile(f)),'Outdated '+f)
  const bindings=files.filter(n=>n.endsWith('.node'))
  assert.ok(bindings.some(f=>f.endsWith('/sherpa-onnx.node')),'No speech binding')
  assert.ok(bindings.some(f=>f.includes(mac?'mac-arm64-metal':'win-x64-vulkan')),'No GPU runtime')
  if(!mac)assert.ok(bindings.some(f=>f.includes('win-x64/')),'No Windows CPU fallback')
  for(const f of bindings) native(await readFile(join(archive+'.unpacked',f)))
  const all=await readdir(dir,{recursive:true})
  assert.ok([...files,...all].every(f=>!/(?:^|[/\\])(?:\.env(?:$|\.)|\.git[/\\]|local-settings\.json|\.cache[/\\])|\.(?:gguf|pfx|pem|p12|key)$|^(?:evidence|scripts|tests)[/\\]/i.test(f)),'Unexpected developer material')
  console.log('Checked',system,'architecture, runtime fuses, integrity and',files.length,'files;',bindings.length,'native bindings.')
}
if(resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  for (const target of process.argv.length>2?process.argv.slice(2):['mac','win'])await checkFiles(target)
}
