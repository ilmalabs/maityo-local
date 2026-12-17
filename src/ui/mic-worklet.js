class LocalInput extends AudioWorkletProcessor {
  constructor(){
    super()
    this.block=new Float32Array(1600)
    this.index=0
  }
  process(inputs){
    const audio=inputs[0]?.[0]
    if(!audio) return true
    for(const x of audio){
      this.block[this.index++]=x
      if (this.index===this.block.length) {
        this.port.postMessage(this.block.buffer,[this.block.buffer])
        this.block=new Float32Array(1600)
        this.index=0
      }
    }
    return true
  }
}
registerProcessor('local-input',LocalInput)
