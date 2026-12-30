import {Euler,Quaternion,Vector3} from 'three'
import type {Game} from '../../game'
import {clamp,mix,V} from '../../math'

export type Pose={
  p:Vector3, weight:Vector3, turn:Quaternion, grip:number, fire:number, time:number
}
export const pose=():Pose=>({p:V(),weight:V(),turn:new Quaternion(),grip:0,fire:0,time:0})

const euler=new Euler(0,0,0,'YXZ')
function read(out:Pose,g:Game,weight:Vector3){
  out.p.copy(g.pos)
  out.weight.copy(weight)
  out.turn.setFromEuler(euler.set(g.pitch,-g.yaw,g.roll+g.bank))
  out.grip=g.grip
  out.fire=g.fire
  out.time=g.now
}

// A trace only exists between lifting and seating a counterweight. Two
// separate clocks let both recordings meet at precisely the same instant
// even when a player took very different routes or paused to explore.
export class Trace{
  frames:Pose[]=[]
  knot=-1
  private stride=1/38
  record(g:Game,weight:Vector3,through=false,seat=false){
    const a=this.frames,n=a.length
    if(n&&!through&&!seat&&g.now-a[n-1].time<this.stride)return
    if(n>=8192){
      // Bound storage on long flights. Keep the actual crossing sample.
      let count=0
      for(let j=0;j<n;j++)if(!(j&1)||j===this.knot){
        if(j===this.knot)this.knot=count
        a[count++]=a[j]
      }
      a.length=count
      this.stride*=2
    }
    if(through)this.knot=a.length
    const next=pose()
    read(next,g,weight)
    a.push(next)
  }

  // -1 is lift, 0 is the meeting at the lens and +1 is the seated
  // weight. Between marks, preserve the original timing, pose and inertia.
  at(offset:number,out:Pose){
    const a=this.frames
    if(this.knot<0||!a.length)return
    const k=a[this.knot].time
    const t=mix(k,offset<0?a[0].time:a[a.length-1].time,clamp(Math.abs(offset)))
    let lo=0,hi=a.length-1
    while(lo+1<hi){
      const mid=(lo+hi)>>1
      if(a[mid].time<t)lo=mid
      else hi=mid
    }
    const u=a[lo],v=a[hi]
    const f=clamp((t-u.time)/Math.max(1e-7,v.time-u.time))
    out.time=t
    out.p.lerpVectors(u.p,v.p,f)
    out.weight.lerpVectors(u.weight,v.weight,f)
    out.turn.slerpQuaternions(u.turn,v.turn,f)
    out.grip=mix(u.grip,v.grip,f)
    out.fire=mix(u.fire,v.fire,f)
  }
}
