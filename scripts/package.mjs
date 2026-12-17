import {build,Platform,Arch} from 'electron-builder'
import {checkFiles} from './verify.mjs'
import {notices} from './notices.mjs'
import {fileURLToPath} from 'node:url'
import {join,resolve} from 'node:path'
import {execFileSync} from 'node:child_process'
import {readFile,access} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {verified,voice} from '../src/download.mjs'

const project=fileURLToPath(new URL('..',import.meta.url))
process.chdir(project)
const system=process.argv[2]
if(!['mac','win'].includes(system))throw Error('Choose mac or win.')
const mac=system==='mac'
const manifest=JSON.parse(await readFile('package.json','utf8'))
const file='electron-v'+manifest.devDependencies.electron+'-'+(mac?'darwin-arm64':'win32-x64')+'.zip'
const root=resolve('out',manifest.version,system)
const cache=process.env.MAITYO_ELECTRON_DIST
const dist=cache?resolve(cache,file):undefined
if(dist){
  const digest=createHash('sha256').update(await readFile(dist)).digest('hex')
  const checksums=JSON.parse(await readFile('node_modules/electron/checksums.json','utf8'))
  if(digest!==checksums[file])throw Error('Unexpected Electron download.')
}
const speech=[...voice.files,...voice.generated]
for(const entry of speech){
  if(!await verified(resolve('.cache/voice',entry.file),entry))throw Error('Run pnpm voice first.')
}
const helper='.cache/native/'+system
await access(join(helper,mac?'LocalWindow':'LocalWindow.exe'))
const target=mac?Platform.MAC.createTarget('dir',Arch.arm64):Platform.WINDOWS.createTarget('dir',Arch.x64)
const icon=resolve('src/ui/icon.png')
const skip=mac?['@node-llama-cpp/win-*','sherpa-onnx-win-*']:['@node-llama-cpp/mac-*','sherpa-onnx-darwin-*']
skip.push(...(mac?['@reflink/reflink-darwin-x64','@reflink/reflink-win32-*']:['@reflink/reflink-darwin-*','@reflink/reflink-win32-arm64-msvc']))
process.env.CSC_IDENTITY_AUTO_DISCOVERY='false'
const config={
  appId:'com.maityo.local',productName:manifest.productName,
  electronVersion:manifest.devDependencies.electron,
  directories:{output:root},
  ...(dist?{electronDist:dist}:{}),
  buildDependenciesFromSource:false,npmRebuild:false,
  files:['src/**','package.json','!**/*.map','!node_modules/node-llama-cpp/llama/gitRelease.bundle',
    '!node_modules/@tesseract.js-data/eng/4.0.0_best_int/**',
    '!node_modules/tesseract.js-core/*.wasm.js',
    '!node_modules/tesseract.js-core/tesseract-core{,-simd,-relaxedsimd}.{js,wasm}',
    ...skip.map(pattern=>'!node_modules/'+pattern+'/**/*')],
  asar:true,
  asarUnpack:['node_modules/@node-llama-cpp/**','node_modules/sherpa-onnx-*/**','node_modules/tesseract.js*/**','node_modules/@tesseract.js-data/**'],
  extraResources:[
    {from:helper,to:'native/'+system,filter:['LocalWindow','LocalWindow.exe','LocalWindow.exe.config']},
    {from:'.cache/voice',to:'voice',filter:speech.map(f=>f.file)},
    {from:'.',to:'notices',filter:['LICENSE','THIRD_PARTY.md','licenses/**']}
  ],
  electronFuses:{runAsNode:false,enableNodeOptionsEnvironmentVariable:false,enableNodeCliInspectArguments:false,
    onlyLoadAppFromAsar:true,enableEmbeddedAsarIntegrityValidation:true},
  mac:{icon,category:'public.app-category.productivity',identity:null,
    minimumSystemVersion:'14.0',notarize:false,hardenedRuntime:false,
    extendInfo:{NSMicrophoneUsageDescription:'Transcribe your voice on this device when you switch on the microphone.',
      NSScreenCaptureUsageDescription:'Read one chosen window locally. Optional image questions and captions use services on this computer.'}},
  win:{icon,signExecutable:false,requestedExecutionLevel:'asInvoker'}
}
await build({projectDir:project,targets:target,config,publish:'never'})
await notices(join(root,mac?'mac-arm64/MAITYO Local.app/Contents/Resources':'win-unpacked/resources'))
if(mac){
  const bundle=join(root,'mac-arm64','MAITYO Local.app')
  execFileSync('codesign',['--sign','-','--deep','--force',bundle],{stdio:'inherit'})
  execFileSync('codesign',['--verify','--deep','--strict',bundle],{stdio:'inherit'})
}
await checkFiles(system)
