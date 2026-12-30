// Local launch directions, the analytic escape cone and two independent
// clocks. The actual integrator, cutoffs, receiver and spin are the game's.
import {V,rad,tau} from '../../../src/math'
import {PhotonPath,photonPoint,photonShore,photonCapture} from '../../../src/voyage/penumbra/photon'
import {EscapeCone} from '../../../src/voyage/penumbra/sextant'
import {Beacon} from '../../../src/voyage/penumbra/tracers'
import type {Vector3} from 'three'
import {SPIN as a,MASS,horizon,receiverRadius,second,longitude} from '../../../src/voyage/penumbra/orbit'
import {clock,lightCircuit} from '../../../src/voyage/penumbra/circuit'
import type {PhotonPoint} from '../../../src/voyage/penumbra/photon'

export {a,MASS,horizon,photonShore,photonCapture,second,clock,receiverRadius,rad,tau,photonPoint}
export type {PhotonPoint}
export type Source={r:number,lat:number,lon:number}
export type Direction={inward:number,east:number,north:number}
type Vectors={start:Vector3,aim:Vector3}
export type Launch={source:Source,dir:Direction,mirror?:0|1,paired?:boolean,aperture?:Vectors}
export type Face={x:number,y:number}
export type Pair=[Launch,Launch]
export type Preset='return'|'twins'|'edge'|'shell'|'zero'|'vortex'|'pole'
export const minimum=1.065,maximum=25.59
const sq=(x:number)=>x*x
const aa=a*a
const cos=(degrees:number)=>Math.abs(degrees)===90?0:Math.cos(degrees*rad)
const sin=(degrees:number)=>Math.abs(degrees)===180?0:Math.sin(degrees*rad)
const unit=(inward:number,east:number,north:number):Direction=>{
  const d=Math.hypot(inward,east,north)
  if(!Number.isFinite(d)||d<=0)throw RangeError('A direction needs a nonzero length')
  return {inward:inward/d,east:east/d,north:north/d}
}
export function direction(az:number,el:number):Direction{
  const p=cos(el)
  return {inward:cos(az)*p,east:sin(az)*p,north:sin(el)}
}
export function angles({inward,east,north}:Direction){
  return {az:!east&&inward>=0?0:Math.atan2(east,inward)/rad,
    el:Math.atan2(north,Math.hypot(inward,east))/rad}
}
export function physical(massSolar:number){
  // IAU nominal solar mass parameter and the exact SI speed of light.
  const t=1.3271244e20*massSolar/299792458**3
  return {seconds:t,kilometres:299792.458*t}
}
export function vectors({source:{r,lat,lon},dir,aperture}:Launch){
  // Keep the unedited sextant shot bit-for-bit. Its source and local
  // angles are for the controls only, until the player changes them.
  if(aperture)return aperture
  const c=cos(lat),s=sin(lat)
  // Longitude has no geometric significance on the axis. Match the local
  // basis selected by PhotonPath when both transverse coordinates vanish.
  const x=c?sin(lon):0,z=c?cos(lon):1
  const radial=V(c*x,s,c*z),east=V(z,0,-x),north=V(-s*x,c,-s*z)
  const aim=V().addScaledVector(radial,-dir.inward).addScaledVector(east,dir.east).addScaledVector(north,dir.north)
  return {start:radial.multiplyScalar(MASS*r),aim}
}
// Lambert azimuthal equal area. The centre looks radially inward and the
// boundary is the single outward direction. North is positive in this chart.
export function project(d:Direction):Face{
  const h=Math.hypot(d.east,d.north)
  if(!h)return {x:d.inward<0?1:0,y:0}
  const w=Math.sqrt(Math.max(0,(1-d.inward)*.5))/h
  return {x:w*d.east,y:w*d.north}
}
export function unproject({x,y}:Face):Direction{
  const r=x*x+y*y
  if(r>=1)return {inward:-1,east:0,north:0}
  const f=2*Math.sqrt(1-r)
  return {inward:1-2*r,east:x*f,north:y*f}
}

function metric({lat,r}:Source){
  const y=sin(lat),s=cos(lat)
  const S=r*r+aa*y*y,D=(r-horizon)*(r+horizon-2)
  const H=sq(r*r+aa)-aa*D*s*s
  return {s,y,S,D,H,omega:2*a*r/H}
}
function equator(r:number,b:number,north=0){
  const {S,D,H,omega}=metric({r,lat:0,lon:0})
  const east=b*(S*Math.sqrt(D)/H)/(1-omega*b)
  return {inward:Math.sqrt(Math.max(0,1-east*east-north*north)),east,north}
}

// Unstable spherical null geodesics solve R=R'=0 at r=p. Here b=L/E
// and q=Q/E². These impact parameters describe the boundary rays only.
// Ordinary launches go through PhotonPath even for E=0 and E<0.
export function spherical(p:number){
  const D=p*p-2*p+aa
  const b=(p*p+aa-2*p*D/(p-1))/a
  return {b,q:4*p*p*D/sq(p-1)-sq(b-a)}
}
export const prograde=2*(1+Math.cos(2*Math.acos(-a)/3))
export const retrograde=2*(1+Math.cos(2*Math.acos(a)/3))
function split(lo:number,hi:number,isLeft:(p:number)=>boolean){
  for(let i=0;i<58;i++){
    const p=(lo+hi)*.5
    if(isLeft(p))lo=p
    else hi=p
  }
  return (lo+hi)*.5
}
const polarOrbit=split(prograde,retrograde,p=>spherical(p).b>0)

export type Boundary=Direction&Face&{p:number}
export class Cone{
  readonly points:Boundary[]=[]
  readonly fraction:number
  constructor(readonly source:Source,count=1024){
    if(count<16||count%2!==0)throw RangeError('Use an even number of samples ≥ 16')
    const {y,s,H,S,D,omega}=metric(source),r=source.r
    // Polar potential multiplied by sin²θ. Allowed turning radii form
    // one interval about the L=0 spherical orbit.
    function polar(p:number){
      const {q,b}=spherical(p)
      return s*s*(q+aa*y*y)-b*b*y*y
    }
    const l=y?split(prograde,polarOrbit,p=>polar(p)<0):prograde
    const h=y?split(polarOrbit,retrograde,p=>polar(p)>0):retrograde
    for(let i=0;i<count;i++){
      const t=i*tau/count
      const p=s?l+(h-l)*(.5-.5*Math.cos(t)):polarOrbit
      const {b,q}=spherical(p)
      const f=1/((1-omega*b)*Math.sqrt(H))
      // R factors as (r-p)² times this quadratic. The signed root
      // launches toward p even from inside the photon region.
      const inward=(r-p)*Math.sqrt(r*r+2*r*p-aa*q/(p*p))*f
      let dir:Direction
      if(!s){
        const tangent=Math.sqrt(Math.max(0,1-inward*inward))
        dir=unit(inward,tangent*Math.cos(t),tangent*Math.sin(t))
      }else{
        const east=b*S*Math.sqrt(D/H)*f/s
        const north=i===0||i===count/2?0:Math.sign(Math.sin(t))*Math.sqrt(Math.max(0,D*polar(p)))*f/s
        dir=unit(inward,east,north)
      }
      this.points.push({...dir,...project(dir),p})
    }
    // Cancel the quadratic polygon area error against a second loop
    // with twice the spacing, using the same directions.
    let area=0,coarse=0
    for(let i=0;i<count;i++){
      const P=this.points[i],Q=this.points[(i+1)%count]
      area+=P.x*Q.y-P.y*Q.x
      if(i%2===0){
        const R=this.points[(i+2)%count]
        coarse+=P.x*R.y-P.y*R.x
      }
    }
    this.fraction=Math.abs(4*area-coarse)/(3*tau)
  }
  // Closest angular sample, then perturb *on the unit sphere* across
  // its tangent. The two launch angles stay separated even near the rim
  // where pixel distances on the equal-area chart are misleading.
  bracket(dir:Direction,degrees=.18):Pair{
    let best=-Infinity,index=0
    const pts=this.points,n=pts.length
    for(const [i,p] of pts.entries()){
      const dot=p.inward*dir.inward+p.east*dir.east+p.north*dir.north
      if(dot>best){best=dot;index=i}
    }
    const v=(j:number)=>{
      const p=pts[(index+j+n)%n]
      return V(p.inward,p.east,p.north)
    }
    const d=v(0),normal=V().crossVectors(d,v(1).sub(v(-1))).normalize()
    const aim=(k:number)=>{
      const ray=d.clone().multiplyScalar(cos(degrees)).addScaledVector(normal,k*sin(degrees))
      return {source:{...this.source},dir:unit(ray.x,ray.y,ray.z),paired:true}
    }
    // The loop runs counterclockwise on the chart. d × tangent points
    // to the inside of the loop, including for a source near the axis.
    return [aim(1),aim(-1)]
  }
}

// Substep one of frame 143 of tools/eclipse/fan.ts. Rebuild the two
// directions from the actual sextant rather than from rounded azimuths.
// check.ts replays the full input sequence and compares every pair.
export const fanAngle=6.185886808193043
export const fanOrigin=()=>V(-114.45554979614725,1771.5755057039692,4701.580190951237)
export const bladeAngle=.00065
export function localLaunch(start:Vector3,aim:Vector3):Launch{
  const r=start.length()/MASS,radial=start.clone().normalize()
  const lon=Math.atan2(radial.x,radial.z),lat=Math.atan2(radial.y,Math.hypot(radial.x,radial.z))
  const east=V(Math.cos(lon),0,-Math.sin(lon)),north=V().crossVectors(radial,east)
  const dir=unit(-aim.dot(radial),aim.dot(east),aim.dot(north))
  return {source:{r,lat:lat/rad,lon:lon/rad},dir}
}
export function presets(which:Preset):Pair{
  const make=(r:number,dir:Direction,lat=0,lon=0):Launch=>({source:{r,lat,lon},dir})
  if(which==='return'){
    const mirror=(k:0|1):Launch=>{
      const shot=lightCircuit().paths[k]
      return {...make(receiverRadius,equator(receiverRadius,shot.body.L/shot.body.E),0,longitude/rad),mirror:k}
    }
    return [mirror(0),mirror(1)]
  }
  if(which==='twins'){
    const from=fanOrigin(),blue=V(),amber=V()
    new EscapeCone().set(from).split(fanAngle,bladeAngle,blue,amber)
    const beam=(aim:Vector3)=>({...localLaunch(from,aim),paired:true,aperture:{start:from,aim}})
    return [beam(blue),beam(amber)]
  }
  if(which==='edge'){
    const cone=new Cone({r:5,lat:0,lon:0})
    return cone.bracket(cone.points[512])
  }
  if(which==='shell'){
    const ring=(r:number)=>{
      const {east}=equator(r,spherical(r).b)
      return make(r,{inward:0,east,north:Math.sqrt(1-east*east)})
    }
    return [ring(1.8),ring(2.7)]
  }
  if(which==='zero'){
    const r=1.42,east=-r*Math.sqrt(r*r-2*r+aa)/(2*a)
    return [make(r,{inward:Math.sqrt(1-east*east-.35*.35),north:.35,east}),
      make(r,unit(-.8,-1,.15))]
  }
  if(which==='pole')return [make(9,unit(.4,0,1)),make(9,unit(.9,.34,.31),-32,22)]
  return [make(7,direction(0,0)),make(7,direction(-19,0))]
}
export class Ray{
  readonly path:PhotonPath
  readonly points:PhotonPoint[]
  readonly duration:number
  readonly nearest:PhotonPoint
  readonly terminal:PhotonPoint
  readonly result:'received'|'captured'|'escaped'|'limit'
  readonly head=photonPoint()
  readonly impacts:ReadonlyArray<{t:number,side:string,r:number}>
  constructor(readonly launch:Launch){
    const {start,aim}=vectors(launch)
    // Beacon owns the game solver, including its longer paired trace
    // window, and locates the first two entries into the flared disk.
    const beam=new Beacon().send(start,aim,0,1,launch.paired?1:0)
    const path=this.path=beam.path
    this.nearest=path.points.reduce((lo,p)=>p.r<lo.r?p:lo)
    // Only the untouched mission launches end at the receiver. Equatorial
    // time reversal about the radial turn gives the outgoing arrival time.
    // A general 3D ray continues to the simulation's normal cutoff.
    this.result=launch.mirror===undefined?path.outcome:'received'
    this.duration=this.result==='received'?2*this.nearest.t:path.duration
    this.terminal=path.read(this.duration,photonPoint())
    this.points=path.points.filter(p=>p.t<this.duration)
    this.points.push(this.terminal)
    this.impacts=beam.flares.filter(f=>f.z<=this.duration).map(f=>({r:f.x,t:f.z,side:f.w>0?'north':'south'}))
  }
  read(t:number){return this.path.read(Math.max(0,Math.min(this.duration,t)),this.head)}
}
