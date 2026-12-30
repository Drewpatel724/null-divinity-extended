import {Vector3,Matrix4,Quaternion} from 'three'
export const V=(x=0,y=0,z=0)=>new Vector3(x,y,z)
export const X=V(1),Y=V(0,1),Z=V(0,0,1)
export const tau=Math.PI*2,rad=Math.PI/180
export const clamp=(x:number,l=0,h=1)=>Math.max(l,Math.min(x,h))
export const mix=(x:number,y:number,t:number)=>x+(y-x)*t
export const smooth=(a:number,b:number,t:number)=>{const x=clamp((t-a)/(b-a));return x*x*(3-2*x)}
export const ease=(rate:number,t:number)=>1-Math.exp(-rate*t)
export const angleDiff=(x:number,y:number)=>Math.atan2(Math.sin(y-x),Math.cos(y-x))
export function rng(seed:number){
  return (min=0,max=1)=>{
    seed |= 0; seed = seed + 0x6D2B79F5 | 0
    let t=Math.imul(seed^seed>>>15,1|seed)
    t=t+Math.imul(t^t>>>7,61|t)^t
    return min+(max-min)*((t^t>>>14)>>>0)/4294967296
  }
}
export const basis=(z:Vector3,up=Y)=>{
  let x=V().crossVectors(up,z).normalize()
  if(x.lengthSq()<.1)x=X.clone()
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,V().crossVectors(z,x),z))
}
export const HOME=V(0,0,92), SEED=V(0,-4,24), SOURCE=V(-72,47,-61), SEAL=V(-16,-18,-168)
export const IRIS=V(57,-11,-246),CHOIR=V(126,14,-368),CUSTODIAN=V(233,52,-562)
export const HOLE=V(340,120,-942),SUN=V(-1140,66,-1690),HORIZON=213
export const GATE_DIR=CHOIR.clone().sub(IRIS).normalize()
export const AGES=['Past','Present','Future'] as const
export type Age=0|1|2
