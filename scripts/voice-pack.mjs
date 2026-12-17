import {install, voice} from '../src/download.mjs'
import {sentencepiece,vocabulary} from './vocabulary.mjs'
import {fileURLToPath} from 'node:url'
import {writeFile,readFile} from 'node:fs/promises'
import {join} from 'node:path'
const folder = fileURLToPath(new URL('../.cache/voice/',import.meta.url))
await Promise.all(voice.files.map(async f=>{
  await install(folder,{...f,repo:voice.repo,revision:voice.revision})
  console.log('Verified',f.file)
}))
await install(folder,{...sentencepiece,repo:voice.repo,revision:voice.revision})
await vocabulary(folder)
await writeFile(join(folder,'commands.txt'),(await readFile(new URL('../src/commands.txt',import.meta.url),'utf8')).replaceAll('\r\n','\n'))
