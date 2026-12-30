import type {Vector3} from 'three'
import {clamp,tau} from '../../math'

// Map scale and playback speed. Inside this file distances are in GM/c²,
// coordinate and proper times in GM/c³. φ increases from +Z towards +X.
export const MASS=300,SPIN=.998,LIGHT=395
export const horizon=1+Math.sqrt(1-SPIN*SPIN)
export const receiverRadius=11.5,longitude=-.36
export const injectionRadius=6,periapsis=1.54
export const second=MASS/LIGHT
const a=SPIN,exit=2*tau+longitude,step=.025
const delta=(r:number)=>r*r-2*r+a*a

// E and L are the conserved Killing energy and axial angular momentum of
// the whole fragment, both in units set by the incident rest mass. m=0
// also works, without having to use a photon's nonexistent proper time.
export type Body={E:number,L:number,m:number}
export type State={r:number,u:number,phi:number,proper:number}
const state=(r=0,u=0,phi=0,proper=0):State=>({r,u,phi,proper})
export function radial({E,L,m}:Body,r:number){
  const P=E*(r*r+a*a)-a*L
  return P*P-delta(r)*(m*m*r*r+(L-a*E)**2)
}

// Carter's equatorial first integrals in Boyer–Lindquist coordinates.
// u = dr/dλ for Mino parameter λ. Differentiate u²=R(r) before stepping,
// so both radial turning points and the instant of decay are regular.
// Dividing through by dt/dλ makes all three paths share the same time.
function rates(d:State,p:State,{E,L,m}:Body){
  const r=p.r,r2=r*r,B=L-a*E,P=(E*r2-a*B)/delta(r)
  const inv=1/((r2+a*a)*P+a*B),q=E*E-m*m
  d.r=p.u*inv
  d.u=(r*(2*q*r2+3*m*m*r+q*a*a-L*L)+B*B)*inv
  d.phi=(B+a*P)*inv
  d.proper=m*r2*inv
}
function add(v:State,p:State,d:State,h:number){
  v.r=p.r+h*d.r;v.u=p.u+h*d.u
  v.phi=p.phi+h*d.phi;v.proper=p.proper+h*d.proper
}
const k1=state(),k2=state(),k3=state(),k4=state(),mid=state()
function advance(v:State,p:State,b:Body,h:number){
  rates(k1,p,b);add(mid,p,k1,.5*h)
  rates(k2,mid,b);add(mid,p,k2,.5*h)
  rates(k3,mid,b);add(mid,p,k3,h)
  rates(k4,mid,b)
  v.r=p.r+h*(k1.r+2*(k2.r+k3.r)+k4.r)/6
  v.u=p.u+h*(k1.u+2*(k2.u+k3.u)+k4.u)/6
  v.phi=p.phi+h*(k1.phi+2*(k2.phi+k3.phi)+k4.phi)/6
  v.proper=p.proper+h*(k1.proper+2*(k2.proper+k3.proper)+k4.proper)/6
}
function position(out:Vector3,r:number,phi:number){
  return out.set(Math.sin(phi)*r*MASS,0,Math.cos(phi)*r*MASS)
}

// Store fixed time nodes once for repeated sampling of the same light
// cone by the wake, the pilot, stasis and reverse. The inverse shooting
// solver only needs an endpoint, so it can skip recording altogether.
export class Orbit{
  readonly end=state()
  readonly body:Body={E:0,L:0,m:0}
  private data=new Float64Array(0)
  private readonly p=state()
  private readonly d=state()
  private cadence=step
  private direction=1
  duration=0
  cast(origin:State,body:Body,limit:number,radius=Infinity,h=step,save=true){
    const count=Math.ceil(Math.abs(limit/h))
    if(save&&this.data.length<4*count)this.data=new Float64Array(4*count)
    const p=this.p,q=this.end
    Object.assign(p,origin);Object.assign(this.body,body)
    const side=radius<p.r?-1:1
    const direction=this.direction=Math.sign(limit)
    this.cadence=h
    for(let i=0;i<count;i++){
      if(save){
        this.data[4*i]=p.r;this.data[4*i+1]=p.u
        this.data[4*i+2]=p.phi;this.data[4*i+3]=p.proper
      }
      const t=i*h
      const dt=direction*Math.min(h,Math.abs(limit)-t)
      advance(q,p,body,dt)
      if(side*(q.r-radius)>=0){
        // Locate the actual crossing within the last step. An angular
        // error of 0.001 rad here misses the receiving iris by 3.45 m.
        const fraction=(radius-p.r)/(q.r-p.r)
        let sub=dt*fraction
        for(let n=0;n<3;n++){
          advance(q,p,body,sub)
          if(Math.abs(radius-q.r)<1e-13)break
          rates(this.d,q,body)
          sub+=(radius-q.r)/this.d.r
        }
        this.duration=(t+Math.abs(sub))*second
        return this
      }
      p.r=q.r;p.u=q.u;p.phi=q.phi;p.proper=q.proper
    }
    this.duration=Math.abs(limit)*second
    return this
  }
  sample(seconds:number,out=state()){
    if(seconds>=this.duration||!this.duration)return Object.assign(out,this.end)
    const t=Math.max(0,seconds)/second
    const i=Math.floor(t/this.cadence),j=4*i
    const data=this.data
    if(j>=data.length)return Object.assign(out,this.end)
    out.r=data[j];out.u=data[j+1];out.phi=data[j+2];out.proper=data[j+3]
    advance(out,out,this.body,this.direction*(t-i*this.cadence))
    return out
  }
  at(seconds:number,out:Vector3){
    const p=this.sample(seconds,this.p)
    return position(out,p.r,p.phi)
  }
  velocity(seconds:number,out:Vector3){
    if(!this.duration)return out.setScalar(0)
    const p=this.sample(seconds,this.p),d=this.d
    rates(d,p,this.body)
    const x=Math.sin(p.phi),z=Math.cos(p.phi)
    return out.set(x*d.r+z*p.r*d.phi,0,z*d.r-x*p.r*d.phi).multiplyScalar(LIGHT)
  }
}

// Incoming marginally bound seed with a specified radial turning point.
const L=(2*a-Math.sqrt(2*periapsis*delta(periapsis)))/(2-periapsis)
export const seed:Body={E:1,L,m:1}
export const payload=.22
const recoil=(1-payload*payload)/2
export function heading(out:Vector3){
  const r=injectionRadius
  rates(k1,state(r,-Math.sqrt(radial(seed,r))),seed)
  return out.set(r*k1.phi,0,k1.r).normalize()
}

// Two-body decay into a lightlike exhaust and a massive escaping carrier.
// In the incident rest frame k = recoil·(U + cos θ e + sin θ n), where e
// points along the spatial projection of the stationary Killing vector,
// and n is its equatorial perpendicular. At θ=0 the exhaust has the
// lowest possible energy at infinity. Steering it costs extraction yield.
// No local observer measures negative photon energy.
export function decay(p:State,theta:number){
  const {r,u}=p,f=Math.sqrt(2/r),c=Math.cos(theta),s=Math.sin(theta)
  const E=recoil*(1-f*c)
  const angular=recoil*(L-(L/f+a*f)*c-u/(r*f)*s)
  const radialKick=recoil*(u*(1-c/f)+((r-2)*L+2*a)/f*s)
  const dark={body:{E,L:angular,m:0},origin:state(r,radialKick,p.phi)}
  const light={body:{E:1-E,L:L-angular,m:payload},origin:state(r,u-radialKick,p.phi,p.proper)}
  return {dark,light}
}

// A very weak timing beacon is emitted at the same event. Select its
// impact parameter by specifying a turning radius on the escaping side
// of the prograde photon orbit. The inward ray goes around twice more.
function beacon(p:State,turn:number){
  const b=a+turn*turn/(a+Math.sqrt(delta(turn)))
  const body={E:1,L:b,m:0}
  const origin=state(p.r,-Math.sqrt(radial(body,p.r)),p.phi)
  return {body,origin}
}

type Ray={body:Body,origin:State}
const trial=new Orbit()
function intercept(ray:(x:number)=>Ray,target:number,lower:number,upper:number,preview:boolean){
  // Secant interpolation inside a bracket. Refine the final estimate
  // with the same integrator and cadence as the flight we will record.
  const residual=(x:number,h:number)=>{
    const {origin,body}=ray(x)
    return trial.cast(origin,body,106,receiverRadius,h,false).end.phi-target
  }
  let x=lower,y=upper
  let f=residual(x,.16),g=residual(y,.16)
  for(let i=0;i<22&&Math.abs(g)>1e-7;i++){
    if(f*g<0){lower=Math.min(x,y);upper=Math.max(x,y)}
    const z=y-g*(y-x)/(g-f)
    x=y;f=g
    y=(z>lower&&z<upper)?z:(lower+upper)*.5
    g=residual(y,.16)
  }
  if(!preview){
    x=y+.0002
    f=residual(x,step);g=residual(y,step)
    for(let i=0;i<4&&Math.abs(g)>1e-10;i++){
      const z=y-g*(y-x)/(g-f)
      x=y;f=g;y=z;g=residual(y,step)
    }
  }
  return y
}

export const minimumGain=.012,pairedGain=.06
export const properInterval=.25
export class Penrose{
  readonly approach=new Orbit()
  readonly capture=new Orbit()
  readonly escape=new Orbit()
  readonly signal=new Orbit()
  readonly replyRay=new Orbit()
  readonly closest:number
  beat=Infinity
  angle=0
  gain=0
  constructor(){
    // Integrate backwards from the turn to determine the exact launch
    // speed, then choose φ=0 and τ=0 at the mouth of the driver.
    const first=trial.cast(state(periapsis),seed,-60,injectionRadius,step,false)
    this.closest=first.duration
    this.approach.cast(state(injectionRadius,first.end.u),seed,this.closest/second+3.65)
  }
  private transmit(p:State,orbit:Orbit){
    const turn=intercept(r=>beacon(p,r),exit+2*tau,1.135,clamp(p.r-.01,1.28,1.43),false)
    const path=beacon(p,turn)
    orbit.cast(path.origin,path.body,95,receiverRadius)
  }
  predict(seconds:number,fire=false){
    const p=this.approach.sample(seconds)
    const dt=(seconds-this.closest)/second
    if(dt< -4.1){this.angle=this.gain=0;return false}
    const aim=intercept(z=>decay(p,z).light,exit,-.94,.72,!fire)
    const {light,dark}=decay(p,aim)
    this.angle=aim
    this.gain=-dark.body.E
    const possible=this.gain>=minimumGain
    if(fire){
      this.beat=Infinity
      this.signal.duration=this.replyRay.duration=0
      this.escape.cast(light.origin,light.body,50,receiverRadius)
      // BL time never reaches the horizon. End the visible red tail on
      // a stretched horizon, where dt/dλ is already extremely large.
      this.capture.cast(dark.origin,dark.body,145,horizon+.001)
      if(possible)this.transmit(p,this.signal)
      if(this.gain>=pairedGain){
        // Extra power wakes the second channel. Its escapement belongs
        // to the carrier, not the receiver. Find the emission event on
        // the massive outbound path, then solve a new null boundary value
        // problem. The spacing at the receiver depends on the actual cut.
        let lo=0,hi=this.escape.duration
        for(let i=0;i<36;i++){
          const t=.5*(lo+hi)
          if((this.escape.sample(t).proper-p.proper)*second<properInterval)lo=t
          else hi=t
        }
        this.beat=.5*(lo+hi)
        this.transmit(this.escape.sample(this.beat),this.replyRay)
      }
    }
    return possible
  }
}
