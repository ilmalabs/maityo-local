import {randomUUID} from 'node:crypto'
export const sample=[
  'Field Notes is a very small outdoor journal for weekend explorers. It includes 64 waterproof pages.',
  'We are delighted to announce that the coastal edition launches on June 8 for $24. It includes a pocket map.'
]
export class Pad {
  constructor(){this.reset()}
  reset(){
    this.lines=sample.slice()
    this.headline='Field Notes'
    this.blue=false
    this.title='Practice desk'
    this.key=randomUUID()
    this.native=false
    this.revision=0
  }
  inspect(){
    return {key:this.key,revision:this.revision,title:this.title,items:[
      ...this.lines.map((text,i)=>({id:'p'+i,label:'Paragraph '+(i+1),role:'paragraph',text,editable:true})),
      {id:'blue',role:'toggle',label:'Blue button',checked:this.blue,pressable:true},
      {id:'headline',role:'field',label:'Headline',text:this.headline??'Field Notes',editable:true,focused:true}
    ]}
  }
  edit(id,value){
    if(!['p0','p1','headline'].includes(id)||typeof value!=='string'||value.length>3500) throw Error('Use at most 3,500 characters.')
    if(id==='headline') this.headline=value
    else this.lines[Number(id[1])]=value
    this.revision++
  }
  async perform(lease,action){
    if(lease.key!==this.key||lease.revision!==this.revision) throw Error('The practice desk changed.')
    if(action.verb==='replace') this.edit(action.id,action.value)
    else if(action.verb==='press'&&action.id==='blue'){ this.blue=!this.blue; this.revision++ }
    else throw Error('Unsupported action.')
    return {verified:true}
  }
}
