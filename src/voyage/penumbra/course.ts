import type {Vector3} from 'three'
import type {Game} from '../../game'
import {V,Y,angleDiff,clamp,tau} from '../../math'
import {MASS,longitude,receiverRadius,injectionRadius,heading} from './orbit'
import type {RailRib} from './driver-course'

export const front=V(0,.38,.925).normalize(),right=V(1,0,0),up=V().crossVectors(front,right)
export const station=V(Math.sin(longitude),0,Math.cos(longitude)).multiplyScalar(receiverRadius*MASS)
export const injector=V(0,0,injectionRadius*MASS)
export const barrel=heading(V())
const berth=(x:number,y:number,z:number)=>station.clone().addScaledVector(right,x).addScaledVector(up,y).addScaledVector(front,z)
export const start=berth(1100,1080,2040)
export const rail=[berth(440,0,204),V(-340,156,2470),injector]
export const home=[berth(0,440,-160),berth(0,405,198),berth(0,0,242),station]

// The rear wall has no hatch. Give a pilot coming from the wrong face a
// sequence of clear bearings around the nearest rim. A shallow head-on
// approach can also leave G hovering beside the plinth, past the glass.
export class ReturnRoute{
  private step=-1
  private radial=V()
  readonly point=V()
  route(g:Game){
    offset.subVectors(g.pos,station)
    const z=offset.dot(front)
    offset.addScaledVector(front,-z)
    const r=offset.length()
    if(this.step<0&&z<Math.min(190,Math.max(17,.49*r))){
      this.radial.copy(offset).normalize()
      if(r<1)this.radial.copy(up)
      const skin=32+66*clamp((r-68)/252)**2
      this.step=(z<skin&&r>61)||z<1?0:2
      if(r>360&&z<180)this.step=1
    }
    if(this.step===0&&r>=381)this.step=1
    if(this.step===1&&z>=183)this.step=2
    if(this.step===2&&z>134&&r<180)this.step=-1
    if(this.step<0)return false
    this.point.copy(station).addScaledVector(front,this.step===0?-189:228)
    if(this.step<2)this.point.addScaledVector(this.radial,432)
    return true
  }
}

const cross=V().crossVectors(Y,barrel)
export function forkPoint(i:number,t:number,out=V()){
  const a=Math.PI/2+i*tau/3
  const z=275*t-130,r=85+(z<0?-70*z/130:35*z/145)
  return out.copy(injector).addScaledVector(barrel,z)
    .addScaledVector(cross,r*Math.cos(a)).addScaledVector(Y,r*Math.sin(a))
}
const forks=Array.from({length:3},(_,i)=>[forkPoint(i,0),forkPoint(i,130/275),forkPoint(i,1)])

const along=V(),point=V(),normal=V(),axis=V(),offset=V()
export function driverContact(g:Game){
  if(g.pos.distanceToSquared(injector)>220**2)return
  for(const fork of forks){
    for(let i=0;i<2;i++){
      along.subVectors(fork[i+1],fork[i])
      const t=clamp(offset.subVectors(g.pos,fork[i]).dot(along)/along.lengthSq())
      g.solid(point.copy(fork[i]).addScaledVector(along,t),8.5)
    }
  }
}
function push(g:Game,n:Vector3,depth:number){
  g.pos.addScaledVector(n,depth)
  const v=g.vel.dot(n)
  if(v>=0)return
  g.vel.addScaledVector(n,-1.06*v)
  if(v< -9&&g.now-g.lastCollision>.58){
    g.lastCollision=g.now
    g.kick=Math.min(.57,-.009*v)
    g.cue('impact',g.pos,undefined,-v)
  }
}

// Clip against a broken magnet in its canted frame. Four axial/radial
// faces, the 45° edge chamfers and the two open ends are all solid.
export function railContact(g:Game,ribs:RailRib[]){
  const skin=1.32
  for(const {center,radius,normal:n,x,y,start,end} of ribs){
    if(g.pos.distanceToSquared(center)>(radius+10)**2)continue
    offset.subVectors(g.pos,center)
    const z=offset.dot(n),axial=6.5+skin-Math.abs(z)
    if(axial<=0)continue
    const u=offset.dot(x),v=offset.dot(y)
    const r=Math.hypot(u,v),dr=r-radius,radial=5.5+skin-Math.abs(dr)
    if(radial<=0)continue
    const bevel=(10.7-Math.abs(dr)-Math.abs(z))*Math.SQRT1_2+skin
    if(bevel<=0)continue
    const d=angleDiff((start+end)*.5,Math.atan2(v,u))
    const gap=(end-start)*.5-Math.abs(d)
    if(gap< -skin/r)continue
    const cap=r*Math.sin(gap)+skin
    const depth=Math.min(radial,axial,bevel,cap)
    if(depth===cap){
      const a=d>0?end:start
      normal.copy(x).multiplyScalar(-Math.sin(a)).addScaledVector(y,Math.cos(a))
      if(d<0)normal.negate()
    }else if(depth===axial)normal.copy(n).multiplyScalar(z<0?-1:1)
    else{
      normal.copy(offset).addScaledVector(n,-z).multiplyScalar((dr<0?-1:1)/r)
      if(depth===bevel)normal.addScaledVector(n,z<0?-1:1).normalize()
    }
    push(g,normal,depth)
  }
}

// The cryostat is capped at the glass. The unfurling copper leaves follow
// the same taper, curvature and angular expansion as the collecting sail.
export function receiverContact(g:Game,sail:number){
  offset.subVectors(g.pos,station)
  if(offset.lengthSq()>360**2)return
  const x=offset.x,y=up.dot(offset),z=front.dot(offset)
  const r=Math.hypot(x,y)
  if(r<61.5&&z<1.5&&z> -116.5){
    const side=61.5-r,back=z+116.5,cap=1.5-z
    if(cap<=side&&cap<=back)push(g,front,cap)
    else if(back<=side)push(g,normal.copy(front).negate(),back)
    else push(g,normal.copy(right).multiplyScalar(x).addScaledVector(up,y).normalize(),side)
    return
  }
  const a=Math.atan2(y,x),sector=tau/8
  const centre=sector*(Math.floor(a/sector)+.5)
  if(r>=48&&r<76&&z>=-6&&z<38){
    const c=Math.cos(centre),s=Math.sin(centre)
    const k=clamp((14*(x*c+y*s-54)+36*(z+4))/(14**2+36**2))
    const d=54+14*k
    point.copy(station).addScaledVector(right,d*c).addScaledVector(up,d*s).addScaledVector(front,-4+36*k)
    const delta=normal.subVectors(g.pos,point),n=delta.length()
    if(n<5.84){
      push(g,n>.00001?delta.multiplyScalar(1/n):delta.copy(right).multiplyScalar(-s).addScaledVector(up,c),5.84-n)
      return
    }
  }
  if(r<66||r>322)return
  const t=clamp((r-68)/252)
  const span=(.054+.20*Math.sqrt(Math.sin(Math.PI*t)))*(.53+.47*sail)
  if(Math.abs(a-centre)>span+1.6/r)return
  const dz=z-32-66*t*t
  if(Math.abs(dz)>=4.7)return
  const slope=132*t/252
  normal.copy(front).addScaledVector(right,-slope*x/r).addScaledVector(up,-slope*y/r)
  const side=dz<0?-1:1
  push(g,normal.normalize().multiplyScalar(side),(4.7-Math.abs(dz))/Math.sqrt(1+slope*slope))
}

export function boatContact(g:Game,boat:Vector3,nose:Vector3){
  const t=clamp(offset.subVectors(g.pos,boat).dot(nose),-6,6)
  g.solid(point.copy(boat).addScaledVector(nose,t),13.3)
}

// Last-resort suit cut-outs. Restrict inclination to the baked observer
// field, braking only the velocity component that violates the boundary.
export function bounds(g:Game){
  const p=g.pos
  const r=p.length()
  if(r<1e-6){p.set(0,0,1.15*MASS);g.vel.setScalar(0);return}
  const lo=MASS*1.15,hi=MASS*21
  const distance=clamp(r,lo,hi)
  const sin=clamp(p.y/r,-.68,.68),cos=Math.sqrt(1-sin*sin)
  along.set(p.x,0,p.z)
  if(along.lengthSq()<1e-9)along.z=1
  along.normalize()
  axis.copy(along).multiplyScalar(cos);axis.y=sin
  if(Math.abs(p.y/r)>.68){
    normal.copy(along).multiplyScalar(-sin);normal.y=cos
    const v=g.vel.dot(normal)
    if(v*sin>0)g.vel.addScaledVector(normal,-v)
    p.copy(axis).multiplyScalar(r)
  }
  if(distance!==r)push(g,normal.copy(axis).multiplyScalar(distance<r?-1:1),Math.abs(distance-r))
}
