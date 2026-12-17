window.local.listen('mark', data=>{
  const tag=document.querySelector('span'),area=document.querySelector('div')
  for(const el of document.querySelectorAll('em')) el.remove()
  area.style.display=tag.style.display=data.badges?'none':''
  if(data.badges){
    for(const p of data.badges){
      const el=document.createElement('em')
      el.textContent=p.number
      el.style.left=p.x+'px'
      el.style.top=p.y+'px'
      document.body.append(el)
    }
    return
  }
  tag.textContent=data.note||'Here'
  tag.style.top=data.tagTop+'px'
  tag.style.left=data.tagLeft+'px'
  for(const [key,n] of Object.entries(data.style))area.style[key]=n+'px'
  area.className=data.shape||'pointer'
  area.style.setProperty('--side',data.tagTop<data.style.top?'-1':'1')
})
