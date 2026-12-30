import type {Vector3} from 'three'
import {V,clamp} from '../../math'
import {SPIN as a,MASS as scale,LIGHT as c,second} from './orbit'

// A free pilot measures velocity relative to a local non-rotating
// observer (ZAMO). Decode its three components using orthonormal axes
// rather than treating world coordinates as a Cartesian lab. Here y is
// cos(theta), eta is dy/dlambda, and radial is dr/dlambda.
const aa=a*a
interface Point {r:number,y:number,u:number,eta:number,phi:number,proper:number}
interface Integrals {E:number,L:number,Q:number}
const blank=():Point=>({r:0,y:0,u:0,eta:0,phi:0,proper:0})
const state=blank(),mid=blank(),k1=blank(),k2=blank(),k3=blank(),k4=blank()
const C:Integrals={E:0,L:0,Q:0}
const radial=V(),north=V(),east=V()

function axes(phi:number,y:number){
  const s=Math.sqrt(Math.max(1e-12,1-y*y)),x=Math.sin(phi),z=Math.cos(phi)
  radial.set(x*s,y,z*s)
  east.set(z,0,-x)
  north.set(-y*x,s,-y*z)
}

// Convert local ZAMO speeds to derivatives of r, latitude and longitude.
// In map units the radial multiplier is lapse * sqrt(Delta/Sigma).
// Even a stationary local observer has positive dphi/dt near the hole.
const rates={dr:0,latitude:0,phi:0}
function project(r:number,y:number,vr:number,vn:number,ve:number){
  const s2=1-y*y,S=r*r+aa*y*y,D=r*r-2*r+aa,H=(r*r+aa)**2-aa*D*s2
  rates.dr=D*vr/Math.sqrt(H)
  rates.latitude=Math.sqrt(D/H)*vn
  rates.phi=(2*a*r*c+S*Math.sqrt(D/s2)*ve)/H
  return Math.sqrt(S*D/H)
}

// Assisted flight integrates a Cartesian map velocity once per suit
// second. Hand it the tangent at normal speed, even on a time warp.
export function releaseVelocity(p:Vector3,v:Vector3){
  const r=Math.max(1.12,p.length()/scale),y=clamp(p.y/(r*scale),-.85,.85)
  axes(Math.atan2(p.x,p.z),y)
  project(r,y,v.dot(radial),v.dot(north),v.dot(east))
  return v.copy(radial).multiplyScalar(rates.dr)
    .addScaledVector(north,r*rates.latitude)
    .addScaledVector(east,r*Math.sqrt(1-y*y)*rates.phi)
}

// Stasis pauses the gravitational evolution and the proper clock.
// The pilot can still steer. Carry the local velocity components with
// their frame, integrating only the kinematics with a midpoint step.
export function suspended(from:Vector3,p:Vector3,v:Vector3,dt:number){
  v.clampLength(0,c*.9998)
  const r=Math.max(1.12,from.length()/scale),y=clamp(from.y/(r*scale),-.85,.85)
  const phi=Math.atan2(from.x,from.z),latitude=Math.asin(y),h=dt/scale
  axes(phi,y)
  const vr=v.dot(radial),vn=v.dot(north),ve=v.dot(east)
  const lapse=project(r,y,vr,vn,ve)
  project(r+.5*h*rates.dr,Math.sin(latitude+.5*h*rates.latitude),vr,vn,ve)
  axes(phi+h*rates.phi,Math.sin(latitude+h*rates.latitude))
  p.copy(radial).multiplyScalar(scale*r+dt*rates.dr)
  v.copy(radial).multiplyScalar(vr).addScaledVector(north,vn).addScaledVector(east,ve)
  return lapse*Math.sqrt(Math.max(0,1-v.lengthSq()/(c*c)))
}

export function launch(p:Vector3,v:Vector3,P:Point=blank(),out:Integrals={E:0,L:0,Q:0}){
  const r=Math.max(1.12,p.length()/scale),y=clamp(p.y/(r*scale),-.85,.85)
  const phi=Math.atan2(p.x,p.z)
  axes(phi,y)
  const s2=1-y*y,S=r*r+aa*y*y,D=r*r-2*r+aa,H=(r*r+aa)**2-aa*D*s2
  const lapse=Math.sqrt(S*D/H),omega=2*a*r/H,rho=Math.sqrt(H*s2/S)
  const gamma=1/Math.sqrt(Math.max(.00001,1-v.lengthSq()/(c*c)))
  const vr=v.dot(radial)*gamma/c,vt=v.dot(north)*gamma/c,vp=v.dot(east)*gamma/c
  const L=vp*rho
  const E=lapse*gamma+omega*L
  const Q=S*vt*vt+y*y*(aa*(1-E*E)+L*L/s2)
  P.r=r;P.y=y;P.phi=phi;P.u=Math.sqrt(D*S)*vr;P.eta=Math.sqrt(S*s2)*vt;P.proper=0
  out.E=E;out.L=L;out.Q=Q
  return out
}

// The two second-order equations remain regular when a velocity changes
// sign. One RK4 step per game substep. Signed Boyer–Lindquist time.
function rate(d:Point,p:Point,{E,L,Q}:Integrals){
  const {r,y,u,eta}=p
  const rr=r*r,s2=1-y*y,t=E*E-1,D=rr-2*r+aa,S=rr+aa*y*y
  const B=L-a*E,P=(rr*E-a*B)/D,inv=1/((rr+aa)*P+a*(L-a*E*s2))
  d.r=u*inv;d.y=eta*inv
  d.u=(r*(2*t*rr+3*r+t*aa-L*L-Q)+B*B+Q)*inv
  d.eta=y*(aa*t-L*L-Q-2*aa*t*y*y)*inv
  d.phi=(L/s2+a*(P-E))*inv
  d.proper=S*inv
}
function add(q:Point,p:Point,k:Point,h:number){
  q.r=p.r+h*k.r;q.y=p.y+h*k.y
  q.phi=p.phi+h*k.phi;q.u=p.u+h*k.u;q.eta=p.eta+h*k.eta
}
export function coast(from:Vector3,p:Vector3,v:Vector3,dt:number){
  v.clampLength(0,c*.9998)
  const {E,L}=launch(from,v,state,C),h=dt/second
  rate(k1,state,C);add(mid,state,k1,h/2)
  rate(k2,mid,C);add(mid,state,k2,h/2)
  rate(k3,mid,C);add(mid,state,k3,h)
  rate(k4,mid,C)
  const term=(a:keyof Point)=>h*(k1[a]+2*(k2[a]+k3[a])+k4[a])/6
  const r=state.r+term('r'),y=state.y+term('y')
  axes(state.phi+term('phi'),y)
  const s2=1-y*y,D=r*r-2*r+aa,S=r*r+aa*y*y,H=(r*r+aa)**2-aa*D*s2
  const gamma=(E-2*a*r*L/H)/Math.sqrt(S*D/H)
  p.copy(radial).multiplyScalar(scale*r)
  v.copy(radial).multiplyScalar((state.u+term('u'))/Math.sqrt(S*D))
    .addScaledVector(north,(state.eta+term('eta'))/Math.sqrt(S*s2))
    .addScaledVector(east,L/Math.sqrt(H*s2/S)).multiplyScalar(c/gamma)
  return term('proper')*second
}

export function clockRate(r:number,E:number,L:number,mass:number){
  const D=r*r-2*r+aa,B=L-a*E
  return mass*r*r/((r*r+aa)*(E*r*r-a*B)/D+a*B)
}
