import {test} from 'node:test'
import assert from 'node:assert/strict'
import JSZip from 'jszip'
import {spawnSync} from 'node:child_process'
import {plan,render,html,pageText,filename} from '../src/office.mjs'
import {sample} from '../src/pad.mjs'

for(const format of ['docx','xlsx','pptx']){
  test(format+' is a complete editable archive with original text',async()=>{
    const p=plan({format,title:'Field Notes & test',body:sample.join('\n')+'\n=2+2'})
    const zip=await JSZip.loadAsync(await render(p),{checkCRC32:true})
    let body=''
    assert.ok(zip.file('[Content_Types].xml'))
    for(const entry of Object.values(zip.files).filter(f=>/\.(?:xml|rels)$/.test(f.name))){
      const content=await entry.async('string')
      if(process.platform==='darwin'){
        const r=spawnSync('/usr/bin/xmllint',['--nonet','--noout','-'],{input:content,encoding:'utf8'})
        assert.equal(r.status,0,r.stderr)
      }
      if(/^word\/document.xml|^ppt\/slides\/slide\d+\.xml|^xl\/worksheets/.test(entry.name))body+=content
    }
    assert.ok(body.includes('Field Notes &amp; test'))
    assert.ok(body.includes('June 8 for $24'))
    assert.ok(body.includes('=2+2'))
    if(format==='pptx') assert.equal(zip.file(/^ppt\/slides\/slide\d+\.xml/).length,4)
    if(format==='xlsx') {
      assert.ok(!body.includes('<f>'))
      assert.ok(body.includes('<dataValidation '))
      assert.ok(!body.includes('TargetMode="External"'))
    }
  })
}
test('no HTML/script interpretation and portable names',()=>{
  const p=plan({format:'md',title:'CON',body:'<script>alert(1)</script>'})
  assert.equal(filename(p),'Local brief.md')
  assert.ok(!html(p).includes('<script>'))
  assert.throws(()=>plan({format:'html',title:'x',body:'n/a'}))
  assert.throws(()=>plan({...p,body:' '}))
  const t='안녕'.repeat(210)
  assert.equal(pageText([t]).join(''),t)
})
test('the single-brief pack exports five files with portable names, failing atomically on print error',async()=>{
  const p=plan({format:'zip',title:'../../Demo: June',body:sample.join('\n')})
  const zip=await JSZip.loadAsync(await render(p,async()=>Buffer.from('%PDF-print-test')),{checkCRC32:true})
  const entries=Object.values(zip.files)
  assert.equal(entries.length,5)
  assert.deepEqual(entries.map(e=>e.name.split('.').at(-1)).sort(),['docx','md','pdf','pptx','xlsx'])
  for(const e of entries)assert.doesNotMatch(e.name,/[/\\:]/)
  const text=await zip.file(/\.md$/)[0].async('string')
  assert.ok(text.endsWith(p.body+'\n'))
  await assert.rejects(()=>render(p,async()=>{throw Error('Print unavailable')}))
  assert.throws(()=>plan({...p,body:'a\n'.repeat(65)}))
})
