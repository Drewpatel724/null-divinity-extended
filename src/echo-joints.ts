import type {Euler} from 'three'

// Base in palm space, three link lengths and the widest diameter (mm).
export const joints=[
  [-32,98,4,44,27,21,20.5],
  [-10.5,102,5,47,31,21.5,21.3],
  [11.7,98,3.5,45,29,20,20.7],
  [32.2,90,1,35,22,18,17.6],
  [-43,31,-5,34,34,27,25]
]

// Both hands use one local chain. Reflection happens at the wrist, after
// articulation. Interrupting a palm also closes its physical fingers.
const spread=[.53,.13,-.21,-.63]
export function echoFinger(i:number,t:number,reach:number,jam:number,base:Euler,mid:Euler,tip:Euler){
  if(i===4){
    base.set(.24-.27*jam,-.66+.41*jam,1.12-.69*jam,'ZXY')
    mid.set(.29+.57*jam,-.18,-.26)
    tip.set(-.16+.66*jam,.19,-.18)
  }else{
    const curl=.23+.12*Math.cos(1.6*t+i)-.16*reach+jam*(.53+.073*i)
    base.set(curl,-.12+i*.05,spread[i]*(1+reach*.4),'ZXY')
    mid.set(curl*1.8,0,0,'XYZ')
    tip.set(.16+curl*.92,0,0,'XYZ')
  }
}
