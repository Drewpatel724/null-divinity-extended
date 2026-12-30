import {Orbit,SPIN,longitude,radial,receiverRadius as r} from './orbit'
import {V,clamp,smooth,tau} from '../../math'
import type {Game} from '../../game'
import {front,right,up,station,ReturnRoute} from './course'

// A reciprocal optical circuit. Keeping both endpoints on the equator at
// one stationary clock makes the difference in light time directly audible.
// Work with the turning radius. Dividing through by the photon's radial
// speed here would exclude precisely the two trajectories we need.
export function roundTrip(sign:1|-1){
  const path=new Orbit(),a=SPIN
  const initial=(b:number)=>{
    const L=a+b*b/(a+sign*Math.sqrt(b*b-2*b+a*a))
    const body={E:1,L,m:0}
    return {body,p:{r,u:-Math.sqrt(radial(body,r)),phi:longitude,proper:0}}
  }
  const shoot=(b:number,h:number,record=false)=>{
    const {p,body}=initial(b)
    path.cast(p,body,81,r,h,record)
    return sign*(path.end.phi-longitude)-tau
  }
  let x=sign>0?1.97:4.105,y=sign>0?2.14:4.29
  for(let i=0;i<15;i++){
    const m=(x+y)*.5
    if(shoot(m,.085)>0)x=m
    else y=m
  }
  let f=shoot(x,.0125),g=shoot(y,.0125)
  for(let i=0;i<7&&Math.abs(g)>5e-12;i++){
    const z=y-g*(y-x)/(g-f)
    x=y;f=g;y=z;g=shoot(y,.0125)
  }
  shoot(y,.0125,true)
  return path
}
type Loop={paths:Orbit[],times:[number,number]}
let kit:Loop|undefined
export function lightCircuit(){
  if(!kit){
    const paths=[roundTrip(1),roundTrip(-1)]
    kit={paths,times:[paths[0].duration,paths[1].duration]}
  }
  return kit
}
// Each 3s exposure is delimited by a 0.6s mechanical return stroke.
// The light-time difference is almost *exactly* three exposures long.
export const exposure=3,clock=Math.sqrt(1-2/r),period=3.6
export const primary='prograde',secondary='retrograde'
export const projection=station.clone().addScaledVector(front,64).addScaledVector(up,12)
export const screens=[-1,1].map(k=>projection.clone().addScaledVector(right,k*30))
const bearing=projection.clone().addScaledVector(front,124)
const mint=V(.078,1.68,2.9),amber=V(1.96,.73,.128),azure=V(.294,1.38,1.)
const mod=(x:number)=>x-Math.floor(x/period)*period
const sep=(a:number,b:number)=>mod(a-b+period*.5)-period*.5
const to=V()
const inFront=(g:Game,p:Game['pos'],d:number)=>to.subVectors(p,g.pos).lengthSq()<d*d&&
  to.normalize().dot(g.spatial?.front??g.forward)>(g.aimAssist?.66:.8)

export class LastOrbit{
  private detour=new ReturnRoute()
  private epoch=0
  private lag=0
  private next=0
  private distance=0
  private silent=false
  private held=false
  private handOff=false
  private lost=false
  private selected=0
  private joined=0
  private cues=[false,false]
  private loan=0
  private begin=0
  private end=Infinity
  private shift=0
  private loop?:Loop
  private wasThere=false
  readonly samples=[-1,-1]
  readonly objective=projection.clone()
  targetRadius=103
  hint=''
  task=''
  progress:number|null=null
  stop=false
  attempt=0
  step=0
  time=0
  pulse=0
  get active(){return this.step>0}
  get done(){return this.step===6}
  get quiet(){return this.silent}
  get paths(){return this.loop?.paths}
  get times(){return this.loop?.times}
  get lensAge(){return this.time-this.end}
  get phase(){return this.loop?this.time-this.loop.times[1]:-100}
  get exposureTime(){return this.step===1?this.epoch:exposure}
  // The display stops at three seconds. The recorder needs the actual
  // draw time to reject frames that arrive after the shutter closes.
  captureAge(g:Game){return g.now-this.begin}
  get tuning(){return this.step===3&&this.phase>=0}
  get separation(){return sep(this.samples[0],this.samples[1])}
  get locked(){return this.step>=4}
  get rise(){return smooth(0,1.25,this.lensAge)}
  get local(){return this.step===1?this.epoch:this.tuning?this.samples[this.selected]:this.time*clock}
  get lending(){return this.handOff}
  // The recorder repeats every 3.6 s. The wrist turns once in 12 s, so
  // its hand needs the full elapsed proper time, including earlier loops.
  get wrist(){
    if(this.locked)return this.phase*clock+this.joined
    if(this.tuning)return this.selected?this.phase*clock+this.lag:this.early*clock+this.shift
    return this.local
  }
  get rate(){return this.step===1?1:clock}
  get flash(){return this.pulse}
  get split(){return this.step<5?0:smooth(.12,2.6,this.lensAge)}
  get signal(){return this.step===1?1:smooth(0,.61,this.time)*smooth(4,2.6,this.lensAge)}
  private get early(){return this.loop?this.time-this.loop.times[0]:-100}
  private aligned(g:Game){
    return this.objective.equals(projection)&&inFront(g,projection,204)
  }
  // A restored WebGL context has no film. Arm a replacement only on
  // resuming an unfinished recording or puzzle. A fold is irreversible.
  loseRecording(){this.lost=this.active&&this.step<5}
  private expose(g:Game){
    this.attempt++;this.step=1
    this.silent=this.wasThere=this.handOff=false
    this.loan=this.time=this.epoch=this.lag=this.pulse=this.shift=this.joined=0
    this.samples.fill(-1)
    this.begin=g.now;this.end=Infinity
    this.loop=lightCircuit()
    this.cues.fill(false)
    g.loan.register(primary);g.loan.register(secondary)
    g.cue('spool',station);g.power=.76
    this.detour=new ReturnRoute()
  }
  press(g:Game){
    if(this.lost)return
    if(this.step===0||this.done&&this.lensAge>7.5){
      if(this.held||g.input.rewind)return
      this.expose(g)
    }else if(this.tuning&&!this.handOff&&this.distance<192&&g.stopped>0){
      if(g.age===1){this.warn(g,'Choose a side of the glass');return}
      const k=g.age===0?0:1,key=k?secondary:primary
      // Follow aims between the mirrors. The selected age identifies
      // the intended side even when the nearer glass is off-axis.
      if(!this.aligned(g)&&!inFront(g,screens[k],215)){
        this.warn(g,'Face the '+(k?'gold':'blue')+' glass');return
      }
      if(g.loan.lend(g,key,screens[k])){
        this.loan=k===0?1:-1
        this.selected=k
        this.handOff=true
      }
    }else if(this.step===4&&g.age===1&&this.distance<192&&inFront(g,projection,204)){
      this.step=5;this.end=this.time
      g.cue('hinge',projection);g.ignite(projection,azure,3.7);g.kick=.172
    }
  }
  private warn(g:Game,s:string){
    if(g.now<this.next)return
    this.next=g.now+1.7;g.note(s,1.45)
  }
  private reel(g:Game){
    const a=this.early,b=this.phase
    this.samples[0]=a>=0?mod(a*clock+this.shift):this.step===1?clamp(this.epoch-.08,0,exposure):-1
    this.samples[1]=b>=0?mod(b*clock):-1
    if(this.locked){
      // At lock, keep both crystals on the recorded phase even if the
      // player walks the observatory clock back across the arrival.
      this.samples[0]=this.samples[1]=mod(b*clock+this.shift)
    }
    for(let i=0;i<2;i++){
      const elapsed=i?b:a
      if(elapsed<0&&!this.locked)this.cues[i]=false
      else if(!this.cues[i]){
        this.cues[i]=true;this.pulse=1
        g.cue('watch',screens[i],undefined,4)
        g.ignite(screens[i],i?amber:mint,3.5)
      }
    }
  }
  private sync(g:Game){
    if(this.locked)return
    this.selected=g.age===2?1:0
    if(this.phase<0||!g.loan.has(this.loan===1?primary:secondary)){
      if(this.handOff)g.loan.recall()
      this.handOff=false
    }
    if(this.handOff&&g.age!==(this.loan===1?0:2)){g.loan.recall();this.handOff=false}
    if(this.handOff){
      const t=g.loan.delta(this.loan===1?primary:secondary)*clock
      // At the station tick both clocks at dτ/dt. Lending one oscillator
      // makes only that stored image advance inside a stop.
      if(t>0){
        if(this.loan===1)this.shift+=t
        else this.lag+=t
      }
    }
    if(this.phase>=0)this.samples[1]=mod(this.phase*clock+this.lag)
    if(this.early>=0)this.samples[0]=mod(this.early*clock+this.shift)
    if(this.handOff&&Math.abs(this.separation)<.022){
      // On the first alignment weld their phase, quench the strobe.
      // Join on the selected hand's turn of the dial.
      this.joined=this.wrist-this.phase*clock+(this.selected?.5:-.5)*this.separation
      this.shift=mod(this.lag+.5*this.separation)
      this.samples[0]=this.samples[1]=mod(this.phase*clock+this.shift)
      this.step=4;this.pulse=1
      g.cue('heal',projection);g.ignite(projection,azure,4);g.power=.68
      g.loan.recall();this.handOff=false
    }
  }
  tick(g:Game,dt:number,w:number){
    // Keep the use button which launched Alcyone from also starting a
    // recording. A new press is required. Loading a preview clears both.
    if(!this.active){
      if(this.held&&!g.input.absorb)this.held=false
      return
    }
    if(this.lost){
      this.lost=false
      g.loan.recall()
      this.expose(g)
      g.note('Recording lost  ·  Capturing three new seconds',2.84)
    }
    this.pulse=Math.max(0,this.pulse-dt*1.28)
    this.distance=g.pos.distanceTo(projection)
    if(this.step===1){
      this.epoch=clamp(g.now-this.begin,0,exposure)
      if(this.epoch>=exposure-1e-7){
        this.step=2
        g.cue('rush',station);g.ignite(station,amber,4.8)
        this.pulse=1
      }
    }else{
      // Time can scrub the returning images but the joined lock and
      // emission are irreversible agreements, like opening the iris.
      const floor=this.step===5||this.done?this.end:this.locked?this.loop!.times[1]:0
      this.time=Math.max(floor,this.time+w)
    }
    if(this.step===2&&this.phase>=0)this.step=3
    if(this.step===3&&this.phase<0)this.step=2
    this.reel(g)
    this.sync(g)
    if(this.done&&this.lensAge<4.7)this.step=5
    if(this.step===5&&this.lensAge>=4.7){
      this.step=6;this.pulse=1
      g.cue('dawn',projection);g.power=.63
    }
    this.silent=this.lensAge>11
    if(g.input.absorb&&!this.held)this.press(g)
    this.held=g.input.absorb
    this.guide(g)
  }
  private guide(g:Game){
    this.progress=null;this.stop=false
    this.objective.copy(projection)
    this.targetRadius=93
    const near=this.distance<164
    if(!near||to.subVectors(g.pos,projection).dot(front)<43||Math.abs(to.dot(right))>55||Math.abs(to.dot(up))>47){
      if(this.detour.route(g))this.objective.copy(this.detour.point)
      else this.objective.copy(bearing)
      this.targetRadius=0
      this.wasThere=false
    }else if(!this.wasThere&&to.subVectors(g.pos,projection).dot(front)>85)this.wasThere=true
    else if(!this.wasThere){this.objective.copy(bearing);this.targetRadius=0}
    const aligned=this.aligned(g)
    if(this.step===1){
      this.task='Send three seconds of your flight'
      this.hint='Look around or [Fire]'
      this.progress=this.epoch/exposure
      this.stop=true
    }else if(this.step===2){
      this.task=this.early<0?'Catch your light':'Wait for the second image'
      this.progress=clamp(this.time/this.loop!.times[1])
      this.hint=!aligned?'[G] Face the twin mirrors':g.stopped?'[F] Resume time':'[T] Bring the light home'
    }else if(this.step===3){
      this.task='Match the two recordings'
      const i=g.age===2?1:0
      this.progress=1-Math.abs(this.separation)*2/period
      this.hint=!aligned?'[G] Face the twin mirrors':g.age===1?'[1] Select the blue mirror':
        !g.stopped?'[F] Stop both images':this.handOff?'Watch the hands line up':
        '[E] Lend time to '+(i?'gold':'blue')
    }else if(this.step===4){
      this.task='One moment on two clocks'
      this.hint=!aligned?'[G] Face the twin mirrors':g.age!==1?'[2] Bring them together':'[E] Join the images'
    }else{
      this.stop=true
      this.task=this.done?'The last orbit':'Fold the light'
      this.hint=g.stopped?'[F] Resume time':this.lensAge>7.5?'[E] Send another moment':''
      this.targetRadius=40000
    }
  }
}
