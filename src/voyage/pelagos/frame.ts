import { Quaternion, type Vector3 } from 'three'
import { V, X, Z, basis, tau } from '../../math'

// Distances are in metres. The wheel turns in local XY, with Z aimed at
// the upper relay. Positive X points to the surviving lip of the breach.
export const frame=new Quaternion().setFromAxisAngle(Z,.36)
  .multiply(new Quaternion().setFromAxisAngle(X,-.94))
export const inverseFrame=frame.clone().invert()
export const axis=Z.clone().applyQuaternion(frame)
export function polar(a:number,r:number,z:number,out=V()){
  return out.set(r*Math.cos(a),r*Math.sin(a),z)
}
export function orbit(a:number,r:number,z:number,out=V()){
  return polar(a,r,z,out).applyQuaternion(frame)
}
export const floor=430, deckWidth=150
export const first=-.112, last=tau-.725
export const dockRadius=398, dockHeight=146
export const railRadius=359, railHeight=12
export const span=2.48
export const spokes=[.22,1.49,2.76,4.03,5.3]
export const orbitLimit=1760
export const arrival=V(-172,-10,902)
export const mooring=V(-322,-350,426).applyQuaternion(frame)
export const mount=basis(arrival.clone().sub(mooring).normalize())
export const housing=V(-43,0,-6).applyQuaternion(mount).add(mooring)
export const mirrorHome=V(14,0,0).applyQuaternion(mount).add(mooring)
export const relay=axis.clone().multiplyScalar(932)
export const sun=V(-.735,.425,-1).normalize()
export const light=V(.074,1.55,2.35),honey=V(2.9,1.18,.29),mint=V(.14,2.1,1.04)
export const spindle=axis.clone().multiplyScalar(77)
export const sliceAngle=(a:number)=>((a-first)%tau+tau)%tau+first
export function dockVelocity(a:number,angularSpeed:number,out:Vector3){
  return orbit(a+Math.PI*.5,dockRadius*angularSpeed,0,out)
}
