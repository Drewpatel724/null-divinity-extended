import {clamp} from '../../math'

// The hatchlings chase the suit, whose trajectory is independent of the
// world clock. Save that response instead of re-integrating a chase with
// the suit's current position on rewind. Minimum sample spacing leaves
// room for 6.8 seconds, even on displays updating much faster than 240 Hz.
const count=1664
export class Wake {
  private readonly times=new Float64Array(count)
  private readonly path=new Float64Array(count)
  private head=0
  private size=1
  time=0
  distance=0
  step(w:number,target:number){
    if(!w)return this.distance
    const times=this.times,path=this.path
    this.time=Math.max(0,this.time+w)
    if(w>0){
      this.distance+=clamp(target-this.distance,-121*w,121*w)
      if(this.time-times[this.head]>=1/240){
        this.head=(this.head+1)%count
        this.size=Math.min(count,this.size+1)
        times[this.head]=this.time
        path[this.head]=this.distance
      }
    }else{
      let t=this.time-w,x=this.distance
      while(this.size>1&&times[this.head]>this.time){
        t=times[this.head];x=path[this.head]
        this.head=(this.head+count-1)%count;this.size--
      }
      const at=times[this.head],from=path[this.head]
      this.distance=at<t?from+(x-from)*clamp((this.time-at)/(t-at)):from
    }
    return this.distance
  }
}
