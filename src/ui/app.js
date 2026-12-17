import {icon} from './icons.js'
import {refresh,volume,still} from './sphere.js'

const $=id=>document.getElementById(id)
const {local}=window
const iconButton=(el,name)=>el.replaceChildren(icon(name))
const listen=(k,f)=>local.listen(k,f)
const page=$('page'),response=$('response'),ask=$('ask'),composer=$('composer')
let view='home', status={}, machine={}, pad={}, native=false, mic=false, pendingMic=false, live=false
let initial,noticeTimer,lastEscape=0,modelChoice=''
let draft={title:'',body:'',format:'docx'},previous='home'
let cancelDraft
let visualMode='',canSee=false,captioning=false,sensesTab='voice'
function el(tag,cls='',value=''){
  const node=document.createElement(tag)
  if(cls) node.className=cls
  if(value)node.textContent=value
  return node
}
function button(text,run,cls='',drawing){
  const b=el('button',cls,text)
  if(drawing)b.prepend(icon(drawing))
  b.onclick=run
  return b
}
function row(...items){const r=el('div','row');r.append(...items);return r}
function group(...items){const r=el('div','card');r.append(...items);return r}
function entry(title,message){
  const i=el('section','item')
  i.append(el('h3','',title))
  if(message)i.append(el('p','',message))
  return i
}
function hint(t){return el('p','muted',t)}
function spacer(){return el('span','spacer')}
function choices(values,selected,run){
  const c=el('div','choice')
  for(const [v,n] of Object.entries(values)){
    const b=button(n,()=>{run(v);c.replaceWith(choices(values,v,run))},v===selected?'active':'')
    b.setAttribute('aria-pressed',String(v===selected))
    c.append(b)
  }
  return c
}
function showNotice(text){
  clearTimeout(noticeTimer)
  $('notice').textContent=text
  $('notice').hidden=!text
  if(text)noticeTimer=setTimeout(()=>showNotice(''),6000)
}
async function call(name,data){
  try{
    const result=await local.ask(name,data)
    if(!result?.ok){showNotice(result?.reason||'Please try again.');return}
    return result.value
  }catch{showNotice('Could not complete that request.')}
}
const setFocus=()=>{ask.focus({preventScroll:true})}
function fit(){
  document.querySelector('#surface').style.setProperty('--limit',Math.max(160,screen.availHeight-42)+'px')
  if(!document.body.classList.contains('orb'))call('resize',Math.ceil($('surface').getBoundingClientRect().height)+26)
}
function open(next='home'){
  if(next==='practice'&&native) return
  if(next!=='home')setCompact(false)
  if(view==='create'){cancelDraft?.();cancelDraft=null}
  if(next!==view)showNotice('')
  if(view!==next) previous=view
  view=next
  page.replaceChildren()
  $('extra').replaceChildren()
  $('home').hidden=!!native||next!=='home'||!['idle','stopped'].includes(status.phase)
  $('subhead').hidden=next==='home'
  const title={practice:'Practice desk',help:'Voice & typing',windows:native?'Linked window':'Link a window',
    settings:'Preferences',models:'On-device models',create:'Make a file',workflows:'Workflows',senses:'Voice & vision'}
  $('subhead').querySelector('h2').textContent=title[view]||''
  const full=['settings','models','create','help','windows','workflows','senses'].includes(next)
  response.hidden=full||!response.childElementCount
  composer.hidden=full && !mic && !native && !['review','thinking','acting'].includes(status.phase)
  $('scroll').scrollTop=0
  if(next==='practice')practice()
  if(next==='help')help()
  if(next==='models')models()
  if(next==='senses'){sensesTab=live?'vision':'voice';senses()}
  if(next==='settings')settings()
  if(next==='windows')windows()
  if(next==='create')studio()
  if(next==='workflows')workflows()
  document.body.dataset.page=view
  updateTools()
  if(live)visualTools()
  if(!full) setFocus()
  refresh()
}
function updateTools(){
  const scope=$('scope')
  scope.querySelector('span').textContent=native|| (view==='practice'?'Practice desk':'Choose a window')
  scope.title=native||'Choose a window'
  scope.classList.toggle('on',!!native)
  const current=machine.models?.find(m=>m.id===machine.prefs.model)
  $('model').querySelector('span').textContent=current?.tier||'Models'
  $('model').classList.toggle('on',!!current)
  $('stop').hidden=!native&&!mic&&!pendingMic&&!status.flow&&!['review','thinking','acting','point','choose','numbers'].includes(status.phase)
  $('indicator').querySelector('span').textContent=mic?'Mic on · Local speech':live?'Live · This window only':native?'Window linked':current?'On device · '+current.name:'On device'
  if(mic&&live)$('indicator').querySelector('span').textContent=captioning?'MiniCPM · Mic + window':'Live window · Mic on'
  $('bottom').hidden=false
  $('shortcut').textContent=''
  if(initial&&initial.hotkey)$('shortcut').textContent=initial.mac?'⇧ ⌘ Space':'Ctrl + Shift + Space'
  if(initial&&initial.stopkey&&!$('stop').hidden)$('shortcut').textContent=initial.mac?'⇧ ⌘ .  Stop':'Ctrl + Shift + .  Stop'
}
function submit(t=ask.value){
  const input=t.trim()
  if(!input)return
  showNotice('')
  quiet()
  ask.value=''; inputChanged()
  if(view!=='home'&&view!=='practice')open()
  if(!native&&view==='home'&&/^(?:please )?(show (?:me )?(?:the )?numbers|number (?:the )?controls)\b/i.test(input))open('practice')
  if(!native&&view==='home'&&/^(?:please )?(make|build|create|export|draft|prepare|generate|write|save)\b.*\b(all formats|all files|full pack|brief pack|presentation|deck|slides|spread ?sheet|tracker|brief|docx|document|p ?d ?f|excel|power ?point|pptx?|xlsx|sheet|file|word|report|markdown)\b/i.test(input)){
    const format=/all formats|all files|full pack|brief pack/i.test(input)?'zip':/deck|slide|presentation|ppt|power ?point/i.test(input)?'pptx':/excel|sheet|tracker|xlsx/i.test(input)?'xlsx':/p ?d ?f/i.test(input)?'pdf':/markdown/i.test(input)?'md':'docx'
    draft.format=format
    const about=input.split(/\s+(?:about|for|on|from)\s+/i).slice(1).join(' ')
    if(about)draft={title:about.split(/[.;\n]/)[0].slice(0,92),body:about,format}
    else if(status.phase==='draft'&&status.detail)draft={title:'',body:status.detail.slice(0,14000),format}
    if(['review','thinking'].includes(status.phase))call('abortEdit')
    open('create')
    return
  }
  if(!native&&view!=='practice'&&/\b(paragraph|blue button|headline)\b/i.test(input)&&/^(?:please )?(?:show|find|circle|tap|highlight|shorten|click|press|rewrite|point|select|where)\b/i.test(input))open('practice')
  call('send',input)
  setFocus()
}


function snippets(items){
  const list=el('div','buttons')
  for(const text of items) list.append(button(text,()=>submit(text)))
  return list
}
function practice(){
  $('extra').append(button('Reset',()=>call('resetPad'),'link','refresh'))
  const doc=el('div')
  doc.id='pad'
  const head=el('input')
  head.id='headline'
  head.maxLength=96
  head.setAttribute('aria-label','Headline')
  const blue=button('',()=>submit('Click the blue button'),'blue')
  blue.id='blue'
  blue.title='Blue button'
  blue.setAttribute('aria-label','Blue button')
  doc.append(row(head,blue))
  for(let i=0;i<2;i++){
    const field=el('textarea')
    field.id='p'+i
    field.maxLength=3500
    field.rows=3
    field.setAttribute('aria-label','Paragraph '+(i+1))
    doc.append(field)
  }
  for(const input of doc.querySelectorAll('textarea,input')){
    input.oninput=()=>call('editPad',{id:input.id,value:input.value})
  }
  const note=el('div')
  note.id='desk-note'
  doc.append(note)
  page.append(doc,hint('Try these in order. Nothing changes until you approve.'),
    snippets(['Show the first paragraph','Shorten it','No, the other one','Show numbers']),
    row(button('Make a file',()=>{draft={title:pad.headline.slice(0,96),body:pad.lines.join('\n\n'),format:'docx'};open('create')},'link','stack'),
      spacer(),button('Try the blue button',()=>submit('Click the blue button'),'link')))
  paintPad()
}
function paintPad(){
  if(!$('pad'))return
  for(const [id,t] of [['p0',pad.lines[0]],['p1',pad.lines[1]],['headline',pad.headline]]){
    if($(id).value!==t && document.activeElement!==$(id))$(id).value=t
  }
  const blue=$('blue')
  for(const badge of $('pad').querySelectorAll('.desk-badge'))badge.remove()
  blue.setAttribute('aria-pressed',String(pad.blue))
  blue.replaceChildren(...(pad.blue?[icon('check')]:[]))
  for(const item of $('pad').querySelectorAll('input,button,textarea'))item.classList.toggle('mark',status.pin===item.id)
  $('desk-note').textContent=status.note||''
  $('desk-note').hidden=!status.note
  if(status.badges&&!native){
    for(const [index,{id}] of status.badges.entries()){
      if(!['p0','p1','blue','headline'].includes(id))continue
      const target=$(id)
      const number=el('span','desk-badge',String(index+1))
      number.style.left=target.offsetLeft-16+'px'
      number.style.top=target.offsetTop-9+'px'
      number.setAttribute('aria-hidden','true')
      $('pad').append(number)
    }
  }
}
function setting(title,description,on,run){
  const line=el('label','row')
  const box=el('input')
  box.type='checkbox'
  box.checked=on
  box.onchange=()=>run(box.checked)
  line.append(entry(title,description),box)
  return line
}
function theme(value){
  localStorage.setItem('theme',value)
  document.body.classList.toggle('light',value==='light'||value==='auto'&&matchMedia('(prefers-color-scheme: light)').matches)
}
function settings(){
  const prefs=machine.prefs
  const note=el('textarea')
  note.value=prefs.notes
  note.rows=2
  note.maxLength=800
  note.placeholder='Example: Write in short sentences. Use British spelling.'
  note.setAttribute('aria-label','Writing preferences')
  const save=button('Save notes',async()=>{
    const saved=await call('save',{notes:note.value})
    if(saved)showNotice('Writing preferences saved on this device.')
  },'ghost')
  page.append(group(
    row(entry('Writing model',machine.models.find(m=>m.id===prefs.model)?.name||'Built-in commands only'),button('Models',()=>open('models'),'ghost','chip')),
    row(entry('Voice & vision',prefs.speech==='whisper'?'Whisper · '+machine.pack.languages[prefs.language]:prefs.speech==='enhanced'?'Enhanced English':'English · Offline'),button('Set up',()=>open('senses'),'ghost','voice')),
    setting('Short responses','Limits local drafts to 200 tokens.',prefs.quick,quick=>call('save',{quick})),
    setting('Speak replies','Local English voice, while the mic is off.',prefs.speak,speak=>call('save',{speak}))),
    group(entry('Pause after approval','Time to interrupt before the action starts.'),
      choices({deliberate:'1.1 seconds',balanced:'425 ms',fast:'80 ms'},prefs.speed,speed=>call('save',{speed}))),
    group(entry('Appearance'),choices({auto:'System',light:'Light',dark:'Dark'},localStorage.getItem('theme')||'dark',theme),
      setting('Pause orb animation','Also respects system Reduce Motion.',localStorage.getItem('still')==='yes',value=>{localStorage.setItem('still',value?'yes':'no');still(value)})),
    group(entry('Writing preferences','Optional. Saved as plain text here, not a chat log. Keep secrets out.'),note,row(button('Clear',()=>{note.value='';save.click()},'link'),spacer(),save)),
    row(button('Shortcuts & privacy',()=>open('help'),'link','help'),spacer(),button('Quit MAITYO Local',()=>call('quit'),'ghost')))
}
const gb=n=>n<1e9?(n/1e6).toFixed(0)+' MB':(n/1e9).toFixed(2)+' GB'
function progress(p){
  machine.progress=p
  if(!$('bar'))return
  const m=p.id===machine.pack.id?machine.pack:machine.models.find(x=>x.id===p.id)
  $('bar').value=p.bytes/m.bytes
  const reconnect=p.retry?'Reconnecting ('+p.retry+'/2) · ':''
  $('amount').textContent=p.bytes===m.bytes?'Checking SHA-256…':reconnect+gb(p.bytes)+' of '+gb(m.bytes)
}
function downloadStatus(m){
  const bar=el('progress')
  bar.id='bar'
  bar.max=1
  bar.setAttribute('aria-label','Download progress')
  const label=el('span','muted numbers')
  label.id='amount'
  page.append(group(row(entry(m.name),button('Cancel',()=>call('cancelDownload'),'ghost')),bar,label))
  progress(machine.progress)
}
function senses(){
  page.replaceChildren()
  const pick=choices({voice:'Voice',vision:'Window vision'},sensesTab,tab=>{
    if(sensesTab===tab)return
    sensesTab=tab
    senses()
    $('scroll').scrollTop=0
    page.querySelector('.choice .active')?.focus({preventScroll:true})
  })
  pick.setAttribute('role','group')
  pick.setAttribute('aria-label','Voice and vision settings')
  page.append(pick)
  if(sensesTab==='vision')return visionSettings()
  const {pack,prefs,progress:p}=machine
  const active=prefs.speech==='whisper'
  const changeSpeech=async speech=>{
    if(mic||pendingMic)mute()
    await call('save',{speech})
  }
  const fast=prefs.speech==='english'
  const basic=button(fast?'Active':'Use',()=>changeSpeech('english'),fast?'link':'ghost',fast?'check':null)
  basic.disabled=fast
  basic.id='english'
  const box=group(el('span','eyebrow','Speech recognition'),
    row(entry('English commands','Fast, built in and offline. Speak or type to work.'),basic))
  const more=button(pack.ready?active?'Active':'Use':'Download',async()=>{
    more.disabled=true
    if(pack.ready)return changeSpeech('whisper')
    await call('model',pack.id)
    more.disabled=false
  },active?'link':'ghost',active?'check':pack.ready?null:'save')
  more.disabled=active||!!p
  more.id='use-whisper'
  box.append(row(entry('Whisper Base',pack.ready?'On this computer.':'Optional · '+gb(pack.bytes)+' from Hugging Face.'),more))
  if(active){
    const language=picker(pack.languages,prefs.language,'Speech language')
    language.id='language'
    language.onchange=()=>{
      if(mic||pendingMic)mute()
      call('save',{language:language.value})
    }
    box.append(language)
  }
  box.append(hint('Whisper turns short phrases into editable text. Pause, check the transcript, then send. Stop and a few display commands work directly.'))
  if(pack.ready){
    const both=prefs.speech==='enhanced'
    const enabled=button(both?'Active':'Use',()=>changeSpeech('enhanced'),both?'link':'ghost',both?'check':null)
    enabled.id='enhanced'
    enabled.disabled=both
    box.append(row(entry('Enhanced English','Whisper checks unclear shortcuts. Confirm suggested commands before use.'),enabled))
  }
  page.append(box)
  if(p?.id===pack.id)downloadStatus(pack)
}
function visionSettings(){
  if(!live)page.append(group(entry('Read a window','Choose a window and start live reading. English text recognition runs on this device.'),button('Window controls',()=>open('windows'),'ghost','screen')))
  const services=group(el('span','eyebrow','Optional local services'),
    hint('Use only with services you trust on this computer. Keep sensitive windows closed. Each connection ends with this view.'))
  for(const [id,title,detail] of [
    ['ollama','Image questions','Ask about a single window image using qwen3-vl:2b-instruct in Ollama on port 11434. Disable Ollama cloud features.'],
    ['minicpm','Live captions · experimental','MiniCPM on port 9060 needs the local-only Studio server. After you start the mic it receives one image and one second of audio at a time, even during silence. It may use temporary files.']
  ]){
    const chosen=visualMode===id
    const btn=button(chosen?'Turn off':live?'Enable for this view':'Check',async()=>{
      if(chosen){await call('endCaptions');senses();return}
      if(mic||pendingMic){showNotice('Turn off the microphone before changing services.');return}
      btn.disabled=true
      const wasLive=live
      const ok=await call(wasLive?'enableVisual':'checkVisual',id)
      btn.disabled=false
      if(!ok){showNotice('Service unavailable or unsupported. Check the local setup.');return}
      if(!wasLive){showNotice('Service found. Start live reading to enable it for one view.');return}
      if(!live)return
      visualMode=id
      canSee=false
      visualTools()
      open()
      render(status)
    },chosen?'link':'ghost')
    btn.dataset.service=id
    services.append(row(entry(title),spacer(),btn),hint(detail))
  }
  page.append(services)
}
function models(){
  page.replaceChildren()
  const {device:d,models:list,prefs,progress:p}=machine
  const selected=list.find(m=>m.id===(p?.id||modelChoice))||list.find(m=>m.recommended)
  const best=list.find(m=>m.recommended)
  const hardware=Math.floor(d.total/1073741824)+' GB RAM · '+gb(d.disk)+' free · '+({cpu:'CPU',metal:'Metal',vulkan:'Vulkan candidate'})[d.acceleration]
  page.append(entry(d.cpu,hardware))
  if(p){
    downloadStatus(p.id===machine.pack.id?machine.pack:selected)
  }else if(selected&&!selected.reason&&!selected.ready){
    const go=button((selected.corrupt?'Repair ':'Download ')+gb(selected.bytes),()=>{
      go.disabled=true
      call('model',selected.id).finally(()=>{go.disabled=false})
    },'primary','save')
    go.id='download'
    page.append(group(
      el('span','eyebrow',best===selected?'Best fit for this computer':'Your choice'),
      row(entry(selected.tier,selected.name),go),
      hint('One download from Hugging Face · '+selected.license+'. Runs offline. We check the file before activating it.')))
  }else{
    page.append(hint(best?'Choose a writing model or keep using built-in commands.':'No model fits right now. Voice commands, practice and file export still work.'))
  }
  const box=group()
  for(const m of list){
    const active=m.id===prefs.model
    const info=entry(m.name,gb(m.bytes)+' · '+ (m.reason|| (m.corrupt?'Repair needed':m.ready?'On device':m.minRAM+' GB RAM or more')))
    if(m.recommended)info.querySelector('h3').append(el('span','tag','Best fit'))
    const b=button(m.reason?'Unavailable':active?'Active':m.ready?'Use':selected===m?'Selected':'Select',()=>{
      modelChoice=m.id
      if(m.ready)call('save',{model:m.id})
      else models()
    },active||selected===m?'link':'ghost',active?'check':null)
    b.disabled=active||!!p||!!m.reason||selected===m&&!m.ready
    b.dataset.model=m.id
    box.append(row(info,b))
  }
  page.append(box)
  if(prefs.model)page.append(row(entry('Built-in only','Unload the model and keep the file.'),button('Switch',()=>call('save',{model:''}),'ghost')))
  page.append(row(hint('We reserve 2 GiB of disk space. Hardware fit is an estimate.'),button('Voice & vision',()=>open('senses'),'ghost','voice')))
}


let listing=0
async function windows(){
  const round=++listing
  if(native){
    const end=button('Disconnect',()=>call('disconnect'),'ghost')
    page.append(group(row(entry('Linked',native),end),button('List controls',()=>submit('List controls'),'ghost','pointer')),
      group(entry('Live reading',live?'Reading English text in this window locally.':'Optional. Samples visible text in the selected window only. Avoid sensitive windows.'),
        button(live?'End live reading':'Start live reading',live?endVideo:startVideo,'primary','screen')),
      hint('The link ends when you stop, hide the panel, lock the screen or leave it idle for five minutes.'))
    if(initial.mac)page.append(button('Screen Recording settings',()=>call('recording'),'link'))
    return
  }
  $('extra').append(button('Refresh',()=>open('windows'),'link','refresh'))
  page.append(hint('Checking available windows…'))
  const data=await call('list')
  if(view!=='windows'||round!==listing||native)return
  page.replaceChildren()
  if(!data?.trusted){
    const box=group(entry('Window access is off',initial.mac?
      'Enable MAITYO Local under Privacy & Security → Accessibility. Return here and refresh.':'Open an ordinary, non-administrator window, then refresh.'))
    if(initial.mac)box.append(button('Open Accessibility settings',()=>call('access'),'primary'))
    page.append(box,button('Use the practice desk instead',()=>open('practice'),'ghost','pointer'))
    return
  }
  page.append(hint('Choose one window. MAITYO reads accessible controls and text, not the whole desktop. Every change needs approval.'))
  if(!data.windows.length)page.append(entry('No suitable windows','Open a document with no private fields, then refresh.'))
  for(const w of data.windows){
    const b=button('',async()=>{
      for(const n of page.querySelectorAll('button'))n.disabled=true
      await call('link',w.ref)
      if(view==='windows')for(const n of page.querySelectorAll('button'))n.disabled=false
    },'card action')
    b.append(icon('window'),entry(w.title),icon('right'))
    page.append(b)
  }
}
function studio(){
  const title=el('input')
  title.id='filetitle'; title.value=draft.title;title.maxLength=96;title.placeholder='Name your file'
  const body=el('textarea')
  body.id='filebody';body.rows=7;body.value=draft.body;body.maxLength=14000
  body.placeholder='Paste your notes here. Each line becomes an item in a tracker or a passage in your file.'
  const a=el('label','label','Title'),b=el('label','label','Source text')
  a.append(title);b.append(body)
  const save=button('Save file…',async()=>{
    save.disabled=true
    const saved=await call('export',{...draft})
    if(saved) showNotice('File saved on this computer.')
    update()
  },'primary','save')
  save.id='savefile'
  const handoff=button('Open in MAITYO…',()=>call('handoff',draft.title+'\n\n'+draft.body),'link')
  const count=el('span','muted numbers')
  const info=hint('')
  const proposal=group()
  proposal.id='suggestion'
  proposal.hidden=true
  const ai=button('Draft locally',()=>generate(),'ghost','chip')
  ai.id='propose'
  const old=button('Restore notes',()=>{
    body.value=baseline
    baseline=null
    discard()
    update()
  },'link')
  old.hidden=true
  let generation=0,busy=false,baseline=null
  const discard=cancelDraft=()=>{
    generation++
    if(busy)call('cancelCompose')
    busy=false
    proposal.hidden=true
    proposal.replaceChildren()
    update()
  }
  async function generate(){
    if(!machine.prefs.model)return open('models')
    if(body.value.length>5500)return showNotice('Use a passage up to 5,500 characters for local drafting. You can save longer notes unchanged.')
    const current=++generation
    const input={...draft}
    busy=true
    update()
    const stage=entry('Drafting on this device…','The original notes are unchanged.')
    stage.querySelector('h3').id='proposalStage'
    proposal.replaceChildren(row(stage,spacer(),button('Stop',()=>discard(),'ghost','stop')))
    proposal.hidden=false
    const candidate=await call('compose',input)
    if(current!==generation||view!=='create')return
    busy=false
    if(!candidate?.text){
      discard()
      if(candidate?.failed)showNotice('No draft returned. Try shorter notes or check your local model.')
      return
    }
    const use=button('Use draft',()=>{
      baseline=body.value
      body.value=candidate.text
      discard()
      body.focus()
    },'primary','check')
    use.id='use-draft'
    proposal.replaceChildren(el('span','eyebrow','Local draft'),el('p','detail',candidate.text),
      hint(candidate.changes.length?'Check changed numbers: '+candidate.changes.join(', '):'Check names, dates and facts before saving.'),
      row(button('Keep notes',()=>discard(),'ghost'),spacer(),use))
    proposal.scrollIntoView({block:'nearest'})
    update()
  }
  function update(){
    draft.title=title.value
    draft.body=body.value
    const empty=!body.value.trim()
    save.textContent=''
    save.append(icon('save'),document.createTextNode(draft.format==='zip'?'Save ZIP…':'Save file…'))
    save.disabled=handoff.disabled=empty||!proposal.hidden
    ai.disabled=busy||empty||!proposal.hidden
    old.hidden=baseline===null||!proposal.hidden
    count.hidden=!old.hidden
    ai.title=machine.prefs.model?'Turn these notes into a local draft':'Choose an offline model for drafts'
    count.textContent=body.value.length.toLocaleString()+' / 14,000'
    info.textContent={docx:'An editable Word document.',pptx:'A cover and editable slides, split by paragraph length.',xlsx:'A tracker with one item per line and editable owner, due date and status columns.',pdf:'Print-ready pages with selectable text.',md:'A plain Markdown file.',zip:'One ZIP with Word, slides, Excel, PDF and Markdown. All five use the notes below.'}[draft.format]
  }
  title.oninput=()=>discard()
  body.oninput=()=>{baseline=null;discard()}
  const formats=choices({docx:'Word',pptx:'Slides',xlsx:'Excel',pdf:'PDF',md:'MD',zip:'All'},draft.format,f=>{draft.format=f;discard()})
  page.append(formats,info,group(a,b,row(count,old,spacer(),ai,save)),proposal,
    row(entry('Continue online','Copies your text only after confirmation.'),handoff))
  update()
  if(!title.value)title.focus()
}
function picker(values,value,label){
  const node=el('select')
  for(const [k,v] of Object.entries(values))node.add(new Option(v,k))
  node.setAttribute('aria-label',label)
  node.value=value
  return node
}
let editingRecipe=false
async function workflows(saved){
  editingRecipe=false
  const library=saved||await call('workflows')
  if(!library||view!=='workflows')return
  const {steps,outputs,starters,items,blocked}=library
  const edit=(r={name:'',steps:['tidy'],out:'draft'},isNew=false)=>{
    editingRecipe=true
    const name=el('input')
    name.id='recipe-name'
    name.value=isNew?'':r.name
    name.placeholder='e.g. Weekly update'
    name.setAttribute('aria-label','Workflow name')
    name.maxLength=40
    const recipe=[...r.steps]
    const list=el('div','steps')
    const destination=picker(outputs,r.out,'Result')
    const add=button('+ Add step',()=>{recipe.push('bullets');refreshSteps();list.lastChild.querySelector('select').focus()},'link')
    add.id='add-step'
    function refreshSteps(){
      list.replaceChildren()
      recipe.forEach((step,i)=>{
        const select=picker(steps,step,'Step '+(i+1))
        select.onchange=()=>{recipe[i]=select.value}
        const del=button('',()=>{recipe.splice(i,1);refreshSteps()},'link','close')
        del.setAttribute('aria-label','Remove step '+(i+1))
        del.disabled=recipe.length===1
        list.append(row(el('b','',String(i+1)),select,del))
      })
      add.disabled=recipe.length>=5
    }
    refreshSteps()
    const original=!isNew&&r.name||undefined
    const save=button('Save workflow',async()=>{
      save.disabled=true
      const updated=await call('editWorkflow',{original,value:{name:name.value,steps:recipe,out:destination.value}})
      save.disabled=false
      if(updated&&view==='workflows'&&save.isConnected){workflows(updated);showNotice('Saved on this device.')}
    },'primary','check')
    save.id='save-recipe'
    const remove=button('Delete',()=>{
      remove.textContent='Confirm delete'
      remove.onclick=async()=>{
        remove.disabled=true
        const updated=await call('editWorkflow',{original,remove:true})
        remove.disabled=false
        if(updated&&remove.isConnected)workflows(updated)
      }
    },'link')
    remove.hidden=!original
    $('extra').replaceChildren()
    page.replaceChildren(group(el('span','eyebrow',original?'Edit workflow':'New workflow'),name,
      entry('Start with selected text','Without a linked window, use the practice desk.'),
      list,add,el('span','eyebrow','Finish with'),destination,
      hint('Only the name and steps are saved. You review any edit or export.'),
      row(remove,spacer(),button('Cancel',()=>workflows(library),'ghost'),save)))
    name.focus()
  }
  const create=button('+ New',()=>edit(),'ghost')
  create.id='new-recipe'
  create.disabled=blocked||items.length>=24
  $('extra').replaceChildren(create)
  page.replaceChildren(hint(blocked?'Saved recipes could not be read. Starters still work.':'Select text in a linked window, or try the practice desk. Say “Run workflow Brief pack”.'))
  function section(title,recipes,preset){
    if(!recipes.length)return
    const box=group(el('span','eyebrow',title))
    for(const r of recipes){
      const run=button('Run',()=>{
        open(native?'home':'practice')
        submit('Run workflow '+r.name)
      },'ghost')
      run.setAttribute('aria-label','Run '+r.name)
      const setup=button(preset?'Customize':'Edit',()=>edit(r,preset),'link')
      setup.disabled=blocked||preset&&items.length>=24
      const description=r.steps.map(s=>steps[s].replace(' · model','')).concat(outputs[r.out]).join(' → ')
      const info=el('section','recipe-line')
      const needs=r.steps.some(s=>steps[s].includes(' · model'))&&!machine.prefs.model
      info.append(row(el('h3','',r.name),spacer(),setup,needs?button('Model',()=>open('models'),'ghost','chip'):run),hint(description))
      if(needs)info.querySelector('.ghost').title='Choose a writing model first'
      box.append(info)
    }
    box.classList.add('recipes')
    page.append(box)
  }
  section('Yours',items,false)
  section('Ready to try',starters,true)
  $('scroll').scrollTop=0
}
function help(){
  const mac=initial.mac
  page.append(group(entry('Talk or type','Use the microphone for offline English speech. Wait for “Listening” and pause between commands. If it mishears you, type the correction.'),
    entry('Point and guide','Try “List controls”, “Circle Bold”, then “Add a note: Start here”. Turn on live reading for visible English text.'),
    entry('Direct an edit','Try “Show the first paragraph”, “Shorten it”, then “No, the other one”. Review each change. Undo is available for verified whole-text edits.'),
    entry('Shortcuts','Say “Show numbers”, then “Click two” for review. Repeat a verified scroll with “More”. Say “Show workflows” to combine writing steps.'),
    entry('Revise a draft','Paste “Shorten this: …” or follow an answer with “Make it shorter”. Compare the original, then say “Make a PDF”.'),
    entry('Keep control','Apply once is never triggered by speech. Passwords, payments, sending, deletion and system commands stay manual.')),
    group(entry('Shortcuts',mac?'⌘ D toggles voice. Return submits. ⇧ Return inserts a line.':'Ctrl + D toggles voice. Enter submits. Shift + Enter inserts a line.'),
      entry('Stop & disconnect','Say “stop”, press Escape twice here or select Stop. A change already made will not be reversed.'),
      entry('Global shortcuts',[
        initial.hotkey?(mac?'⇧ ⌘ Space':'Ctrl + Shift + Space')+' toggles the orb.':'Use the tray to reopen.',
        initial.stopkey?(mac?'⇧ ⌘ .':'Ctrl + Shift + .')+' stops everything.':'The global Stop shortcut is unavailable.'
      ].join(' '))),
    entry('Privacy','No recording or chat history is saved by this app. Practice text and drafts stay in memory until you quit. Saved notes, model files and exports stay on disk.'),
    button(native?'Return to the window':'Try it in practice',()=>open(native?'home':'practice'),'primary','pointer'))
}

let speaking=false
function quiet(){
  if(speaking) speechSynthesis.cancel()
  speaking=false
}
function speak(text,requested=false){
  if(!text || !requested&&!machine.prefs.speak) return
  quiet()
  if(mic||pendingMic){
    if(requested)showNotice('Switch off the mic to listen without echo.')
    return
  }
  const voice=speechSynthesis.getVoices().find(v=>v.localService&&/^en[-_]/i.test(v.lang))
  if(!voice){
    if(requested)showNotice('Install an English system voice and try again.')
    return
  }
  const utterance=new SpeechSynthesisUtterance(text.slice(0,3500))
  utterance.voice=voice
  utterance.onend=utterance.onerror=()=>{speaking=false}
  speaking=true
  speechSynthesis.speak(utterance)
}
function render(next){
  status=next
  const {phase,message,detail,review,read}=status
  if(phase==='workflows'){
    status={phase:'idle'}
    response.replaceChildren()
    open('workflows')
    call('clearGuide')
    return
  }
  const passive=['idle','stopped'].includes(phase)
  if(!passive)setCompact(false)
  response.replaceChildren()
  $('home').hidden=view!=='home'||!passive
  if(passive){
    quiet()
    if(phase==='stopped'&&!document.body.classList.contains('orb')&&status!==lastStopped){
      lastStopped=status
      showNotice(message)
    }
    if(native&&view==='home')$('home').hidden=true
  }else{
    const box=group()
    if(view==='home')box.append(row(el('span','eyebrow',native?'Linked window':'On device'),spacer(),button('Close',()=>call('clearGuide'),'link','close')))
    const heading=el('h3','',message)
    if(status.flow)box.append(el('span','eyebrow',status.flow.name+' · '+status.flow.step+' / '+status.flow.total))
    if(phase==='thinking')heading.id='answerStage'
    box.append(heading)
    if(detail){
      box.append(el('p','detail',detail))
      if(read)speak(detail,true)
    }
    if(status.evidence){
      const receipt=el('details')
      receipt.append(el('summary','muted','Text used for this explanation'),el('p','detail',status.evidence))
      box.append(receipt)
    }
    if(phase==='thinking'){
      const stream=el('p','detail')
      stream.id='streamText'
      box.append(stream)
    }
    if(review){
      box.append(hint((native||'Practice desk')+' · '+review.label))
      if(review.after!==undefined){
        box.append(el('span','eyebrow','Before'),el('p','detail old',review.before||'Empty field'),
          el('span','eyebrow','After'),el('p','detail',review.after))
      }
      const apply=button('Apply once',()=>{apply.disabled=true;call('approve',review.token)},'primary','check')
      apply.id='approve'
      box.append(row(button('Cancel',()=>call('clearGuide'),'ghost'),spacer(),apply))
    }
    if(phase==='numbers'){
      const list=el('div','number-list')
      status.choices.forEach((label,index)=>{
        const n=index+1
        const b=button('',()=>submit('Point to number '+n),'number-item')
        b.append(el('b','',String(n)),el('span','',label))
        b.title=label
        list.append(b)
      })
      box.append(list)
    }else if(phase==='choose'){
      const options=el('div','buttons')
      status.choices.forEach((label,i)=>options.append(button((i+1)+'. '+label,()=>submit(String(i+1)))))
      box.append(options)
    }
    if(phase==='setupVision')box.append(button('Window vision',()=>{open('senses');sensesTab='vision';senses()},'ghost','screen'))
    if(phase==='help'||phase==='model'){
      box.append(row(button('Commands',()=>open('help'),'ghost','help'),spacer(),button('Models',()=>open('models'),'ghost','chip')))
    }
    if(phase==='point'&&status.pin&&!status.note){
      const actions=el('div','buttons')
      if(machine.prefs.model)actions.append(button('Explain this',()=>submit('Explain this')))
      if(status.canPress)actions.append(button('Review press',()=>submit('Press it')))
      if(detail&&!read){
        actions.append(button('Read aloud',()=>speak(detail,true),'link','voice'),
          button('Make a file',()=>{draft={title:message.slice(0,96),body:detail,format:'docx'};open('create')},'ghost','stack'))
      }
      if(actions.childElementCount)box.append(actions)
    }
    if(phase==='draft'||phase==='make'){
      if(status.prior){
        const prior=el('details')
        prior.append(el('summary','muted','Compare original'),el('p','detail',status.prior))
        box.append(prior)
      }
      const make=button('Make a file',()=>{
        draft={title:(status.title||'').slice(0,96),body:(status.body||detail).slice(0,14000),format:status.format||'docx'}
        open('create')
      },'primary','stack')
      if(phase==='make')box.append(el('p','detail',status.body))
      box.append(row(button('Read aloud',()=>speak(detail||status.body,true),'link','voice'),spacer(),make))
    }
    if(status.canUndo)box.append(row(spacer(),button('Undo edit',()=>submit('Undo'),'ghost','back')))
    if(!read&&!['thinking','acting'].includes(phase))speak(phase==='draft'?detail:message)
    response.append(box)
  }
  response.hidden=passive||!['home','practice'].includes(view)
  if(native&&view==='home'&&passive){
    response.replaceChildren(group(entry(native,'Say “What’s under my pointer?” over a control, or select text to work with.'),snippets(['Show numbers','List controls','Use my selection','Explain this window'])))
    response.hidden=false
  }
  paintPad()
  updateTools()
  refresh()
  if(!response.hidden)requestAnimationFrame(()=>response.scrollIntoView({block:'nearest'}))
}

let audioStream,context,input,audioEpoch=0
function inputChanged(){
  const typing=!!ask.value.trim()
  $('send').hidden=!typing
  $('mic').hidden=typing&&!pendingMic&&!mic
  ask.style.height='auto'
  ask.style.height=Math.min(100,ask.scrollHeight)+'px'
}
function micUI(){
  $('mic').title=mic||pendingMic?'End voice':'Start voice'
  $('mic').setAttribute('aria-label',$('mic').title)
  $('mic').classList.toggle('listening',mic||pendingMic)
  iconButton($('mic'),mic||pendingMic?'voice':'mic')
  $('words').hidden=!mic&&!pendingMic
  const contextLabel=machine.prefs.speech==='whisper'?'Listening · Whisper · '+machine.pack.languages[machine.prefs.language]:machine.prefs.speech==='enhanced'?'Listening · Enhanced English':'Listening in English…'
  $('words').textContent=captioning?(mic?'Live captions · Say “stop” to disconnect':'Starting local captions…'):mic?contextLabel:pendingMic?'Starting local voice…':''
  inputChanged()
  updateTools()
}
function endAudio(){
  captioning=false
  audioEpoch++
  mic=pendingMic=false
  input?.disconnect()
  input=null
  audioStream?.getTracks().forEach(t=>t.stop())
  audioStream=null
  context?.close().catch(()=>{})
  context=null
  volume(0)
  micUI()
  visualTools()
}
function mute(){endAudio();call('mute')}
async function beginAudio(){
  if(!pendingMic)return
  const token=audioEpoch
  try{
    const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,channelCount:1},video:false})
    if(token!==audioEpoch){stream.getTracks().forEach(t=>t.stop());return}
    audioStream=stream
    const ctx=context=new AudioContext({sampleRate:16000})
    await ctx.audioWorklet.addModule('./mic-worklet.js')
    if(token!==audioEpoch)return
    await ctx.resume()
    if(token!==audioEpoch)return
    const work=input=new AudioWorkletNode(ctx,'local-input')
    work.port.onmessage=({data})=>{
      if(token!==audioEpoch)return
      local.audio(data)
      let p=0
      for(const v of new Float32Array(data))p+=v*v
      volume(Math.sqrt(p/1600))
    }
    ctx.createMediaStreamSource(stream).connect(work)
    work.connect(ctx.destination)
    stream.getAudioTracks()[0].onended=mute
    pendingMic=false
    mic=true
    micUI()
  }catch(error){
    if(token!==audioEpoch)return
    console.warn('Voice capture did not start:',error.name)
    mute()
    showNotice('Microphone unavailable. Check access or type a command.')
  }
}
async function toggleMic(mode){
  if(mic||pendingMic)return mute()
  if(ask.value.trim()){
    showNotice('Send or clear what you typed before starting the microphone.')
    if(!composer.hidden)setFocus()
    return
  }
  captioning=mode==='captions'
  if(!['home','practice'].includes(view))open()
  quiet()
  pendingMic=true
  visualTools()
  micUI()
  const epoch=audioEpoch
  if(!await call('voice',captioning?'captions':null)&&epoch===audioEpoch)endAudio()
}

let captureEpoch=0,videoTimer,clip,session
function visualTools(){
  const box=$('visual-tools')
  box.replaceChildren()
  if(!live)return
  if(!captioning&&view!=='senses')box.append(button(visualMode?'Change':'Voice & vision',()=>open('senses'),'link','sliders'))
  if(!visualMode)return
  const once=visualMode==='ollama'
  const b=button(captioning?'End captions':!canSee?'Checking view…':once?'Describe image':'Start captions + mic',
    ()=>captioning?mute():once?submit('Describe this image'):toggleMic('captions'),'ghost')
  b.disabled=!captioning&&(!canSee||!once&&(mic||pendingMic))
  box.append(spacer(),b)
}
function closeCapture(){
  captureEpoch++
  session=null
  clearInterval(videoTimer)
  clip?.getTracks().forEach(t=>t.stop())
  live=false
  canSee=false
  visualMode=''
  $('caption').hidden=true
  $('caption').textContent=''
  clip=null
  $('stream').srcObject=null
  $('live').hidden=true
  updateTools()
}
function endVideo(){closeCapture();call('muteVision')}
async function startVideo(){
  const epoch=++captureEpoch
  if(!await call('grantVision')||epoch!==captureEpoch){
    if(epoch===captureEpoch)showNotice('Window not available. Check access and try again.')
    return
  }
  try{
    const stream=await navigator.mediaDevices.getDisplayMedia({video:true,audio:false})
    if(epoch!==captureEpoch){stream.getTracks().forEach(t=>t.stop());return}
    clip=stream
    stream.getVideoTracks()[0].onended=endVideo
    const video=$('stream')
    video.srcObject=stream
    await video.play()
    if(epoch!==captureEpoch)return
    live=true
    visualTools()
    $('live').hidden=false
    open()
    render(status)
    const canvas=el('canvas'),ctx=canvas.getContext('2d',{alpha:false})
    let sending=false
    const sample=()=>{
      if(sending||!video.videoWidth||!video.videoHeight||epoch!==captureEpoch)return
      const scale=Math.min(1,1440/video.videoWidth,960/video.videoHeight)
      const width=canvas.width=Math.round(video.videoWidth*scale)
      const height=canvas.height=Math.round(video.videoHeight*scale)
      ctx.drawImage(video,0,0,width,height)
      sending=true
      canvas.toBlob(async blob=>{
        try{
          const png=await blob?.arrayBuffer()
          if(png&&epoch===captureEpoch&&session)local.frame({png,width,height,session})
        }finally{sending=false}
      },'image/png')
    }
    sample()
    videoTimer=setInterval(sample,1100)
  }catch{
    if(epoch!==captureEpoch)return
    endVideo()
    showNotice('Live reading did not start. Check screen access or use accessible controls.')
  }
}


function mode(value){
  const orb=value==='orb'
  if(orb)showNotice('')
  document.body.classList.toggle('orb',orb)
  $('surface').hidden=orb
  $('collapsed').hidden=!orb
  $(orb?'restore':'hero').append($('sphere'))
  if(!orb){open();render(status)}
  refresh()
}
function back(){
  if(view==='workflows'&&editingRecipe)return workflows()
  if(view==='practice')call('clearGuide')
  open(view==='models'&&['settings','create','workflows'].includes(previous)||view==='senses'&&['settings','models','windows'].includes(previous)?previous:'home')
  if(native)render(status)
}
function stop(){
  quiet()
  endAudio()
  closeCapture()
  call('stop')
}
function setCompact(value){
  if(value===document.body.classList.contains('compact'))return
  document.body.classList.toggle('compact',value)
  const b=$('compact')
  iconButton(b,value?'expand':'compact')
  b.title=value?'Expand bar':'Compact bar'
  b.setAttribute('aria-label',b.title)
  b.setAttribute('aria-pressed',String(value))
  refresh()
}
function init(){
  const media=matchMedia('(prefers-color-scheme: light)')
  theme(localStorage.getItem('theme')||'dark')
  still(localStorage.getItem('still')==='yes')
  media.onchange=()=>theme(localStorage.getItem('theme'))
  for(const key of ['help','settings','practice','create','workflows'])$(key).onclick=()=>open(key)
  $('connect').onclick=$('scope').onclick=()=>open('windows')
  $('model').onclick=()=>open('models')
  $('back').onclick=back
  $('compact').onclick=()=>{
    if(live||['review','thinking','acting','composing'].includes(status.phase)){
      showNotice('Finish this step or stop live reading before switching views.')
      return
    }
    if(document.body.classList.contains('compact'))setCompact(false)
    else{
      if(view!=='home')open()
      if(!['idle','stopped'].includes(status.phase))call('clearGuide')
      setCompact(true)
    }
    setFocus()
  }
  $('minimize').onclick=()=>call('minimize')
  $('hide').onclick=()=>call('hide')
  $('stop').onclick=stop
  $('endVision').onclick=endVideo
  $('mic').onclick=toggleMic
  $('send').onclick=()=>submit()
  ask.onkeydown=e=>{
    if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){
      e.preventDefault();submit()
    }
  }
  ask.oninput=()=>{
    inputChanged()
    quiet()
    if(['review','thinking'].includes(status.phase))call('abortEdit')
    if(mic||pendingMic)mute()
  }
  document.addEventListener('keydown',e=>{
    if(e.repeat)return
    if(e.key==='Escape'){
      quiet()
      const now=Date.now()
      if(now-lastEscape<1000) stop()
      else if(status.phase==='composing')cancelDraft?.()
      else if(status.phase==='review'||status.phase==='thinking')call('abortEdit')
      else if(view!=='home')back()
      else if(!response.hidden)call('clearGuide')
      else showNotice('Press Escape again to stop and disconnect.')
      lastEscape=now
    }
    if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='d'&&!document.body.classList.contains('orb')){
      e.preventDefault();toggleMic()
    }
  })
  let grip
  const orb=$('restore')
  orb.onpointerdown=e=>{
    if(e.button!==0)return
    orb.setPointerCapture(e.pointerId)
    grip={x:e.screenX,y:e.screenY,moved:false}
  }
  orb.onpointermove=e=>{
    if(!grip||!orb.hasPointerCapture(e.pointerId))return
    const dx=e.screenX-grip.x,dy=e.screenY-grip.y
    if(!grip.moved&&Math.hypot(dx,dy)<4)return
    grip={x:e.screenX,y:e.screenY,moved:true}
    call('moveBy',[dx,dy])
  }
  orb.onclick=e=>{
    if(!grip?.moved||e.detail===0)call('toggle')
    grip=null
  }
  listen('state',s=>render(s))
  listen('applyStart',()=>{if($('approve')){$('approve').textContent='Checking…';$('approve').disabled=true}})
  listen('target',t=>{
    const hadWindow=native
    native=t.native?t.title:false
    if(hadWindow||native)open()
    render(status)
  })
  listen('machine',m=>{
    machine=m
    updateTools()
    if(view==='models')models()
    if(view==='senses')senses()
  })
  listen('progress',progress)
  listen('pad',p=>{pad=p;paintPad()})
  listen('mode',mode)
  listen('focus',()=>{if(!composer.hidden)setFocus()})
  listen('notice',showNotice)
  listen('vision',v=>{
    if(v.session)session=v.session
    if(!v.on){
      closeCapture()
      if(v.reason)showNotice(v.reason)
      if(view==='windows'&&native)open('windows')
    }else{
      $('seen').textContent=v.checked?v.count+' lines in view':'Looking for text…'
      if(!!v.picture!==canSee){canSee=!!v.picture;visualTools()}
    }
  })
  listen('caption',v=>{
    if(v.off){
      visualMode=''
      canSee=false
      visualTools()
      if(v.reason&&view==='senses'&&sensesTab==='vision')senses()
      if(v.reason)showNotice(v.reason)
    }
    $('caption').hidden=!v.text||!live
    $('caption').textContent=live?v.text||'':''
    $('caption').scrollTop=$('caption').scrollHeight
  })
  listen('listening',on=>on?beginAudio():endAudio())
  listen('transcript',t=>{
    if(mic)$('words').textContent=t.text
  })
  listen('writerStage',stage=>{
    const node=status.phase==='thinking'?$('answerStage'):status.phase==='composing'?$('proposalStage'):null
    if(!node)return
    const name=machine.models.find(m=>m.id===machine.prefs.model)?.name||'local model'
    node.textContent=stage==='check'?'Verifying '+name+'…':stage==='load'?'Loading '+name+'…':'Writing on this device…'
  })
  listen('chunk',t=>{
    const stream=$('streamText')
    if(stream){
      stream.textContent+=t
      stream.scrollTop=stream.scrollHeight
      stream.scrollIntoView({block:'nearest'})
    }
  })
  listen('voiceCommand',text=>{if(mic)submit(text)})
  listen('dictation',text=>{
    if(ask.value.trim()){
      showNotice('Kept your typed text. Voice input was discarded.')
      return
    }
    if(view!=='home'&&view!=='practice')open()
    ask.value=text
    inputChanged()
    setFocus()
    showNotice('Check the transcript. Press Enter when ready.')
  })
  new ResizeObserver(fit).observe($('surface'))
  window.addEventListener('resize',fit)
  document.addEventListener('visibilitychange',refresh)
}
let lastStopped
async function start(){
  initial=await call('ready')
  if(!initial)return
  machine=initial.machine
  pad=initial.pad
  status=initial.view
  init()
  mode(initial.collapsed?'orb':'open')
  if(machine.prefs.speak)speechSynthesis.getVoices()
  document.body.dataset.ready='true'
}
start()
