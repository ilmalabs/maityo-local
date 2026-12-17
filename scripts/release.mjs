// Local assembly only. Nothing here signs for distribution or contacts a release server.
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {createReadStream} from 'node:fs'
import {mkdir,readFile,readdir,rename,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {resolve,join,basename} from 'node:path'
import {randomUUID} from 'node:crypto'
import JSZip from 'jszip'
import {checkFiles} from './verify.mjs'

process.chdir(fileURLToPath(new URL('..',import.meta.url)))
const sourceOnly=process.argv.includes('--source-only')
if(!sourceOnly&&process.platform!=='darwin')throw Error('Use macOS to preserve Mac app links, or pass --source-only.')
const {version}=JSON.parse(await readFile('package.json','utf8'))
const prefix='MAITYO-Local-'+version+'-'
const dest=resolve('out',version,'release')
await mkdir(dest,{recursive:true})
const results=[]
const digest=async path=>{
  const hash=createHash('sha256')
  for await (const chunk of createReadStream(path))hash.update(chunk)
  return hash.digest('hex')
}
async function zip(label,build){
  const path=join(dest,prefix+label+'.zip')
  const tmp=join(dest,'.'+randomUUID()+'.zip')
  await build(tmp)
  if(process.platform!=='win32')execFileSync('unzip',['-tq',tmp],{stdio:'pipe'})
  const sum=await digest(tmp)
  await rename(tmp,path)
  results.push(sum+'  '+basename(path))
  console.log(results.at(-1))
}
const fixed=['.gitignore','package.json','pnpm-lock.yaml','pnpm-workspace.yaml','README.md','THIRD_PARTY.md','LICENSE',
  'CITATION.cff','CONTRIBUTING.md','SECURITY.md','docs/one-brief.png','docs/practice-review.png','docs/preview.gif',
  'native/mac/main.swift','native/win/LocalWindow.csproj','native/win/LocalWindow.cs','native/win/packages.lock.json',
  'scripts/Fixture.swift','scripts/QAWindow/Fixture.csproj','scripts/QAWindow/Fixture.cs','scripts/QAWindow/packages.lock.json']
const groups=['src','src/ui','licenses','scripts','tests','docs']
for(const dir of groups){
  for(const entry of (await readdir(dir,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){
    if(!entry.isFile()||!/^[\w.-]+\.(?:mjs|cjs|js|css|html|txt|md|json|svg|png)$/.test(entry.name))continue
    if(dir==='scripts'&&!entry.name.endsWith('.mjs'))continue
    if(dir==='docs'&&!entry.name.endsWith('.md'))continue
    fixed.push(dir+'/'+entry.name)
  }
}
await zip('source',async file=>{
  const src=new JSZip()
  for(const f of fixed){
    const bytes=await readFile(f)
    if(!f.endsWith('.png')&&!f.startsWith('licenses/')&&/(?:\/Users\/[^/]+\/|\/private\/tmp\/|BEGIN (?:RSA )?PRIVATE KEY|(?:sk|pk)_(?:live|test)_[A-Za-z\d]{8,}|gh[pousr]_[A-Za-z0-9]{20,})/.test(bytes.toString())){
      throw Error('Inspect before including '+f)
    }
    src.file('maityo-local/'+f,bytes)
  }
  const buffer=await src.generateAsync({type:'nodebuffer',compression:'DEFLATE'})
  await JSZip.loadAsync(buffer,{checkCRC32:true})
  await writeFile(file,buffer,{flag:'wx'})
  console.log('Included',fixed.length,'source and legal files.')
})
if(!sourceOnly){
  for(const system of ['mac','win'])await checkFiles(system)
  const mac=resolve('out',version,'mac/mac-arm64/MAITYO Local.app')
  execFileSync('codesign',['--verify','--deep','--strict',mac])
  await zip('mac-arm64',path=>execFileSync('ditto',['-c','-k','--norsrc','--keepParent',mac,path]))
  await zip('windows-x64',path=>execFileSync('zip',['-q','-r',path,'.','-x','*.DS_Store'],{cwd:resolve('out',version,'win/win-unpacked')}))
  await writeFile(join(dest,'SHA256SUMS'),results.join('\n')+'\n')
}
