import { V,rng,tau,HOME,SEED,SEAL,SOURCE,IRIS,CHOIR,CUSTODIAN } from './math'
import {Vector3} from 'three'
export const FRAGMENTS=88
export const SPALL=32
export type Body={
  p:Vector3,v:Vector3,rot:number,spin:number,axis:Vector3,
  size:Vector3,radius:number,type:number,torn:number,damage:number,life:number,thrown:number,flash:number,mass:number
}
export function wreckage(){
  const random=rng(50477),array:Body[]=[]
  function spawn(p:Vector3,scale:number,boost=1){
    const axis=V(random(-1,1),random(-1,1),random(-1,1)).normalize()
    const v=V(random(-.47,.46),random(-.31,.45),random(-.25,.21)).multiplyScalar(boost)
    const type=Math.floor(random(0,7))
    let size=V(scale,random(.28,.76)*scale,random(.36,.83)*scale)
    if(type<3)size.y*=.26
    array.push({p,v,axis,type,size,rot:random(0,tau),spin:random(-.55,.58),radius:scale*.43,
      mass:scale,torn:0,damage:0,life:1,thrown:0,flash:0})
  }
  for(const [i,base] of [HOME,SEED,SOURCE,SEAL,IRIS,CHOIR,CUSTODIAN].entries()){
    for(let j=0;j<[54,24,17,34,12,18,22][i];j++){
      const s=i===0?1:1.65
      const a=random(0,tau),r=random(12,54)*s
      const p=V(r*Math.cos(a),r*Math.sin(a)*.59,random(-39,20)*s).add(base)
      if(i===0){
        p.y+=4
        if(p.x/(92-p.z)>.16&&p.x/(92-p.z)<.52&&p.y>0)p.x+=12
      }
      if(i<2&&p.z<94) {
        const x=p.x/(97-p.z),y=(p.y-12)/(97-p.z)
        if(Math.hypot(x+.641,y-.035)<.174||Math.hypot(x-.33,y-.102)<.243)p.x-=17
      }
      spawn(p,random(.37,3.15)*s,i===0?1.42:.53)
    }
  }
  for(const [x,y,z,r] of [[-15.9,9.3,80,1.97],[12,9,83,1.5],[-5.9,10.2,86,.76],
    [9.8,13.9,80,.84],[4.1,-2.3,84,1.66],[-3.6,-5.4,81,1.47],[-22,6,67,3.9],
    [22,18,66,3.4],[-9.7,-2,64,1.48],[15,-9,53,2.3],[-1,13,80,.33]]){
    spawn(V(x,y,z),r,.83)
  }
  // A courier breaking apart in the prologue. Its four sections begin
  // with the same velocity and become independent, grippable bodies.
  const origin=V(52.2,-19.7,41.3),axis=V(.39,.92,-.13).normalize()
  for(let i=0;i<4;i++){
    const p=V(0,0,(i-1.5)*4.42).applyAxisAngle(axis,1.4).add(origin)
    array.push({p,v:V(-10.29,4.37,7.2),axis,rot:1.4,spin:0,type:7+i,
      size:V(4.42,3.4,5.21),radius:2.05,mass:4.2,torn:0,damage:0,life:1,thrown:0,flash:0})
  }
  // Scorched collector beams pass just outside the fall line.
  for(const [i,sign] of [-1,1].entries()){
    array.push({p:V(sign*(3.48+i*1.74),6.04-i*6.28,90-i*3.34),v:V(.19*sign,.72+i*.78,-.14),
      axis:V(.34,.54,-.91*sign).normalize(),rot:.95,spin:.16*sign,type:11+i,
      size:V(2.19,6.24,1.2),radius:1.64,mass:2.46,torn:0,damage:0,life:1,thrown:0,flash:0})
  }
  for(let j=0;j<16;j++){
    const s=j%2?-1:1
    spawn(V(s*random(2.1,6.12),random(-6.6,6.6),random(83.1,89.7)),random(.09,.65),2.1)
    const bit=array[array.length-1]
    bit.v.y+=1.14
  }
  // Reserve the simulation slots now, so a large explosion never changes
  // the stride of an existing history sample.
  for(let i=0;i<FRAGMENTS;i++){
    spawn(V(),random(.47,3.18))
    const b=array[array.length-1]
    b.type=[0,1,2,6][i%4];b.life=0
    b.size.y*=.34
  }
  // The last pool is ammunition for the smallest torn fragments. Record
  // these separately so an impact never steals part of the boss's shell.
  for(let i=0;i<SPALL;i++){
    spawn(V(),random(.11,.34))
    const b=array[array.length-1]
    b.type=i%3===0?2:1;b.life=0
    b.size.y*=.42
  }
  return array
}
