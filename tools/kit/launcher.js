(()=>{
  const find=id=>document.getElementById(id)
  const gallery=find('gallery'),film=find('film'),video=find('reveal')
  const stills=JSON.parse(find('stills').textContent)
  const scenes=[...document.querySelectorAll('[data-seek]')]
  const captions=JSON.parse(find('captions').textContent)
  const cc=find('cc')
  // WebKit and Chromium apply different origin rules to file-based tracks.
  // Feed the original WebVTT entries into a native text track in memory.
  let track
  if(window.VTTCue&&video.addTextTrack){
    track=video.addTextTrack('captions','English • descriptive','en')
    for(const [from,to,text] of captions)track.addCue(new VTTCue(from,to,text))
    track.mode='hidden'
    const state=()=>cc.setAttribute('aria-pressed',String(track.mode==='showing'))
    cc.onclick=()=>{track.mode=track.mode==='showing'?'hidden':'showing';state()}
    video.textTracks.addEventListener('change',state)
  }else cc.hidden=true
  let index=0,opener=null
  function show(box){
    opener=document.activeElement
    if(!box.open)box.showModal()
    box.scrollTop=0
  }
  for(const box of [gallery,film]){
    box.querySelector('[data-close]').onclick=()=>box.close()
    box.addEventListener('click',e=>{
      if(e.target!==box)return
      const {left,right,top,bottom}=box.getBoundingClientRect()
      if(e.clientX<left||e.clientX>right||e.clientY<top||e.clientY>bottom)box.close()
    })
    box.addEventListener('close',()=>{
      if(box===film)video.pause()
      if(opener?.isConnected)opener.focus({preventScroll:true})
    })
  }
  function picture(i){
    index=(i+stills.length)%stills.length
    const shot=stills[index]
    find('picture').src=find('original').href='Stills/'+shot.file
    find('picture').alt=shot.description
    find('caption').textContent=shot.description
    find('shotTitle').textContent=shot.caption
    find('position').textContent=String(index+1).padStart(2,'0')+' / '+stills.length+'   ·   Chapter '+shot.chapter
    find('stillLink').href='NULL-DIVINITY-The-Second-Hand.html?chapter='+shot.chapter
    find('stillLink').textContent='Preview '+shot.chapter+' ↗'
  }
  find('next').onclick=()=>picture(index+1)
  find('previous').onclick=()=>picture(index-1)
  for(const b of document.querySelectorAll('[data-view]')){
    b.addEventListener('click',()=>{picture(+b.dataset.view);show(gallery)})
  }
  gallery.addEventListener('keydown',e=>{
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault()
      picture(index+(e.key==='ArrowLeft'?-1:1))
    }
  })
  let touch
  find('picture').addEventListener('touchstart',e=>touch=e.touches.length===1?e.touches[0]:null,{passive:true})
  find('picture').addEventListener('touchend',e=>{
    if(!touch||e.touches.length)return
    const dx=e.changedTouches[0].clientX-touch.clientX
    const dy=e.changedTouches[0].clientY-touch.clientY
    touch=null
    if(Math.abs(dx)>42&&Math.abs(dx)>Math.abs(dy)*1.6)picture(index+(dx<0?1:-1))
  },{passive:true})
  const select=time=>{
    for(let i=0;i<scenes.length;i++){
      scenes[i].setAttribute('aria-current',String(time>=+scenes[i].dataset.seek&&
        (!scenes[i+1]||time<+scenes[i+1].dataset.seek)))
    }
  }
  let pending=null
  const play=()=>{
    const request=video.play()
    if(request)request.catch(error=>{
      if(error.name==='NotSupportedError')find('videoError').hidden=false
    })
  }
  const seek=time=>{
    select(time)
    if(video.readyState>=1)video.currentTime=time
    else pending=time
    play()
  }
  video.addEventListener('loadedmetadata',()=>{
    if(pending!==null){video.currentTime=pending;pending=null}
  })
  video.addEventListener('timeupdate',()=>select(video.currentTime))
  video.addEventListener('error',()=>find('videoError').hidden=false)
  for(const b of scenes)b.onclick=()=>seek(+b.dataset.seek)
  for(const b of document.querySelectorAll('[data-watch]')){
    b.onclick=e=>{
      e.preventDefault()
      show(film)
      if(video.ended)video.currentTime=0
      play()
    }
  }
  select(0)
})()
