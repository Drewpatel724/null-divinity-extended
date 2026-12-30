import {Vector3,Vector4} from 'three'
import {V,clamp,smooth} from '../../math'
import type {Game} from '../../game'
import {MASS,SPIN,second} from './orbit'
import {tracePhoton,photonPoint,PhotonPath} from './photon'

// The local display is a suit trace of the packet at map time. Light
// re-emitted by the disk is seen later through the camera's own null cone.
// One bank for all ages, shared with the seed and the two receiver paths.
export const capacity=12
export const litCount=6
const oblate=(p:Vector3,r:number)=>Math.abs(p.y)/(r*MASS)-.032-.015*smooth(.18,.62,1/r)
const read=photonPoint(),tip=V()
const delay=5.82

export class Beacon{
  readonly path=new PhotonPath()
  readonly head=photonPoint()
  readonly flares:Vector4[]=[]
  pair=0
  active=false
  index=0
  launch=0
  time=0
  // Locate the same two flared photospheres tested in annulus(). A
  // transmitting pulse leaves part of its energy on the first two entries.
  send(from:Vector3,along:Vector3,time:number,index:number,pair=0){
    tracePhoton(from,along,this.path,pair?192:undefined)
    this.index=index
    this.time=0
    this.launch=time
    this.active=true;this.pair=pair
    this.flares.length=0
    this.path.read(0,this.head)
    let opacity=1
    const track=this.path.points
    const crossing=(a:number,b:number,side:number)=>{
      for(let j=0;j<22;j++){
        const mid=.5*(a+b)
        this.path.read(mid,read)
        if(Math.sign(read.p.y)===side&&oblate(read.p,read.r)>0)a=mid
        else b=mid
      }
      this.path.read((a+b)*.5,read)
      const r=read.r
      if(r<1.237||r>22)return
      const longitude=Math.atan2(read.p.x,read.p.z)
      const boost=clamp(read.shift,.33,2.8)
      const grazing=clamp(.73+.21*boost,.63,1.26)
      this.flares.push(new Vector4(r,longitude,this.launch+read.t,side*grazing*opacity))
      opacity*=.52
    }
    for(let k=1;k<track.length&&this.flares.length<2;k++){
      const a=track[k-1],b=track[k]
      if(oblate(a.p,a.r)>0&&(a.p.y*b.p.y<0||oblate(b.p,b.r)<=0))crossing(a.t,b.t,Math.sign(a.p.y))
    }
    return this
  }
  // Interpolate the position of a heated patch on a circular streamline.
  glow(at:Vector4,world:number,out:Vector3){
    const r=at.x,longitude=at.y+(world-at.z)/second/(Math.pow(r,1.5)+SPIN)
    const y=Math.sign(at.w)*(.032+.015*smooth(.18,.62,1/r)),c=Math.sqrt(1-y*y)
    return out.set(c*Math.sin(longitude),y,c*Math.cos(longitude)).multiplyScalar(MASS*r)
  }
}

export class Tracers{
  readonly bank:Beacon[]=[]
  readonly patches=Array.from({length:litCount},()=>new Vector4(0,0,0,0))
  private count=0
  private gap=0
  private index=0
  private now=0
  private mark=-1
  active=0
  send(g:Game,from:Vector3,direction:Vector3,pair=0){
    // An input edge during rewind does not introduce a new branch.
    if(g.input.rewind)return
    const slot=this.index
    this.index=(slot+1)%capacity
    const b=this.bank[slot]??(this.bank[slot]=new Beacon())
    // New indices always replace the oldest pulse.
    b.send(from,direction,g.world,++this.count,pair)
    this.mark=slot
  }
  get latest(){return this.mark<0?null:this.bank[this.mark]}
  get lights(){return this.gap}
  get world(){return this.now}
  step(g:Game,dt:number){
    this.now=g.world
    let filled=0
    this.active=0
    this.mark=-1
    for(let i=0;i<this.bank.length;i++){
      const k=(this.index+capacity-1-i)%capacity
      const b=this.bank[k]
      if(!b?.active)continue
      const t=g.world-b.launch
      if(t>Math.max(73,b.path.duration+64)+delay){
        b.active=false;continue
      }
      b.time=t
      if(t< -1e-7)continue
      const live=t<b.path.duration+1.8
      if(live){
        b.path.read(t,b.head)
        if(this.mark<0)this.mark=k
        this.active++
      }
      if(dt>0&&t>=b.path.duration&&t-dt<b.path.duration){
        if(b.path.outcome==='escaped')g.cue('flyby',b.head.p,undefined,.57)
      }
      for(const flare of b.flares){
        const age=g.world-flare.z
        if(age<0||age>60)continue
        if(filled<litCount)this.patches[filled++].copy(flare)
        if(age<dt&&dt>0){
          b.glow(flare,g.world,tip)
          g.cue('graze',tip,undefined,.75)
        }
      }
    }
    this.gap=filled
  }
}
