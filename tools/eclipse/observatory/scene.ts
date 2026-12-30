// Orthographic coordinate plot of the same map positions the game uses.
// All screen coordinates and camera controls here are in CSS pixels.
import {clamp,V} from '../../../src/math'
import {a,horizon,MASS,rad,tau} from './model'
import type {Face,PhotonPoint,Ray} from './model'
import type {Vector3} from 'three'

type Pen=CanvasRenderingContext2D
type Spot=Face&{z:number}
type Sample=Spot&{t:number}
type Bounds={left:number,right:number,top:number,bottom:number}
export type Rays=[Ray,Ray]
export const hues=['#79ebff','#ffc585']
const mid=(a:Face,b:Face)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2})
const dist=(a:Face,b:Face)=>Math.hypot(a.x-b.x,a.y-b.y)
export function position(ev:MouseEvent,el:Element){
  const box=el.getBoundingClientRect()
  return {x:ev.clientX-box.left,y:ev.clientY-box.top}
}
export function fitCanvas(el:HTMLCanvasElement,w=el.clientWidth,h=el.clientHeight){
  const d=clamp(devicePixelRatio||1,1,2.5)
  if(el.width!==Math.round(w*d))el.width=Math.round(w*d)
  if(el.height!==Math.round(h*d))el.height=Math.round(h*d)
  const g=el.getContext('2d')!
  g.setTransform(el.width/w,0,0,el.height/h,0,0)
  g.clearRect(0,0,w,h)
  return g
}
function line(g:Pen,x:number,y:number,u:number,v:number){
  g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()
}
export function orb(g:Pen,x:number,y:number,r:number){
  g.beginPath();g.arc(x,y,r,0,tau)
}
export function flare(g:Pen,x:number,y:number,r:number,c:string,dust=false){
  const glow=g.createRadialGradient(x,y,0,x,y,r)
  glow.addColorStop(0,c+'ec')
  glow.addColorStop(.075,c+'aa')
  glow.addColorStop(.23,c+'54')
  glow.addColorStop(.48,c+'17')
  glow.addColorStop(1,c+'00')
  g.fillStyle=glow;g.fillRect(x-r,y-r,r*2,r*2)
  if(dust)return
  g.strokeStyle=c+'9c';g.lineWidth=.66
  line(g,x-r*.8,y,x+r*.8,y);line(g,x,y-r*.23,x,y+r*.23)
}
export function symbol(g:Pen,k:number,x:number,y:number,r:number){
  if(!k)orb(g,x,y,r)
  else{
    g.beginPath()
    g.moveTo(x-r*1.25,y);g.lineTo(x,y+r*1.25)
    g.lineTo(x+r*1.25,y);g.lineTo(x,y-r*1.25);g.closePath()
  }
}

// Seeded stars decorate a fixed sheet behind the map grid.
function stars(g:Pen,w:number,h:number){
  let seed=189221
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  g.fillStyle='#03070c';g.fillRect(0,0,w,h)
  const r=Math.max(w,h)
  for(let j=0;j<120;j++){
    const u=random(),x=w*u,y=(.92-.78*u+(random()+random()-1)*.45)*h
    const d=r*(.015+random()**2*.31),c=random()>.2?'#225784':'#956951'
    const cloud=g.createRadialGradient(x,y,0,x,y,d)
    cloud.addColorStop(0,c+'18');cloud.addColorStop(1,c+'00')
    g.fillStyle=cloud;g.fillRect(x-d,y-d,d*2,d*2)
  }
  for(let i=0;i<w*h*.005;i++){
    const x=random()*w,y=random()*h,l=random()**8,b=random()
    const c=b>.86?'#ffd89d':b>.34?'#ceefff':'#97c0fc'
    g.globalAlpha=random()*.42+.58*l
    if(l>.93)flare(g,x,y,3+l*4,c,true)
    orb(g,x,y,.19+.59*l)
    g.fillStyle=c;g.fill()
  }
  g.globalAlpha=1
}
export class Scene{
  private sky=document.createElement('canvas')
  private floor=document.createElement('canvas')
  private traces:Sample[][]=[]
  private rays!:Rays
  private w=0
  private h=0
  private scale=1
  private yaw=0
  private tilt=0
  private x=0
  private y=0
  private baseScale=1
  private focusDepth=0
  private dirty=true
  private near=false
  private right=V()
  private up=V()
  private eye=V()
  private transform(x:number,y:number,z:number):Spot{
    const dot=(v:Vector3)=>this.scale*(v.x*x+v.y*y+v.z*z)
    return {x:this.x+dot(this.right),y:this.y-dot(this.up),z:dot(this.eye)}
  }
  private project(p:Vector3){
    return this.transform(p.x/MASS,p.y/MASS,p.z/MASS)
  }
  private basis(){
    const cy=Math.cos(this.yaw),sy=Math.sin(this.yaw),ct=Math.cos(this.tilt),st=Math.sin(this.tilt)
    this.right.set(cy,0,sy)
    this.up.set(st*sy,ct,-st*cy)
    this.eye.set(-ct*sy,st,ct*cy)
  }
  private auto(){
    this.basis()
    this.x=this.y=0;this.scale=1
    const w=this.w,h=this.h
    const m=horizon*1.28
    const box:Bounds={left:-m,right:m,top:-m,bottom:m}
    let minZ=-m,maxZ=m
    if(!this.near){
      for(const ray of this.rays){
        for(const knot of ray.points){
          const {x,y,z}=this.project(knot.p)
          minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z)
          box.left=Math.min(box.left,x);box.right=Math.max(box.right,x)
          box.top=Math.min(box.top,y);box.bottom=Math.max(box.bottom,y)
        }
      }
    }
    const {left,right,top,bottom}=box,aspect=(right-left)/(bottom-top)
    const pad=w<500?22:46
    if(this.near)this.scale=Math.min((w-20)/5.5,(h-124)/5)
    else this.scale=Math.min((w-2*pad)/(right-left),(h-138)/(bottom-top))
    this.scale=Math.max(2,this.scale)
    this.baseScale=this.scale
    this.focusDepth=.5*(minZ+maxZ)*this.scale
    this.x=w*.5-(left+right)*.5*this.scale
    this.y=h*.5-(top+bottom)*.5*this.scale+(w<600||aspect<1.3?9:4)
    this.dirty=true
  }
  private measure(){
    const w=this.el.clientWidth,h=this.el.clientHeight
    if(this.w!==w||this.h!==h){
      this.w=w;this.h=h
      const g=fitCanvas(this.sky,w,h)
      stars(g,w,h)
      return true
    }
  }
  set(rays:Rays,reset=true){
    this.rays=rays;this.dirty=true
    if(this.measure()||reset)this.view()
  }
  view(mode:'fit'|'near'|'pole'='fit'){
    const high=this.h/this.w>.67
    this.near=mode==='near'
    const atReceiver=this.rays.some(r=>r.result==='received')
    this.tilt=(mode==='pole'?90:this.near?21:atReceiver?(high?50:38):34)*rad
    // Face the second disk entry so the horizon does not hide either
    // pulse when Twins opens. Only the map projection changes.
    const twins=this.near&&this.rays.every(r=>r.launch.aperture)
    this.yaw=(twins?56:atReceiver?(high?-19:-45):-41)*rad
    this.auto()
  }
  private shift(dx:number,dy:number){
    this.x=clamp(this.x+dx,-this.w,this.w*2)
    this.y=clamp(this.y+dy,-this.h,this.h*2)
    this.dirty=true
  }
  private orbit(dx:number,dy:number){
    const ow=this.w/2-this.x,oh=this.h/2-this.y
    const origin=this.right.clone().multiplyScalar(ow).addScaledVector(this.up,-oh).addScaledVector(this.eye,this.focusDepth)
    this.yaw+=dx*.009
    this.tilt=clamp(this.tilt+dy*.009,-Math.PI/2,Math.PI/2)
    this.basis()
    this.focusDepth=origin.dot(this.eye)
    this.x=this.w/2-origin.dot(this.right);this.y=this.h/2+origin.dot(this.up)
    this.dirty=true
  }
  zoom(ratio:number,p:Face={x:this.w/2,y:this.h/2}){
    const s=clamp(this.scale*ratio,this.baseScale*.22,Math.max(300,this.baseScale*8))
    this.x=p.x+(this.x-p.x)*s/this.scale;this.y=p.y+(this.y-p.y)*s/this.scale
    this.focusDepth*=s/this.scale
    this.scale=s;this.dirty=true
  }
  private visible(p:Spot){
    return p.z>=0||Math.hypot(p.x-this.x,p.y-this.y)>=this.scale*horizon
  }
  // A direct pick uses the nearest visible projected chord. Read back
  // through PhotonPath after seeking to keep the marker on the trajectory.
  private pick(at:Face){
    let best=16,hit:{t:number,k:number}|undefined
    this.traces.forEach((chain,k)=>{
      for(let i=1;i<chain.length;i++){
        const u=chain[i-1],v=chain[i],dx=v.x-u.x,dy=v.y-u.y
        const f=clamp(((at.x-u.x)*dx+(at.y-u.y)*dy)/(dx*dx+dy*dy||1))
        const p={x:u.x+f*dx,y:u.y+f*dy,z:u.z+f*(v.z-u.z)}
        const d=dist(p,at)
        if(d<best&&this.visible(p)){
          best=d;hit={t:u.t+(v.t-u.t)*f,k}
        }
      }
    })
    return hit
  }
  constructor(private el:HTMLCanvasElement,refresh:()=>void,seek:(k:number,t:number)=>void){
    new ResizeObserver(()=>{if(this.rays&&this.measure()){this.auto();refresh()}}).observe(el)
    const pointers=new Map<number,Face>()
    let first:Face|undefined
    el.addEventListener('pointerdown',e=>{
      if(e.button!==0&&e.button!==1)return
      el.setPointerCapture(e.pointerId)
      const p=position(e,el)
      pointers.set(e.pointerId,p)
      first=pointers.size===1?p:undefined
      el.classList.add('dragging')
    })
    el.addEventListener('pointermove',e=>{
      const p=position(e,el),q=pointers.get(e.pointerId)
      if(!q)return
      const [u,v]=pointers.values()
      pointers.set(e.pointerId,p)
      if(first&&dist(first,p)<3)return
      first=undefined
      if(pointers.size===2){
        const [a,b]=pointers.values(),c=mid(u,v),d=mid(a,b)
        this.zoom(dist(a,b)/Math.max(.001,dist(u,v)),c)
        this.shift(d.x-c.x,d.y-c.y)
      }else if(e.shiftKey||e.buttons===4)this.shift(p.x-q.x,p.y-q.y)
      else this.orbit(p.x-q.x,p.y-q.y)
      refresh()
    })
    const finish=(e:PointerEvent)=>{
      pointers.delete(e.pointerId)
      if(!pointers.size)el.classList.remove('dragging')
      if(first&&e.type==='pointerup'){
        const hit=this.pick(position(e,el))
        if(hit)seek(hit.k,hit.t)
      }
      first=undefined
    }
    for(const ev of ['pointerup','pointercancel','lostpointercapture'] as const)el.addEventListener(ev,finish)
    el.addEventListener('wheel',e=>{
      e.preventDefault()
      this.zoom(Math.exp(clamp(-e.deltaY*(e.deltaMode?.05:.0014),-.44,.44)),position(e,el));refresh()
    },{passive:false})
    el.addEventListener('keydown',e=>{
      const dx=(e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0)
      const dy=(e.key==='ArrowDown'?1:e.key==='ArrowUp'?-1:0)
      if(dx||dy){
        if(e.shiftKey)this.shift(dx*25,dy*25)
        else this.orbit(dx*13,dy*13)
      }else if(e.key==='Home')this.view()
      else if(e.key==='='||e.key==='+')this.zoom(1.25)
      else if(e.key==='-')this.zoom(.8)
      else return
      e.preventDefault();refresh()
    })
  }
  private prepare(){
    const w=this.w,h=this.h,g=fitCanvas(this.floor,w,h)
    const s=this.scale,x=this.x,y=this.y,r=horizon*s
    g.drawImage(this.sky,0,0,w,h)
    g.lineWidth=.86
    const line3=(u:Spot,v:Spot)=>line(g,u.x,u.y,v.x,v.y)
    const arc=(radius:number,start=0,end=tau,count=280)=>{
      g.beginPath()
      for(let i=0;i<=count;i++){
        const t=start+(end-start)*i/count
        const p=this.transform(radius*Math.sin(t),0,radius*Math.cos(t))
        g.lineTo(p.x,p.y)
      }
      g.stroke()
    }
    const base=Math.max(35,2*(w+h)/s)
    for(let i=0;i<48;i++){
      const d=i*tau/48
      const at=(r:number)=>this.transform(r*Math.sin(d),0,r*Math.cos(d))
      g.strokeStyle=i%12===0?'#94c6d75a':i%3===0?'#89a5b332':'#769fb01d'
      line3(at(i%3===0?1:4),at(base))
    }
    for(let i=1;i<=32;i++){
      g.strokeStyle=i%4===0?'#bcdff047':i%2===0?'#b2d8ef2b':'#9bc5d118'
      arc(i)
    }
    for(const R of [4,8,16]){
      g.strokeStyle='#bddaf353'
      g.beginPath()
      for(let i=0;i<240;i++){
        const d=i*tau/240
        const at=(r:number)=>this.transform(r*Math.sin(d),0,r*Math.cos(d))
        const u=at(R),v=at(R-(i%10===0?.2:.068))
        g.moveTo(u.x,u.y);g.lineTo(v.x,v.y)
      }
      g.stroke()
    }
    // The polar axis and a broken equatorial arrow indicate +φ.
    const vertical=(k:number)=>this.transform(0,k,0)
    const top=vertical(2*h/s),bottom=vertical(-2*h/s)
    g.setLineDash([3,6])
    g.strokeStyle='#d2e5ee70';line3(top,bottom)
    g.setLineDash([])
    const R=2.45
    if(Math.abs(this.tilt)>.17&&r>12){
      g.strokeStyle='#e7d6b7a8';g.lineWidth=1.1
      arc(R,this.yaw+.18,this.yaw+.75,24)
      const t=this.yaw+.75,at=(t:number)=>this.transform(R*Math.sin(t),0,R*Math.cos(t))
      const u=at(t),v=at(t-.04)
      this.arrow(g,u,v,5)
    }
    if(Math.abs(this.tilt)<1.35){
      const p=vertical((1.4*r+40)/Math.max(.08,s*Math.cos(this.tilt)))
      if(p.y>55&&w>510){
        g.strokeStyle='#c5d0dc';this.arrow(g,p,{x:p.x,y:p.y+2},4)
        g.fillStyle='#d4dfdf';g.font='10px Plex, monospace'
        g.fillText('SPIN',p.x+10,p.y+4)
      }
    }
    // The static limit has r = 1 + sqrt(1 − a² cos²θ). Draw its visible
    // mesh back to front around the opaque coordinate horizon.
    const mesh=(lat:number,phi:number)=>{
      const cy=Math.cos(lat),sy=Math.sin(lat),R=1+Math.sqrt(1-a*a*sy*sy)
      return this.transform(R*cy*Math.sin(phi),R*sy,R*cy*Math.cos(phi))
    }
    const curve=(sample:(t:number)=>Spot)=>{
      let started=false
      for(let i=0;i<=96;i++){
        const p=sample(i/96)
        if(this.visible(p)){
          if(!started)g.moveTo(p.x,p.y)
          else g.lineTo(p.x,p.y)
          started=true
        }else started=false
      }
    }
    g.beginPath()
    for(let j=1;j<18;j++)curve(t=>mesh((j/18-.5)*Math.PI,t*tau))
    for(let j=0;j<28;j++)curve(t=>mesh((t-.5)*Math.PI,j*tau/28))
    g.lineWidth=.7;g.strokeStyle='#eac79a40';g.stroke()
    g.strokeStyle='#ffe4c185';g.lineWidth=1.12
    arc(2)
    const atmosphere=g.createRadialGradient(x,y,r*.95,x,y,r*3.8)
    atmosphere.addColorStop(0,'#ffe8c2e0')
    atmosphere.addColorStop(.025,'#ffb5718c')
    atmosphere.addColorStop(.07,'#e29d6463')
    atmosphere.addColorStop(.26,'#c46a4b27')
    atmosphere.addColorStop(1,'#a0644800')
    g.fillStyle=atmosphere
    g.fillRect(x-4*r,y-4*r,8*r,8*r)
    orb(g,x,y,r)
    g.fillStyle='#010205';g.fill();g.lineWidth=1.15;g.strokeStyle='#ffe9c6';g.stroke()
    // Subdivision is for display only. The game supplies each point
    // through its continuous Hermite interpolator.
    const pos=V()
    this.traces=this.rays.map(ray=>{
      const out:Sample[]=[]
      const p0=ray.points[0]
      out.push({...this.project(p0.p),t:p0.t})
      for(let i=1;i<ray.points.length;i++){
        const u=ray.points[i-1],v=ray.points[i]
        const n=Math.min(20,Math.ceil(v.p.distanceTo(u.p)*s/(MASS*6)))
        for(let j=1;j<n;j++){
          const t=u.t+(v.t-u.t)*j/n
          out.push({...this.project(ray.path.at(t,pos)),t})
        }
        out.push({...this.project(v.p),t:v.t})
      }
      return out
    })
    this.dirty=false
  }
  private arrow(g:Pen,p:Face,from:Face,r:number){
    const t=Math.atan2(p.y-from.y,p.x-from.x)
    g.beginPath()
    for(const a of [-.54,.54]){
      g.moveTo(p.x-r*Math.cos(t+a),p.y-r*Math.sin(t+a))
      g.lineTo(p.x,p.y)
    }
    g.stroke()
  }
  private track(g:Pen,k:number,head:PhotonPoint){
    const chain=this.traces[k],hue=hues[k]
    const mark={...this.project(head.p),t:head.t}
    const paths=[new Path2D(),new Path2D(),new Path2D(),new Path2D()]
    let code=-1
    const add=(p:Sample,q:Sample)=>{
      const tag=(p.t<mark.t?0:2)+(p.z<0?0:1),path=paths[tag]
      if(tag!==code)path.moveTo(p.x,p.y)
      path.lineTo(q.x,q.y)
      code=tag
    }
    for(let i=1;i<chain.length;i++){
      const u=chain[i-1],v=chain[i]
      if(u.t<mark.t&&v.t>mark.t){add(u,mark);add(mark,v)}
      else add(u,v)
    }
    g.lineCap='round';g.lineJoin='round'
    for(const [i,path] of paths.entries()){
      g.save()
      if(i%2===0){
        g.beginPath()
        g.rect(0,0,this.w,this.h)
        g.moveTo(this.x+horizon*this.scale,this.y)
        g.arc(this.x,this.y,horizon*this.scale,0,tau)
        g.clip('evenodd')
      }
      if(i>=2){
        g.strokeStyle=hue+'47';g.lineWidth=1.3;g.stroke(path)
        g.setLineDash([1.8,4])
        g.strokeStyle=hue+'e8';g.lineWidth=1.24;g.stroke(path)
      }else{
        g.strokeStyle=hue+'11';g.lineWidth=12;g.stroke(path)
        g.strokeStyle=hue+'22';g.lineWidth=6.4;g.stroke(path)
        g.strokeStyle=hue+'77';g.lineWidth=3.2;g.stroke(path)
        g.strokeStyle=hue;g.lineWidth=1.8;g.stroke(path)
        g.strokeStyle='#ffffffbe';g.lineWidth=.74;g.stroke(path)
      }
      g.restore()
    }
    // Direction arrows at fixed fractions of elapsed coordinate time.
    let j=1
    const n=clamp(Math.floor(this.rays[k].duration/15),2,5)
    for(let i=0;i<n;i++){
      const t=(i+.55)/n*this.rays[k].duration
      while(j<chain.length-1&&chain[j].t<t)j++
      const p=chain[j],q=chain[j-1]
      if(!this.visible(p)||dist(p,mark)<15||this.rays[k].duration>65&&this.scale<34)continue
      g.lineWidth=1.5;g.strokeStyle=hue
      this.arrow(g,p,q,5.75)
    }
  }
  private highlight(g:Pen,k:number,head:PhotonPoint){
    const hue=hues[k],p=this.project(head.p),{x,y}=p
    if(!this.visible(p))return
    const drop=this.transform(head.p.x/MASS,0,head.p.z/MASS)
    if(dist(drop,p)>18&&this.visible(drop)){
      g.setLineDash([2,3]);g.strokeStyle=hue+'71';g.lineWidth=1
      line(g,x,y,drop.x,drop.y);g.setLineDash([])
      orb(g,drop.x,drop.y,2.7);g.stroke()
    }
    flare(g,x,y,31,hue)
    const end=head.t===this.rays[k].duration
    if(end){
      symbol(g,k,x,y,8)
      g.strokeStyle=hue;g.lineWidth=1.4;g.stroke()
    }
    symbol(g,k,x,y,3.7)
    g.fillStyle='#fff';g.fill()
  }
  draw(){
    if(!this.rays)return
    if(this.dirty)this.prepare()
    const w=this.w,h=this.h,g=fitCanvas(this.el)
    g.drawImage(this.floor,0,0,w,h)
    for(const [i,r] of this.rays.entries())this.track(g,i,r.head)
    const starts=this.traces.map(t=>t[0])
    const same=this.rays[0].points[0].p.distanceTo(this.rays[1].points[0].p)<1e-6
    const pair=this.rays.every(r=>r.result==='received')
    for(const [i,p] of starts.entries()){
      if(!this.visible(p)||i>0&&same)continue
      const shared=same
      g.strokeStyle=shared?'#f9fbf3':hues[i]
      g.fillStyle='#060a10'
      g.lineWidth=1.4;g.fillRect(p.x-4,p.y-4,8,8);g.strokeRect(p.x-4,p.y-4,8,8)
      if(p.x>7&&p.y>59&&p.x<w-7&&p.y<h-55){
        const align=(p.x>110&&p.x<this.x)||p.x>w-112?'right':'left'
        const dy=p.y>h-80?0:p.y>this.y?1:-1
        g.textAlign=align;g.font='11px Plex,monospace';g.fillStyle=g.strokeStyle
        g.shadowColor='#03060c';g.shadowBlur=4
        if(shared||dist(starts[0],starts[1])>20)g.fillText(pair?'RECEIVER':shared?'SOURCE':'SOURCE '+(i?'B':'A'),p.x+(align==='left'?10:-10),p.y+18*dy+4)
        g.shadowBlur=0
      }
    }
    for(const [i,r] of this.rays.entries())this.highlight(g,i,r.head)
    // Fixed ruler on the screen. One horizontal map M equals scale CSS px.
    const ideal=(w>=600?77:53)/this.scale
    const power=10**Math.floor(Math.log10(ideal))
    const m=[1,2,5].filter(f=>f*power<=ideal).pop()!*power
    const x=w-19,y=39,len=m*this.scale
    g.textAlign='right';g.fillStyle='#c4d9e5';g.strokeStyle='#bdcfda'
    g.font='11px Plex,monospace';g.lineWidth=1
    g.fillText(Number(m.toPrecision(3))+' M',x,y-8)
    line(g,x,y,x-len,y);line(g,x-len,y-2,x-len,y+2);line(g,x,y-2,x,y+2)
  }
}
