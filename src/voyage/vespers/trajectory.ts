import type * as T from 'three'
import type {Game} from '../../game'
import type {Effects} from '../../fx'
import type {Vespers} from './sim'
import {V,clamp,mix,smooth,tau} from '../../math'
import {AMBER,SEA,DANGER} from './course'
import {N,LOW,HIGH,INITIAL,STANDOFF,BURN} from './kepler'

const p=V(),prev=V(),d=V(),x=V(),y=V(),tip=V(),wrist=V(),c=V()
const white=V(2.1,1.91,1.74),blue=V(.043,.35,1.33)
const fract=(v:number)=>v-Math.floor(v)

// A single physical origin for both eyes, even in an asymmetric XR view.
function palm(g:Game,camera:T.PerspectiveCamera){
  if(g.spatial)return wrist.copy(g.pos).add(g.spatial.grip)
  const plane=camera.projectionMatrix.elements,d=1.47
  const scale=Math.min(1,camera.aspect*.843)
  const x=.714-.107*g.grip-.06*g.power
  const y=-.883+scale*(.164+.09*g.grip+.08*g.power)
  return wrist.set(-d*x/plane[0],d*y/plane[5],-d).applyMatrix4(camera.matrixWorld)
}
function sling(g:Game,fx:Effects,m:Vespers,mirror:T.Vector3,camera:T.PerspectiveCamera){
  const load=m.tug
  if(load<.008)return
  const t=g.now
  const from=palm(g,camera)
  d.subVectors(mirror,from).normalize()
  x.crossVectors(g.up,d)
  if(x.lengthSq()<.01)x.crossVectors(g.right,d)
  x.normalize()
  y.crossVectors(d,x)
  const hot=m.fault!=='none'?DANGER:m.inBand?AMBER:SEA
  const magnitude=clamp((m.orbit.high-INITIAL)/(LOW-INITIAL))
  for(let i=0;i<7;i++){
    const a=i*tau/7+t*1.77
    const r=(.74+.16*i)*load
    prev.copy(from)
    let amount=0
    for(let j=1;j<=49;j++){
      const f=(j/49)**1.89
      const curl=(.51+1.83*f)*r*Math.sin(f*Math.PI)
      const theta=a+5.74*Math.sqrt(f)-.79*magnitude
      const radius=(g.spatial?.03:.07)*(1-f)+curl
      p.lerpVectors(from,mirror,f)
        .addScaledVector(x,radius*Math.cos(theta)+4.31*f*f*Math.cos(a))
        .addScaledVector(y,radius*Math.sin(theta)+4.31*f*f*Math.sin(a))
      const packet=fract(Math.sqrt(f)+t*.91+i*.34)
      const wave=Math.exp(-Math.abs(packet-.5)*17.)
      const energy=(i%3?.23:.67)*(.69+wave*1.78)*load
      fx.line(prev,p,i%2?hot:blue,amount,energy)
      if(j%3===1)fx.point(p,hot,(g.spatial?.047:.11)+f*.93,energy*.74)
      amount=energy
      prev.copy(p)
    }
  }
  fx.point(from,hot,g.spatial?.071:.22,load*.79)
  fx.point(mirror,hot,33,load*.53)
  fx.point(mirror,white,13,load*1.14)
  for(let i=0;i<243;i++){
    const a=tau*i*.618
    const f=fract(i*.119-t*.391)
    const offset=f*(11.76+6.41*Math.sin(a*19.))+.018
    p.lerpVectors(from,mirror,f*f).addScaledVector(x,offset*Math.cos(a)).addScaledVector(y,offset*Math.sin(a))
    prev.copy(p).addScaledVector(d,.05+f*.92)
    fx.line(prev,p,i%3?hot:white,0,load*(1.-f)*.78)
  }
}
function ellipse(g:Game,fx:Effects,m:Vespers,coarse:boolean){
  const o=m.orbit
  if(!Number.isFinite(o.a))return
  const count=coarse?261:548
  const z=m.zoom
  const b=Math.sqrt(o.low*o.high)
  const neutral=m.phase===9||m.phase===6&&m.inBand
  const ink=m.fault!=='none'?DANGER:neutral?SEA:AMBER
  // The projection is recomputed from the measured state on every frame.
  // The two highlighted dots are the current low and high points.
  for(let j=0;j<=count;j++){
    const E=tau*j/count
    p.copy(m.sun).addScaledVector(o.major,z*o.a*(Math.cos(E)-o.eccentricity))
      .addScaledVector(o.minor,z*b*Math.sin(E))
    const k=fract(7*j/count-.34*g.world)
    const intensity=.18+.91*Math.pow(k,5.)
    if(j)fx.line(prev,p,ink,intensity)
    if(j%5===0)fx.point(p,ink,z*3,intensity*.91)
    prev.copy(p)
  }
  if(m.phase<=8&&o.eccentricity>.024){
    for(let sign=-1;sign<=1;sign+=2){
      const r=(sign<0?o.high:o.low)*sign*z
      p.copy(m.sun).addScaledVector(o.major,r)
      fx.point(p,ink,31,1.41)
      fx.point(p,white,9,2.91)
      if(g.age!==1){
        for(let j=0;j<21;j++){
          d.copy(p).lerp(m.sun,j/21)
          tip.copy(p).lerp(m.sun,(j+.52)/21)
          fx.line(d,tip,sign>0?DANGER:SEA,.17)
        }
      }
    }
  }
}

function dial(g:Game,fx:Effects,m:Vespers){
  if(m.phase!==6&&m.phase!==8)return
  const r=m.planetRadius
  d.subVectors(g.pos,m.globe).normalize()
  x.crossVectors(g.up,d)
  if(x.lengthSq()<.01)x.crossVectors(g.right,d)
  x.normalize()
  y.crossVectors(d,x)
  const active=m.phase===8
  const value=active?clamp((17.-m.course.eta)/27.):clamp((m.orbit.high-INITIAL)/(HIGH+46-INITIAL))
  const begin=active?(17.-BURN)/27.:(LOW-INITIAL)/(HIGH+46-INITIAL)
  const stop=active?(17.+BURN)/27.:(HIGH-INITIAL)/(HIGH+46-INITIAL)
  const good=active?m.inWindow:m.inBand
  const color=m.fault!=='none'?DANGER:good?AMBER:SEA
  const k=m.tug*.31+.69
  for(let j=0;j<=97;j++){
    const f=j/97
    const a=mix(3.8,1.17,f)
    const inBand=f>=begin&&f<=stop
    const h=r*(1.41-.026*Math.sin(f*11.7))
    p.copy(m.globe).addScaledVector(x,h*Math.cos(a)).addScaledVector(y,h*Math.sin(a))
    c.copy(p).addScaledVector(x,r*(j%8?.031:.13)*Math.cos(a)).addScaledVector(y,r*(j%8?.031:.13)*Math.sin(a))
    if(j)fx.line(prev,p,inBand?AMBER:color,(f<=value?.91:.23)*k)
    if(j%2===0)fx.line(p,c,inBand?AMBER:color,(inBand?1.41:.47)*k)
    prev.copy(p)
    if(Math.abs(f-value)<.006){
      fx.point(p,color,r*.53,.86*k)
      fx.point(p,white,r*.16,1.7*k)
    }
  }
}

function channel(g:Game,fx:Effects,m:Vespers){
  if(m.phase!==7)return
  const q=m.course
  const limit=Math.PI-Math.asin(clamp(STANDOFF/(q.zoom*q.b)))
  const count=326
  const flood=g.world*.079
  tip.copy(q.goal).sub(q.route(limit,p))
  for(let k=0;k<=count;k++){
    const f=k/count
    q.route(f*limit,p)
    const n=smooth(.84,1,f)
    p.addScaledVector(tip,n)
    const strength=smooth(11,64,g.pos.distanceTo(p))
    const z=fract(f*11-flood*11)
    const ember=.21+.91*Math.pow(z,6)
    if(k>0&&k%5!==0)fx.line(prev,p,SEA,strength*ember)
    if(k%3===1)fx.point(p,SEA,2.83,strength*ember*.84)
    prev.copy(p)
  }
  for(let j=0;j<92;j++){
    const f=fract(j*.319+flood*.83)
    const a=j*9.17+.54*g.world
    q.route(f*limit,p).addScaledVector(tip,smooth(.84,1,f))
    const s=smooth(11,64,g.pos.distanceTo(p))
    p.addScaledVector(N,9*Math.sin(a))
    p.addScaledVector(q.major,12*Math.cos(a))
    fx.point(p,j%4?SEA:white,1.76,s*.87)
  }
  fx.point(q.goal,SEA,33,.79)
  fx.point(q.goal,white,13,1.81)
}

export function trajectory(g:Game,fx:Effects,m:Vespers,mirror:T.Vector3,coarse:boolean,camera:T.PerspectiveCamera){
  ellipse(g,fx,m,coarse)
  dial(g,fx,m)
  channel(g,fx,m)
  sling(g,fx,m,mirror,camera)
  if(m.phase===9){
    const f=clamp((g.now-m.since)/2.17)
    const r=m.planetRadius*(.86+f*2.34)
    x.copy(m.orbit.tangent)
    for(let i=0;i<=128;i++){
      const a=tau*i/128
      p.copy(m.globe).addScaledVector(x,r*Math.cos(a)).addScaledVector(N,r*Math.sin(a))
      if(i)fx.line(prev,p,SEA,1-f)
      if(i%5)fx.point(p,SEA,9+f*16,(1-f)*.53)
      prev.copy(p)
    }
  }
}
