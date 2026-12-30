// The two canvases share a fixed-step source. The map orbits a local
// coordinate system, never interpolating across a change of universe.
const $=id=>document.getElementById(id)
const TAU=2*Math.PI
const pad=n=>String(n).padStart(2,'0')
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n))
const text=(id,t)=>{if($(id).textContent!==t)$(id).textContent=t}
const at=(p,q,t)=>p+(q-p)*t
const polar=(x,y,r,t)=>[x+r*Math.cos(t),y+r*Math.sin(t)]
const data=JSON.parse($('data').textContent)
const {frames,hz,chapters,timers,jumps,stride}=data
function decode(s){
  if(Uint8Array.fromBase64)return Uint8Array.fromBase64(s)
  const bytes=atob(s),out=new Uint8Array(bytes.length)
  for(let i=0;i<out.length;i++)out[i]=bytes.charCodeAt(i)
  return out
}
const packed=new DataView(decode(data.trace).buffer)
delete data.trace
$('data').remove()
if(stride!==38||packed.byteLength!==stride*frames)throw Error('Incomplete record')
const pos=(i,k)=>packed.getFloat32(stride*i+4*k,true)
const aim=(i,k)=>packed.getInt16(stride*i+24+2*k,true)/32767
const flags=i=>packed.getUint16(stride*i+35,true)
const motion=i=>((flags(i)>>9)&3)-1
const age=i=>(flags(i)>>11)&3
const hasGoal=i=>!(flags(i)&16384)
const speed=i=>packed.getUint16(stride*i+33,true)/100
const world=i=>(packed.getUint32(stride*i+30,true)&0xffffff)/10000
const loan=i=>timers.find(s=>s.start<=i&&s.start+s.ticks.length>i)
const section=i=>chapters.findIndex(c=>i<c.end)
const chapterAngle=TAU/chapters.length
const firstAngle=-Math.PI/2
const tints={0:'#80dbf2',1:'#f9d093','-1':'#f49781',2:'#c4acf7'}
const peak=chapters.reduce((top,c)=>{
  let n=0
  for(let i=c.frame;i<c.end;i++)n=Math.max(n,speed(i))
  c.peak=n
  c.parts=[c.frame,...jumps.filter(j=>j>c.frame&&j<c.end),c.end]
  return Math.max(n,top)
},1)

function disc(g,x,y,r,color){
  g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,TAU);g.fill()
}
function arc(g,x,y,r,start,end,color,width=1){
  g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.arc(x,y,r,start,end);g.stroke()
}
function line(g,a,b,color,width=1){
  g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.moveTo(...a);g.lineTo(...b);g.stroke()
}
function halo(g,x,y,r,stops){
  const grad=g.createRadialGradient(x,y,0,x,y,r)
  for(const [f,c] of stops)grad.addColorStop(f,c)
  disc(g,x,y,r,grad)
}
function rhombus(g,x,y,r,color){
  g.strokeStyle=color;g.lineWidth=1.2;g.beginPath()
  g.moveTo(x-r,y);g.lineTo(x,y-r);g.lineTo(x+r,y);g.lineTo(x,y+r);g.closePath();g.stroke()
}
// Only the current marker moves. Cache the fine engraved lines and the
// rest of the flight until the navigator selects a new chart or turns it.
function surface(canvas,width,height){
  const d=clamp(devicePixelRatio||1,1,2)
  canvas.width=Math.round(width*d);canvas.height=Math.round(height*d)
  const g=canvas.getContext('2d')
  g.setTransform(d,0,0,d,0,0)
  return g
}
// The glass and sky are decoration. Cache this plate separately so turning
// the dial only recomputes projected positions and graduations.
function backdrop(g,w,h,compact){
  let state=832751
  const noise=()=>(state=Math.imul(1664525,state)+1013904223>>>0)/4294967296
  const table=Float32Array.from({length:65536},()=>noise())
  function sample(x,y){
    const a=Math.floor(x),b=Math.floor(y)
    let u=x-a,v=y-b
    u=u*u*(3-2*u);v=v*v*(3-2*v)
    const k=a&255,l=(a+1)&255,m=(b&255)<<8,n=((b+1)&255)<<8
    return at(at(table[k+m],table[l+m],u),at(table[k+n],table[l+n],u),v)
  }
  const fog=document.createElement('canvas')
  const fw=fog.width=Math.min(512,Math.round(w*.66))
  const fh=fog.height=Math.round(h*fw/w)
  const layer=fog.getContext('2d'),pixels=layer.createImageData(fw,fh)
  for(let y=0,j=0;y<fh;y++)for(let x=0;x<fw;x++,j+=4){
    const u=(x-.5*fw)/fh,v=y/fh-.5,d=Math.hypot(u,v)
    const dust=sample(4*u,6*v+1)-.5
    const z=v+.36*u+.26*dust+.114*(sample(13*u,19*v)-.5)
    const grain=sample(36*z,24*u)*.48+sample(76*u,34*v)*.27+sample(112*z,119*v)*.19+.06*noise()
    const clusters=.32+sample(6*u+1,8*z)**2
    const gas=Math.exp(-5.2*Math.abs(z))*grain*grain*clusters*(compact?.54:1)
    const cold=Math.min(1,.66+u*.7+v*.6)
    const limb=Math.exp(-60*Math.abs(.45-d))*(compact?0:.44)
    const deep=Math.exp(-4*d*d)
    pixels.data[j]=4+deep*10+gas*(35+35*(1-cold))+2*limb
    pixels.data[j+1]=10+deep*21+gas*(40+23*cold)+12*limb
    pixels.data[j+2]=17+deep*28+gas*(47+52*cold)+21*limb
    pixels.data[j+3]=255
  }
  layer.putImageData(pixels,0,0)
  g.drawImage(fog,0,0,w,h)
  for(let i=0;i<w*h/200;i++){
    const x=noise()*w,y=noise()*h
    const s=noise()**6
    if(s>.88)halo(g,x,y,5,[[0,'#9fcdff33'],[1,'#4d9bfb00']])
    if(s>.993){
      line(g,[x-5,y],[x+5,y],'#b6edff54',.6)
      line(g,[x,y-3],[x,y+3],'#eaffff66',.5)
    }
    disc(g,x,y,.4+.54*s,'rgba(193,222,243,'+(.14+.54*s)+')')
  }
  for(const x of [8,w-8])for(const y of [8,h-8]){
    line(g,[x,y],[x+(x<w/2?10:-10),y],'#8ba2bb44')
    line(g,[x,y],[x,y+(y<h/2?10:-10)],'#8ba2bb44')
  }
}
function dial(g,x,y,r,c,controls){
  const labelR=r-18
  const mid=r-39
  const edge=mid-12
  const space=.015
  const bands=clamp(Math.ceil(chapterAngle*mid),26,110)
  const glass=g.createRadialGradient(x,y,0,x,y,r)
  for(const [t,color] of [[0,'#0610193b'],[.65,'#0b1f2f69'],[.74,'#0c24395e'],
    [.79,'#15405b33'],[.825,'#05111f66'],[.972,'#0717239c'],[.999,'#16465b3b']]){
    glass.addColorStop(t,color)
  }
  disc(g,x,y,r,glass)
  arc(g,x,y,mid,0,TAU,'#78c6d721')
  arc(g,x,y,edge,0,TAU,'#68a6c649',.6)
  arc(g,x,y,edge-4,0,TAU,'#89bdd620',.75)
  for(const [n,ch] of chapters.entries()){
    const current=ch===c
    const start=firstAngle+n*chapterAngle,end=start+chapterAngle
    const [X,Y]=polar(x,y,labelR,(start+end)/2)
    const btn=controls[n]
    btn.style.left=X+'px';btn.style.top=Y+'px'
    const lo=start+space,hi=end-space
    const color=current?'#ffcf96':'#98dbf3ac'
    if(current)halo(g,X,Y,36,[[0,'#f281272c'],[1,'#f2812700']])
    arc(g,x,y,mid,lo,hi,current?'#ffd493':'#76a1b06b',current?1.5:.66)
    arc(g,x,y,r-1,lo,hi,current?'#ffd493':'#99ccdf69',current?1.8:.8)
    arc(g,x,y,r-4,lo,hi,current?'#ffb35965':'#8bcff82a',.7)
    line(g,polar(x,y,mid-2,start),polar(x,y,labelR+2,start),'#92b8c799',.66)
    for(let j=0;j<bands;j++){
      let top=0
      for(let i=Math.floor(at(ch.frame,ch.end,j/bands));i<at(ch.frame,ch.end,(j+1)/bands);i++)top=Math.max(speed(i),top)
      const a=at(lo,hi,j/bands)
      line(g,polar(x,y,mid-1,a),polar(x,y,mid-1-9*top/peak,a),color,.8)
    }
    for(let j=0;j<10;j++){
      const a=at(start,end,j/10)
      line(g,polar(x,y,edge-3,a),polar(x,y,edge-(j===0?10:j===5?7:5),a),j?'#6fbaca66':'#aeddeb',.64)
    }
  }
  return edge-12
}
// A faint ruled plane connects each sample to the local mid-height. Its
// projection turns with the flight. Each spoke has an exact world scale.
function graticule(g,p,r,R,cx,cy){
  const origin=p(0,0,0)
  for(const k of [.2,.4,.6,.8,1,1.2]){
    g.beginPath()
    for(let j=0;j<=240;j++){
      const a=TAU*j/240
      g.lineTo(...p(k*R*Math.cos(a),0,k*R*Math.sin(a)))
    }
    g.strokeStyle=k===1?'#8bc2d746':'#6fbdda26';g.lineWidth=k===1?1:.65;g.stroke()
  }
  for(let j=0;j<72;j++){
    const angle=TAU*j/72
    const [x,z]=polar(0,0,R,angle)
    const start=j%9===0?0:j%3===0?.78:.965
    line(g,p(x*start,0,z*start),p(1.04*x,0,1.04*z),j%9===0?'#73b2c454':'#84a9be58',.7)
  }
  g.setLineDash([1,4])
  line(g,p(0,-R,0),p(0,R,0),'#9dd8db67')
  g.setLineDash([])
  disc(g,...origin,2,'#97d6ed6a')
  arc(g,cx,cy,r*.65,0,TAU,'#73b2c41a',.75)
  arc(g,cx,cy,r*.34,0,TAU,'#73b2c41a',.75)
}
function projectPath(g,state,angle,tilt,buttons){
  const {w,h,mini,c,start,end}=state
  const cx=w*.5,cy=h*.5
  const outer=Math.min(w,h)*.5-5
  const r=mini?outer*.95:dial(g,cx,cy,outer,c,buttons)
  const low=[Infinity,Infinity,Infinity],high=[-Infinity,-Infinity,-Infinity]
  for(let i=start;i<end;i++){
    for(let k=0;k<3;k++){
      const v=pos(i,k),q=hasGoal(i)?pos(i,k+3):v
      low[k]=Math.min(low[k],v,q)
      high[k]=Math.max(high[k],v,q)
    }
  }
  const mid=low.map((x,k)=>.5*(x+high[k]))
  const yaw=angle,co=Math.cos(yaw),si=Math.sin(yaw)
  const u=Math.cos(tilt),v=Math.sin(tilt)
  const dir=(x,y,z)=>[x*co+z*si,(z*co-x*si)*v-y*u]
  const pilot=i=>[pos(i,0)-mid[0],pos(i,1)-mid[1],pos(i,2)-mid[2]]
  const objective=i=>[pos(i,3)-mid[0],pos(i,4)-mid[1],pos(i,5)-mid[2]]
  let radius=.01
  for(let i=start;i<end;i++){
    radius=Math.max(radius,Math.hypot(...pilot(i)))
    if(hasGoal(i))radius=Math.max(radius,Math.hypot(...objective(i)))
  }
  const scale=r*.88/radius
  const p=(x,y,z)=>{
    const [X,Y]=dir(x,y,z)
    return [cx+scale*X,cy+scale*Y]
  }
  const goal=i=>p(...objective(i))
  const facing=i=>dir(aim(i,0),aim(i,1),aim(i,2))
  const target=73/scale
  const units=10**Math.floor(Math.log10(target))
  const bar=units*(target/units>=5?5:target/units>=2?2:1)
  text('scale',bar+' m')
  $('scale').style.setProperty('--span',scale*bar+'px')
  const n=end-start
  const route=new Float32Array(n*2)
  const xy=i=>[route[(i-start)*2],route[(i-start)*2+1]]
  g.save()
  if(!mini){g.beginPath();g.arc(cx,cy,r+5,0,TAU);g.clip()}
  graticule(g,p,r,radius,cx,cy)
  const spacing=Math.ceil(n/155)
  const floor=new Path2D(),path=new Path2D(),rays=new Path2D()
  for(let i=start;i<end;i++){
    const [x,y,z]=pilot(i)
    const pt=p(x,y,z),index=i-start
    route[2*index]=pt[0];route[2*index+1]=pt[1]
    path.lineTo(...pt)
    const anchor=p(x,0,z)
    floor.lineTo(...anchor)
    if(index%spacing===0){rays.moveTo(...pt);rays.lineTo(...anchor)}
  }
  // Connect consecutive, nearby samples only. An objective can jump from
  // one object to another while the suit stays in the same coordinate set.
  g.lineJoin='round'
  g.strokeStyle='#74bec227';g.lineWidth=.8;g.stroke(rays)
  g.strokeStyle='#95c7ec40';g.lineWidth=1;g.setLineDash([2,4]);g.stroke(floor)
  g.setLineDash([])
  const track=new Path2D()
  let prev=null
  for(let i=start;i<end;i++){
    if(!hasGoal(i)){prev=null;continue}
    const [x,y]=goal(i)
    if(!prev||Math.hypot(x-prev[0],y-prev[1])>5)track.moveTo(x,y)
    else track.lineTo(x,y)
    prev=[x,y]
  }
  g.strokeStyle='#59c2de51';g.lineWidth=1.2;g.stroke(track)
  for(const [color,width] of [['#39dfff12',14],['#69d4ff25',6],['#99e9ff',1.65]]){
    g.strokeStyle=color;g.lineWidth=width;g.stroke(path)
  }
  for(const [f,kind] of c.marks)if(f>=start&&f<end){
    const [x,y]=xy(f)
    disc(g,x,y,2.8,'#092035')
    disc(g,x,y,1.55,kind==='loan'?'#ffdfaa':'#c5faff')
  }
  for(const i of [start,end-1]){
    const [x,y]=xy(i)
    disc(g,x,y,3,'#a9def4')
    arc(g,x,y,5,0,TAU,'#b3e1eb9a')
  }
  g.restore()
  return {route,goal,facing,xy,scale,r}
}

class Atlas{
  constructor(jump){
    this.canvas=$('chart')
    this.paper=document.createElement('canvas')
    this.sky=document.createElement('canvas')
    this.controls=chapters.map((c,n)=>{
      const button=document.createElement('button')
      button.textContent=pad(n+1)
      button.title=c.title
      button.setAttribute('aria-label','Chapter '+(n+1)+' · '+c.title)
      button.onclick=()=>jump(c.frame)
      button.onpointerenter=()=>text('hint',c.title)
      button.onpointerleave=()=>text('hint','Drag to turn')
      $('ring').append(button)
      return button
    })
    this.dirty=true
    let drag=null
    const node=this.canvas
    node.onpointerdown=e=>{
      if(e.button!==0||!e.isPrimary)return
      node.setPointerCapture(e.pointerId)
      drag={x:e.clientX,y:e.clientY,turn:this.turn,tilt:this.tilt,moved:false}
    }
    node.onpointermove=e=>{
      if(!drag||!node.hasPointerCapture(e.pointerId))return
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y
      if(!drag.moved&&Math.hypot(dx,dy)<4)return
      drag.moved=true
      this.orbit(drag.turn+dx*.012,drag.tilt+dy*.012)
    }
    node.onpointerup=e=>{
      if(!drag||!e.isPrimary)return
      if(!drag.moved&&this.part){
        const bounds=node.getBoundingClientRect(),x=e.clientX-bounds.x,y=e.clientY-bounds.y
        const {route,start,end}=this.part
        let best=14,frame=-1
        for(let j=0;j<end-start;j++){
          const d=Math.hypot(route[2*j]-x,route[2*j+1]-y)
          if(d<best){best=d;frame=start+j}
        }
        if(frame>=0)jump(frame)
      }
      drag=null
    }
    node.onlostpointercapture=()=>{drag=null}
    node.onkeydown=e=>{
      if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return
      e.preventDefault();e.stopPropagation()
      this.orbit(this.turn+.14*((e.key==='ArrowRight')-(e.key==='ArrowLeft')),
                 this.tilt+.14*((e.key==='ArrowDown')-(e.key==='ArrowUp')))
    }
    $('fit').onclick=()=>this.orbit(this.home,.66)
    $('over').onclick=()=>this.orbit(this.home,this.tilt===Math.PI/2?.66:Math.PI/2)
    new ResizeObserver(()=>this.repaint()).observe(node)
  }
  orbit(turn,tilt){
    this.turn=turn;this.tilt=clamp(tilt,-Math.PI/2,Math.PI/2)
    this.repaint()
  }
  repaint(){
    this.dirty=true
    if(!this.request)this.request=requestAnimationFrame(()=>{
      this.request=0
      if(this.frame!==undefined)this.show(this.frame)
    })
  }
  show(i){
    this.frame=i
    const c=chapters[section(i)],mini=$('instrument').classList.contains('film')
    const k=c.parts.findIndex(v=>v>i)
    const start=c.parts[k-1],end=c.parts[k]
    const node=this.canvas
    if(this.part?.start!==start){
      const dx=pos(end-1,0)-pos(start,0),dz=pos(end-1,2)-pos(start,2)
      this.home=Math.atan2(dz,dx)+.65
      this.turn=this.home;this.tilt=.66
      this.dirty=true
      text('sector',c.parts.length>2?'Chart '+k+' / '+(c.parts.length-1):'Local chart')
    }
    if(this.dirty||this.part?.mini!==mini){
      const w=node.clientWidth,h=node.clientHeight
      if(w<100||h<100)return
      this.dirty=false
      this.g=surface(node,w,h)
      const g=surface(this.paper,w,h)
      if(w!==this.part?.w||h!==this.part?.h||mini!==this.part?.mini)
        backdrop(surface(this.sky,w,h),w,h,mini)
      g.drawImage(this.sky,0,0,w,h)
      const block={start,end,c,w,h,mini}
      this.part={...block,...projectPath(g,block,this.turn,this.tilt,this.controls)}
      $('over').setAttribute('aria-pressed',String(this.tilt===Math.PI/2))
    }
    const g=this.g,{goal,facing,xy,w,h,r,route}=this.part
    g.clearRect(0,0,w,h);g.drawImage(this.paper,0,0,w,h)
    if(!mini){
      const a=firstAngle+chapterAngle*(section(i)+(i-c.frame)/(c.end-c.frame))
      const pt=polar(w*.5,h*.5,r+12,a)
      line(g,polar(w*.5,h*.5,r+4,a),polar(w*.5,h*.5,r+25,a),'#ffdfa5',1.6)
      disc(g,...pt,2.05,'#ffe8bb')
    }
    const [x,y]=xy(i)
    g.lineCap='round'
    g.beginPath()
    for(let j=0;j<=i-start;j++)g.lineTo(route[2*j],route[2*j+1])
    g.lineWidth=2.15;g.strokeStyle='#ffca84';g.stroke()
    const size=mini?.78:1
    if(hasGoal(i)){
      const [X,Y]=goal(i)
      halo(g,X,Y,25*size,[[0,'#abfaff77'],[.22,'#24d3fa49'],[1,'#168cff00']])
      g.setLineDash([4,6])
      line(g,[x,y],[X,Y],'#a1d0df88')
      g.setLineDash([])
      rhombus(g,X,Y,8*size,'#93f1ff')
      disc(g,X,Y,1.75,'#bdf6ff')
    }
    const [ax,ay]=facing(i)
    halo(g,x,y,46*size,[[0,'#ffe3a9cb'],[.18,'#ffa65076'],[.52,'#eb8c3223'],[1,'#ffb45400']])
    g.save();g.translate(x,y);g.scale(size,size)
    arc(g,0,0,15.5,0,TAU,'#ffd9a38c',.85)
    if(Math.hypot(ax,ay)>.025){
      g.rotate(Math.atan2(ay,ax))
      const L=25+34*Math.hypot(ax,ay)
      const ray=g.createLinearGradient(7,0,L,0)
      ray.addColorStop(0,'#ffc67f63');ray.addColorStop(1,'#ed975400')
      g.fillStyle=ray;g.beginPath();g.moveTo(1,0);g.lineTo(L,-.35*L);g.lineTo(L,.35*L);g.closePath();g.fill()
      line(g,[11,0],[L,0],'#ffcd858c')
      g.fillStyle='#ffdea6';g.strokeStyle='#442610';g.lineWidth=1.5;g.beginPath()
      g.moveTo(11,0);g.lineTo(-8,-6);g.lineTo(-4,0);g.lineTo(-8,6);g.closePath();g.stroke();g.fill()
    }else disc(g,0,0,5,'#ffdfa5')
    g.restore()
  }
}
function drawRibbon(c){
  const canvas=$('ribbon'),w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h||!c)return
  const g=surface(canvas,w,h)
  const x=f=>(f-c.frame)*w/(c.end-c.frame-1)
  for(let i=0;i<=10;i++){
    const u=i*w*.1
    line(g,[u,h],[u,h-(i%5===0?15:6)],'#a0bdd754')
  }
  for(let i=c.frame;i<c.end;){
    const mode=motion(i)
    let until=i+1
    while(until<c.end&&motion(until)===mode)until++
    if(mode){
      g.fillStyle=tints[mode]+'18';g.fillRect(x(i),0,x(until)-x(i),h)
      g.fillStyle=tints[mode];g.fillRect(x(i),h-2,x(until)-x(i),2)
    }
    i=until
  }
  const path=new Path2D()
  for(let i=c.frame;i<c.end;i++)path.lineTo(x(i),h-6-speed(i)/Math.max(1,c.peak)*(h-17))
  g.strokeStyle='#8adbe9';g.lineWidth=1.2;g.stroke(path)
  path.lineTo(w,h);path.lineTo(0,h);path.closePath()
  const fade=g.createLinearGradient(0,6,0,h)
  fade.addColorStop(0,'#61b7cc70');fade.addColorStop(1,'#549dc510')
  g.fillStyle=fade;g.fill(path)
  for(const [i,kind] of c.marks){
    const color=kind==='loan'?'#93f1ff':'#ffcc8d'
    line(g,[x(i),h],[x(i),6],color+'58',.8)
    disc(g,x(i),6,1.8,color)
  }
  for(const i of bookmarks)if(i>=c.frame&&i<c.end){
    const y=h-9
    disc(g,x(i),y,4,'#091623')
    rhombus(g,x(i),y,4,'#ffcd91')
  }
}
