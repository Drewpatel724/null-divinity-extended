import {clamp} from '../../../src/math'
import {angles,Cone,direction,horizon,project,tau,unproject} from './model'
import type {Direction,Face,PhotonPoint} from './model'
import {fitCanvas,hues,orb,position,symbol} from './scene'
import type {Rays} from './scene'

export class Sky{
  private plot!:Cone
  private aim!:Direction
  private size=1
  private cx=0
  private cy=0
  constructor(private el:HTMLCanvasElement,choose:(dir:Direction)=>void){
    let finger:number|undefined
    const point=(e:PointerEvent)=>{
      const p=position(e,el),x=(p.x-this.cx)/this.size,y=(this.cy-p.y)/this.size
      const r=Math.hypot(x,y)
      if(finger===undefined){
        if(r>1.03)return
        el.setPointerCapture(e.pointerId)
        finger=e.pointerId
      }
      if(e.pointerId===finger)choose(unproject({x,y}))
    }
    el.addEventListener('pointerdown',e=>{if(finger===undefined&&e.button===0)point(e)})
    el.addEventListener('pointermove',e=>{if(e.pointerId===finger)point(e)})
    el.addEventListener('lostpointercapture',e=>{if(e.pointerId===finger)finger=undefined})
    el.addEventListener('keydown',e=>{
      const dx=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0
      const dy=e.key==='ArrowUp'?1:e.key==='ArrowDown'?-1:0
      if(!dx&&!dy)return
      const {az,el}=angles(this.aim),k=e.shiftKey?.01:1
      e.preventDefault()
      choose(direction((az+540+k*dx)%360-180,clamp(el+dy*k,-90,90)))
    })
  }
  get cone(){return this.plot}
  draw(rays:Rays,active:number){
    const {source,dir}=rays[active].launch
    this.aim=dir
    const same=(other:typeof source|undefined)=>!!other&&other.r===source.r&&other.lat===source.lat&&other.lon===source.lon
    if(!same(this.plot?.source))this.plot=new Cone(source)
    const g=fitCanvas(this.el)
    const cx=this.cx=this.el.clientWidth/2,cy=this.cy=this.el.clientHeight/2
    const R=this.size=Math.min(cx,cy)-14
    const to=({x,y}:Face)=>({x:cx+x*R,y:cy-y*R})
    g.save()
    orb(g,cx,cy,R);g.clip()
    const sea=g.createRadialGradient(cx*.6,cy*.45,0,cx,cy,R*1.5)
    sea.addColorStop(0,'#224353');sea.addColorStop(1,'#09151d')
    g.fillStyle=sea;g.fillRect(0,0,cx*2,cy*2)
    g.beginPath()
    for(const p of this.cone.points){
      const {x,y}=to(p)
      g.lineTo(x,y)
    }
    g.closePath()
    g.fillStyle='#010306';g.fill()
    g.strokeStyle='#ffcf96';g.lineWidth=1.3
    g.shadowBlur=6;g.shadowColor='#ffba7a';g.stroke();g.shadowBlur=0
    g.strokeStyle='#badce72e';g.lineWidth=.75
    for(const f of [1/12,2/12,3/12,4/12,5/12]){
      orb(g,cx,cy,R*Math.sin(Math.PI*f));g.stroke()
    }
    for(let i=0;i<12;i++){
      const t=i*tau/12
      g.beginPath()
      g.moveTo(cx,cy);g.lineTo(cx+Math.cos(t)*R,cy+Math.sin(t)*R)
      g.stroke()
    }
    g.restore()
    g.lineWidth=.9;g.strokeStyle='#a9c6d4a6';orb(g,cx,cy,R);g.stroke()
    for(let i=0;i<72;i++){
      const t=i*tau/72,n=i%3===0?4:2
      g.beginPath()
      g.moveTo(cx+Math.cos(t)*(R-n),cy+Math.sin(t)*(R-n))
      g.lineTo(cx+Math.cos(t)*R,cy+Math.sin(t)*R);g.stroke()
    }
    g.fillStyle='#b0c6d1';g.font='10px Plex, monospace';g.textAlign='center'
    g.fillText('N',cx,cy-R-4);g.fillText('E',cx+R+9,cy+3)
    g.fillText('S',cx,cy+R+11);g.fillText('W',cx-R-9,cy+3)
    for(const i of [1-active,active]){
      const launch=rays[i].launch
      if(!same(launch.source))continue
      const {x,y}=to(project(launch.dir))
      const hue=hues[i]
      symbol(g,i,x,y,i===active?6:4)
      g.lineWidth=i===active?1.8:1.4;g.strokeStyle=hue;g.stroke()
      if(i===active) {
        symbol(g,i,x,y,2.05);g.fillStyle='#fff';g.fill()
        g.strokeStyle=hue;g.lineWidth=1
        for(let j=0;j<4;j++){
          const t=j*tau/4
          g.beginPath();g.moveTo(x+8*Math.cos(t),y+8*Math.sin(t))
          g.lineTo(x+12*Math.cos(t),y+12*Math.sin(t));g.stroke()
        }
      }
    }
  }
}

export type Axis='r'|'gap'|'shift'|'turns'
const value=(p:PhotonPoint,k:Axis)=>k==='gap'?p.r-horizon:p[k]
export class Profile{
  private base=document.createElement('canvas')
  private curves:{x:(v:number)=>number,y:(v:number)=>number}|undefined
  private metric:Axis='r'
  constructor(private el:HTMLCanvasElement){}
  set(rays:Rays,axis:Axis){
    const el=this.el,w=el.clientWidth,h=el.clientHeight
    const g=fitCanvas(this.base,w,h)
    this.metric=axis
    const values=rays.flatMap(r=>r.points.map(p=>value(p,axis)))
    const hi=Math.max(...values),lo=Math.min(...values),gap=hi-lo
    const log=(axis==='shift'||axis==='gap')&&hi>4*lo
    const nice=(v:number)=>Math.abs(v)<1e-6?'0':String(Number(v.toPrecision(3)))
    const label=(v:number)=>nice(v)+(axis==='r'||axis==='gap'?' M':axis==='shift'?'×':'')
    const end=Math.max(...rays.map(r=>r.duration)),H=h-15
    const x=(v:number)=>v/end*(w-62)+1
    const y=(v:number)=>H*.5-(H-10)*(log?
      Math.log(v/Math.sqrt(hi*lo))/Math.log(hi/lo):(v-(hi+lo)*.5)/Math.max(gap,.001))
    this.curves={x,y}
    g.font='10px Plex,monospace'
    g.strokeStyle='#b7def124';g.lineWidth=1
    for(let i=0;i<3;i++){
      g.beginPath();g.moveTo(0,(H-10)*i/2+5);g.lineTo(x(end),(H-10)*i/2+5);g.stroke()
    }
    const step=end>100&&w<500?40:end>(w<500?35:60)?20:end>12?10:end>4?2:1
    for(let t=0;t<end;t+=step){
      g.beginPath();g.moveTo(x(t),1);g.lineTo(x(t),H);g.stroke()
      if(x(t)<x(end)-88||!t){
        g.fillStyle='#94adba';g.fillText(t+' s',x(t),h-3)
      }
    }
    for(const [i,ray] of rays.entries()){
      const hue=hues[i]
      g.strokeStyle=hue;g.lineWidth=1.4;g.beginPath()
      for(const p of ray.points)g.lineTo(x(p.t),y(value(p,axis)))
      g.stroke()
      symbol(g,i,x(ray.duration),y(value(ray.terminal,axis)),3)
      g.fillStyle=hue;g.fill()
      for(const impact of ray.impacts){
        g.beginPath()
        const u=x(impact.t),v=H-(i?7:1)
        g.moveTo(u-2.8,v);g.lineTo(u+2.8,v);g.lineTo(u,v-4.5);g.closePath()
        g.fill()
      }
    }
    g.fillStyle='#c1d1db';g.textAlign='right';g.shadowBlur=4;g.shadowColor='#010409'
    g.fillText(label(hi),w-3,13)
    if(gap>.002)g.fillText(label(lo),w-3,H-5)
    g.fillText(end.toFixed(2)+' s',x(end)-5,h-3)
    if(log)g.fillText('log scale',w-3,h-3)
    g.shadowBlur=0
  }
  draw(rays:Rays,t:number){
    const el=this.el,w=el.clientWidth,h=el.clientHeight
    if(!this.curves)return
    const g=fitCanvas(el),{x,y}=this.curves
    g.drawImage(this.base,0,0,w,h)
    g.fillStyle='#02091054';g.fillRect(x(t),0,w-x(t)-61,h-15)
    g.beginPath();g.moveTo(x(t),1);g.lineTo(x(t),h-13)
    g.strokeStyle='#f3f7f6';g.lineWidth=1.15;g.stroke()
    for(const [i,ray] of rays.entries()){
      const p=ray.head
      symbol(g,i,x(p.t),y(value(p,this.metric)),3.7)
      g.fillStyle='#040c10';g.fill();g.strokeStyle=hues[i];g.lineWidth=1.8;g.stroke()
    }
  }
}
