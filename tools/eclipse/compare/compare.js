'use strict'
const $ = id => document.getElementById(id)
const {draft,shots,tracks} = JSON.parse($('take').textContent)
$('take').remove()
const stage = $('stage'), divider = $('divider'), check = $('earlier')
const clamp = (x,lo,hi) => Math.max(lo,Math.min(hi,x))
const pad = n => String(n).padStart(2,'0')
const code = step => pad(Math.floor(step/3600))+':'+pad(Math.floor(step/60)%60)+'.'+pad(Math.floor((step%60)*100/60+.5))
const press = (key,yes) => (typeof key==='string'?$(key):key).setAttribute('aria-pressed',String(yes))
const tags = shots.map((s,i)=>{
  const button=document.createElement('button'), pic=new Image(), text=document.createElement('span')
  const small=document.createElement('small')
  pic.alt=''
  pic.src=s.after.src
  small.textContent=pad(i+1)+' / '+code(s.j)
  text.append(small,s.title)
  button.append(pic,text)
  button.title=s.where+' · '+s.title
  button.addEventListener('click',()=>{
    scene(i)
    if(matchMedia('(max-width:945px)').matches)$('glass').scrollIntoView({block:'start'})
  })
  $('list').append(button)
  return button
})
let index=0,zoom=0,cx=.5,cy=.5,W=1,H=1,offsetX=0,offsetY=0
let fraction=.5,split=.5,drag
function geometry(){
  const s=shots[index],w=stage.clientWidth,h=stage.clientHeight
  if(!w||!h)return
  const m=zoom||Math.min(w/s.width,h/s.height)
  W=s.width*m;H=s.height*m
  // Pan in one image space for both sides. At native size a wide monitor
  // may show margins, rather than stretch the source to fit the display.
  offsetX=W<=w?(w-W)/2:clamp(.5*w-cx*W,w-W,0)
  offsetY=H<=h?(h-H)/2:clamp(.5*h-cy*H,h-H,0)
  if(zoom){
    offsetX=Math.round(offsetX);offsetY=Math.round(offsetY)
  }
  for(const img of [$('right'),$('left')]){
    Object.assign(img.style,{width:W+'px',height:H+'px',left:offsetX+'px',top:offsetY+'px'})
  }
  const pan=W>w+1||H>h+1
  stage.classList.toggle('magnified',pan)
  $('hint').textContent='Drag the divider or tap to switch views. '+(pan?'Drag away from the line to pan. Use Shift + arrows to pan by key.':'Use the arrow keys to move the divider.')
}
function scale(n){
  zoom=n
  ;[cx,cy]=shots[index].point
  for(const [i,id] of ['fit','actual','zoom'].entries())press(id,n===i)
  geometry()
}
function show(f){
  fraction=clamp(f,0,1)
  if(fraction>0&&fraction<1)split=fraction
  divider.value=String(Math.round(100*fraction))
  const a=$('aLabel').textContent,b=$('bLabel').textContent
  divider.setAttribute('aria-valuetext',Math.round(100*fraction)+'% '+a+', '+Math.round(100*(1-fraction))+'% '+b)
  stage.style.setProperty('--cut',100*fraction+'%')
  $('edge').hidden=fraction===0||fraction===1
  $('aLabel').style.visibility=fraction<.27?'hidden':''
  $('bLabel').style.visibility=fraction>.73?'hidden':''
  press('before',fraction===1)
  press('both',fraction>0&&fraction<1)
  press('after',fraction===0)
}
const swap=()=>show(fraction>.5?0:1)
function layers(){
  const s=shots[index], pass=s.first&&check.checked, test=s.key==='transit'
  const a=pass?s.first:s.before,b=s.after
  $('left').src=a.src;$('right').src=b.src
  $('aLabel').textContent=$('before').textContent=test?'Control':pass?'First pass':'Before'
  $('bLabel').textContent=$('after').textContent=test?'Press E':draft?'Trial':'After'
  $('left').alt=$('aLabel').textContent+'. '+s.alt
  $('right').alt=$('bLabel').textContent+'. '+s.alt
  $('stats').replaceChildren()
  const number=n=>Number(n).toLocaleString('en-US')
  for(const [title,text] of [
    ['Flight',s.where],['Frame step',number(s.j)],['Source',s.width+' × '+s.height+' px'],
    ['Position (m)',s.x.join('   ')],['Gaze',s.dir.join('   ')],
    [$('aLabel').textContent,number(a.calls)+' draws · '+number(a.tris)+' triangles'],
    [$('bLabel').textContent,number(b.calls)+' draws · '+number(b.tris)+' triangles']
  ]){
    const dt=document.createElement('dt'),dd=document.createElement('dd')
    dt.textContent=title;dd.textContent=text;$('stats').append(dt,dd)
  }
}
function scene(i){
  index=(i+shots.length)%shots.length
  const s=shots[index]
  stage.dataset.shot=s.key
  stage.style.aspectRatio=s.width+'/'+s.height
  check.checked=false
  $('pass').hidden=!s.first
  $('count').textContent=pad(index+1)+' / '+pad(shots.length)
  $('where').textContent=s.where
  $('clock').textContent=code(s.j)
  $('scene').textContent=s.title
  $('note').textContent=s.note
  $('resolution').textContent=s.width+' × '+s.height+' px'
  tags.forEach((tag,k)=>press(tag,k===index))
  layers()
  scale(zoom)
  show(s.key==='glass' ? .36 : .5)
}
$('prev').onclick=()=>scene(index-1)
$('next').onclick=()=>scene(index+1)
$('before').onclick=()=>show(1)
$('after').onclick=()=>show(0)
$('both').onclick=()=>show(fraction===0||fraction===1?clamp(split,.12,.88):.5)
$('fit').onclick=()=>scale(0)
$('actual').onclick=()=>scale(1)
$('zoom').onclick=()=>scale(2)
check.onchange=()=>{layers();show(.5)}
divider.oninput=()=>show(Number(divider.value)/100)
function move(dx,dy){
  cx=(stage.clientWidth*.5-offsetX-dx)/W
  cy=(stage.clientHeight*.5-offsetY-dy)/H
  geometry()
}
stage.addEventListener('pointerdown',e=>{
  if(e.button!==0||!e.isPrimary)return
  stage.setPointerCapture(e.pointerId)
  divider.focus({preventScroll:true})
  const at=e.clientX-stage.getBoundingClientRect().left
  const pan=stage.classList.contains('magnified')&&($('edge').hidden||Math.abs(at-stage.clientWidth*fraction)>25)
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false,pan}
})
stage.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.id)return
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y
  if(!drag.moved&&Math.hypot(dx,dy)<4)return
  drag.moved=true
  if(drag.pan)move(dx,dy)
  else show(clamp((e.clientX-stage.getBoundingClientRect().left)/stage.clientWidth,.02,.98))
  drag.x=e.clientX;drag.y=e.clientY
})
stage.addEventListener('pointerup',e=>{
  if(drag?.id!==e.pointerId)return
  if(!drag.moved)swap()
  drag=null
})
stage.onlostpointercapture=()=>{drag=null}
window.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey||e.defaultPrevented)return
  const inImage=[document.body,stage,divider].includes(e.target)
  if(!inImage&&!e.target.closest('.comparison,.step'))return
  const step={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key]
  if(step){
    if(e.shiftKey&&zoom)move(-step[0]*28,step[1]*28)
    else show(fraction+(step[0]+step[1])*.025)
  }else if(e.key==='Home')show(0)
  else if(e.key==='End')show(1)
  else if(inImage&&(e.key===' '||e.key==='Enter'))swap()
  else if(e.key==='['||e.key===']')scene(index+(e.key===']'?1:-1))
  else return
  e.preventDefault()
})
new ResizeObserver(geometry).observe(stage)
scene(Math.max(0,shots.findIndex(s=>s.key===location.hash.slice(1))))

// A single sample clock drives all three recordings. Selecting a mix ramps
// the gains over 10 ms. No player seeks or restarts when the track changes.
const channels=Array.from($('tracks').children), jumps=Array.from($('jumps').children)
const play=$('play'), seek=$('seek')
let ctx, ready, buffers=[],nodes=[],gains=[],mode=1,at=0,start=0,playing=false,request=0,raf
const bands=['Latch','Split','Release']
const helps=['Earlier suit effects','Revised suit effects','Winch alone']
function renderWaves(){
  const [l,r]=tracks[mode].shape
  const curve=(p,d)=>'M0 107 '+p.map((y,x)=>'L'+x+' '+(107+d*y)).join(' ')+' L720 107Z'
  $('waveL').setAttribute('d',curve(l,-1))
  $('waveR').setAttribute('d',curve(r,1))
}
function clock(){
  return playing?clamp(ctx.currentTime-start,0,12):at
}
function display(value){
  seek.value=String(value)
  const selected=Math.min(2,Math.floor(value/4))
  $('elapsed').textContent='0:'+pad(Math.floor(value))+' / 0:12'
  seek.setAttribute('aria-valuetext',bands[selected]+', '+value.toFixed(2)+' seconds')
  jumps.forEach((button,i)=>button.setAttribute('aria-current',String(i===selected)))
  $('needle').style.left=(100*value/12)+'%'
}
function frame(){
  const t=clock()
  display(t)
  if(t<12&&playing)raf=requestAnimationFrame(frame)
  else stop(12)
}
function buttons(active){
  const label=active?'Pause':'Play'
  play.title=label
  play.setAttribute('aria-label',label)
  play.querySelector('path').setAttribute('d',active?'M8 6h5v20H8ZM19 6h5v20h-5Z':'M10 6l16 10-16 10Z')
}
function mix(i){
  mode=i
  channels.forEach((el,k)=>press(el,k===i))
  $('listening').textContent=helps[mode]+'  ·  Left above, right below'
  gains.forEach((gain,k)=>{
    gain.gain.cancelScheduledValues(ctx.currentTime)
    gain.gain.setValueAtTime(gain.gain.value,ctx.currentTime)
    gain.gain.linearRampToValueAtTime(i===k?1:0,ctx.currentTime+.01)
  })
  renderWaves()
}
function stop(where){
  ++request
  at=clamp(where,0,12)
  playing=false
  cancelAnimationFrame(raf)
  for(const n of nodes){n.stop();n.disconnect()}
  for(const g of gains)g.disconnect()
  gains=[];nodes=[]
  buttons(false);display(at)
}
function decode(t){
  const bytes=Uint8Array.from(atob(t.src.split(',')[1]),x=>x.charCodeAt(0))
  return ctx.decodeAudioData(bytes.buffer)
}
async function begin(){
  const job=++request
  if(at>=12)at=0
  try{
    ctx??=new AudioContext({sampleRate:48000})
    if(ctx.state==='suspended')await ctx.resume()
    ready??=Promise.all(tracks.map(decode))
    const decoded=await ready
    if(request!==job)return
    buffers=decoded
    // Schedule as one operation to align unmuted clicks sample for sample.
    gains=buffers.map((buffer,k)=>{
      const gain=ctx.createGain()
      gain.gain.value=k===mode?1:0
      gain.connect(ctx.destination)
      return gain
    })
    const when=ctx.currentTime+.016
    nodes=buffers.map((buffer,k)=>{
      const n=ctx.createBufferSource()
      n.buffer=buffer
      n.connect(gains[k])
      n.start(when,at,12-at)
      return n
    })
    start=when-at;playing=true
    buttons(true);frame()
  }catch{
    stop(at)
    $('listening').textContent='Stereo playback is unavailable here. Open this page in a browser with Web Audio and MP3 support.'
  }
}
function jump(t){
  const resume=playing
  stop(t)
  if(resume&&t<12)begin()
}
seek.addEventListener('input',()=>jump(Number(seek.value)))
play.onclick=()=>playing?stop(clock()):begin()
channels.forEach((button,i)=>button.onclick=()=>mix(i))
jumps.forEach((button,i)=>button.onclick=()=>jump(4*i))
mix(1);display(0)
