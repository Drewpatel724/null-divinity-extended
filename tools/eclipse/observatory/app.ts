import {clamp} from '../../../src/math'
import {
  angles,bladeAngle,clock,direction,horizon,MASS,maximum,minimum,physical,photonPoint,presets,rad,Ray,second
} from './model'
import type {Direction,Launch,Pair,Preset} from './model'
import {Scene} from './scene'
import type {Rays} from './scene'
import {Profile,Sky} from './plots'
import type {Axis} from './plots'

const $=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T
const input=(id:string)=>$<HTMLInputElement>(id)
const select=(id:string)=>$<HTMLSelectElement>(id)
const show=(id:string,s:string)=>{if($(id).textContent!==s)$(id).textContent=s}
const keys=[...document.querySelectorAll<HTMLButtonElement>('button[data-preset]')]
const dir=select('rate'),scrub=input('seek'),sync=input('sync'),offset=select('offset')
const scene=new Scene($('map'),()=>scene.draw(),(i,t)=>{activate(i);visit(t)})
const sky=new Sky($('sky'),directionEdit)
const profile=new Profile($('profile'))
const titles={captured:'Capture',escaped:'Escape',limit:'Limit',received:'Return'}
const letter=(i:number)=>i?'B':'A'
const finite=(v:number,n=3)=>v.toFixed(n).replace(/^-0(\.0+)?$/,'0$1').replace('-','−')
const short=(v:number,n=4)=>Number(v.toPrecision(n)).toLocaleString('en-US',{maximumSignificantDigits:n})
const launchCaption=(r:Ray)=>r.result==='received'?(r.path.L>0?'Prograde':'Retrograde'):r.path.L===0?'Zero L':r.path.E<1e-12?(r.path.E< -1e-12?'E < 0':'E = 0'):r.path.L>0?'L > 0':'L < 0'
const initial:Record<Exclude<Preset,'twins'>,number>={return:18.5,edge:21,shell:28,vortex:31,zero:19,pole:12}
let which:Preset='return',kind:Preset|'custom'|'probe'=which
let rays:Rays,active=0,t=0,duration=0,playing=false,last=0,frame=0
let probeWidth=0

function text(){
  const [A,B]=rays
  const pair=kind==='return'
  const tag=pair?'Last Orbit   /   Arrival gap':kind==='twins'?'Sextant   /   Twin pulses':kind==='probe'?'Capture boundary':kind==='custom'?'Open experiment':'Kerr   /   a = 0.998 M'
  let title='',sub='',lesson='',note='',tip=''
  switch(kind){
    case 'return':{
      const delay=B.duration-A.duration
      title=finite(delay)+' map seconds'
      sub=finite(delay*clock)+' s on the receiver clock'
      lesson='Two ways home'
      note='Two pulses leave the Last Orbit receiver at the same instant. A turns with the hole. B goes against it. Each circles once and returns to the same clock. Their paths are unequal even before the receiver starts counting.'
      tip='Select the return time of A. B is still on the way. Now choose Shift on the graph. Which pulse reaches the higher local frequency?'
      break
    }
    case 'twins':
      title=finite(2*bladeAngle/rad,4)+'° apart'
      sub='A escapes · B spirals inward'
      lesson='One shot, two futures'
      note='The suit’s sextant fires these rays together. Both enter the north face of the disk, just '+finite((B.impacts[0].t-A.impacts[0].t)*1000,1)+' milliseconds apart on the map clock. Only A returns through the south face. By then B is winding close to the horizon.'
      tip='Select each disk entry in turn. Follow the Gap graph to see how close each ray comes to the horizon. Choose Fit to see where A goes after its second crossing.'
      break
    case 'edge':
      title='Only 0.36° apart'
      sub='One falls in. One gets away.'
      lesson='A vanishing margin'
      note='These directions straddle the capture boundary at a radius of 5 M. Both rays head west. B turns back out, while A starts to spiral with the hole as it falls.'
      tip='Choose ±0.002° and probe the edge again. The two paths stay close for longer. A trace can run out of time before reaching either cutoff.'
      break
    case 'shell':
      title='A shell of light'
      sub='Two radii, two inclined orbits'
      lesson='A sphere of possible paths'
      note='Both photons move in latitude while staying at a fixed radius. Rotation carries their paths around the spin axis. Such spherical photon orbits are unstable. The solver follows both to its time limit.'
      tip='Change the elevation of A by 1° and compare its radius with B. Restore brings back the original, unrounded directions.'
      break
    case 'vortex':
      title='Carried by the spin'
      sub='A starts with no angular momentum'
      lesson='Which way is forward?'
      note='A falls straight inward in its local frame. B starts out against the spin. Watch the signed turns of B change direction as the hole drags both rays east.'
      tip='Choose Turns on the graph. Then look from the pole and find the instant that B begins to turn with the hole.'
      break
    case 'zero':
      title='Below zero'
      sub='B carries negative energy'
      lesson='Inside the ergosphere'
      note='The emitter sits inside the copper mesh, where nothing can hover at fixed longitude. A has zero conserved energy to numerical precision. B has negative conserved energy. Nearby observers measure positive light frequencies for both.'
      tip='Compare Shift with the conserved E in the table below. B initially moves outward. Scrub the radius graph to see how far it gets.'
      break
    case 'pole':
      title='Across the axis'
      sub='A crosses the north pole'
      lesson='An abrupt half turn'
      note='The first ray passes over the spin axis. Its position changes smoothly even where longitude is undefined. The solver assigns a positive half turn to this meridian crossing.'
      tip='Watch the jump on the Turns graph. Zoom in and drag to orbit around the upper part of the path. Then give A a little eastward aim.'
      break
    case 'probe':
      title='±'+probeWidth+'°'
      sub='A inside · B outside'
      lesson='Either side of a critical ray'
      note='The two launches tip away from the same unstable trajectory by equal angles. The dark side tends toward capture. The other side tends toward escape. The displayed endpoints come from the finite game trace.'
      tip='Try a smaller angle and probe again. Compare the time both rays spend at nearly constant radius before they separate.'
      break
    case 'custom':
      title='Your light paths'
      sub='A · '+titles[A.result]+'     B · '+titles[B.result]
      lesson='Read your experiment'
      note='Each direction is measured in the local frame of a source with zero angular momentum. The aim chart follows the selected ray. A second marker appears when both sources coincide.'
      tip='Change the source radius to see the capture area expand or contract. Share position moves the other source to this one. The two local directions stay independent.'
      break
  }
  show('tag',tag);show('headline',title);show('secondary',sub)
  show('lesson',lesson);show('note',note);show('tip',tip)
  show('map-alt',note+' '+rays.map((r,i)=>letter(i)+' reaches '+finite(r.nearest.r)+' M. '+titles[r.result]+' at '+finite(r.duration)+' seconds.').join(' '))
}
function say(s:string){show('announce',s)}
function report(){
  const summary=rays.map((r,i)=>letter(i)+', '+titles[r.result]+' at '+finite(r.duration)+' seconds.')
  say(summary.join(' '))
}
function label(){
  for(const b of document.querySelectorAll<HTMLElement>('[data-ray]')){
    b.setAttribute('aria-pressed',String(Number(b.dataset.ray)===active))
  }
  $('editor').dataset.color=active?'b':'a'
}
function updateChart(){
  sky.draw(rays,active)
  const captured=100*sky.cone.fraction
  show('capture',finite(captured,2)+'%')
  show('escape',finite(100-captured,2)+'%')
}
function activate(i:number){
  active=i
  label();updateChart();updateInputs()
}
function metric(){return select('axis').value as Axis}
function fromPair(p:Pair):Rays{return [new Ray(p[0]),new Ray(p[1])]}
function reset(id:Preset){
  which=kind=id
  active=0;sync.checked=id!=='shell'&&id!=='pole'
  dir.value='1';offset.value='.18';select('axis').value=id==='vortex'||id==='pole'?'turns':id==='zero'?'shift':id==='twins'?'gap':'r'
  const pair=fromPair(presets(id))
  t=id==='twins'?pair[0].impacts[1].t:initial[id]
  change(pair,true)
  report()
}
function change(pair:Rays,fit:boolean){
  pause()
  rays=pair
  duration=Math.max(...rays.map(r=>r.duration))
  t=clamp(t,0,duration)
  scrub.max=String(duration)
  for(const b of keys)b.setAttribute('aria-pressed',String(b.dataset.preset===which))
  select('compact').value=which
  scene.set(rays,fit)
  if(kind==='twins')scene.view('near')
  show('hint',kind==='custom'?'Fit to see both paths':'Drag to orbit · Pick a path to seek')
  label();updateChart();updateInputs()
  for(const [i,r] of rays.entries()){
    show('tag'+i,launchCaption(r))
    show('min'+i,finite(r.nearest.r)+' M')
    $('min'+i).title='Visit the closest point at '+finite(r.nearest.t)+' s'
    show('end'+i,titles[r.result]+' · '+finite(r.duration,2)+'\u00a0s')
    const isTurn=r.nearest.t>0&&r.nearest.t<r.duration
    $('min'+i).setAttribute('aria-label','Ray '+letter(i)+(isTurn?' periapsis ':' minimum radius ')+finite(r.nearest.r)+' M at '+finite(r.nearest.t)+' seconds')
    $('end'+i).setAttribute('aria-label','Ray '+letter(i)+' '+titles[r.result]+' at '+finite(r.duration)+' seconds')
    for(const key of ['E','L','Q'] as const)show(key+i,finite(r.path[key],6))
  }
  const events=rays.flatMap((r,i)=>r.impacts.map(hit=>({...hit,i}))).sort((a,b)=>a.t-b.t)
  const entries=$('entries')
  entries.hidden=!events.length
  entries.replaceChildren()
  for(const {i,side,r,t:at} of events){
    const link=document.createElement('button')
    link.className='jump '+(i?'b':'a')
    link.textContent=letter(i)+' '+side+' · '+finite(at)+' s'
    link.title='Disk entry at '+finite(r)+' M'
    link.setAttribute('aria-label','Ray '+letter(i)+' enters the '+side+' face of the disk at '+finite(at)+' seconds, radius '+finite(r)+' M')
    link.onclick=()=>{activate(i);visit(at)}
    entries.append(link)
  }
  text();profile.set(rays,metric());time()
}
function tick(now:number){
  if(!playing)return
  t=clamp(t+Number(dir.value)*(now-last)*.001,0,duration)
  last=now;time()
  if(t===0&&+dir.value<0||t===duration&&+dir.value>0){pause();report()}
  else frame=requestAnimationFrame(tick)
}
function pause(){
  cancelAnimationFrame(frame)
  playing=false
  $('play').setAttribute('aria-label','Play')
  document.querySelector('#glyph')!.setAttribute('d','M6 4V20L20 12Z')
}
function start(){
  if(+dir.value>0&&t>=duration)t=0
  if(+dir.value<0&&t<=0)t=duration
  playing=true;last=performance.now()
  $('play').setAttribute('aria-label','Freeze')
  document.querySelector('#glyph')!.setAttribute('d','M8 4V20M16 4V20')
  frame=requestAnimationFrame(tick)
}
function toggle(){if(playing)pause();else start()}
function fire(){
  pause()
  if(+dir.value<0)dir.value=String(-Number(dir.value))
  t=0;time();start()
}
function visit(at:number){
  pause();t=clamp(at,0,duration);time()
}
function units(){
  if(!$<HTMLDetailsElement>('numbers').open)return
  const mass=input('mass')
  if(!mass.validity.valid||!mass.value){
    show('units','Enter a mass between 1 and 10¹² Suns.')
    show('si','');return
  }
  const {seconds,kilometres}=physical(+mass.value)
  show('units','At this mass, one M spans '+short(kilometres,6)+' km or '+short(seconds,6)+' seconds.')
  show('si','Elapsed '+short(t/second*seconds,6)+' s in coordinate time. Radius of A '+short(kilometres*rays[0].head.r,6)+' km. Radius of B '+short(kilometres*rays[1].head.r,6)+' km.')
}
function time(){
  show('now',finite(t)+' s')
  show('timeM',finite(t/second,2)+' M')
  scrub.value=String(t)
  for(const [i,r] of rays.entries()){
    const p=r.read(t)
    show('r'+i,finite(p.r)+' M')
    show('shift'+i,finite(p.shift,p.shift>100?1:3)+'×')
    show('turns'+i,finite(p.turns))
    $('end'+i).classList.toggle('arrived',t>=r.duration)
  }
  scrub.setAttribute('aria-valuetext',finite(t)+' map seconds')
  units();scene.draw();profile.draw(rays,t)
}
function directionEdit(dir:Direction){
  const pair=[...rays] as Rays
  pair[active]=new Ray({dir,source:rays[active].launch.source})
  kind='custom';change(pair,false)
}
function sources(newSource:Launch['source']){
  const pair=[...rays] as Rays
  for(const [i,r] of rays.entries()){
    if(i!==active&&!sync.checked)continue
    const {dir,source}=r.launch
    if(source.r===newSource.r&&source.lat===newSource.lat&&source.lon===newSource.lon)continue
    pair[i]=new Ray({source:{...newSource},dir})
  }
  if(pair[0]===rays[0]&&pair[1]===rays[1])return
  kind='custom';change(pair,false)
}
function probe(){
  const {dir}=rays[active].launch
  probeWidth=+offset.value
  const pair=sky.cone.bracket(dir,probeWidth)
  sync.checked=true;kind='probe';active=0
  const paths=fromPair(pair)
  t=.35*Math.min(...paths.map(r=>r.duration))
  change(paths,true);report()
}
function exportCSV(){
  const lines=['ray,outcome,source_r_M,source_lat_deg,source_lon_deg,azimuth_deg,elevation_deg,E,L_per_M,Q_per_M2,map_s,t_M,r_M,x_M,y_M,z_M,turns,shift,disk_entry']
  for(const [i,ray] of rays.entries()){
    const {source,dir}=ray.launch,{az,el}=angles(dir),{E,L,Q}=ray.path
    const lead=[letter(i),ray.result,source.r,source.lat,source.lon,az,el,E,L,Q]
    const events=ray.impacts.map(hit=>ray.path.read(hit.t,photonPoint()))
    const samples=ray.points.concat(events).sort((a,b)=>a.t-b.t)
    for(const {p,r,t,turns,shift} of samples){
      const side=ray.impacts.find(hit=>hit.t===t)?.side??''
      lines.push([...lead,t,t/second,r,p.x/MASS,p.y/MASS,p.z/MASS,turns,shift,side].join(','))
    }
  }
  const link=document.createElement('a')
  link.download='Kerr-'+kind+'.csv'
  link.href=URL.createObjectURL(new Blob([lines.join('\r\n')+'\r\n'],{type:'text/csv'}))
  document.body.append(link);link.click();link.remove()
  setTimeout(()=>URL.revokeObjectURL(link.href),60000)
}

// Each slider has a companion editor. Keep the full direction and source
// until that particular control actually changes. This matters on the shell.
type Field='r'|'lat'|'lon'|'az'|'el'
const fields:[Field,string,number,number][]=[
  ['az','Azimuth',-180,180],['el','Elevation',-90,90],
  ['r','Radius',minimum,maximum],['lat','Latitude',-90,90],['lon','Longitude',-180,180]
]
const slope=Math.log((maximum-horizon)/(minimum-horizon))
const encode=(k:Field,v:number,lo:number,hi:number)=>k==='r'?Math.log((v-horizon)/(minimum-horizon))/slope:(v-lo)/(hi-lo)
const decode=(k:Field,f:number,lo:number,hi:number)=>k==='r'?horizon+(minimum-horizon)*Math.exp(f*slope):lo+(hi-lo)*f
function getValue(k:Field){
  const {source,dir}=rays[active].launch
  return k==='az'||k==='el'?angles(dir)[k]:source[k]
}
function assign(k:Field,v:number){
  const {source,dir}=rays[active].launch
  if(k==='az'||k==='el'){
    const values=angles(dir)
    values[k]=v
    directionEdit(direction(values.az,values.el))
  }else sources({...source,[k]:v})
}
function updateInputs(){
  for(const [k,,lo,hi] of fields){
    const value=getValue(k),n=input(k),f=input(k+'-slide')
    n.value=String(Number(value.toFixed(5)))
    f.value=String(Math.round(1e6*encode(k,value,lo,hi)))
    f.setAttribute('aria-valuetext',finite(value)+(k==='r'?' M':' degrees'))
  }
}
for(const [k,title,lo,hi] of fields){
  const unit=k==='r'?'M':'°',area=$(k==='az'||k==='el'?'direction':'source')
  const row=document.createElement('div')
  row.className='inputrow'
  row.innerHTML='<label for="'+k+'">'+title+'</label><input aria-label="'+title+' slider" id="'+k+'-slide" type="range" min="0" max="1000000"><div><input id="'+k+'" type="number" min="'+lo+'" max="'+hi+'" step="any" aria-label="'+title+' in '+(unit==='M'?'M':'degrees')+'"><i>'+unit+'</i></div>'
  area.append(row)
  const f=input(k+'-slide'),n=input(k)
  f.oninput=()=>assign(k,clamp(Number(decode(k,+f.value/1e6,lo,hi).toFixed(5)),lo,hi))
  const edit=(e:KeyboardEvent)=>{
    const sign=e.key==='ArrowUp'||e.key==='ArrowRight'&&e.target===f?1:e.key==='ArrowDown'||e.key==='ArrowLeft'&&e.target===f?-1:0
    if(!sign)return
    e.preventDefault()
    assign(k,clamp(getValue(k)+sign*(k==='r'?e.shiftKey?.001:.1:e.shiftKey?.01:1),lo,hi))
  }
  f.onkeydown=edit
  n.onkeydown=e=>{
    if(e.key==='Enter')n.blur()
    else if(e.key==='Escape'){updateInputs();n.blur()}
    else edit(e)
  }
  n.onchange=()=>{
    if(!n.value){updateInputs();return}
    const value=clamp(Number((+n.value).toFixed(6)),lo,hi)
    if(value!==Number(getValue(k).toFixed(5)))assign(k,value)
    else updateInputs()
  }
}
for(const i of [0,1]){
  const cls=i?'b':'a'
  const row=document.createElement('tr')
  row.className=cls
  row.innerHTML='<th scope="row"><button data-ray="'+i+'" class="ray" aria-label="Select ray '+letter(i)+'">'+letter(i)+'<span id="tag'+i+'"></span></button></th>'+
    ['r','shift','turns'].map(field=>'<td id="'+field+i+'"></td>').join('')+
    '<td><button class="jump" id="min'+i+'"></button></td><td><button class="jump" id="end'+i+'"></button></td>'
  document.querySelector('#readings tbody')!.append(row)
  $('min'+i).onclick=()=>{activate(i);visit(rays[i].nearest.t)}
  $('end'+i).onclick=()=>{activate(i);visit(rays[i].duration)}
  const data=document.createElement('tr')
  data.className=cls
  data.innerHTML='<th scope="row">'+letter(i)+'</th>'+['E','L','Q'].map(k=>'<td id="'+k+i+'"></td>').join('')
  document.querySelector('#constants tbody')!.append(data)
}
for(const b of keys){
  const preset=b.dataset.preset as Preset
  b.onclick=()=>reset(preset)
  select('compact').add(new Option(b.firstElementChild!.textContent+' · '+b.lastChild!.textContent,preset))
}
for(const b of document.querySelectorAll<HTMLElement>('[data-ray]'))b.onclick=()=>activate(+b.dataset.ray!)
select('compact').onchange=()=>reset(select('compact').value as Preset)
$('restore').onclick=()=>reset(which)
for(const mode of ['fit','near','pole'] as const)$(mode).onclick=()=>{scene.view(mode);scene.draw()}
$('plus').onclick=()=>{scene.zoom(1.3);scene.draw()}
$('minus').onclick=()=>{scene.zoom(1/1.3);scene.draw()}
$('fire').onclick=fire;$('play').onclick=toggle
$('prev').onclick=()=>visit(t-.1);$('next').onclick=()=>visit(t+.1)
sync.onchange=()=>{if(sync.checked)sources(rays[active].launch.source)}
$('probe').onclick=probe
$('mass').oninput=units
$('numbers').addEventListener('toggle',units)
$('csv').onclick=exportCSV
scrub.oninput=()=>visit(+scrub.value)
scrub.onpointerdown=pause
scrub.onkeydown=e=>{
  const sign=e.key==='ArrowRight'||e.key==='ArrowUp'?1:e.key==='ArrowLeft'||e.key==='ArrowDown'?-1:0
  if(sign){e.preventDefault();visit(t+sign*(e.shiftKey?1:.1))}
}
function graphs(){profile.set(rays,metric());profile.draw(rays,t);updateChart()}
select('axis').onchange=graphs
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
document.addEventListener('keydown',e=>{
  if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement)return
  switch(e.key.toLowerCase()){
    case 'r':fire();break
    case 'k':toggle();break
    case ',':visit(t-.1);break
    case '.':visit(t+.1);break
    case '1':activate(0);break
    case '2':activate(1);break
    default:return
  }
  e.preventDefault()
})
reset(location.hash==='#twins'?'twins':'return')
const observer=new ResizeObserver(graphs)
observer.observe($('profile'));observer.observe($('sky'))
document.fonts.ready.then(()=>{graphs();scene.set(rays,false);scene.draw()})
