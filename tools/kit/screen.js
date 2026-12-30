(()=>{
  'use strict'
  const el=id=>document.getElementById(id)
  const {shots,samples,chapters,holds,hz,cc}=JSON.parse(el('telemetry').textContent)
  const film=el('film'),scrub=el('scrub'),list=el('list'),captions=el('cc')
  const max=samples.length-1,clamp=i=>Math.max(0,Math.min(max,i))
  const pad=n=>String(n).padStart(2,'0')
  const code=n=>[Math.floor(n/hz/60),Math.floor(n/hz)%60,n%hz].map(pad).join(':')
  const labels={focus:'Follow',boost:'Boost',coast:'Coast',grab:'Grip',fire:'Fire',absorb:'Use',inspect:'Inspect',rewind:'Reverse',fast:'Fast'}
  const names={winder:'Wheel',aster:'Aster',heart:'Heart',nursery:'Nursery',brood:'Brood'}
  const states={'-1':'Reversing',0:'Flowing',1:'Stopped',2:'Accelerated'}
  const text=(id,s)=>{const node=el(id);if(node.textContent!==s)node.textContent=s}
  const make=(tag,parent,content)=>{
    const node=document.createElement(tag)
    if(content)node.textContent=content
    parent.appendChild(node)
    return node
  }
  function value(id,n,unit){
    const node=el(id)
    if(!node.firstChild){node.appendChild(document.createTextNode(''));make('span',node)}
    if(node.firstChild.nodeValue!==n)node.firstChild.nodeValue=n
    if(node.lastChild.textContent!==unit)node.lastChild.textContent=unit
  }
  let i=-1,active=-1,pending=null,loop=0
  let track
  if(window.VTTCue&&film.addTextTrack){
    track=film.addTextTrack('captions','English • descriptive','en')
    for(const [a,b,line] of cc)track.addCue(new VTTCue(a,b,line))
    track.mode='hidden'
    const sync=()=>captions.setAttribute('aria-pressed',String(track.mode==='showing'))
    captions.onclick=()=>{track.mode=track.mode==='showing'?'hidden':'showing';sync()}
    film.textTracks.addEventListener('change',sync)
  }else captions.hidden=true

  const chapterButtons=[]
  const buttons=shots.map((shot,index)=>{
    const c=shot.chapter,first=index===0||shots[index-1].chapter!==c
    if(first){
      make('h4',list,(16+c)+'  /  '+chapters[c])
      const marker=make('button',el('chapters'))
      marker.setAttribute('aria-label','Chapter '+(16+c)+' · '+chapters[c])
      marker.title=chapters[c]
      make('small',marker,String(16+c))
      make('span',marker,['Aster','Ocean','Archive','Eater','Morning'][c])
      marker.onclick=()=>jump(index)
      chapterButtons.push(marker)
    }
    if(index>0){
      const mark=make('i',el('ticks'))
      mark.style.left=(100*shot.offset/samples.length)+'%'
      if(first)mark.className='start'
    }
    const b=make('button',list)
    make('small',b,pad(index+1))
    make('span',b,shot.name)
    make('small',b,code(shot.offset))
    b.onclick=()=>jump(index)
    return b
  })
  function showCut(index){
    active=index
    const s=shots[index],c=s.chapter
    text('chapter',(16+c)+'  /  '+chapters[c])
    text('ordinal',pad(index+1)+' / '+shots.length)
    text('title',s.name)
    text('note',s.note)
    el('visit').firstElementChild.textContent='Play chapter '+(16+c)
    el('visit').href='NULL-DIVINITY-The-Second-Hand.html?chapter='+(16+c)
    el('prev').disabled=index===0
    el('next').disabled=index===shots.length-1
    buttons.forEach((node,n)=>node.setAttribute('aria-current',String(n===index)))
    chapterButtons.forEach((node,n)=>node.setAttribute('aria-current',String(n===c)))
    const b=buttons[index],a=b.getBoundingClientRect(),box=list.getBoundingClientRect()
    if(index===0)list.scrollTop=0
    else if(!list.matches(':hover')&&!list.contains(document.activeElement)){
      if(a.bottom>box.bottom||a.top<box.top)list.scrollTop+=a.top-box.top-box.height*.33
    }
  }
  function show(frame){
    const n=clamp(frame)
    if(n===i)return
    i=n
    if(active<0||i<shots[active].offset||i>=shots[active].end)showCut(shots.findIndex(s=>s.end>i))
    const [world,mode,age,owner,speed,dial,seconds,mask,mortal]=samples[i]
    text('counter',code(i))
    scrub.value=String(i)
    scrub.setAttribute('aria-valuetext',code(i)+' · '+shots[active].name)
    el('paint').style.width=(100*i/max)+'%'
    value('world',world.toFixed(3),' s')
    text('mode',states[mode])
    text('dialName',names[dial]||dial||'Local clock')
    value('dial',seconds===null?'—':seconds.toFixed(3),seconds===null?'':' s')
    text('loan',owner?'Time lent':dial?'On board':mortal?'Released':'No loan')
    value('speed',speed.toFixed(1),' u/s')
    text('age',mortal?'Mortal':['Past','Present','Future'][age])
    text('keys',holds.filter((_,k)=>mask&(1<<k)).map(k=>labels[k]).join(' + ')||'—')
  }
  function start(){
    film.play().catch(e=>{if(e.name==='NotSupportedError')el('failure').hidden=false})
  }
  function jump(index){
    if(index<0||index>=shots.length)return
    seek(shots[index].offset)
  }
  function seek(frame){
    const n=clamp(frame)
    show(n)
    if(film.readyState===0||pending){
      pending={frame:n,resume:pending?pending.resume:!film.paused}
      return
    }
    // Aim a quarter-frame inside the interval, away from rounded time boundaries.
    film.currentTime=(n+.25)/hz
  }
  function step(increment){
    film.pause()
    if(pending)pending.resume=false
    seek(i+increment)
  }
  function playback(){if(film.paused){if(film.ended)seek(0);start()}else film.pause()}
  const frameFromClock=()=>Math.floor(film.currentTime*hz+.00001)
  const hasFrames=typeof film.requestVideoFrameCallback==='function'
  function refresh(){
    if(!film.seeking&&!pending&&film.readyState>0)show(film.ended?max:frameFromClock())
  }
  function tick(_,meta){
    if(film.paused||film.ended){loop=0;return}
    if(!film.seeking&&!pending&&film.readyState>1){
      show(meta?Math.round(meta.mediaTime*hz):frameFromClock())
    }
    loop=hasFrames?film.requestVideoFrameCallback(tick):requestAnimationFrame(tick)
  }
  function state(){
    const paused=film.paused||film.ended
    el('toggle').setAttribute('aria-label',paused?'Play':'Pause')
    el('playIcon').setAttribute('d',paused?'M6 4v16l14-8Z':'M5 4v16h4V4Zm10 0v16h4V4Z')
    if(!paused&&!loop)tick()
    if(paused){
      if(loop){
        if(hasFrames)film.cancelVideoFrameCallback(loop)
        else cancelAnimationFrame(loop)
      }
      loop=0
      refresh()
    }
  }
  el('prev').onclick=()=>jump(active-1)
  el('next').onclick=()=>jump(active+1)
  el('toggle').onclick=playback
  el('back').onclick=()=>step(-1)
  el('forward').onclick=()=>step(1)
  scrub.oninput=()=>seek(+scrub.value)
  el('copy').onchange=()=>{
    pending={frame:i,resume:pending?pending.resume:!film.paused}
    const wasOn=captions.getAttribute('aria-pressed')==='true'
    film.pause()
    film.src=el('copy').value
    film.load()
    if(wasOn&&track)track.mode='showing'
  }
  film.addEventListener('loadedmetadata',()=>{
    el('failure').hidden=true
    if(!pending)return
    const p=pending
    pending=null
    seek(p.frame)
    if(p.resume)start()
  })
  film.addEventListener('error',()=>{el('failure').hidden=false})
  film.addEventListener('seeked',refresh)
  film.addEventListener('play',state)
  film.addEventListener('pause',state)
  film.addEventListener('ended',state)
  document.addEventListener('keydown',event=>{
    if(event.metaKey||event.ctrlKey||event.altKey||event.defaultPrevented)return
    const k=event.key.toLowerCase()
    if(event.target.matches('input,select,video')&&k.startsWith('arrow'))return
    if(k==='arrowright')step(1)
    else if(k==='arrowleft')step(-1)
    else if(k==='[')jump(active-1)
    else if(k===']')jump(active+1)
    else if(k==='k')playback()
    else if(k==='c'&&track)captions.click()
    else return
    event.preventDefault()
  })
  show(0)
  if(film.error)el('failure').hidden=false
})()
