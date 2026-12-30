(()=>{
  'use strict'
  const $=id=>document.getElementById(id)
  const {hz,films,chapters}=JSON.parse($('data').textContent)
  const names={reveal:'Penumbra',cuts:'All chapters',alcyone:'Alcyone'}
  const dials={aster:'Aster',winder:'Escapement',nursery:'Nursery',brood:'Brood',alcyone:'Alcyone'}
  const states={'-1':'Reversing',0:'Flowing',1:'Stopped',2:'Accelerated'}
  const held=['Follow','Boost','Coast','Grip','Fire','Use','Inspect','Reverse','Accelerate']
  const player='NULL-DIVINITY-Penumbra.html'
  const tabs=Array.from($('films').children),matches=Array.from($('matches').children)
  const pad=n=>String(n).padStart(2,'0')
  const code=frame=>[Math.floor(frame/hz/60),Math.floor(frame/hz)%60,frame%hz].map(pad).join(':')
  const time=frame=>code(frame).slice(0,5)
  const text=(id,value)=>{if($(id).textContent!==value)$(id).textContent=value}
  const node=(tag,parent,label)=>{
    const el=document.createElement(tag)
    if(label!==undefined)el.textContent=label
    parent.append(el)
    return el
  }
  const stamp=ms=>[Math.floor(ms/3600000),Math.floor(ms/60000)%60,Math.floor(ms/1000)%60].map(pad).join(':')+
    '.'+String(ms%1000).padStart(3,'0')
  const vtt=lines=>'WEBVTT\n\n'+lines.map(([a,b,line])=>stamp(a)+' --> '+stamp(b)+'\n'+line+'\n').join('\n')
  function download(id,lines,suffix){
    $(id).href='data:text/vtt;charset=utf-8,'+encodeURIComponent(vtt(lines))
    $(id).download=source.file.replace(/\.mp4$/,'.'+suffix+'.vtt')
  }
  let active,data,source,film,frame=-1,current=-1,line=-1,track,captionsOn=false,pending=null
  let selections=[],transcript=[],paired=[],quality=0
  const clamp=n=>Math.max(0,Math.min(data.samples.length-1,n))
  const fromTime=()=>clamp(Math.floor(film.currentTime*hz+.00001))
  const rowFrame=(row,f)=>row.offset+f-row.start
  function jump(index){
    if(data.rows[index])seek(data.rows[index].offset)
  }
  function transcriptLines(){
    const container=$('lines')
    container.replaceChildren()
    transcript=data.captions.map(([a,,caption])=>{
      const b=node('button',container)
      node('small',b,time(Math.floor(a*hz/1000)))
      node('span',b,caption.replace(/\n/g,' '))
      b.onclick=()=>{
        film.pause()
        seek(Math.round(a*hz/1000))
        $('viewer').scrollIntoView({block:'start'})
        $('toggle').focus({preventScroll:true})
      }
      return b
    })
    line=-1
    download('captions',data.captions,'en')
    const boundaries=data.chapters.map(([n])=>Math.round(n*1000/hz))
    boundaries.push(Math.round(data.samples.length*1000/hz))
    download('chapterFile',data.chapters.map(([,label],i)=>[boundaries[i],boundaries[i+1],label]),'chapters')
  }
  function index(){
    const continuous=active==='alcyone'
    text('indexTitle',continuous?'Flight log':'Shot list')
    text('toIndex',continuous?'Flight log ↓':'Shots ↓')
    for(const [id,label,key] of [['prev','Previous','['],['next','Next',']']]){
      const title=label+(continuous?' section':' shot')
      $(id).title=title+' ('+key+')'
      $(id).setAttribute('aria-label',title)
    }
    $('list').replaceChildren()
    selections=data.rows.map((r,i)=>{
      const btn=node('button',$('list'))
      const thumb=node('img',btn)
      thumb.alt='';thumb.src=r.thumb;thumb.width=224;thumb.height=126
      const copy=node('span',btn)
      node('small',copy,pad(i+1)+'   /   '+time(r.offset))
      node('span',copy,r.title)
      btn.setAttribute('aria-label',(continuous?'Section ':'Shot ')+(i+1)+', '+r.title+', '+time(r.offset))
      btn.onclick=()=>{
        jump(i)
        if(matchMedia('(max-width:940px)').matches){
          $('viewer').scrollIntoView({block:'start'})
          $('toggle').focus({preventScroll:true})
        }
      }
      return btn
    })
    $('list').scrollTop=0
    $('jump').replaceChildren(new Option(continuous?'Jump to a section':'Jump to a chapter',''))
    const chapters=new Set()
    for(const [f,name] of data.chapters){
      $('jump').add(new Option(time(f)+'   '+name,String(f)))
      chapters.add(f)
    }
    $('ticks').replaceChildren()
    for(const {offset} of data.rows.slice(1)){
      const tick=node('i',$('ticks'))
      tick.style.left=(offset/(data.samples.length-1)*100)+'%'
      if(chapters.has(offset))tick.className='major'
    }
    $('scrub').max=String(data.samples.length-1)
    transcriptLines()
  }
  function followSelection(){
    const list=$('list'),button=selections[current]
    if(!button||list.matches(':hover')||list.contains(document.activeElement))return
    const box=list.getBoundingClientRect(),item=button.getBoundingClientRect()
    if(item.top<box.top||item.bottom>box.bottom-10)
      list.scrollTop+=item.top-box.top-box.height*.26
  }
  window.addEventListener('resize',followSelection)
  function showRow(n){
    if(current>=0)selections[current].removeAttribute('aria-current')
    current=n
    const row=data.rows[n],b=selections[n]
    b.setAttribute('aria-current','true')
    text('title',row.title)
    text('note',row.note)
    text('ordinal',pad(n+1)+' / '+pad(data.rows.length))
    const [number,title]=chapters[row.chapter]
    text('chapter',(number?'Chapter '+pad(number):'Optional flight')+'  /  '+title)
    const preview=!number?'penumbra':number>=16?String(number):null
    $('visit').href=player+(preview?'?chapter='+preview:'')
    $('visit').firstElementChild.textContent=!number?'Play Penumbra':preview?'Play chapter '+number:'Play campaign'
    $('prev').disabled=n===0
    $('next').disabled=n===selections.length-1
    followSelection()
    paired=matches.map(button=>{
      const key=button.dataset.target
      const sourceRows=films[key].rows.filter(r=>r.match===row.match&&row.start<r.end&&r.start<row.end)
      button.setAttribute('aria-current',String(key===active))
      return {button,key,sourceRows}
    })
  }
  // Edit offsets differ, even when two films share a shot. Only link frames
  // with the same take and the same index in the uninterrupted original.
  function comparisons(row){
    const absolute=frame+row.start-row.offset
    for(const {button,key,sourceRows} of paired){
      const dest=sourceRows.find(r=>absolute>=r.start&&absolute<r.end)
      const matching=dest?rowFrame(dest,absolute):null
      const enabled=matching!==null&&active!==key
      button.disabled=!enabled
      button.lastElementChild.textContent=dest?code(matching):'—'
      button.title=enabled?'Pause on this frame in '+names[key]:dest?'Current film':'This moment is outside the edit'
      button.dataset.frame=dest?String(matching):''
    }
  }
  function clocks(mode,owner,dial,local){
    const seed=data.moments[frame],glass=data.glass[frame]
    const [step,elapsed,blue,gold]=glass||[]
    const twin=step>=2&&step<=4
    const phase=t=>t<0?'—':t.toFixed(3)
    const status=(t,key)=>t<0?'In flight':owner===key?'Time lent':step===4?'In sync':
      mode===1?'Stopped':t>3?'Resetting':mode===-1?'Reversing':'Playing'
    $('meters').classList.toggle('twin',twin)
    $('meters').classList.toggle('synced',step===4)
    $('secondImage').hidden=!twin
    $('clock').closest('div').classList.toggle('active',!!(dial||seed||glass&&step<6))
    if(twin){
      text('clockName','Blue mirror')
      text('clock',phase(blue))
      text('clockState',status(blue,'prograde'))
      text('gold',phase(gold))
      text('goldState',status(gold,'retrograde'))
    }else if(step===1||step===5){
      text('clockName',step===1?'Suit camera':'One image')
      text('clock',phase(step===1?elapsed:blue))
      text('clockState',step===1?'Recording':'In sync')
    }else{
      const clock=local??seed?.[0]??((frame-(active==='alcyone'?0:data.rows[current].offset))/hz)
      const signal=seed&&['Proper time','First signal','Second signal','Reply'][seed[1]]
      text('clockName',dials[dial]||(seed?'Seed clock':active==='alcyone'?'Flight time':'Shot time'))
      text('clock',clock.toFixed(3))
      text('clockState',owner?'Time lent':dial?'On board':signal||'Elapsed')
    }
  }
  function show(n){
    n=clamp(n)
    if(n===frame)return
    frame=n
    const rows=data.rows,row=rows[current]
    if(!row||frame<row.offset||frame>=row.offset+row.end-row.start)
      showRow(rows.findIndex(r=>frame<r.offset+r.end-r.start))
    const [world,mode,age,owner,speed,dial,local,mask,mortal]=data.samples[frame]
    text('world',world.toFixed(3))
    text('mode',states[mode])
    $('mode').classList.toggle('highlight',mode!==0)
    clocks(mode,owner,dial,local)
    text('speed',speed.toFixed(1))
    text('age',mortal?'Mortal':['Past','Present','Future'][age])
    text('keys',held.filter((_,i)=>mask&(1<<i)).join(' + ')||'—')
    $('keys').classList.toggle('empty',!mask)
    text('counter',code(frame))
    $('scrub').value=String(frame)
    $('scrub').setAttribute('aria-valuetext',code(frame)+' · '+rows[current].title)
    const percent=100*frame/(data.samples.length-1)+'%'
    $('progress').style.width=percent
    $('playhead').style.left=percent
    comparisons(rows[current])
    const ms=(frame+.2)*1000/hz
    const next=data.captions.findIndex(([a,b])=>a<=ms&&ms<b)
    if(next!==line){
      if(line>=0)transcript[line].removeAttribute('aria-current')
      if(next>=0)transcript[next].setAttribute('aria-current','true')
      line=next
    }
    $('back').disabled=frame===0
    $('forward').disabled=frame===data.samples.length-1
  }
  function attachCaptions(video){
    track=null
    $('cc').hidden=true
    // Programmatic cues also work on file URLs without cross-origin track loads.
    if(!window.VTTCue||!video.addTextTrack)return
    const channel=video.addTextTrack('captions','Descriptive English','en')
    for(const [a,b,caption] of data.captions)channel.addCue(new VTTCue(a/1000,b/1000,caption))
    track=channel
    channel.mode=captionsOn?'showing':'hidden'
    $('cc').hidden=false
    $('cc').setAttribute('aria-pressed',String(captionsOn))
    video.textTracks.addEventListener('change',()=>{
      if(video!==film)return
      captionsOn=track.mode==='showing'
      $('cc').setAttribute('aria-pressed',String(captionsOn))
    })
  }
  function failure(reason){
    pending=null
    film.pause()
    film.controls=false
    $('toggle').disabled=true
    $('failure').hidden=false
    text('error',source.file+' '+reason+' Keep the MP4 beside this page in the extracted folder.')
    text('alternate',active!=='reveal'?'Try Penumbra':source===data.files[0]?'Try 4K':'Try 1080p')
  }
  function play(){
    if(!$('failure').hidden)return
    const current=film
    current.play().catch(e=>{
      if(current===film&&e.name==='NotSupportedError')failure('could not be opened by this browser.')
    })
  }
  function seek(n){
    n=clamp(n)
    show(n)
    if(!$('failure').hidden)return
    if(pending||film.readyState===0){
      if(pending)pending.at=n
      return
    }
    // Seek slightly inside the requested interval, avoiding a rounded timestamp
    // exactly on the boundary between the preceding frame and this one.
    film.currentTime=(n+.2)/hz
  }
  function step(delta){
    film.pause()
    if(pending)pending.resume=false
    seek(frame+delta)
  }
  function playPause(){
    if(!film.paused){film.pause();return}
    if(film.ended)seek(0)
    play()
  }
  function hooks(video){
    let handle=null
    const exact=typeof video.requestVideoFrameCallback==='function'
    const on=(name,fn)=>video.addEventListener(name,()=>{if(video===film)fn()})
    const refresh=()=>{
      if(!pending&&!video.seeking&&video.readyState>0)
        show(video.ended?data.samples.length-1:fromTime())
    }
    function next(){
      handle=exact?video.requestVideoFrameCallback(tick):requestAnimationFrame(tick)
    }
    function tick(_,meta){
      handle=null
      if(video!==film||video.paused||video.ended)return
      if(!pending&&!video.seeking)show(meta?Math.round(meta.mediaTime*hz):fromTime())
      next()
    }
    function state(){
      const paused=video.paused||video.ended
      $('toggle').setAttribute('aria-label',paused?'Play':'Pause')
      $('playIcon').setAttribute('d',paused?'M6 4v16l14-8Z':'M5 4v16h4V4Zm10 0v16h4V4Z')
      if(paused){
        if(handle!==null){
          if(exact)video.cancelVideoFrameCallback(handle)
          else cancelAnimationFrame(handle)
          handle=null
        }
        refresh()
      }else if(handle===null)next()
    }
    on('loadedmetadata',()=>{
      if(!pending)return
      if(Math.abs(video.duration-data.samples.length/hz)>.05||video.videoWidth!==source.width||
        video.videoHeight!==source.height){
        failure('does not match the duration or resolution of this edition.')
        return
      }
      const {at,resume}=pending
      pending=null
      $('failure').hidden=true
      if(at!==null)seek(at)
      video.playbackRate=+$('rate').value
      if(resume)play()
    })
    on('error',()=>failure('is missing or cannot play in this browser.'))
    on('ratechange',()=>{
      if(pending)return
      const speed=String(video.playbackRate)
      if(!Array.from($('rate').options).some(o=>o.value===speed))
        $('rate').add(new Option(speed+'×',speed))
      $('rate').value=speed
    })
    on('seeked',refresh)
    on('pause',state)
    on('play',state)
    on('ended',state)
    state()
  }
  function open(name,at=null,copy=name==='reveal'?quality:0,resume=false){
    const previous=film
    const changed=active!==name
    if(previous)previous.pause()
    active=name
    data=films[name]
    source=data.files[copy]
    if(name==='reveal')quality=copy
    $('failure').hidden=true
    $('toggle').disabled=false
    $('direct').href=$('mp4').href=source.file
    $('format').textContent=(data.files.length===1?(source.height===2160?'4K':source.height+'p')+'  ·  ':'')+'60 fps'
    $('copy').hidden=data.files.length===1
    $('copy').replaceChildren(...data.files.map((_,i)=>new Option(i?'4K':'1080p',String(i))))
    $('copy').value=String(copy)
    for(const tab of tabs)tab.setAttribute('aria-pressed',String(tab.dataset.film===name))
    frame=-1
    if(changed){current=-1;index()}
    pending={at,resume}
    film=document.createElement('video')
    film.id='film';film.controls=true;film.playsInline=true;film.preload='metadata'
    film.poster=data.poster
    film.setAttribute('aria-label',names[name]+' · Gameplay film')
    film.setAttribute('aria-describedby','playerHint')
    if(previous){
      film.muted=previous.muted
      film.volume=previous.volume
      previous.removeAttribute('src')
      previous.load()
    }
    $('picture').replaceChildren(film)
    hooks(film)
    attachCaptions(film)
    film.src=source.file
    show(at??0)
    if(!changed)download('captions',data.captions,'en')
  }
  $('toggle').onclick=playPause
  $('back').onclick=()=>step(-1)
  $('forward').onclick=()=>step(1)
  $('prev').onclick=()=>jump(current-1)
  $('next').onclick=()=>jump(current+1)
  $('scrub').oninput=()=>{
    if(film.paused&&pending)pending.resume=false
    seek(+$('scrub').value)
  }
  $('jump').onchange=()=>{
    if($('jump').value==='')return
    seek(+$('jump').value)
    $('jump').value=''
    if(matchMedia('(max-width:940px)').matches)$('viewer').scrollIntoView({block:'start'})
  }
  $('rate').onchange=()=>{film.playbackRate=+$('rate').value}
  $('cc').onclick=()=>{
    if(!track)return
    captionsOn=track.mode!=='showing'
    track.mode=captionsOn?'showing':'hidden'
    $('cc').setAttribute('aria-pressed',String(captionsOn))
  }
  $('copy').onchange=()=>open(active,frame,+$('copy').value,pending?.resume??!film.paused)
  $('retry').onclick=()=>open(active,frame,data.files.indexOf(source))
  $('alternate').onclick=()=>active==='reveal'?open('reveal',frame,source===data.files[0]?1:0):open('reveal',null,0)
  for(const link of document.querySelectorAll('#visit,.campaign'))link.addEventListener('click',()=>film.pause())
  for(const button of tabs)button.onclick=()=>{if(button.dataset.film!==active)open(button.dataset.film)}
  for(const button of matches)button.onclick=()=>{
    if(!button.disabled){
      open(button.dataset.target,+button.dataset.frame)
      $('viewer').scrollIntoView({block:'start'})
      $('toggle').focus({preventScroll:true})
    }
  }
  document.addEventListener('keydown',e=>{
    if(e.altKey||e.metaKey||e.ctrlKey||e.defaultPrevented||e.target.matches('video,select,input,textarea'))return
    const k=e.key.toLowerCase()
    if(k==='arrowleft')step(-1)
    else if(k==='arrowright')step(1)
    else if(k==='[')jump(current-1)
    else if(k===']')jump(current+1)
    else if(k==='k'&&!e.repeat)playPause()
    else if(k==='c'&&!e.repeat&&track)$('cc').click()
    else return
    e.preventDefault()
  })
  const params=new URLSearchParams(location.search)
  const target=params.get('film')||location.hash.slice(1)
  const key=Object.hasOwn(films,target)?target:'reveal'
  const at=params.has('frame')&&/^\d+$/.test(params.get('frame'))?+params.get('frame'):
    films[key].rows[Number(params.get('shot'))-1]?.offset??null
  open(key,at,key==='reveal'&&params.get('quality')==='4k'?1:0)
})()
