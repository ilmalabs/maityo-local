import {test} from 'node:test'
import assert from 'node:assert/strict'
import {factsChanged,slideCopy} from '../src/facts.mjs'
import {transform} from '../src/workflows.mjs'
import {propose} from '../src/compose.mjs'

test('AI slide labels are removed only from a complete generated sequence',async()=>{
  const source='June 8\n$24'
  const result='Slide 1: June 8\nSlide 2: $24'
  const signal=new AbortController().signal
  const write=async()=>result
  assert.equal(await transform('outline',source,write,signal),source)
  assert.deepEqual(await propose({title:'Launch',body:source,format:'pptx'},write,signal),{text:source,changes:[]})
  assert.equal(await transform('polish',source,write,signal),result)
  assert.equal(slideCopy(result,result),result)
  for(const line of ['Slide 1: June 8','Slide 1: 27\nSlide 3: $28','1: Week\n2: Conference','Slide 1: $1\nOther: $2'])
    assert.equal(slideCopy(source,line),line)
})
test('the number warning preserves changed month, date, cost, sign, units and repeated facts',()=>{
  const original='June 8 at $24 for 64 pages'
  assert.equal(factsChanged(original,'64 pages at $24 on Jun 8'),false)
  for(const changed of ['July 8 at $24 for 64 pages','June 9 at $24 for 64 pages','June 8 at $25 for 64 pages',
    'June 8 at -$24 for 64 pages','June 8 at $24 for 64%','June 8 at $24 for 64 pages, 64 copies'])
    assert.ok(factsChanged(original,changed))
})
