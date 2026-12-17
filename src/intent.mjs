// Only words the user spoke or typed are parsed. Text in an app, model output and
// dictated payloads are never evaluated as commands. A preview cannot approve itself.
import {navigation} from './navigation.mjs'
import {shortcut} from './spoken.mjs'
export function clean(s) {
  return String(s).normalize('NFKC').replace(/\s+/g,' ').trim()
}
export function key(s){
  return clean(s).toLocaleLowerCase('en').replace(/[^\p{L}\p{N}\p{M}]+/gu,' ').trim()
}
const ordinals=['first','second','third','fourth','fifth','sixth','seventh','eighth','ninth','tenth']
function ordinal(s){
  const m=s.match(/\b(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|last|previous|other|next|[1-9]\d?(?:st|nd|rd|th)?)\b/)
  if (!m) return null
  const i=ordinals.indexOf(m[1])
  if(i>=0) return i
  if(/^\d/.test(m[1])) return parseInt(m[1])-1
  return m[1]
}
export const isStop = t => shortcut(t)==='stop'||/^(?:(?:hey )?maityo |please |can you |could you |would you )*(?:stop|stop now|stop that|stop listening|stop everything|cancel|abort|never mind|nevermind|pause)(?: please)?$/.test(key(t))
export const sensitive = t => /(?:^| )(?:pass ?words?|passcodes?|credit card|secret|auth(?:orization|entication)? code|one time|token|access key|pin code|otp|private key|card number|two factor|security code|verification code|cvv|recovery phrase|api key|sign in|log in)(?: |$)/.test(key(t))
const prohibited=/^(?:send|post|submit|reply|buy|pay|order|book|delete|remove|trash|erase|transfer|publish|share|install|uninstall|run|approve|confirm|login|sign in|log in|start terminal|execute|press enter|allow|download|upload|email|message|attach|forward)\b/
export function parse(input) {
  if(typeof input!=='string'||input.length>4000) return {verb:'invalid'}
  const raw=clean(input).replace(/^(?:(?:hey )?maityo[ ,]*|please |can you |could you |would you )+/i,'')
  const s=shortcut(raw)||key(raw).replace(/ please$/,'')
  if(isStop(s)) return {verb:'stop'}
  if(!s) return {verb:'invalid'}
  if(/^(?:list|show|open|manage)(?: my)? work ?flows$/.test(s))return {verb:'workflows'}
  const workflow=s.match(/^run (?:the )?work ?flow (.{1,48})$/)
  if(workflow)return {verb:'workflow',name:workflow[1]}
  if(/^(?:ask vision|look at this window|describe this image|what do you see)(?:\b|$)/.test(s)){
    return {verb:'look',task:raw.replace(/^ask vision[ :,.]*/i,'')||'Describe what you see in this window.'}
  }
  const move=navigation(s)
  if(move)return move
  if(/^(clear|hide|dismiss)( the)?( pointer| mark| annotation| highlight| overlay| note| drawing)?$/.test(s)) return {verb:'clear'}
  if(/^(undo|undo that|revert|go back one edit)$/.test(s)) return {verb:'undo'}
  if(prohibited.test(s)) return {verb:'manual'}
  // Pasted content after a colon is source data, never a second control command.
  const pasted=input.trim().match(/^(?:please\s+)?((?:rewrite|shorten|simplify|summari[sz]e|condense|polish|translate|rephrase|uppercase|lowercase)\b[^:\r\n]{0,120}):\s*([\s\S]+)$/i)
  if(pasted&&pasted[2].trim())return {verb:'draft',task:clean(pasted[1]),source:pasted[2].trim()}
  if(/^(type|write into the field|enter text|insert|replace (?:it|this|the selection) with)$/.test(s))return {verb:'help'}
  if(/^(what can you do|help|commands|examples|how do i use this)$/.test(s)) return {verb:'help'}
  if(/^(what can you see|describe (this|the|my) (screen|window)|(?:show(?: me)?|list)(?: the)? controls|what s on (my|the) screen)$/.test(s)) return {verb:'inspect'}
  if(/^(?:(?:explain|summari[sz]e|help me understand) (this|the|my) (screen|window|page)|what (?:does|is) (?:this|the) (?:window|screen|page) (?:say|show|about)|(?:on|in) (?:this|the|my) (?:page|screen|window) .+)$/.test(s)){
    return {verb:'explain',task:raw}
  }
  if(/^(?:click(?: on)?|tap|press) (?:it|that|this)(?: for me)?$/.test(s))return {verb:'press',reuse:true}
  if(/^(?:what(?: is| s) (?:under|beneath) (?:my |the )?(?:mouse|cursor|pointer)|(?:point|look) here|highlight (?:the )?thing under (?:my )?(?:cursor|pointer))$/.test(s))return {verb:'pointer'}
  if(/^(?:explain (?:it|this|that|the selection)|what does (?:it|this|that|this button|this control) (?:mean|do))$/.test(s))return {verb:'explainItem'}
  if(/^(?:turn|switch) (?:it|that|this) (?:on|off)(?: for me)?$/.test(s))return {verb:'press',reuse:true,checked:/\bon\b/.test(s)}
  const dictation=raw.match(/^(?:type|write into the field|enter text|insert|replace (?:it|this|the selection) with)\s+(.+)$/i)
  if(dictation) return {verb:'type',payload:dictation[1].replace(/^(["“])|["”]$/g,''),selection:/^replace/i.test(raw)}
  const change=s.match(/^(?:no |know |actually |instead |use |i mean |not that one )?(?:the )?(other|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|next|last|previous|[1-9]\d?)(?: one| option| paragraph| button| field| instead| please)*$/)
  if(change) return {verb:'correct', index:ordinal(s)}
  const note = raw.match(/^(?:add (?:a )?note|annotate|pin (?:a )?note)(?: saying| reading)?[ :]+(.+)$/i)
  if(note) return {verb:'note',payload:note[1].slice(0,160)}
  const point=s.match(/^(?:show(?: me)?(?: where(?: to find| is)?)?|highlight|find|locate|circle|underline|draw an arrow (?:at|to)|point (?:at|to)|where(?: is| s| (?:do|can) i (?:find|enable|change|turn on))|select|click(?: on)?|press|tap|check|uncheck) (.+)$/)
  if(point){
    const target=point[1].replace(/^(the|a) /,'').replace(/ is$/,'')
    const verb=/^(click|press|tap|check|uncheck)\b/.test(s)?'press':'point'
    const role=/\bparagraph\b/.test(target)?'paragraph':/\bbutton\b/.test(target)?'button':/\b(?:text )?field\b/.test(target)?'field':''
    const index=role&&/^(?:first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|last|previous|other|next|[1-9]\d?(?:st|nd|rd|th)?) (button|paragraph|field|text field)$/.test(target)?ordinal(target):null
    return {verb,role,index,query:target,shape:s.startsWith('circle')?'circle':s.startsWith('underline')?'underline':s.startsWith('draw an arrow')?'arrow':'pointer',
      checked:/^uncheck /.test(s)?false:/^check /.test(s)?true:undefined}
  }
  if(/^(?:read|read out|read me|read aloud|read out loud)(?: this| it| the selection| the text| the selected text| aloud| to me)?$/.test(s)) return {verb:'read'}
  if(/^(?:use|take|grab|copy|bring in|import) (?:my |the )?(selection|selected text)$/.test(s)) return {verb:'selection'}
  if(/^(?:to )?(?:make|create|prepare|turn|build|export|generate|give|save|draft|write)\b/.test(s)){
    const format = /\b(?:all formats|all files|full pack|brief pack)\b/.test(s)?'zip':
      /\b(?:deck|slides|presentation|ppt|pptx|powerpoint|power point)\b/.test(s)?'pptx':
       /\b(?:spread ?sheet|sheet|excel|xlsx|tracker|workbook)\b/.test(s)?'xlsx':
       /\b(?:pdf|p d f)\b/.test(s)?'pdf':
       /\b(?:brief|word|docx|document|one pager|report)\b/.test(s)?'docx':''
    if(format) return {verb:'make',format}
  }
  if(/^(?:make|rewrite|shorten|simplify|summari[sz]e|condense|tighten|improve|edit|translate|polish|change|uppercase|lowercase|capitalize|rephrase)\b/.test(s)) {
    return {verb:'rewrite',task:raw,query:s,index:/\bparagraph\b/.test(s)?ordinal(s):null,
      role:/\bparagraph\b/.test(s)?'paragraph':''}
  }
  return {verb:'ask',task:raw}
}

export function matches(intent, items){
  const q=key(intent.query||'')
  if(intent.role==='paragraph') return items.filter(e=>e.role==='paragraph')
  const group=items.filter(e=>e.role!=='paragraph' && (intent.verb!=='press'||e.role==='button'||e.role==='toggle') &&
    (!intent.role || intent.role===e.role || (intent.role==='button'&&e.role==='toggle')))
  const needle=q.replace(/ (?:button|field|checkbox|switch|control)$/,'').replace(/^the /,'')
  if (intent.role && (intent.index!==null && intent.index!==undefined || q===intent.role)) return group
  const exact=group.filter(e=>key(e.label)===q || key(e.label)===needle)
  if(exact.length || intent.exact) return exact
  if(!needle) return []
  return group.filter(e=>(' '+key(e.label)+' ').includes(' '+needle+' '))
}

export function correctedIndex(index,current,length) {
  if(index==='last') return length-1
  if(index==='other') return length===2 && current>=0 ? 1-current : -1
  if(index==='previous') return current-1
  if(index==='next') return current+1
  return Number.isInteger(index)?index:-1
}

// Deterministic fallback for a Mac or PC with no large model installed.
export function quickEdit(task,text){
  const t=key(task)
  if(/\b(?:uppercase|upper case|all caps|capitalize)\b/.test(t)) return text.toUpperCase()
  if(/\b(?:lowercase|lower case)\b/.test(t)) return text.toLowerCase()
  if(/\b(?:shorten|summari[sz]e|shorter|concise|condense|tighten|simplify)\b/.test(t)){
    const phrases=text.replace(/\b(?:really|very|actually|basically|just|in fact|quite|extremely|incredibly|absolutely)\s+/ig,'')
      .replace(/in order to/gi,'to').replace(/at this point in time/gi,'now')
      .replace(/due to the fact that/gi,'because').replace(/\bwe are (?:excited|delighted|pleased) to (?:announce|share) (?:that )?/ig,'')
      .replace(/^\p{Ll}/u,x=>x.toUpperCase())
    if(phrases!==text) return phrases
    const lines=text.split(/(?<=[.!?])\s+/)
    if(lines.length>1) return lines.filter((s,i)=>!i||/[\d@%$£€]|https?:|(?:must|not|except|only|never)\b/i.test(s)).join(' ')
  }
  return ''
}
