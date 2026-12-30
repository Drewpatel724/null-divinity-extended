import type {Vector3} from 'three'
import type {Game} from '../../game'
import {V,clamp,smooth} from '../../math'

export const plane=-760,end=-2950
export const lips=V(0,-62,plane)
export const gate=lips.clone().add(V(0,0,-46))
export const egg=V(51,-30,-1848),heart=V(-48,32,-2200)
export const bypass=V(35,-16,-2490),root=V(-42,8,-2780)
export const thorn=V(-68,-27,-1190),bulb=V(89,0,-1562)
export const lee=V(81,48,-1200),shoal=V(-78,-51,-1566)
export const copper=V(2.3,.74,.13),ice=V(.12,1.44,1.93),blood=V(1.67,.095,.022)
export const valveRadius=145
export function roof(x:number,z:number){
  const ridge=12*Math.sin(z*.008+.37)+7*Math.cos(z*.019)
  return -111+ridge-.00029*x*x-62*smooth(-490,plane,z)
}
export function radius(z:number){
  const length=plane-z
  return 236+52*Math.sin(length*.005-.75)+30*Math.cos(length*.009+1.35)
    +112*smooth(1150,1710,length)-89*smooth(1820,2160,length)
}
export function axis(z:number,target:Vector3){
  const s=plane-z
  return target.set(33*Math.sin(s*.0057),-62+49*smooth(0,260,s)+23*Math.sin(s*.007),z)
}
export function iris(open:number){return valveRadius*open}
export function artery(u:number,target:Vector3){
  const s=clamp(u)
  return target.lerpVectors(heart,bypass,s)
    .addScaledVector(arc,Math.sin(Math.PI*s)).addScaledVector(curl,Math.sin(Math.PI*2*s))
}
const arc=V(-41,63,0),curl=V(49,12,0)
const tip=V(),normal=V(),vec=V()
export const lobes=[thorn,bulb]
export function field(p:Vector3,clock:number,disabled:readonly number[],out:Vector3){
  out.setScalar(0)
  for(let j=0;j<2;j++){
    vec.subVectors(lobes[j],p)
    const r2=vec.lengthSq(),d=r2+40**2
    const force=(.77+.23*Math.cos(clock*2.7+j*3.1))*810000
    const dim=1-.91*smooth(0,.47,disabled[j]-clock)
    out.addScaledVector(vec,dim*force/(d*Math.sqrt(d)))
  }
  return out.clampLength(0,180)
}
function barrier(g:Game,n:Vector3,depth:number){
  if(depth<=0)return
  g.pos.addScaledVector(n,depth)
  const speed=g.vel.dot(n)
  if(speed<0)g.vel.addScaledVector(n,-1.04*speed)
  if(speed< -13&&g.now-g.lastCollision>.56){
    g.kick=.38;g.cue('membrane',g.pos,undefined,.83);g.lastCollision=g.now
  }
}
const face=V(0,0,1),back=V(0,0,-1),up=V(0,1,0)
// Both faces of the gill are solid. Check the crossing at the plane,
// including a fast oblique fly-through during a partially open breath.
export function contact(g:Game,open:number,disabled?:readonly number[],clutch=true,tether=true){
  const p=g.pos,a=g.prev
  const passage=iris(open)-4
  if(Math.min(a.z,p.z)<=plane+5&&Math.max(a.z,p.z)>=plane-5){
    const t=a.z===p.z?1:clamp((plane-a.z)/(p.z-a.z))
    tip.lerpVectors(a,p,t)
    if(Math.hypot(tip.x,tip.y-lips.y)>passage){
      if(a.z>=plane)barrier(g,face,plane+5-p.z)
      else barrier(g,back,p.z-plane+5)
    }
  }
  if(p.z>=plane){
    barrier(g,up,roof(p.x,p.z)+6-p.y)
    // The two lateral banks of the tongue frame the stellar cradle.
    barrier(g,normal.set(-Math.sign(p.x),0,0),Math.abs(p.x)-773)
    barrier(g,back,p.z-1190)
    barrier(g,normal.set(0,-1,0),p.y-882)
  }else{
    axis(p.z,tip)
    normal.subVectors(tip,p)
    const span=normal.length()
    if(span>0)barrier(g,normal.divideScalar(span),span-radius(p.z)*.88+9)
    barrier(g,face,end+10-p.z)
    for(let i=0;i<2;i++)g.solid(lobes[i],44-(disabled?21*smooth(0,.42,disabled[i]-g.world):0))
    if(clutch)g.solid(egg,31)
    g.solid(heart,42);g.solid(bypass,28)
    if(tether)g.solid(root,33)
  }
}
