import {readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {verified} from '../src/download.mjs'

// Extract only the repeated SentencePiece rows from this pinned model at build time.
// No general protobuf parser, runtime download, Python or additional native build.
export const sentencepiece={file:'bpe.model',bytes:244865,sha256:'c53433de083c4a6ad12d034550ef22de68cec62c4f58932a7b6b8b2f1e743fa5'}
export async function vocabulary(dir){
  const file=join(dir,sentencepiece.file)
  if(!await verified(file,sentencepiece))throw Error('Missing or unverified SentencePiece metadata.')
  const buf=await readFile(file)
  const tokens=(await readFile(join(dir,'tokens.txt'),'utf8')).trim().split(/\r?\n/)
  const parts=[]
  let i=0
  while(buf[i]===10){
    const size=buf[i+1],n=buf[i+3],at=i+4+n
    const word=buf.toString('utf8',i+4,at)
    if(size>=128||n>=128||buf[i+2]!==10||buf[at]!==21||tokens[parts.length]!==word+' '+parts.length)throw Error('Invalid vocabulary at '+parts.length)
    parts.push(word+'\t'+buf.readFloatLE(at+1))
    i+=2+size
  }
  if(parts.length!==500||tokens.slice(parts.length).join(' ')!=='#0 500 #1 501')throw Error('Incomplete vocabulary')
  await writeFile(join(dir,'bpe.vocab'),parts.join('\n')+'\n')
}
