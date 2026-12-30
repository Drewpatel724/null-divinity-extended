import type {Vector3} from 'three'
import {V,tau} from '../../math'
import {SPIN as a,MASS,LIGHT,second,horizon} from './orbit'

export const photonShore=25.6,photonCapture=horizon+.001,photonLifetime=96
const capacity=2048,aa=a*a,outer=1/photonShore,inner=1/photonCapture
const pole=1/horizon
export type PhotonOutcome='captured'|'escaped'|'limit'
// World map position, elapsed world seconds, r/M, signed azimuthal
// turns since launch, and received / emitted frequency for local ZAMOs.
export type PhotonPoint={p:Vector3,t:number,r:number,turns:number,shift:number}
export const photonPoint=():PhotonPoint=>({p:V(),t:0,r:0,turns:0,shift:1})
type Knot=PhotonPoint&{vx:number,vy:number,vz:number,dr:number}

function bearing(x0:number,z0:number,x1:number,z1:number,L=Infinity){
  const cross=x1*z0-z1*x0,dot=x0*x1+z0*z1
  // Longitude is undefined on the spin axis. Start on the outgoing
  // meridian at a pole, and assign +π to a zero-L meridian crossing.
  if(dot===0&&cross===0)return 0
  return dot<0&&Math.abs(L)<1e-13?Math.PI:Math.atan2(cross,dot)
}

function frequency(r:number,y:number,E:number,L:number){
  const D=(r-horizon)*(r+horizon-2),S=r*r+aa*y*y
  const H=(r*r+aa)**2-aa*D*(1-y*y)
  return (E-2*a*r*L/H)*Math.sqrt(H/(S*D))
}

// Taylor coefficients in the fractional Mino step s = 0…1. The
// accelerations are polynomials, so ordinary convolutions give each
// higher derivative including at radial and polar turning points.
const order=10
const series=()=>new Float64Array(order+2)
const u=series(),x=series(),y=series(),z=series()
const u2=series(),y2=series(),r=series(),delta=series(),drag=series()
const angle=series(),time=series()
function expand(h:number,E:number,L:number,Q:number){
  const ae=aa*E*E,K=Q+L*L,A=ae-K,B=Q+(L-a*E)**2,C=2*aa*Q
  u[1]*=h;x[1]*=h;y[1]*=h;z[1]*=h
  const inv=1/u[0]
  for(let i=0;i<order;i++){
    let uu=0,yy=0
    for(let j=0;j<=i;j++){
      uu+=u[j]*u[i-j];yy+=y[j]*y[i-j]
    }
    u2[i]=uu;y2[i]=yy
    delta[i]=i?aa*uu-2*u[i]:(1-horizon*u[0])*(1-(2-horizon)*u[0])
    // Quotients by u and by Δ/r². Split out the common axial rotation
    // so the remaining direction n evolves on a smooth unit sphere.
    let rr=i?0:1,w=2*E*u[i]-a*L*uu
    for(let j=1;j<=i;j++){
      rr-=u[j]*r[i-j];w-=delta[j]*drag[i-j]
    }
    r[i]=rr*inv;drag[i]=w/delta[0]
    let uuu=0,nx=0,ny=0,nz=0,dt=E*(2*r[i]+aa*yy)
    for(let j=0;j<=i;j++){
      const k=i-j
      uuu+=u2[j]*u[k]
      nx+=y2[j]*x[k];ny+=y2[j]*y[k];nz+=y2[j]*z[k]
      dt+=r[k]*(E*r[j]+2*drag[j])
    }
    const q=h*h/((i+1)*(i+2))
    u[i+2]=q*(A*u[i]+3*B*uu-C*uuu)
    x[i+2]=-q*(K*x[i]+2*ae*nx)
    y[i+2]=q*(A*y[i]-2*ae*ny)
    z[i+2]=-q*(K*z[i]+2*ae*nz)
    angle[i+1]=h*a*drag[i]/(i+1)
    time[i+1]=h*dt/(i+1)
  }
}
function value(p:Float64Array,s:number,n=order+1){
  let w=p[n]
  for(let i=n-1;i>=0;i--)w=w*s+p[i]
  return w
}
function slope(p:Float64Array,s:number){
  let w=(order+1)*p[order+1]
  for(let i=order;i>0;i--)w=w*s+i*p[i]
  return w
}
// Called only on a bracketed, monotone interval. The same dense
// polynomial locates a turn, a cutoff sphere or the clock limit.
function root(p:Float64Array,target:number,increasing:boolean,to=1,derivative=false){
  let lo=0,hi=to
  for(let k=0;k<46;k++){
    const s=.5*(lo+hi)
    const v=derivative?slope(p,s):value(p,s,p===time?order:order+1)
    if((v<target)===increasing)lo=s
    else hi=s
  }
  return .5*(lo+hi)
}
function advance(p:Float64Array,s:number,h:number){
  let v=p[order+1],d=0
  for(let i=order;i>=0;i--){
    d=d*s+v
    v=v*s+p[i]
  }
  p[0]=v;p[1]=d/h
}

export class PhotonPath{
  readonly points:PhotonPoint[]=[]
  private knots:Knot[]=[]
  outcome:PhotonOutcome='limit'
  duration=0
  periapsis=Infinity
  turns=0
  E=0
  L=0
  Q=0

  // Binary search and analytic endpoint tangents keep moving heads
  // smooth without rebuilding the geodesic or allocating a sample.
  private interpolate(t:number,p:Vector3,out?:PhotonPoint){
    const last=this.points.length-1
    if(last<0)throw Error('Empty photon path')
    let lo=0,hi=last
    while(hi-lo>1){
      const i=(lo+hi)>>1
      if(this.knots[i].t<=t)lo=i
      else hi=i
    }
    const A=this.knots[lo],B=this.knots[hi]
    if(t<=A.t||t>=B.t||last===0){
      const k=t>=B.t?B:A
      p.copy(k.p)
      if(out){out.t=k.t;out.r=k.r;out.turns=k.turns;out.shift=k.shift}
      return p
    }
    const span=B.t-A.t,s=(t-A.t)/span,c=s*s*(3-2*s)
    const l=span*s*(1-s)*(1-s),r=-span*s*s*(1-s)
    p.set(A.p.x+c*(B.p.x-A.p.x)+l*A.vx+r*B.vx,
      A.p.y+c*(B.p.y-A.p.y)+l*A.vy+r*B.vy,
      A.p.z+c*(B.p.z-A.p.z)+l*A.vz+r*B.vz)
    // A tiny inward chord error near the horizon can dominate the
    // lapse. Interpolate the BL radius separately from the bearing.
    const radius=A.r+c*(B.r-A.r)+l*A.dr+r*B.dr
    p.multiplyScalar(MASS*radius/p.length())
    if(out){
      out.t=t;out.r=radius
      out.shift=frequency(out.r,p.y/(out.r*MASS),this.E,this.L)
      // Map positions already include frame dragging. Unwrap around
      // the segment midpoint even if almost a half-turn occurs at one
      // end of the step, as it can for a ray grazing the spin axis.
      const turn=B.turns-A.turns
      const delta=A.p.x===0&&A.p.z===0?s*turn:bearing(A.p.x,A.p.z,p.x,p.z)/tau
      out.turns=A.turns+delta+Math.round(.5*turn-delta)
    }
    return p
  }
  at(t:number,out:Vector3){return this.interpolate(t,out)}
  read(t:number,out:PhotonPoint){
    this.interpolate(t,out.p,out)
    return out
  }

  // θ is colatitude, φ runs +Z toward +X. Resolve the local forward
  // direction on the ZAMO's radial, north and east unit vectors. The
  // future-directed ray has E = lapse + ω L, including inside the
  // ergosphere where E can be zero or negative.
  trace(start:Vector3,direction:Vector3,seconds=photonLifetime){
    const until=Math.min(212,Math.max(0,seconds))/second
    const distance=start.length(),length=direction.length(),r0=distance/MASS
    if(!(r0>horizon&&length>0&&Number.isFinite(distance+length)))
      throw RangeError('A photon needs an exterior source and a nonzero direction')
    const X=x[0]=start.x/distance,Y=y[0]=start.y/distance,Z=z[0]=start.z/distance
    const s=Math.sqrt(X*X+Z*Z),ex=s?Z/s:1,ez=s?-X/s:0
    const vr=(X*direction.x+Y*direction.y+Z*direction.z)/length
    const ve=(ex*direction.x+ez*direction.z)/length
    const vn=(Y*(ez*direction.x-ex*direction.z)+s*direction.y)/length
    const D=(r0-horizon)*(r0+horizon-2),S=r0*r0+aa*Y*Y,H=(r0*r0+aa)**2-aa*D*s*s
    const east=Math.sqrt(H/S)*ve,north=Math.sqrt(S)*vn
    const L=this.L=s*east,E=this.E=Math.sqrt(S*D/H)+2*a*r0*L/H,ae=aa*E*E
    const Q=this.Q=north*north+Y*Y*(east*east-ae)
    const K=Q+L*L,B=Q+(L-a*E)**2,norm=Math.sqrt(Math.max(0,K+ae))
    u[0]=1/r0;u[1]=-Math.sqrt(S*D)*vr*u[0]*u[0]
    x[1]=ex*east+Y*ez*north;y[1]=s*north;z[1]=ez*east-Y*ex*north
    this.periapsis=r0;this.outcome='limit'
    let elapsed=0,psi=0,turn=0,count=0
    for(let i=0;i<capacity;i++){
      const k=this.knots[i]??(this.knots[i]={p:V(),t:0,r:0,turns:0,shift:1,vx:0,vy:0,vz:0,dr:0})
      const q=u[0],rad=1/q,d=(1-horizon*q)*(1-(2-horizon)*q)
      const W=(2*E*q-a*L*q*q)/d,T=E*(rad*rad+aa*y[0]*y[0])+2*rad*(E+W)
      const cs=Math.cos(psi),sn=Math.sin(psi),speed=LIGHT*rad/T
      const ax=x[1]-x[0]*u[1]*rad+a*W*z[0],az=z[1]-z[0]*u[1]*rad-a*W*x[0]
      k.vx=speed*(cs*ax+sn*az);k.vz=speed*(cs*az-sn*ax)
      k.vy=speed*(y[1]-y[0]*u[1]*rad)
      k.dr=-u[1]*rad*rad/(second*T)
      k.p.set(cs*x[0]+sn*z[0],y[0],cs*z[0]-sn*x[0]).multiplyScalar(rad*MASS)
      if(i===0)k.p.copy(start)
      k.shift=i?frequency(rad,y[0],E,L):1
      k.t=this.duration=elapsed*second
      k.r=rad;k.turns=this.turns=(turn+psi)/tau
      this.periapsis=Math.min(rad,this.periapsis)
      this.points[count++]=k
      if(q>=inner){this.outcome='captured';break}
      if(q<=outer&&u[1]<=0){this.outcome='escaped';break}
      if(elapsed>=until||i===capacity-1)break

      // Limit angular chords and the fractional approach to a pole of
      // the time integrand. The acceleration bound covers launches at
      // rest in radius, where a velocity-only step would be too long.
      const gap=Math.min(q,pole-q),A=ae-K
      const force=q*(A+q*(3*B-2*aa*Q*q))
      const curve=Math.sqrt(Math.abs(A)+6*Math.abs(B)*q+6*aa*Math.abs(Q)*q*q)
      const h=Math.min(.64/T,.14/curve,.078*gap/Math.abs(u[1]),
        .20*Math.sqrt(gap/Math.abs(force)),Math.min(.079,.142*Math.sqrt(q))/(norm+Math.abs(a*W)))
      const oldX=x[0],oldZ=z[0],v=u[1]
      expand(h,E,L,Q)
      const next=slope(u,1)
      let turning=v*next<0,f=1
      if(turning){
        f=root(u,0,next>0,1,true)
        if(f<1e-8){turning=false;f=1}
      }
      const end=value(u,f)
      let stop=0
      if(end>=inner){f=root(u,inner,true,f);stop=inner}
      else if(end<=outer&&end<q){f=root(u,outer,false,f);stop=outer}
      if(elapsed+value(time,f,order)>=until){
        f=root(time,until-elapsed,true,f)
        elapsed=until;stop=0
      }else elapsed+=value(time,f,order)
      psi+=value(angle,f,order)
      if(f===1){u[0]=end;u[1]=next/h}
      else advance(u,f,h)
      advance(x,f,h);advance(y,f,h);advance(z,f,h)
      if(stop)u[0]=stop
      else if(turning&&elapsed<until)u[1]=0
      turn+=bearing(oldX,oldZ,x[0],z[0],L)
    }
    this.points.length=count
    return this
  }
}

export function tracePhoton(start:Vector3,direction:Vector3,reuse=new PhotonPath(),seconds=photonLifetime){
  return reuse.trace(start,direction,seconds)
}
