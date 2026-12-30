import type {Vector3} from 'three'
import {V,clamp,tau} from '../../math'

// The ark faces +Z. A pressure double hull encloses the weather chamber.
// Polar coordinates are shared by the torn shell mesh and its collider.
export const outer=1710,inner=1480,limit=3640
export const arrival=V(269,-47,3087)
export const pole=V(.39,.89,.23).normalize()
export const sun=V(-.74,.39,-1).normalize()
export const ember=V(3.2,.65,.19),gold=V(3.9,1.87,.36)
export const ice=V(.16,1.76,2.74),heart=V(1.76,.44,2.8)
export const arch=V(0,0,inner-127)
export const source=V(-720,-218,-23)
export const eye=V(0,83,-943),pupil=158
export const root=V(864,-606,280),lid=V(125,249,-918)
export const nerve=root.clone().lerp(lid,.5)
export const tangent=lid.clone().sub(root).normalize()
export const length=root.distanceTo(lid)
export const direction=V(.65,-.39,-.71).projectOnPlane(tangent).normalize()
export const corridor=1300
export const seaLevel=-647
export const sea=(x:number,z:number,t:number)=>seaLevel+
  Math.sin(.015*x+.012*z+.49*t)*7+Math.sin(.023*z-.005*x+.74*t)*4+
  Math.sin(.071*x+.042*z-.96*t)*1.5
export const face=(r:number)=>eye.z-.00042*r*r
export const bore=(a:number)=>{
  // A long fracture with a pair of secondary spalls and serrated edges.
  const s=a-.976
  const r=1/Math.hypot(Math.cos(s)/.287,Math.sin(s)/.067)
  const chip=.064*Math.sin(11*a)+.086*Math.cos(19*a)-.061*Math.sin(37*a)+
    .045*Math.sin(71*a)+.031*Math.sin(119*a)
  return r*(1+chip)+.048*Math.pow(.5+.5*Math.sin(5*a-.2),16)
}
export function shell(az:number,polar:number,r:number,out=V()){
  const d=r*Math.sin(polar)
  return out.set(d*Math.cos(az),d*Math.sin(az),r*Math.cos(polar))
}

// The interior of the pupil bends through two stellar caustics. Its
// material and collision surfaces both follow this curve in world space.
export function current(t:number,out=V()){
  const s=clamp((t-.058)/.942)
  return out.set(108*Math.sin(tau*s),eye.y*Math.cos(Math.PI*s)+47*Math.sin(1.5*tau*s),eye.z-t*corridor)
}
export const depth=(z:number)=>(eye.z-z)/corridor
export function lumen(t:number){
  const a=Math.sin(Math.PI*t)
  return pupil-27*a*a-49*Math.pow(Math.sin(Math.PI*2*t),6)
}
export const outlet=current(1)

// A triangular pluck with odd reflection at each fixed end. Summing two
// travelling copies is the d'Alembert solution for the released string.
function triangular(u:number){
  const t=u-2*Math.floor(u/2)
  return t<.5?2*t:t<1.5?2-2*t:2*t-4
}
export function bow(s:number,travel:number){
  return .5*(triangular(s+travel)+triangular(s-travel))*Math.exp(-1.79*travel)
}
export function fibre(s:number,deflection:Vector3,travel:number,out=V()){
  return out.lerpVectors(root,lid,s).addScaledVector(deflection,bow(s,travel))
}
