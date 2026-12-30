import {Quaternion,type Vector3} from 'three'
import {V,Y,rng,smooth,tau} from '../../math'
import {axes} from '../../escapement'

/** The number on a watch plate is also the seed of that universe. */
export const COUNT=7429
export const INDEX=COUNT, LOST=7428, VESPER=3751, LOCK=1
export const STRIDE=987 // coprime with 7,429, so every cell lies on the blue circuit
export const nextCell=(address:number)=>(address-1+STRIDE)%COUNT+1

export function fragment(address:number){
  const random=rng(Math.imul(address,24781)+53031)
  const story=address===INDEX?0:address===LOST?1:address===VESPER?2:address===LOCK?3:4
  const face=story===4?Math.floor(random(0,5)):story
  const side=face===0||face===2?1:face===3?-1:random()<.5?-1:1
  const radius=random(615,1090)
  const planet=V(side*random(.54,.75),random(-.21,.34),-1).normalize().multiplyScalar(radius*random(2.48,3.18))
  const sun=V(-side*random(.39,.87),random(-.19,.45),-1).normalize()
  const key=story===4?random():[.058,.57,.81,.011][story]
  return {
    address,story,face,planet,radius,sun,
    tint:key,roll:random(-1.3,1.32),inclination:random(-.42,.41),
    split:random(.076,.21),twist:random(-.4,.4),cut:random(0,tau),
    core:random(.028,.093),orbit:random(-.48,.46),offset:random(0,tau),
    seed:random(.003,.998),density:random(.48,.96),rise:random(.63,1.18),
    tier:Math.floor(random(6,11))
  }
}
export type Fragment=ReturnType<typeof fragment>

function throat(position:Vector3,radius:number,angle:number){
  const rotation=new Quaternion().setFromAxisAngle(Y,angle)
  const normal=V(0,0,1).applyQuaternion(rotation)
  return {position,radius,angle,normal,rotation,inverse:rotation.clone().invert()}
}
export const SPINE=throat(V(0,0,-392),69,0)
export const BRANCH=throat(V(177,45,-198),32,-.74)
export const PORTALS=[SPINE,BRANCH]
export type Portal=typeof SPINE

// The same isometry moves the virtual camera, the suit's centre and its
// residual step. The off-axis entrance has a different up-to-heading frame.
export function through(out:Vector3,point:Vector3,gate:Portal){
  return out.subVectors(point,gate.position).applyQuaternion(gate.inverse)
}
const a=V(),b=V()
export function crosses(previous:Vector3,p:Vector3,gate:Portal){
  through(a,previous,gate)
  through(b,p,gate)
  if((a.z>0)===(b.z>0))return false
  const t=a.z/(a.z-b.z)
  const x=a.x+t*(b.x-a.x),y=a.y+t*(b.y-a.y)
  return x*x+y*y<(gate.radius-.86)**2
}

export function migrate(body:{pos:Vector3,prev:Vector3,vel:Vector3,yaw:number},gate:Portal,tracked=false){
  if(tracked){
    body.pos.sub(gate.position)
    body.prev.sub(gate.position)
    return
  }
  through(body.pos,body.pos,gate)
  through(body.prev,body.prev,gate)
  body.vel.applyQuaternion(gate.inverse)
  body.yaw+=gate.angle
}

export const ASTER=V(-75,-16,-168)
export const ECHO=V(-61,-12,-126)
export const MOVEMENT=V(63,27,-191)
export const KEEPER=V(0,-2,-289)
export const WINDING=new Quaternion().setFromAxisAngle(Y,-.27)
export const windingInverse=WINDING.clone().invert()
const face=V(0,0,1).applyQuaternion(WINDING)
const glass=V().copy(MOVEMENT).addScaledVector(face,1.48)

/** Raycast the circular glass. Out remains the actual impact position. */
export function faceHit(origin:Vector3,ray:Vector3,out:Vector3,dial:boolean){
  const center=dial?glass:SPINE.position,normal=dial?face:SPINE.normal
  const cosine=normal.dot(ray)
  if(Math.abs(cosine)<1e-5)return false
  const distance=(normal.dot(center)-normal.dot(origin))/cosine
  if(distance<0||distance>410)return false
  out.copy(origin).addScaledVector(ray,distance)
  return out.distanceToSquared(center)<(dial?19.3:SPINE.radius)**2
}
export const SHELTERS=[V(-168,108,-376),V(-83,132,-385),V(-8,111,-419),V(78,134,-373),V(163,109,-396)]
export const SIGNALS=SHELTERS.map((_,i)=>V((i-2)*4.17,-10.97,1.03).applyQuaternion(WINDING).add(MOVEMENT))

/** Gear, stem and collision coordinates are all measured in the frame
 * of the tilted instrument face. */
export function wheelCenter(i:number,turned:number,time:number,out:Vector3){
  const [x,y]=axes[i]
  const d=1-smooth(.02*i,1-.021*i,turned)
  const a=i*2.411+.13
  const nod=.69*Math.sin(time*.44+i)
  out.set(x+Math.sin(a)*8.71*d,y-axes[0][1]+(3+Math.cos(a)*7.15)*d,1.01+(5.2+i*1.29+nod)*d)
  return out
}

// Both pressure hulls are original Aster halves. Their geometry, banking
// and the contact capsules use these same local frames during recovery.
export function ward(side:number,heal:number,t:number,p:Vector3,q:Quaternion){
  const split=(1-heal)*side
  p.copy(ASTER)
  p.x+=split*(21.4+2.9*Math.sin(.59*t))
  p.y+=split*(11.6+2.1*Math.sin(.7*t))
  p.z+=split*4.85
  q.setFromAxisAngle(Y,.16+.31*split)
  q.multiply(bank.setFromAxisAngle(axis,.37*split+.04*Math.sin(t*.32)))
}
const axis=V(0,0,1),bank=new Quaternion()
