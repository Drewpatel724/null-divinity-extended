import {Quaternion,type Vector3} from 'three'
import {V,Y,Z,rng,smooth,clamp} from '../../math'
import {eye} from './frame'

// The membrane roots are anchored to the iris. Their poses are evaluated
// from the wake amplitude, so a reversed approach can retrace the opening.
const random=rng(8974)
const angles=[.14,.66,1.17,1.72,2.26,2.81,3.29,3.83,4.38]
export const islands=angles.map((az,i)=>{
  const length=i%2===0?random(528,667):random(412,524)
  const width=random(73,107)
  const r=random(592,682)
  return {length,width,origin:V(r*Math.cos(az),eye.y+r*Math.sin(az),-1169),
    q:new Quaternion().setFromAxisAngle(Z,az),tilt:random(-.396,-.236)}
})
export function unfold(index:number,awake:number,pose:Quaternion){
  const tree=islands[index]
  const wave=smooth((index%3)*.098,.98,awake)
  pose.setFromAxisAngle(Y,tree.tilt+wave*.649).premultiply(tree.q)
  return wave
}
export function body(t:number,side:number,length:number,width:number,out=V()){
  const w=Math.max(0,Math.sin(t*Math.PI))
  const x=32*t-74*w+22*side*side*w
  const y=width*(.109+.87*w)*side+19*Math.sin(t*5.17)
  return out.set(x,y,t*length)
}
export function onLeaf(v:Vector3,index:number,p:Vector3){
  const {length,width}=islands[index]
  const t=clamp(v.z/length)
  const w=width*(.109+.87*Math.sin(t*Math.PI))
  const side=clamp((v.y-19*Math.sin(t*5.17))/w,-1,1)
  body(t,side,length,width,p)
  return 4+18*Math.cos(side*Math.PI*.5)
}
