const {ipcRenderer,contextBridge}=require('electron')
const events=new Set(['state','pad','target','machine','vision','listening','transcript','chunk','writerStage','focus','notice','progress','mode','mark','applyStart','voiceCommand'])
const methods=new Set(['ready','send','compose','cancelCompose','approve','stop','minimize','resize','editPad','resetPad','toggle','relink','list','link','disconnect','voice','mute','grantVision','muteVision','model','cancelDownload','save','export','access','recording','handoff','abortEdit','hide','quit','clearGuide','moveBy'])
methods.add('workflows')
for(const method of ['checkVisual','enableVisual','endCaptions'])methods.add(method)
events.add('caption')
methods.add('editWorkflow')
events.add('dictation')
contextBridge.exposeInMainWorld('local',{
  ask:(name,arg)=>{if(methods.has(name))return ipcRenderer.invoke('local',name,arg)},
  frame:(data)=>ipcRenderer.send('picture',data),
  audio:(data)=>ipcRenderer.send('audio',data),
  listen:(name,listener)=>{if(events.has(name))ipcRenderer.on(name,(_,data)=>listener(data))}
})
