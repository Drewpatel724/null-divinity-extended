import {Euler,Quaternion,Vector3} from 'three'
import {clamp,smooth,tau,V,Y} from '../../math'
import type {Game} from '../../game'
import {INNER,orbit,RELAYS} from './gravity'

type P=Vector3
type Beam={a:P,axis:P,r:number,dr:number,inverse:number}
type Body={position:P,quaternion:Quaternion}
const ahead=new Euler()
const body=()=>({position:V(),quaternion:new Quaternion()})
const origin=V(),local=V(),nearest=V(),world=V(),inverse=new Quaternion()
function beam(a:P,b:P,r:number,tip=r):Beam{
  const axis=V().subVectors(b,a)
  return {a,axis,r,dr:tip-r,inverse:1/axis.lengthSq()}
}

// Resolve contacts in each piece's own moving frame. Large spars and panels
// are solid from either side, with small gaps between neighbouring slats.
function collide(g:Game,frame:Body,skin:Beam[]){
  const {position,quaternion}=frame
  inverse.copy(quaternion).invert()
  local.subVectors(g.pos,position).applyQuaternion(inverse)
  for(const s of skin){
    const t=clamp(nearest.subVectors(local,s.a).dot(s.axis)*s.inverse)
    nearest.copy(s.a).addScaledVector(s.axis,t)
    const radius=s.r+t*s.dr
    if(local.distanceToSquared(nearest)>=radius*radius)continue
    world.copy(nearest).applyQuaternion(quaternion).add(position)
    if(g.solid(world,radius))local.subVectors(g.pos,position).applyQuaternion(inverse)
  }
}
export const stations=RELAYS.map((position,i)=>({
  position,quaternion:new Quaternion().setFromAxisAngle(Y,i*tau/RELAYS.length+(i?Math.PI:0))
}))
const lander=[
  beam(V(0,18,-11),V(0,106,-11),1.98,1.14),
  beam(V(0,-16,-11),V(0,-76,-11),2.1,1.64),
  beam(origin,V(0,0,-11.8),19.4)
]
const launch=[
  beam(origin,V(0,0,-24),17.7,16.3),
  beam(V(0,0,-24),V(0,0,-47),16.3,12.6),
  beam(V(0,0,-47),V(0,0,-74),12.6,6.71),
  beam(V(0,0,-74),V(0,0,-87),6.71,1.86),
  beam(V(0,13,-11),V(0,58,-29),2.4,1.19)
]
export function reflector(k:number){
  const hub=V(k*17,0,-8),tip=V(k*(k<0?115:63),k*(k<0?12:32),-47)
  const panels=[]
  for(const side of [-1,1])for(let j=0;j<13;j++){
    const f=j/13,base=V().lerpVectors(hub,tip,.134+.83*f)
    base.y+=2*side
    const p=base.clone().add(V(k*(2+5*f),side*(8+16*Math.sin(Math.PI*f)),k===1?-27:-6-16*f))
    panels.push({base,p,j})
  }
  return {hub,tip,panels}
}
export function vane(k:number,j:number){
  const f=j/9
  const foot=V(k*(15.36+3.45*f),2.7-7*f,-15-23*f)
  const tip=V(k*(47+9.47*Math.sin(f*Math.PI)-12*f),11.6-12*f,-12-62*f)
  const width=V(k*.44,2.86,-2.52),root=V(k*.24,1.91,-1.24)
  const elbow=V().lerpVectors(foot,tip,.48).add(V(k*3.2,1.71,4.1))
  return {foot,tip,width,root,elbow}
}
const feathers=[-1,1].map(k=>{
  const {hub,tip,panels}=reflector(k)
  lander.push(beam(V(k*11,11,-7),V(k*6,44,-11),3.1),beam(V(k*11,-11,-7),V(k*3,-44,-10),3.6),
    beam(hub,tip,3.17))
  for(const {base,p} of panels)lander.push(beam(base,p,k===1?2.04:3.12))
  launch.push(beam(V(k*20.4,-6.7,-7.2),V(k*20.4,-6.7,-54),4.98,3.23))
  const foils:Beam[]=[]
  for(let j=0;j<10;j++){
    const {foot,tip,elbow,width,root}=vane(k,j)
    foot.addScaledVector(root,.5);tip.addScaledVector(width,.5);elbow.addScaledVector(width,.5)
    foils.push(beam(foot,elbow,1.89,2.31),beam(elbow,tip,2.31))
  }
  return foils
})
export function meetRelays(g:Game){
  for(const station of stations){
    if(g.pos.distanceToSquared(station.position)<153**2)collide(g,station,lander)
  }
}

// The skiff and the cooling foils share a pose between the physical and
// optical scenes. Park the collision volumes when the hull falls below
// the innermost reachable orbit.
export class ProbeFrame{
  hull=body()
  left=body()
  right=body()
  scale=1
  update(skiff:P,heading:number,worldTime:number,wind:number,drift:number){
    const {hull,left,right}=this
    this.scale=1-smooth(2.47,5.3,drift)
    if(!this.scale)return
    const breakup=smooth(.07,4.2,drift)
    const angle=heading+.054*drift+.037*drift*drift
    if(drift>0)orbit(hull.position,angle,INNER-310*breakup,46+19*breakup)
    else hull.position.copy(skiff)
    hull.quaternion.setFromEuler(ahead.set(-.053*Math.cos(worldTime*.17)+breakup*.76,
      angle-Math.PI*.5,.079*Math.sin(worldTime*.33)+breakup*.61,'YXZ'))
    const shake=.028*Math.cos(worldTime*.46)+.21*wind
    left.quaternion.setFromEuler(ahead.set(.312-breakup*.73,-.21*breakup,-.08+shake*.22+breakup*.81,'XYZ'))
    right.quaternion.setFromEuler(ahead.set(.259-1.4*breakup,.72*breakup,.105-shake*.4+breakup*.56,'XYZ'))
    left.position.set(-breakup*72,breakup*25,breakup*49)
    right.position.set(breakup*92,-breakup*31,breakup*59)
  }
  collide(g:Game){
    if(this.scale<1||this.hull.position.distanceToSquared(g.pos)>137**2)return
    collide(g,this.hull,launch)
    for(const [i,side] of [this.left,this.right].entries()){
      absolute.position.copy(side.position).applyQuaternion(this.hull.quaternion).add(this.hull.position)
      absolute.quaternion.multiplyQuaternions(this.hull.quaternion,side.quaternion)
      collide(g,absolute,feathers[i])
    }
  }
}
const absolute=body()
