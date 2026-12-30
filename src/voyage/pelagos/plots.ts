import { rng } from '../../math'
import { first,last,floor } from './frame'

// The same curved street plan is used for foliage exclusion, impressed
// shadows, occupied space and the actual houses. u measures metres along
// the interior of the wheel. z is the distance across the valley.
export const length=(last-first)*floor
export const angleOf=(u:number)=>first+u/floor
export const canal=(u:number)=>7*Math.sin(u*.023)+3.11*Math.sin(u*.055-1.73)
export const channel=(u:number)=>6.4+2.9*Math.sin(u*.031+1.9)+1.1*Math.cos(u*.097)
export const district=length/14
export type Block={u:number,z:number,wide:number,deep:number,height:number,angle:number}
export const blocks:Block[]=[]
const choose=rng(843712)
for(let i=0;i<14;i++){
  const centre=(i+.5)*district
  for(const side of [-1,1]){
    const compact=side===(i%3?-1:1)
    const height=compact?choose(18,34):choose(8,17)
    if(i%4===2&&!compact)continue
    for(let row=0;row<(compact?2:1);row++){
      const cols=compact?6:4
      for(let j=0;j<cols;j++){
        const u=centre+16*(j-(cols-1)*.5)+choose(-1,1)
        const z=side*((compact?32:44)+row*15+choose(-1.2,1.2))
        const w=choose(7.9,13.7),d=choose(8.2,13.2)
        const h=height*(j===(cols>>1)?1.16:choose(.29,.79))
        blocks.push({u,z,wide:w,deep:d,height:h,angle:angleOf(u)})
      }
    }
  }
}
