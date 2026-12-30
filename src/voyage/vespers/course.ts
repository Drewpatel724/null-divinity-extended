import type {Vector3} from 'three'
import {V,clamp,smooth} from '../../math'

export const DROP=V(0,14,-507),LENS=122
export const IONE=V(350,-1830,-1100),GROUND=2024
export const NORTH=IONE.clone().normalize().negate()
export const ACROSS=V().crossVectors(V(0,0,-1),NORTH).normalize()
export const ALONG=V().crossVectors(NORTH,ACROSS).normalize()
export const DUSK=V(-.59,-.122,-.81).normalize(),DAWN=V(-.43,.21,-.93).normalize()
export const AMBER=V(2.59,1.2,.23),SEA=V(.12,1.67,1.33),DANGER=V(2.6,.15,.036)
const v=V()

// A geodesic over Ione. Stations are specified by distance along and
// across a great circle, then height above sea level.
export function place(s:number,x:number,h:number,p=V()){
  const a=s/GROUND,b=x/GROUND
  return p.copy(NORTH).multiplyScalar(Math.cos(a)*Math.cos(b))
    .addScaledVector(ALONG,Math.sin(a)*Math.cos(b)).addScaledVector(ACROSS,Math.sin(b))
    .multiplyScalar(GROUND+h).add(IONE)
}
export function station(p:Vector3){
  v.subVectors(p,IONE)
  return GROUND*Math.atan2(v.dot(ALONG),v.dot(NORTH))
}
export function mirrorStation(t:number){return 1136+84*Math.sin(t*.117)}
export function approach(s:number,t:number,p:Vector3){
  const drift=smooth(660,1040,s)
  const x=-127*Math.sin(s*.0061)*(1-drift)+drift*(38-96*Math.cos(t*.129))
  const h=136-86*smooth(0,595,s)+(201+28*Math.cos(t*.28))*smooth(616,1120,s)
  return place(s,x,h,p)
}
export function mirror(t:number,p:Vector3){
  return approach(mirrorStation(t),t,p)
}
export function mirrorAxis(t:number,p:Vector3){
  const a=mirrorStation(t)/GROUND
  return p.copy(ALONG).multiplyScalar(-Math.cos(a)).addScaledVector(NORTH,Math.sin(a)-.21)
    .addScaledVector(ACROSS,-.09).normalize()
}
export function aperture(t:number){return smooth(.12,.95,.5+.5*Math.cos(1.313*t+.91))}
// The civil towers double as solid landmarks during a low pass.
// [along, across, height, half-width, style]
export const spires=[
  [112,116,51,6,1],[235,-301,107,9,0],[328,-238,74,5,1],
  [445,65,63,5,0],[479,-112,58,5,1],[582,168,84,7,0],
  [665,-212,118,11,1],[738,-163,74,6,0],[846,232,98,9,1],
  [980,-106,77,6,1],[1118,144,130,9,1],[1184,-48,131,9,0]
]
export const pylons=spires.flatMap(([s,x,h,r])=>{
  const poles:{at:Vector3,r:number}[]=[]
  for(let y=26;y<h+r;y+=r)poles.push({at:place(s,x,y),r:r*1.32+1})
  return poles
})
export const LANDING=place(349,-168,482)
export const BEACON=place(1074,13,105)
export const VIEW=V().subVectors(BEACON,LANDING).normalize()
export function coast(s:number,t:number,p:Vector3){
  return approach(clamp(s+229,172,mirrorStation(t)),t,p)
}
