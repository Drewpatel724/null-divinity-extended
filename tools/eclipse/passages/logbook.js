// The map has its own elapsed-time clock. With a local movie attached,
// presentation timestamps replace it. Only explicit seeks write video time.
const game='NULL-DIVINITY-Penumbra.html'
const states={'-1':'Reversing',0:'Flowing',1:'Stopped',2:'Accelerated'}
const keys=['Follow','Boost','Coast','Grip','Fire','Use','Inspect','Reverse','Accelerate']
const dials={aster:'Aster',winder:'Winder',pump:'Pump',nursery:'Nursery',escapement:'Escapement',
  heart:'Heart',brood:'Brood',beacon:'Beacon'}
const code=n=>[Math.floor(n/3600),Math.floor(n/60)%60,n%60].map(pad).join(':')
const clampFrame=n=>clamp(Math.floor(n),0,frames-1)
const node=(parent,tag,value)=>{
  const el=document.createElement(tag)
  if(value!==undefined)el.textContent=value
  parent.append(el)
  return el
}
const pressed=(id,value)=>$(id).setAttribute('aria-pressed',String(value))
const warn=(message,problem=true)=>{
  text('status',message);$('status').classList.toggle('warning',problem)
}
const ui=$('instrument'),list=$('list'),bar=$('scrub')
let frame=-1,current=-1,selected=-1,events=[]
let movie=null,loading=null,src='',presented=0,requested=null
let epoch=0,origin=0,running=false,animation=0
const atlas=new Atlas(seek)
const bookmarks=new Set()
const key='passage.logbook.v1.'+frames
const savedHere='Stored in this browser.'
let storage=savedHere
try{
  const values=JSON.parse(localStorage.getItem(key)||'[]')
  if(Array.isArray(values))for(const n of values.slice(0,100)){
    if(Number.isInteger(n)&&n>=0&&n<frames)bookmarks.add(n)
  }
}catch{storage='Available in this tab until it closes.'}

function markState(){
  const marked=bookmarks.has(frame)
  pressed('save',marked)
  const description=marked?'Remove bookmark':'Bookmark frame'
  $('save').title=description+' (B)'
  $('save').setAttribute('aria-label',description)
}
function showBookmarks(){
  $('bookmarks').hidden=!bookmarks.size
  $('saved').replaceChildren()
  text('storage',storage);text('count',String(bookmarks.size))
  for(const n of [...bookmarks].sort((a,b)=>a-b)){
    const row=node($('saved'),'div')
    row.className='saved'
    const go=node(row,'button')
    node(go,'small',code(n));node(go,'span',chapters[section(n)].title)
    go.onclick=()=>{seek(n);focusPlayer()}
    const remove=node(row,'button','×')
    remove.setAttribute('aria-label','Remove bookmark at '+code(n))
    remove.onclick=()=>{toggleMark(n);$('save').focus()}
  }
  markState()
}
function toggleMark(n){
  const remove=bookmarks.delete(n)
  if(!remove){
    if(bookmarks.size>=100){text('storage','Remove an earlier bookmark to make space.');return}
    bookmarks.add(n)
  }
  try{localStorage.setItem(key,JSON.stringify([...bookmarks]));storage=savedHere}
  catch{storage='Available in this tab until it closes.'}
  showBookmarks()
  drawRibbon(chapters[current])
  text('notice',(remove?'Removed bookmark at ':'Bookmarked ')+code(n))
}
function focusPlayer(){
  ui.scrollIntoView({block:'nearest'})
  $('toggle').focus({preventScroll:true})
}
function chapter(n){
  current=n
  $('probe').hidden=true
  const c=chapters[n]
  text('ordinal','Chapter '+pad(n+1)+' / '+chapters.length)
  list.value=String(n)
  atlas.controls.forEach((button,j)=>button.setAttribute('aria-current',String(j===n)))
  $('prev').disabled=n===0;$('next').disabled=n===chapters.length-1
  text('title',c.title);text('story',c.line)
  const preview=n>=15
  $('visit').href=game+(preview?'?chapter='+(n+1):'')
  $('visit').firstElementChild.textContent=preview?'Play chapter '+(n+1):'Play campaign'
  bar.min=String(c.frame);bar.max=String(c.end-1)
  const rows=$('stops')
  rows.replaceChildren()
  events=c.marks.map(([f,kind,label])=>{
    const btn=node(rows,'button')
    node(btn,'span',code(f));node(btn,'span',label)
    if(kind==='loan')btn.setAttribute('data-loan','')
    btn.title='Frame '+f
    btn.onclick=()=>{seek(f);if(innerWidth<940)focusPlayer()}
    return btn
  })
  text('number',pad(events.length));selected=-1
  drawRibbon(c)
}
function eventAt(c,n){
  const i=c.marks.findIndex(m=>m[0]>n)
  const next=(i===-1?events.length:i)-1
  if(next===selected)return
  events[selected]?.removeAttribute('aria-current')
  selected=next
  const btn=events[selected]
  if(!btn)return
  btn.setAttribute('aria-current','true')
  followEvent()
}
function followEvent(){
  const btn=events[selected]
  if(!btn)return
  const rows=$('stops')
  if(rows.clientHeight<rows.scrollHeight&&!rows.matches(':hover')&&!rows.contains(document.activeElement)){
    const y=btn.getBoundingClientRect().y-rows.getBoundingClientRect().y
    if(y<0||y+btn.offsetHeight>rows.clientHeight)rows.scrollTop+=y-rows.clientHeight*.35
  }
}
function statusAt(n){
  if(!$('readout').open)return
  const triplet=read=>[0,1,2].map(k=>read(k)).join('  ·  ')
  text('xyz',triplet(k=>pos(n,k).toFixed(2)))
  text('vector',triplet(k=>aim(n,k).toFixed(3)))
  text('goal',hasGoal(n)?triplet(k=>pos(n,k+3).toFixed(2)):'—')
  text('hp',packed.getUint8(n*stride+37)+'%')
  if(!$('direct').contains(document.activeElement))$('jump').value=n
}
function exportChapter(){
  const c=chapters[current]
  const rows=[['frame','film_s','world_s','mode','age','mortal','recipient','lent_clock_s',
    'x_m','y_m','z_m','look_x','look_y','look_z','target_x_m','target_y_m','target_z_m',
    'speed_m_s','integrity_pct',...data.holds].join(',')]
  for(let i=c.frame;i<c.end;i++){
    const l=loan(i),bits=flags(i)
    const row=[i,(i/hz).toFixed(6),world(i),states[motion(i)],['Past','Present','Future'][age(i)],
      (bits>>13)&1,l?.owner||'',l?l.ticks[i-l.start]/1e4:'']
    for(let k=0;k<3;k++)row.push(pos(i,k).toFixed(4))
    for(let k=0;k<3;k++)row.push(aim(i,k).toFixed(6))
    for(let k=3;k<6;k++)row.push(hasGoal(i)?pos(i,k).toFixed(4):'')
    row.push(speed(i),packed.getUint8(i*stride+37))
    data.holds.forEach((_,j)=>row.push((bits>>j)&1))
    rows.push(row.join(','))
  }
  const link=document.createElement('a')
  const url=URL.createObjectURL(new Blob([rows.join('\r\n')+'\r\n'],{type:'text/csv;charset=utf-8'}))
  link.href=url;link.download='Passage-'+pad(current+1)+'.csv'
  document.body.append(link);link.click();link.remove()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
}
function show(n){
  if(n===frame)return
  frame=n
  const ci=section(n)
  if(ci!==current)chapter(ci)
  const c=chapters[ci],mode=motion(n),dial=loan(n),bits=flags(n)
  eventAt(c,n)
  text('time',code(n));text('frame','Frame '+n.toLocaleString('en-US'))
  text('world',world(n).toFixed(3))
  text('mode',states[mode])
  $('mode').classList.toggle('active',mode!==0)
  text('clock',dial?(dial.ticks[n-dial.start]/10000).toFixed(3):((n-c.frame)/hz).toFixed(3))
  text('secondLabel',dial?(dials[dial.owner]||dial.owner):'Chapter time')
  text('clockState',dial?'Time lent':bits&8192?'Mortal':['Past','Present','Future'][age(n)])
  for(const id of ['secondLabel','clockState'])$(id).classList.toggle('active',!!dial)
  text('speed',speed(n).toFixed(1))
  text('held',keys.filter((_,index)=>bits&(1<<index)).join(' + ')||'—')
  $('back').disabled=n===0;$('forward').disabled=n===frames-1
  bar.value=String(n);bar.setAttribute('aria-valuetext',code(n)+' · '+c.title)
  $('cursor').style.left=100*(n-c.frame)/(c.end-c.frame-1)+'%'
  statusAt(n)
  markState()
  atlas.show(n)
}
function showMovie(on){
  ui.classList.toggle('film',on)
  const cinema=$('cinema')
  cinema.hidden=!movie
  cinema.inert=!on
  cinema.setAttribute('aria-hidden',String(!on))
  cinema.classList.toggle('audio',!!movie&&!on)
  $('sound').hidden=!movie||on
  pressed('picture',on);pressed('flight',!on)
  text('picture',movie?'Film':'Open film')
  atlas.dirty=true
  if(frame>=0)atlas.show(frame)
}
function soundState(){
  const muted=!!movie?.muted
  $('waves').toggleAttribute('hidden',muted)
  $('quiet').toggleAttribute('hidden',!muted)
  $('sound').title=muted?'Unmute film':'Mute film'
  $('sound').setAttribute('aria-label',$('sound').title)
}
function updateToggle(active){
  running=active
  $('pause').toggleAttribute('hidden',!active)
  $('play').toggleAttribute('hidden',active)
  const label=active?'Pause':'Play'
  $('toggle').setAttribute('aria-label',label)
  $('toggle').title=label+' (Space)'
  if(!active){
    cancelAnimationFrame(animation)
    if(presented&&movie?.cancelVideoFrameCallback)movie.cancelVideoFrameCallback(presented)
    animation=presented=0
  }
}
function halt(){
  if(movie&&!movie.paused){
    movie.pause()
    // The pause event is queued asynchronously. Resolve the media clock
    // now so the next key can step from the actual paused frame.
    if(!movie.seeking&&requested===null)show(fromTime(movie))
  }
  updateToggle(false)
}
function videoFrame(){
  if(!movie||!running||!movie.requestVideoFrameCallback)return
  presented=movie.requestVideoFrameCallback((_,info)=>{
    presented=0
    if(!movie||!running)return
    if(requested===null&&!movie.seeking&&ui.classList.contains('film'))show(clampFrame(Math.round(info.mediaTime*hz)))
    videoFrame()
  })
}
function playback(){
  if(!running)return
  if(movie){
    if(ui.classList.contains('film')&&movie.requestVideoFrameCallback){
      if(!presented)videoFrame()
    }else if(requested===null)show(fromTime(movie))
  }else{
    const time=(performance.now()-epoch)/1000
    const n=origin+Math.floor(time*hz*Number($('rate').value))
    show(clampFrame(n))
    if(n>=frames-1){halt();return}
  }
  animation=requestAnimationFrame(playback)
}
function begin(){
  if(running)return
  updateToggle(true)
  epoch=performance.now();origin=frame
  playback()
}
function toggle(){
  if(running){halt();return}
  if(frame===frames-1)seek(0)
  if(movie)movie.play().catch(()=>warn('Playback was interrupted. Try the play button on the film.'))
  else begin()
}
const fromTime=v=>clampFrame(v.currentTime*hz+.00001)
function seek(n){
  halt()
  show(clampFrame(n))
  if(movie){
    requested=frame
    movie.currentTime=(frame+.2)/hz
  }
}
function failFilm(v,reason){
  if(v!==movie&&v!==loading)return
  if(v===movie){
    halt();movie=null;requested=null
    $('cinema').replaceChildren();showMovie(false)
    text('chooseLabel','Choose film')
  }
  if(v===loading)loading=null
  if(v.src.startsWith('blob:'))URL.revokeObjectURL(v.src)
  if(reason)warn(reason)
}
function attach(file=null){
  if(loading)failFilm(loading,'')
  if(file&&file.type!=='video/mp4'&&!/\.mp4$/i.test(file.name)){
    warn('Please choose the complete Passage MP4.');return
  }
  const v=document.createElement('video')
  loading=v
  const path=file?URL.createObjectURL(file):'Passage.mp4'
  v.controls=true;v.playsInline=true;v.preload='metadata'
  v.setAttribute('aria-label','Passage · Uncut campaign')
  v.onerror=()=>{
    const message=file||movie===v?'This film could not be played. Choose the original Passage MP4.':
      v.error?.code===4?'':'The film could not be opened. Choose a local copy of Passage.mp4.'
    failFilm(v,message)
  }
  v.onloadedmetadata=()=>{
    if(v!==loading)return
    if(!Number.isFinite(v.duration)||Math.abs(v.duration-frames/hz)>.08||!v.videoHeight||
      Math.abs(v.videoWidth/v.videoHeight-16/9)>.02){
      failFilm(v,'The timing or shape differs from Passage. Choose the complete 18m 35s film.')
      return
    }
    const opening=!movie&&!file
    halt()
    if(movie){movie.onerror=null;if(src.startsWith('blob:'))URL.revokeObjectURL(src)}
    src=path;loading=null;movie=v
    v.onvolumechange=soundState;soundState()
    $('cinema').replaceChildren(v)
    v.playbackRate=Number($('rate').value)
    if(window.VTTCue&&v.addTextTrack){
      const track=v.addTextTrack('chapters','Campaign','en')
      track.mode='hidden'
      for(const c of chapters)track.addCue(new VTTCue(c.frame/hz,c.end/hz,c.title))
    }
    v.onplay=()=>{if(movie===v)begin()}
    v.onpause=()=>{
      if(v!==movie||!v.paused)return
      updateToggle(false)
      if(requested===null&&!v.seeking)show(fromTime(v))
    }
    v.onended=()=>{if(v===movie){halt();show(frames-1)}}
    v.onratechange=()=>{
      if(v!==movie)return
      const rate=String(v.playbackRate),select=$('rate')
      if(![...select.options].some(o=>o.value===rate))select.add(new Option(rate+'×',rate))
      select.value=rate
    }
    v.onseeked=()=>{
      if(movie!==v||v.seeking)return
      requested=null
      show(fromTime(v))
    }
    v.ontimeupdate=()=>{
      if(v===movie&&requested===null&&!v.seeking&&v.paused)show(fromTime(v))
    }
    text('chooseLabel','Change film')
    warn((file?.name||'Passage.mp4')+' · '+v.videoWidth+' × '+v.videoHeight+' · Local playback',false)
    showMovie(!opening||frame===initial)
    if(frame>0||requested!==null)seek(frame)
  }
  v.src=path
}
for(const [i,c] of chapters.entries())list.add(new Option(pad(i+1)+'  '+c.title+'  ·  '+code(c.frame).slice(0,5),String(i)))
list.onchange=()=>seek(chapters[Number(list.value)].frame)
$('prev').onclick=()=>seek(chapters[current-1].frame)
$('next').onclick=()=>seek(chapters[current+1].frame)
$('toggle').onclick=toggle
$('back').onclick=()=>seek(frame-1)
$('forward').onclick=()=>seek(frame+1)
$('rate').onchange=()=>{
  const speed=+$('rate').value
  if(movie)movie.playbackRate=speed
  else if(running){epoch=performance.now();origin=frame}
}
$('save').onclick=()=>{halt();toggleMark(frame)}
$('sound').onclick=()=>{if(movie)movie.muted=!movie.muted}
$('jump').max=frames-1
$('readout').ontoggle=()=>statusAt(frame)
$('csv').onclick=exportChapter
$('direct').onsubmit=e=>{
  e.preventDefault()
  const n=$('jump').valueAsNumber
  if(Number.isInteger(n)){seek(n);focusPlayer()}
}
bar.oninput=()=>seek(Number(bar.value))
bar.onpointermove=e=>{
  if(e.pointerType!=='mouse')return
  const c=chapters[current],rect=$('strip').getBoundingClientRect()
  const x=clamp(e.clientX-rect.x,0,rect.width)
  const i=c.frame+Math.round(x/rect.width*(c.end-c.frame-1))
  const preview=$('probe')
  preview.style.left=clamp(x,120,rect.width-120)+'px'
  text('probe',code(i)+'  ·  '+speed(i).toFixed(1)+' m/s  ·  '+states[motion(i)])
  preview.hidden=false
}
bar.onpointerleave=()=>{$('probe').hidden=true}
$('picture').onclick=()=>movie?showMovie(true):$('file').click()
$('flight').onclick=()=>showMovie(false)
$('help').onclick=()=>{$('guide').open=true}
$('track').href='data:text/vtt;charset=utf-8,'+encodeURIComponent(data.track)
$('choose').onclick=()=>$('file').click()
$('file').onchange=e=>{
  const file=e.target.files[0]
  if(file)attach(file)
  e.target.value=''
}
window.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey||e.target.closest('input,select,video'))return
  if(e.code==='Space'||e.key.toLowerCase()==='k'){
    if(e.code==='Space'&&e.target.closest('a,button,summary'))return
    if(!e.repeat)toggle()
  }else if(e.code==='ArrowRight'||e.code==='ArrowLeft'){
    seek(frame+(e.code==='ArrowRight'?1:-1)*(e.shiftKey?hz:1))
  }else if(e.key==='[')$('prev').click()
  else if(e.key===']')$('next').click()
  else if(e.key.toLowerCase()==='b'){if(!e.repeat)$('save').click()}
  else return
  e.preventDefault()
})
let dragging=0
window.addEventListener('dragenter',e=>{
  if(!e.dataTransfer.types.includes('Files'))return
  e.preventDefault();dragging++;$('drop').hidden=false
})
window.addEventListener('dragover',e=>{e.preventDefault()})
window.addEventListener('dragleave',()=>{
  if(--dragging<=0){dragging=0;$('drop').hidden=true}
})
window.addEventListener('drop',e=>{
  e.preventDefault();dragging=0;$('drop').hidden=true
  if(e.dataTransfer.files.length)attach(e.dataTransfer.files[0])
})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&running&&!movie)halt()})
new ResizeObserver(()=>drawRibbon(chapters[current])).observe($('strip'))
new ResizeObserver(followEvent).observe($('stops'))
const query=new URLSearchParams(location.search)
const point=Number(query.get('frame'))
const initial=query.has('frame')&&Number.isInteger(point)?clampFrame(point):chapters[Number(query.get('chapter'))-1]?.frame??0
show(initial)
showBookmarks()
attach()
