import {listPackage,extractFile} from '@electron/asar'
import {join} from 'node:path'
import {readFile,writeFile} from 'node:fs/promises'

const extra={
  '@reflink/reflink':'licenses/reflink.txt',
  '@tesseract.js-data/eng':'licenses/Apache-2.0.txt (trained data). Package wrapper: MIT, Balearica; see MIT terms in LICENSE.',
  'tr46':'licenses/tr46.txt',
  'https':'ISC, hardus van der berg. See licenses/https-ISC.txt.',
  'sherpa-onnx':'licenses/Apache-2.0.txt. The next-gen Kaldi team.'
}

// Enumerate what the bundler actually included, including nested dependency versions.
export async function notices(resources){
  const archive=join(resources,'app.asar')
  const files=listPackage(archive).map(f=>f.replaceAll('\\','/').replace(/^\//,''))
  const packages=files.filter(f=>/node_modules\/(?:@[^/]+\/)?[^/]+\/package\.json$/.test(f)).sort()
  const texts=[]
  for(const f of packages){
    const folder=f.slice(0,-'package.json'.length)
    const meta=JSON.parse(extractFile(archive,f))
    const docs=files.filter(k=>k.startsWith(folder)&&/^(licen[sc]e|copying|notice)([.-][^/]*)?$/i.test(k.slice(folder.length)))
    const terms=docs.map(name=>extractFile(archive,name).toString().trim()).filter(Boolean)
    if(!terms.length && meta.name==='isarray'){
      const md=await readFile('node_modules/isarray/README.md','utf8')
      terms.push(md.slice(md.indexOf('## License')))
    }
    if(!terms.length){
      const e=Object.keys(extra).find(n=>meta.name===n||meta.name.startsWith(n+'-'))
      if(!e)throw Error('Review license for '+meta.name)
      terms.push(extra[e])
    }
    texts.push([meta.name+'@'+meta.version+' | '+meta.license,'https://www.npmjs.com/package/'+meta.name+'/v/'+meta.version,...terms].join('\n\n'))
  }
  await writeFile(join(resources,'notices','Runtime.txt'),texts.join('\n\n============================\n\n')+'\n')
  console.log('Runtime notices:',texts.length)
}
