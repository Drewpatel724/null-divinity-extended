import type {Vector3} from 'three'
import {clamp,smooth,tau,V} from '../../math'

// A radius of MASS in the flight scene represents one GM/c². The scale of
// the whole sector and the rate of light propagation are compressed for
// navigation. All ratios below use geometric units.
export const MASS=256,SPIN=.867,LIGHT=109
export const ISCO=(()=>{
  const a=SPIN,z=1+Math.cbrt(1-a*a)*(Math.cbrt(1+a)+Math.cbrt(1-a))
  const w=Math.sqrt(3*a*a+z*z)
  return MASS*(3+w-Math.sqrt((3-z)*(3+z+2*w)))
})()
export const LIMIT=Math.max(2.81*MASS,ISCO+13)
export const ORBIT=1134,INNER=LIMIT+55,SKIM=LIMIT+162
export const FAR=V(0,210,1610),BEGIN=V(-145,322,2251)
export const RELAYS=Array.from({length:8},(_,i)=>i?orbit(V(),tau*i/8,1770,216+47*Math.sin(i*4.1)):FAR)
export const CAUSTIC=326

// Boyer-Lindquist equatorial metric of a rotating hole. A powered clock
// travels a fraction of the way from a locally nonrotating observer to a
// prograde circular geodesic. Its local speed gives the proper tick rate.
export function metric(radius:number,power=0){
  const r=Math.max(1.51,radius/MASS),a=SPIN
  const delta=r*r-2*r+a*a
  const area=(r*r+a*a)**2-a*a*delta
  const alpha=r*Math.sqrt(delta/area)
  const drag=2*a*r/area
  const orbit=1/(r*Math.sqrt(r)+a)
  const rate=drag+power*(orbit-drag)
  const speed=clamp((rate-drag)*Math.sqrt(area)/(r*alpha),-.999,.999)
  return {
    lapse:alpha,proper:alpha*Math.sqrt(1-speed*speed),
    spin:drag*LIGHT/MASS,omega:rate*LIGHT/MASS,speed
  }
}
export const FAR_RATE=metric(FAR.length()).proper
export function frequency(emit:number,receive:number,beta:number){
  const b=clamp(beta,-.82,.82)
  return emit/receive*Math.sqrt((1+b)/(1-b))
}
export function orbit(out:Vector3,angle:number,r:number,height:number){
  return out.set(Math.sin(angle)*r,height,Math.cos(angle)*r)
}
export function tangent(out:Vector3,angle:number){
  return out.set(Math.cos(angle),0,-Math.sin(angle))
}
export function plunge(t:number){
  const k=smooth(0,15,t)
  const r=ORBIT+(INNER-ORBIT)*k
  return {r,y:132-86*k,...metric(r,.32)}
}
export const first=plunge(0)
export const launchAngle=.259
export const imagePeriod=tau*3*Math.sqrt(3)*MASS/LIGHT
export interface Sample{time:number,angle:number,r:number,y:number,proper:number}
export function sample():Sample{return {time:0,angle:launchAngle,r:ORBIT,y:132,proper:0}}

// Only the last winding of the skiff's trajectory can reach the receiver.
// Keep an additional ten seconds so rewinding can overwrite the future.
export class LightHistory{
  private path=Array.from({length:2048},sample)
  private count=0
  private oldest=0
  put(time:number,angle:number,r:number,y:number,proper:number){
    const n=this.path.length
    while(this.count>this.oldest&&time<=this.path[(this.count-1)%n].time)this.count--
    if(this.count>this.oldest&&time<this.path[(this.count-1)%n].time+.05)return
    const s=this.path[this.count++%this.path.length]
    this.oldest=Math.max(this.oldest,this.count-n)
    s.time=time;s.angle=angle;s.r=r;s.y=y;s.proper=proper
  }
  read(time:number,out:Sample){
    let lo=this.oldest,hi=this.count-1
    const n=this.path.length
    if(hi<lo||time<this.path[lo%n].time){
      out.angle=launchAngle+first.omega*time
      out.r=ORBIT;out.y=132;out.proper=time*first.proper;out.time=time
      return
    }
    while(hi>lo+1){
      const mid=(hi+lo)>>1
      if(this.path[mid%n].time>time)hi=mid
      else lo=mid
    }
    const a=this.path[lo%n],b=this.path[hi%n],u=clamp((time-a.time)/Math.max(.0001,b.time-a.time))
    out.time=time
    out.angle=a.angle+u*(b.angle-a.angle)
    out.r=a.r+u*(b.r-a.r)
    out.y=a.y+u*(b.y-a.y)
    out.proper=a.proper+u*(b.proper-a.proper)
  }
}

// Chord lengths make a convenient inverse arclength map for a bent light
// ray. The packet and its visible wake both move by distance along the ray.
export class ReturnRay{
  readonly start=V()
  readonly bend=V()
  readonly end=V()
  private lengths=new Float64Array(65)
  get distance(){return this.lengths[this.lengths.length-1]}
  private point(out:Vector3,t:number){
    return out.copy(this.start).multiplyScalar((1-t)**2).addScaledVector(this.bend,2*t*(1-t)).addScaledVector(this.end,t*t)
  }
  cast(start:Vector3,bend:Vector3,end:Vector3){
    this.start.copy(start);this.bend.copy(bend);this.end.copy(end)
    const a=start.clone(),b=V()
    const n=this.lengths.length-1
    for(let j=1;j<=n;j++){
      this.point(b,j/n)
      this.lengths[j]=this.lengths[j-1]+b.distanceTo(a)
      a.copy(b)
    }
  }
  at(out:Vector3,distance:number){
    const lengths=this.lengths,n=lengths.length-1
    let lo=0,hi=n
    while(hi>lo+1){
      const mid=(hi+lo)>>1
      if(lengths[mid]>distance)hi=mid
      else lo=mid
    }
    const t=clamp((distance-lengths[lo])/Math.max(.0001,lengths[hi]-lengths[lo]))
    return this.point(out,(lo+t)/n)
  }
}

const axis=V(),right=V(),up=V(),away=V(),source=V()
export function pole(out:Vector3,eye:Vector3){
  // The spin axis is +Y. The apparent centre is displaced towards the
  // retrograde limb. The same local celestial sphere is used in the sky.
  const r=Math.max(MASS*2.72,eye.length())
  const skew=1.42*SPIN*MASS/r
  return out.set(-eye.x-skew*eye.z,-eye.y,-eye.z+skew*eye.x).normalize()
}
export function shadowAngle(eye:Vector3){
  const r=Math.max(2.72,eye.length()/MASS)
  const b=3*Math.sqrt(3)*Math.sqrt(1-2/r)/r
  return Math.acos(Math.sign(r-3)*Math.sqrt(Math.max(0,1-b*b)))
}
// The image is a direction on the observer's sky. Its range is solely a
// convenient projection distance, never a position one can fly up to.
export function secondary(out:Vector3,eye:Vector3,s:Sample){
  pole(axis,eye)
  right.set(-axis.z,0,axis.x).normalize()
  up.crossVectors(right,axis)
  orbit(source,s.angle,s.r,s.y)
  const a=Math.atan2(-source.dot(right),Math.abs(source.dot(up))+.51*s.r)
  away.copy(up).multiplyScalar(Math.cos(a)).addScaledVector(right,Math.sin(a))
  const angle=shadowAngle(eye)+.063
  return out.copy(eye).addScaledVector(axis,Math.cos(angle)*CAUSTIC).addScaledVector(away,Math.sin(angle)*CAUSTIC)
}
