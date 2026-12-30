// History holds motion alone. Progress, integrity, kills and one-off
// harvests never roll back. A new input after rewinding cuts a new branch.
import {Body} from './matter'
import type {Vector3} from 'three'

export type HistoryActor={p:Vector3,v:Vector3,clock:number,facing:Vector3,lock:Vector3}
export const LAUNCHED_LIFE=6.02
export const RETURN_LIFE=2.64
export type Bullet={p:Vector3,v:Vector3,life:number,age:number,returned:boolean,delay:number,echo:boolean}
export const flightTime=(s:Bullet)=>Math.max(0,(s.returned?RETURN_LIFE:LAUNCHED_LIFE)-s.life)
const LIFETIME=5.8,MAX=360,BODY=13,ACTOR=13,ROUND=11
// Linear interpolation applies only within a continuous live trajectory.
// Changes of existence or allegiance are replayed at their sample time.
function pose(point:Vector3,a:Float32Array,b:Float32Array,k:number,f:number){
  point.set(a[k]+f*(b[k]-a[k]),a[k+1]+f*(b[k+1]-a[k+1]),a[k+2]+f*(b[k+2]-a[k+2]))
}
export class History{
  samples:Float32Array[]=[]
  times=new Float64Array(MAX)
  pointer=0
  count=0
  upper=-1
  next=0
  get available(){
    return this.count>1?this.times[(this.pointer+MAX-1)%MAX]-this.times[(this.pointer+MAX-this.count)%MAX]:0
  }
  reset(){this.count=0;this.pointer=0;this.upper=-1;this.next=-Infinity}
  record(time:number,bodies:Body[],actors:HistoryActor[],shots:Bullet[]){
    if(time+1e-8<this.next)return
    this.upper=-1
    const n=bodies.length*BODY+actors.length*ACTOR+shots.length*ROUND
    const row=this.pointer
    if(!this.samples[row]||this.samples[row].length!==n)this.samples[row]=new Float32Array(n)
    const a=this.samples[row]
    let k=0
    for(const b of bodies){
      b.p.toArray(a,k);b.v.toArray(a,k+3)
      a[k+6]=b.rot;a[k+7]=b.life;a[k+8]=b.thrown;a[k+9]=b.flash;a[k+10]=b.spin;a[k+11]=b.torn;a[k+12]=b.damage
      k+=BODY
    }
    for(const e of actors){
      e.p.toArray(a,k);e.v.toArray(a,k+3);a[k+6]=e.clock
      e.facing.toArray(a,k+7);e.lock.toArray(a,k+10)
      k+=ACTOR
    }
    for(const s of shots){
      s.p.toArray(a,k);s.v.toArray(a,k+3);a[k+6]=s.life;a[k+7]=s.age;a[k+8]=+s.returned
      a[k+9]=s.delay;a[k+10]=+s.echo
      k+=ROUND
    }
    this.times[row]=time
    this.pointer=(row+1)%MAX
    this.count=Math.min(MAX,this.count+1)
    while(this.count>1&&this.available>LIFETIME)this.count--
    this.next=time+1/60
  }
  restore(time:number,bodies:Body[],held:number,actors:HistoryActor[],shots:Bullet[]){
    if(!this.count)return time
    let i=(this.pointer+MAX-1)%MAX
    while(this.count>1&&this.times[i]>time){
      this.count--;this.pointer=i;this.upper=i;i=(i+MAX-1)%MAX
    }
    const a=this.samples[i],u=this.upper
    const next=u<0?a:this.samples[u]
    const f=u<0?0:Math.max(0,Math.min(1,(time-this.times[i])/Math.max(.000001,this.times[u]-this.times[i])))
    let k=0
    for(let j=0;j<bodies.length;j++,k+=BODY){
      if(j===held)continue
      const b=bodies[j]
      const t=a[k+7]===next[k+7]?f:0
      pose(b.p,a,next,k,t);pose(b.v,a,next,k+3,t)
      b.rot=a[k+6]+t*(next[k+6]-a[k+6])
      b.life=a[k+7];b.thrown=a[k+8];b.flash=a[k+9];b.spin=a[k+10];b.torn=a[k+11];b.damage=a[k+12]
    }
    for(const e of actors){
      pose(e.p,a,next,k,f);pose(e.v,a,next,k+3,f)
      e.clock=a[k+6]+f*Math.max(0,next[k+6]-a[k+6])
      pose(e.facing,a,next,k+7,f);e.facing.normalize()
      pose(e.lock,a,next,k+10,f)
      k+=ACTOR
    }
    for(const s of shots){
      const t=a[k+6]>0&&next[k+6]>0&&a[k+8]===next[k+8]?f:0
      pose(s.p,a,next,k,t);pose(s.v,a,next,k+3,t)
      s.life=a[k+6]+t*(next[k+6]-a[k+6]);s.age=a[k+7];s.returned=!!a[k+8]
      s.delay=a[k+9]+t*(next[k+9]-a[k+9]);s.echo=!!a[k+10]
      k+=ROUND
    }
    this.next=-Infinity
    return Math.max(time,this.times[i])
  }
}
