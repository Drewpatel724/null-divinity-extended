import {Euler,Quaternion,Matrix4,type Vector3} from 'three'
import {V,X,Y,Z,clamp,smooth} from './math'

// A shot with fixed muzzle velocity cannot always intercept a receding target.
// Choose the earliest positive solution of |p + t v|² = t² s². Guided aim
// extrapolates only through the first short leg of a maneuver.
const displacement=V()
export function leadTime(origin:Vector3,target:Vector3,velocity:Vector3,speed:number){
  const p=displacement.subVectors(target,origin)
  const c=p.lengthSq()
  if(c<1e-12||speed<=0)return 0
  const a=velocity.lengthSq()-speed*speed
  const b=p.dot(velocity)
  const det=b*b-a*c
  if(det<0)return 0
  const divisor=Math.sqrt(det)-b
  return divisor>1e-8?c/divisor:0
}

const rel=V(),step=V()
// Return the time within the step, or Infinity when these two translating
// spheres miss. This is independent of which body is considered stationary.
export function sweepHit(from:Vector3,to:Vector3,oldCenter:Vector3,center:Vector3,radius:number){
  rel.subVectors(from,oldCenter)
  const c=rel.lengthSq()-radius*radius
  if(c<=0)return 0
  step.subVectors(to,center).sub(rel)
  const b=rel.dot(step)
  if(b>=0)return Infinity
  const a=step.lengthSq()
  const d=b*b-a*c
  // The radius subtraction that formed c can lose a few ulps at an exact
  // grazing contact. Scale the bound to the squared lengths, not to c alone.
  if(d< -8*Number.EPSILON*(b*b+a*(c+radius*radius)))return Infinity
  const time=c/(Math.sqrt(Math.max(0,d))-b)
  return time<=1+8*Number.EPSILON?Math.min(1,time):Infinity
}

// Find the first visible point on a spherical target. Outside the silhouette
// the sight may converge slightly, never beyond the supplied aim tolerance.
const offset=V(),chord=V()
export function strikePoint(origin:Vector3,direction:Vector3,center:Vector3,r:number,out:Vector3){
  const delta=offset.subVectors(center,origin)
  const z=delta.dot(direction)
  chord.copy(direction).multiplyScalar(z).sub(delta)
  const miss=chord.length()
  if(miss>r*.965)chord.multiplyScalar(r*.965/miss)
  const depth=Math.sqrt(Math.max(0,r*r-chord.lengthSq()))
  return out.copy(center).add(chord).addScaledVector(direction,-depth)
}

// The visual rig and firing solution share the same parent, pivot and
// aperture transformations. Side is relative to the figure facing the pilot.
const euler=new Euler(0,0,0,'YXZ'),position=V(),pivot=new Quaternion(),tilt=new Quaternion()
const localRight=V(),localUp=V()
export function emitterPivot(side:number,t:number,charge:number,pos:Vector3,rot:Quaternion){
  const shift=t+side
  pos.set(side*(31.6+3.21*Math.sin(shift*.73)-1.8*charge),-7+2.3*Math.cos(shift*1.12)+charge*6,9.24+charge*11.68)
  rot.setFromEuler(euler.set(.36-charge*.49,-side*(.23+charge*.57),-side*(.73-.38*charge),'YXZ'))
}
export function frontage(facing:Vector3,t:number,boss:boolean,id:number,q:Quaternion){
  // Stable tangent frame, including singular views straight up or down.
  localRight.crossVectors(Y,facing)
  if(localRight.lengthSq()<1e-7)localRight.copy(X)
  localRight.normalize()
  localUp.crossVectors(facing,localRight).normalize()
  q.setFromRotationMatrix(frame.makeBasis(localRight,localUp,facing))
  q.multiply(tilt.setFromAxisAngle(Z,boss?Math.sin(.56*t)*.057:Math.cos(t*1.86+id)*.116))
  return q
}
const frame=new Matrix4(),wrist=new Quaternion(),socket=V()
// An eye, a horizontal pair of satellites and a vertical pair. The two
// satellites rest out of the light path until shortly before firing.
export function wardenNozzle(id:number,side:number,charge:number,out:Vector3){
  if(!side||!id)return out.set(0,0,4.37)
  const r=side*(5.28+charge*1.19)
  return out.set(id===1?r:0,id===2?r:0,1.96+charge*2.41)
}
export const ECHO_SCALE=.145
export const irisPivot=[-1,50,35.1] as const
export function echoWrist(reach:number,translation:Vector3,q:Quaternion){
  translation.set(0,-5,0)
  q.setFromEuler(euler.set(-.13+reach*.52,-.13,.4-.28*reach,'YXZ'))
}
// The bolt leaves at full extension. A fast, damped kick is followed by a
// slower release of the wrist. Evaluate from the weapon clock so that the
// exact pose survives any number of time reversals.
export function reachAfterFire(clock:number,charge:number){
  if(clock>=.76)return charge
  const decay=clock*28
  return (1-.37*decay*Math.exp(-decay))*(1-smooth(.109,.76,clock))
}
export function palmPoint(side:number,reach:number,out:Vector3){
  echoWrist(reach,socket,wrist)
  out.set(...irisPivot).multiplyScalar(ECHO_SCALE).applyQuaternion(wrist).add(socket)
  out.x*=side
  return out
}
export function muzzle(base:Vector3,rotation:Quaternion,side:number,t:number,charge:number,out:Vector3){
  if(!side)return out.set(0,0,15.44).applyQuaternion(rotation).add(base)
  emitterPivot(side,t,charge,position,pivot)
  return palmPoint(side,charge,out).applyQuaternion(pivot).add(position).applyQuaternion(rotation).add(base)
}

// A record of the pilot's cast, in the frame in which it actually fired.
// The final shell replays those bearings in reverse order. The personal
// timeline of the pilot persists when the outside clock is rewound.
export class ReturnPath{
  readonly casts=Array.from({length:6},()=>({where:V(),age:0,time:-Infinity}))
  private next=0
  remember(position:Vector3,age:number,time:number){
    const cast=this.casts[this.next]
    if(time-this.recent(0).time<.18)return
    cast.where.copy(position);cast.age=age;cast.time=time
    this.next=(this.next+1)%this.casts.length
  }
  recent(i:number){return this.casts[(this.next+this.casts.length-1-clamp(i,0,this.casts.length-1))%this.casts.length]}
  reset(){for(const cast of this.casts)cast.time=-Infinity;this.next=0}
}
