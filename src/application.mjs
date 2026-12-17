import {app,BrowserWindow,Menu,Tray,ipcMain,protocol,screen,session,globalShortcut,shell,dialog,systemPreferences,
  nativeImage,clipboard,powerMonitor} from 'electron'
import {join,extname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {readFile} from 'node:fs/promises'
import {canStartCapture,saveReviewedFile,sessionGuard} from './session-guard.mjs'
import {Pilot} from './pilot.mjs'
import {Machine} from './machine.mjs'
import {Workflows} from './workflows.mjs'
import {VisualSession} from './visual-session.mjs'
import {checkService} from './eyes.mjs'
import {Desktop} from './desktop.mjs'
import {isStop,parse} from './intent.mjs'
import {plan,render,filename} from './office.mjs'
import {placement,badgeLayout} from './overlay.mjs'

const base=fileURLToPath(new URL('.',import.meta.url))
const home='app://local/index.html'
const mac=process.platform==='darwin'
const frameOpts={sandbox:true,contextIsolation:true,nodeIntegration:false,preload:join(base,'preload.cjs'),
  webSecurity:true,webviewTag:false,backgroundThrottling:false,spellcheck:false,devTools:!app.isPackaged}
const safe=(w)=>w&&!w.isDestroyed()
function lockdown(w){
  w.webContents.setWindowOpenHandler(()=>({action:'deny'}))
  w.webContents.on('will-navigate',e=>e.preventDefault())
  w.webContents.on('will-attach-webview',e=>e.preventDefault())
  w.setContentProtection(true)
}
export async function printPDF(html){
  const w=new BrowserWindow({show:false,webPreferences:{nodeIntegration:false,contextIsolation:true,
    sandbox:true,javascript:false,partition:'private-print'}})
  lockdown(w)
  try{
    const policy='<meta http-equiv="Content-Security-Policy" content="default-src \'none\';style-src \'unsafe-inline\'">'
    await w.loadURL('data:text/html;charset=UTF-8,'+encodeURIComponent(html.replace('<!doctype html>','<!doctype html>'+policy)))
    return await w.webContents.printToPDF({printBackground:true,preferCSSPageSize:true,pageSize:'A4'})
  }finally{w.destroy()}
}
export function prepare(){
  app.setName('MAITYO Local')
  app.commandLine.appendSwitch('disable-background-networking')
  app.commandLine.appendSwitch('disable-component-update')
  protocol.registerSchemesAsPrivileged([{scheme:'app',privileges:{secure:true,standard:true,supportFetchAPI:true,corsEnabled:true}}])
}

async function serve(req){
  const u=new URL(req.url)
  const file=u.pathname.slice(1)
  const types={'.png':'image/png','.svg':'image/svg+xml','.html':'text/html','.css':'text/css','.js':'text/javascript'}
  if(u.host!=='local'||!/^[a-z0-9.-]+$/.test(file)||!types[extname(file)])return new Response(null,{status:404})
  const csp="default-src 'none'; frame-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; media-src 'self' blob:; worker-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'"
  try{return new Response(await readFile(join(base,'ui',file)),{headers:{
    'Content-Type':types[extname(file)],'Content-Security-Policy':csp,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})}
  catch{return new Response(null,{status:404})}
}

export async function launch({qa=false}={}){
  await app.whenReady()
  if(app.isPackaged)qa=false
  protocol.handle('app',serve)
  const assets=app.isPackaged?process.resourcesPath:qa?.resources||join(base,'..','.cache')
  const helper=join(assets,'native',mac?'mac':'win',mac?'LocalWindow':'LocalWindow.exe')
  const icon=nativeImage.createFromPath(join(base,'ui','icon.png'))
  const screenArea=screen.getPrimaryDisplay().workArea
  const panel=new BrowserWindow({width:496,height:386,x:screenArea.x+Math.round((screenArea.width-496)/2),
    y:screenArea.y+18,show:false,frame:false,transparent:true,backgroundColor:'#00000000',icon,
    hasShadow:false,resizable:false,maximizable:false,minimizable:false,alwaysOnTop:true,fullscreenable:false,
    title:'MAITYO Local',webPreferences:frameOpts})
  lockdown(panel)
  panel.setAlwaysOnTop(true,'floating')
  panel.setVisibleOnAllWorkspaces(true,{visibleOnFullScreen:true})
  const overlay=new BrowserWindow({show:false,frame:false,transparent:true,backgroundColor:'#00000000',resizable:false,
    skipTaskbar:true,focusable:false,alwaysOnTop:true,hasShadow:false,webPreferences:frameOpts})
  lockdown(overlay)
  overlay.setIgnoreMouseEvents(true,{forward:true})
  overlay.setVisibleOnAllWorkspaces(true,{visibleOnFullScreen:true})
  overlay.setAlwaysOnTop(true,'floating')
  await overlay.loadURL('app://local/mark.html')
  const emit=(event,data)=>{if(safe(panel))panel.webContents.send(event,data)}
  const info=message=>emit('notice',message)
  let timer, grant=0, collapsed=false, hidden=false, active=true
  const marker=(rect,view)=>{
    clearTimeout(timer)
    if(!safe(overlay))return
    if(!rect)return overlay.hide()
    const display=screen.getDisplayNearestPoint({x:Math.round(rect.x+rect.width/2),y:Math.round(rect.y+rect.height/2)})
    const layout=view.badges?badgeLayout(view.badges):placement(rect,display.workArea,view.note||'Here')
    if(!layout)return overlay.hide()
    overlay.setBounds(layout.bounds)
    overlay.webContents.send('mark',{...layout,shape:view.shape,note:view.note})
    overlay.showInactive()
    panel.moveTop()
    timer=setTimeout(()=>safe(overlay)&&overlay.hide(),view.badges?20000:view.note?15000:6500)
  }
  const machine=new Machine(assets,emit,qa)
  await machine.load()
  const workflows=new Workflows(machine.data)
  await workflows.load()
  const padData=()=>({lines:pilot.pad.lines,headline:pilot.pad.headline,blue:pilot.pad.blue})
  const pilot=new Pilot({
    workflows,
    look:(...args)=>visual.look(...args),
    update:view=>{
      desktop.pin(view)
      emit('pad',padData())
      emit('state',view)
    },
    write:(...args)=>machine.write(...args),
    stopWork:()=>marker()
  })
  function stop(reason){
    grant=0
    pilot.stop(reason)
    desktop.end()
    machine.mute()
    machine.endWriter()
    pilot.target=pilot.pad
    emit('target',{native:false})
  }
  const desktop=new Desktop({file:helper,pilot,emit,frame:()=>panel.getBounds(),mark:marker,stop})
  let captionMic=false,voiceRequest=0
  const visual=new VisualSession({desktop,emit,onEnd:()=>{
    voiceRequest++
    if(captionMic){captionMic=false;grant=0;machine.mute()}
    if(pilot.view.looking){pilot.invalidate();pilot.report('idle','Image question stopped.')}
  }})
  const mainFrame=e=>safe(panel)&&e.sender===panel.webContents && e.senderFrame===panel.webContents.mainFrame && e.senderFrame.url===home
  const panelReady=()=>active&&safe(panel)&&!hidden&&!collapsed&&panel.isVisible()&&panel.webContents.getURL()===home
  const common=session.defaultSession
  function hasGrant(c,kind){
    if(!panelReady()||c!==panel.webContents)return false
    if(kind==='media')return !qa&&!!machine.ear&&grant>0&&Date.now()<=grant
    if(kind==='display-capture')return canStartCapture(desktop.ticket,desktop)
    return false
  }
  common.setPermissionCheckHandler(hasGrant)
  common.setPermissionRequestHandler((c,kind,answer,d)=>{
    const allowed=hasGrant(c,kind)&&d.mediaTypes?.length===1&&
      d.mediaTypes[0]===(kind==='display-capture'?'video':'audio')
    answer(!!allowed)
  })
  common.setDisplayMediaRequestHandler(async (req,answer)=>{
    if(!panelReady()||req.frame!==panel.webContents.mainFrame||!req.videoRequested||req.audioRequested||!req.userGesture) return answer({})
    try{
      const source=await desktop.beginCapture()
      answer(source?{video:source}:{})
    }catch{answer({})}
  },{useSystemPicker:false})
  common.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*','ws://*/*','wss://*/*']},(_,reply)=>reply({cancel:true}))

  let lastHeight=386
  function size(h){
    if(!safe(panel))return
    const old=panel.getBounds()
    const work=screen.getDisplayMatching(old).workArea
    const width=collapsed?84:Math.min(work.width,496)
    const height=collapsed?84:Math.max(170,Math.min(work.height-16,Math.round(Number(h)||386)))
    if(!collapsed)lastHeight=height
    const x=Math.min(Math.max(work.x,Math.round(old.x+(old.width-width)/2)),work.x+work.width-width)
    const y=Math.min(Math.max(work.y,old.y),work.y+work.height-height)
    panel.setBounds({x,y,width,height})
  }
  function reveal(){
    hidden=collapsed=false
    emit('mode','open')
    size(lastHeight)
    if(qa)panel.showInactive()
    else{panel.show();panel.focus()}
    emit('focus')
  }
  function minimize(){
    stop()
    collapsed=true
    emit('mode','orb')
    size()
  }
  function hide(){
    stop()
    hidden=true
    panel.hide()
  }
  function toggle(){ if(hidden||collapsed||!panel.isVisible())reveal();else minimize() }
  function speed(){return {deliberate:1100,balanced:425,fast:80}[machine.prefs.speed]}
  function command(text){
    if(!text||typeof text!=='string')return
    if(isStop(text))return stop()
    desktop.touch()
    return pilot.run(text)
  }
  function onVoice({text,final,review}){
    if(isStop(text))return stop()
    if(captionMic||pilot.view.phase==='acting')return
    if(final&&(review||machine.prefs.speech==='whisper'&&!['numbers','workflows','inspect'].includes(parse(text).verb))){
      pilot.invalidate()
      pilot.report('idle','Review what you said.')
      machine.mute()
      emit('dictation',text)
      return
    }
    if(!final&&text.length>3 && ['review','thinking'].includes(pilot.view.phase)){
      pilot.invalidate()
      pilot.report('idle','Listening for your correction…')
    }
    emit('transcript',{text,final})
    if(final)emit('voiceCommand',text)
  }

  async function action(name,arg){
    if(name==='ready')return {machine:machine.state(),pad:padData(),view:pilot.view,mac,hotkey,stopkey,collapsed}
    if(name==='quit')return app.quit()
    if(name==='toggle')return toggle()
    if(name==='minimize')return minimize()
    if(name==='hide')return hide()
    if(name==='stop')return stop()
    if(name==='resize')return size(arg)
    if(name==='moveBy' && Array.isArray(arg) && arg.every(Number.isFinite)){
      const [x,y]=panel.getPosition()
      panel.setPosition(Math.round(x+arg[0]),Math.round(y+arg[1]))
      return
    }
    if(collapsed||hidden)return
    switch(name){
      case 'workflows':return workflows.list()
      case 'editWorkflow':return workflows.edit(arg)
      case 'send':return command(arg)
      case 'compose':return pilot.compose(arg)
      case 'cancelCompose':
        if(pilot.view.phase==='composing'){pilot.invalidate();pilot.report('idle','Draft cancelled.')}
        return
      case 'clearGuide':return command('clear')
      case 'abortEdit':
        if(['review','thinking'].includes(pilot.view.phase)){
          pilot.invalidate();pilot.report('idle','Ready for your correction.')
        }
        return
      case 'approve':{
        if(typeof arg!=='string'||pilot.pending?.token!==arg)return false
        desktop.touch()
        emit('applyStart',speed())
        await new Promise(r=>setTimeout(r,speed()))
        return pilot.approve(arg)
      }
      case 'editPad':
        if(!desktop.key){
          pilot.pad.edit(arg.id,arg.value)
          pilot.changed()
          emit('pad',padData())
        }
        return
      case 'resetPad':
        if(desktop.key)return
        pilot.pad.reset()
        pilot.attach()
        return
      case 'list':return desktop.list()
      case 'link':{
        if(typeof arg!=='string'||!arg||desktop.key)return
        await desktop.link(arg)
        return
      }
      case 'disconnect':stop();pilot.attach();return
      case 'grantVision':return desktop.allowCapture()
      case 'muteVision':return desktop.stopCapture()
      case 'checkVisual':return checkService(arg,new AbortController().signal).catch(()=>false)
      case 'endCaptions':visual.clear();return true
      case 'enableVisual':return visual.arm(arg).catch(()=>false)
      case 'access':
      case 'recording':
        if(mac&&!qa)await shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_'+(name==='access'?'Accessibility':'ScreenCapture'))
        return
      case 'voice':{
        if(visual.live||machine.ear)return
        const request=++voiceRequest
        const captions=arg==='captions'
        if(captions&&(!desktop.streaming||visual.provider!=='minicpm'))return
        const epoch=pilot.epoch
        if(!qa && mac && !await systemPreferences.askForMediaAccess('microphone'))throw Error('Microphone access is off. You can still type.')
        if(request!==voiceRequest||epoch!==pilot.epoch||!safe(panel)||hidden||collapsed)return
        if(captions){
          if(!await visual.begin())return
          if(request!==voiceRequest||epoch!==pilot.epoch||!safe(panel)||hidden||collapsed){visual.clear();return}
          captionMic=true
          desktop.touch()
        }
        grant=Date.now()+20000
        const finishVoice=()=>{
          grant=0
          if(captions)visual.clear()
        }
        try{
          machine.listen(onVoice,()=>{
            finishVoice()
            info('Voice could not start. Check the speech pack or use typing.')
          },captions,finishVoice)
        }catch(error){finishVoice();throw error}
        return true
      }
      case 'mute':voiceRequest++;grant=0;if(visual.live)visual.clear();machine.mute();return
      case 'save':
        if((arg.language!==undefined||arg.speech!==undefined)&&visual.live)visual.clear()
        await machine.save(arg)
        return true
      case 'model':{
        try{
          await machine.download(arg)
          info(arg===machine.pack.id?'Whisper is ready. Review speech before sending.':'Model verified and ready on this device.')
        }catch(e){
          info(e?.name==='AbortError'?'Download cancelled.':'Could not verify or install this model. Check storage and connection.')
        }
        return
      }
      case 'cancelDownload':machine.downloadJob?.abort();return
      case 'export':{
        const current=sessionGuard(desktop,pilot,panelReady)
        const p=plan(arg)
        const file=filename(p)
        const target=await dialog.showSaveDialog(panel,{title:'Save a local file',defaultPath:file,
          filters:[{name:p.format.toUpperCase(),extensions:[p.format]}]})
        return await saveReviewedFile(target,p.format,()=>render(p,printPDF),current)
      }
      case 'handoff':{
        if(typeof arg!=='string'||!arg.trim()||arg.length>14500)return
        const current=sessionGuard(desktop,pilot,panelReady)
        const r=await dialog.showMessageBox(panel,{type:'question',buttons:['Cancel','Copy and open MAITYO'],defaultId:0,cancelId:0,
          message:'Move this draft to MAITYO?',detail:'Copies the displayed text to your clipboard and opens maityo.com. Paste it yourself in the workspace you choose. Nothing is uploaded automatically. Your clipboard may sync across your devices.'})
        if(r.response===1&&current()&&!qa){
          stop();clipboard.writeText(arg)
          await shell.openExternal('https://maityo.com/')
        }
        return
      }
    }
  }

  ipcMain.on('audio',(event,data)=>{
    if(!mainFrame(event)||!machine.ear)return
    machine.audio(data)
    if(captionMic)visual.live?.audio(data)
  })
  ipcMain.on('picture',(event,data)=>{if(mainFrame(event))desktop.scan(data).catch(()=>desktop.stopCapture())})
  ipcMain.handle('local',async(e,name,arg)=>{
    if(!mainFrame(e))return
    try{return {ok:true,value:await action(name,arg)}}
    catch(error){
      if(name==='editWorkflow')return {ok:false,reason:'Use a unique name with letters, spaces or numbers. Limit: 24 workflows.'}
      if(name==='export'&&/^Use (?:160 paragraphs|at most 60 slides)/.test(error?.message))return {ok:false,reason:error.message}
      const friendly={list:'Could not read the window list. Check permissions.',link:'Window unavailable. Choose a window without protected fields.',voice:'Microphone unavailable. You can type instead.',export:'File not saved. Check its name, available storage and chosen format.',save:'Could not save your preferences.'}
      return {ok:false,reason:friendly[name]||'This request could not finish. Please try again.'}
    }
  })
  const hotkey=!qa&&globalShortcut.register('CommandOrControl+Shift+Space',toggle)
  const stopkey=!qa&&globalShortcut.register('CommandOrControl+Shift+.',()=>stop())
  const tray=qa?null:new Tray(icon.resize({width:18,height:18}))
  tray?.setToolTip('MAITYO Local')
  tray?.setContextMenu(Menu.buildFromTemplate([
    {label:'Show MAITYO Local',click:reveal},
    {label:'Stop and disconnect',click:()=>stop()},
    {label:'Hide',click:hide},
    {type:'separator'},{label:'Quit MAITYO Local',role:'quit'}
  ]))
  if(!mac)tray?.on('click',reveal)
  Menu.setApplicationMenu(mac?Menu.buildFromTemplate([{label:'MAITYO Local',submenu:[{role:'quit'}]},{role:'editMenu'}]):null)
  panel.setMenuBarVisibility(false)
  panel.on('close',e=>{if(active&&!qa){e.preventDefault();hide()}})
  panel.webContents.on('render-process-gone',()=>{stop();app.quit()})
  panel.on('unresponsive',()=>stop())
  powerMonitor.on('suspend',()=>stop())
  powerMonitor.on('lock-screen',()=>stop())
  app.on('activate',reveal)
  app.on('second-instance',reveal)

  app.once('before-quit',()=>{
    active=false
    stop()
    machine.close()
    globalShortcut.unregisterAll()
    tray?.destroy()
  })
  await panel.loadURL(home)
  reveal()
  return {panel,overlay,machine,desktop,pilot,command,stop,...(qa?{visual}:{})}
}
