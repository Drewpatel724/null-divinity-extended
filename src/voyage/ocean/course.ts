import type {Vector3} from 'three'
import {V,clamp,smooth,tau} from '../../math'

// The flight fold compresses orbital distances. Keep one continuous set of
// metre-scale controls and contact coordinates in the local air vault. In
// the last 157 m of descent, both eye altitude scales are identical.
export const CENTRE=V(0,-980,-2440),OUTER=1700,INNER=1240
export const PLANET=5_100_000
export function altitude(local:number){
  return local*(1+(PLANET/OUTER-1)*smooth(157,702,local))
}
export const START=V(-20,110,590),FALL=V(-92,16,-1325)
export const SOUND=V(-131,25,-1485),LOOKOUT=V(-32,-152,-1922)
export const PUMP=V(0,-103,-2270)
export const PORTS=[V(-496,-155,-2508),V(481,-89,-2670)]
export const BUDS=[V(-157,-144,-2337),V(178,-122,-2384)]
export const CRADLE=V(168,-255,-2640),HAVEN=V(65,-237,-3354)
export const DISC=V(-55,-258,-3170)
export const PIERS=[-1,1].map(side=>({side,at:HAVEN.clone().add(V(side*353-91,-282,21))}))
export const ARCHES=Array.from({length:8},(_,i)=>{
  const angle=tau*(i+.35)/8,up=V(-Math.sin(angle),Math.cos(angle),0)
  const at=SOUND.clone().addScaledVector(up,268)
  at.z-=21
  return {at,up,angle}
})
export const ROTORS=[SOUND,PUMP,...PORTS].map((at,i)=>{
  const yaw=[0,0,1.15,-.71][i]
  return {at,yaw,normal:V(Math.sin(yaw),0,Math.cos(yaw)),r:[28,31,48,48][i]}
})
export const REACH=95,STOP=11.8,SAFE=7.56
export function depth(p:Vector3){
  const r=p.distanceTo(CENTRE)
  return Math.min(OUTER-r,r-INNER)
}
export function cradle(t:number,p:Vector3){
  const v=smooth(0,6.1,t),f=Math.sin(v*Math.PI)
  return p.lerpVectors(CRADLE,HAVEN,v).addScaledVector(lift,f).addScaledVector(side,f*Math.cos(v*3.4))
}
const lift=V(0,86,0),side=V(-96)
// Through the surf, past the nest, back into the upper sea. The pilot
// looks at the same point that carries the adult and the rescued young.
export function procession(t:number,p:Vector3){
  const v=clamp(t/9.3)
  const f=Math.sin(v*Math.PI)
  return p.set(208-597*v,-289+206*v-23*f,-3424+91*f+32*v)
}
export function shelter(t:number,p:Vector3){
  return procession(t,p).addScaledVector(lift,-.28).addScaledVector(side,-.74)
    .lerp(HAVEN,1-smooth(0,3.3,t))
}
export function plunge(t:number){
  return clamp(4.12*t*t,0,628)
}
export function fallRate(t:number){return 8.24*t}

// Air-bells are grown around a dark central stem. The crown radii and
// offsets are shared between the city builder and the collision broad phase.
export type Belfry={at:Vector3,r:number,h:number,seed:number}
export const BELLS:Belfry[]=[
  [-234,-348,-2182,74,437],[242,-295,-2262,59,520],
  [-374,-340,-2611,96,657],[-86,-392,-2585,73,582],
  [311,-378,-2646,98,734],[46,-453,-2884,91,566],
  [-257,-296,-2983,81,514],[276,-325,-3066,125,557],
  [-141,-430,-3328,87,551], [91,-404,-3365,106,621],
  [-613,-280,-2320,92,630],[611,-312,-2475,93,665],
  [638,-214,-2945,104,614],[-496,-210,-3212,116,612],
  [-579,-332,-2851,93,572],[435,-171,-3312,97,668],
  [18,-414,-2067,86,552],[83,-322,-1750,66,611],
  [360,-236,-1930,88,573],[-419,-255,-1931,113,753]
].map(([x,y,z,r,h],i)=>({at:V(x,y,z),r,h,seed:11137+i*53}))
