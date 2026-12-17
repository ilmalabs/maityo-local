import sherpa from 'sherpa-onnx-node'
import {join} from 'node:path'
import {voice,verified} from './download.mjs'
import {languages,packFiles,Utterances} from './speech.mjs'
import {isStop,parse} from './intent.mjs'

export class MultilingualEar {
  static async open(folder,language='auto'){
    if(!Object.hasOwn(languages,language))throw Error('Invalid speech language.')
    const [tokens,encoder,decoder]=await packFiles(folder)
    return new MultilingualEar(new sherpa.OfflineRecognizer({
      featConfig:{sampleRate:16000,featureDim:80},
      modelConfig:{whisper:{encoder,decoder,language:language==='auto'?'':language,task:'transcribe'},
        tokens,numThreads:3,provider:'cpu',debug:0}
    }))
  }
  constructor(reader){this.reader=reader;this.frames=new Utterances()}
  reset(){this.frames.reset()}
  accept(samples){
    const input=this.frames.take(samples)
    if(!input||input.tooLong)return input
    return this.decode(input.samples)
  }
  decode(samples){
    const stream=this.reader.createStream()
    stream.acceptWaveform({samples,sampleRate:16000})
    this.reader.decode(stream)
    const text=this.reader.getResult(stream).text.trim()
    return text&&text.length<=4000&&!/^[\[(].*[\])]$/.test(text)?{text,final:true}:null
  }
}

// Fast partials (especially Stop) stay on the streaming recognizer. A second
// pass can recover an exact shortcut, never permission to carry it out.
export class EnhancedEar {
  static async open(english,pack){
    return new EnhancedEar(await Ear.open(english),await MultilingualEar.open(pack,'en'))
  }
  constructor(fast,check){
    this.fast=fast;this.check=check
    this.reset()
  }
  reset(){
    this.fast.reset()
    this.frames=new Utterances()
    this.first=null
  }
  accept(samples){
    const segment=this.frames.take(samples)
    const partial=this.fast.accept(samples)
    if(partial?.text&&isStop(partial.text)){
      this.reset()
      return {text:partial.text,final:true}
    }
    if(segment?.tooLong){
      this.fast.reset()
      this.first=null
      return segment
    }
    if(this.frames.skipping)return null
    if(partial?.text)this.first=partial
    if(!segment)return partial?.text?{...partial,final:false}:null
    for(let n=0;n<7&&!this.first?.final;n++){
      const end=this.fast.accept(new Float32Array(1600))
      if(end?.text)this.first=end
    }
    const primary=this.first?.final?this.first.text:''
    this.reset()
    const first=parse(primary)
    if(!['ask','invalid','manual','badPick','workflow'].includes(first.verb))return {text:primary,final:true}
    const result=this.check.decode(segment.samples)
    const second=parse(result?.text)
    if(second.verb==='stop')return result
    if(['numbers','workflows','inspect','clear','repeatScroll','scroll','pick','correct','press','make','undo','read','point','look','workflow'].includes(second.verb)){
      if(first.verb==='manual'&&second.verb!=='workflow')return {text:primary,final:true}
      if(first.verb==='workflow'&&second.verb!=='workflow')return {text:primary,final:true}
      return {...result,review:['press','pick','correct','read','look','workflow'].includes(second.verb)}
    }
    if(primary&&first.verb==='manual')return {text:primary,final:true}
    return result?{...result,review:true}:primary?{text:primary,final:true,review:true}:null
  }
}

export class Ear {
  static async open(folder,boost=1.55){
    const paths={}
    for (const item of [...voice.files,...voice.generated]) {
      const file=join(folder,item.file)
      if(!await verified(file,item)) throw Error('Incomplete speech pack.')
      paths[item.file.split(/[.-]/)[0]]=file
    }
    return new Ear({...paths,boost,vocabulary:join(folder,'bpe.vocab'),hotwords:join(folder,'commands.txt')})
  }
  constructor({encoder,decoder,joiner,tokens,boost,vocabulary,hotwords}){
    this.reader=new sherpa.OnlineRecognizer({
      featConfig:{sampleRate:16000,featureDim:80},
      modelConfig:{transducer:{encoder,decoder,joiner},tokens,numThreads:2,provider:'cpu',debug:0,
        ...(boost?{modelingUnit:'bpe',bpeVocab:vocabulary}:{})},
      ...(boost?{decodingMethod:'modified_beam_search',maxActivePaths:4,hotwordsFile:hotwords,hotwordsScore:boost}:{decodingMethod:'greedy_search'}),
      enableEndpoint:true,rule1MinTrailingSilence:6,
      rule2MinTrailingSilence:0.52,rule3MinUtteranceLength:25
    })
    this.reset()
  }
  reset(){
    this.stream=this.reader.createStream()
    // The first phoneme otherwise starts at the edge of the acoustic window.
    this.leading=new Float32Array(1600)
    this.last=''
  }
  accept(samples) {
    if (!(samples instanceof Float32Array) || !samples.length || samples.length>8000) return null
    if(this.leading){
      let start=0
      while(start<samples.length){
        let energy=0
        for(let j=start;j<Math.min(samples.length,start+80);j++)energy+=samples[j]*samples[j]
        if(energy>0.00072)break
        start+=80
      }
      const joined=new Float32Array(1600+samples.length)
      joined.set(this.leading)
      joined.set(samples,1600)
      if(start>=samples.length){
        this.leading=joined.slice(-1600)
        return null
      }
      this.leading=null
      const history=joined.slice(start)
      samples=new Float32Array((this.prefix??3200)+history.length)
      samples.set(history,this.prefix??3200)
    }
    this.stream.acceptWaveform({samples,sampleRate:16000})
    while (this.reader.isReady(this.stream)) this.reader.decode(this.stream)
    const text=this.reader.getResult(this.stream).text.trim().toLowerCase()
    const final=this.reader.isEndpoint(this.stream)
    const changed=text!==this.last
    this.last=text
    if (final) this.reset()
    return text && (changed||final) ? {text,final} : null
  }
}
