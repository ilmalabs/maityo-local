// Positions count JS string units, not words. Overlap is permitted only when
// bytes already displayed agree. An invalid preview never replaces the final.
export class Parts {
  value=''
  invalid=false
  append(offset,text){
    if(this.invalid)return ''
    if(!Number.isSafeInteger(offset)||offset<0||offset>this.value.length||typeof text!=='string'||offset+text.length>32768){
      this.invalid=true
      return ''
    }
    const n=Math.min(text.length,this.value.length-offset)
    if(this.value.slice(offset,offset+n)!==text.slice(0,n)){
      this.invalid=true
      return ''
    }
    const fresh=text.slice(n)
    this.value+=fresh
    return fresh
  }
}
