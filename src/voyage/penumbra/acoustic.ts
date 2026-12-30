import {DataUtils} from 'three'
import type {Game} from '../../game'
import {clamp,mix,rng,smooth,V} from '../../math'
import {MASS,SPIN,properInterval,receiverRadius,second,type Body,type Orbit,type State} from './orbit'
import type {Penumbra} from './sim'

// The pickup compares the seed clock against Alcyone's stationary clock.
// Frequency is -k.u at each end. For continuous tracking use the outward
// k_phi = 0 wavefront on the receiver ring. For the two actual arrivals
// use the individually shot null rays, including their inward radial sign.
// Logarithmic shift is negative for red and positive for blue.
const a=SPIN,receiver=Math.sqrt(1-2/receiverRadius)
export function logShift({r,u}:State,{E,L,m}:Body,ray?:Orbit){
  const rr=r*r,h=rr+a*a,d=h-2*r,p=(h*E-a*L)/d,b=L-a*E
  const ut=h*p+a*b,uphi=b+a*p
  const radial=ray?ray.sample(0).u:Math.sqrt(h*h-d*a*a)
  const angular=ray?ray.body.L:0
  return Math.log(m*rr/(receiver*(ut-angular*uphi-u*radial/d)))
}

// Same causal return operator as the sky, sampled on the suit's projected
// annulus at local time. Its first four rows contain steady illumination.
export function returnFlux(data:Uint16Array,r:number,age:number){
  if(age<=0||age>=96)return 0
  const x=clamp(Math.log(r/1.236970655)*512/2.96-.5,0,511)
  const y=clamp(age*256/96-.5,0,255)
  const i=Math.floor(x),j=Math.floor(y)
  const row=(t:number)=>{
    const k=(t+4)*512
    return mix(DataUtils.fromHalfFloat(data[k+i]),DataUtils.fromHalfFloat(data[k+Math.min(i+1,511)]),x-i)
  }
  return mix(row(j),row(Math.min(j+1,255)),y-j)
}

const offset=V()
// An instantaneous, JSON-safe reading. No wall-clock integrator, delayed
// callbacks or queued future arrivals survive a reversal or a cut.
export function pickup(g:Game,returns:Uint16Array){
  if(!g.active||g.mission?.id!=='penumbra')return null
  const m=g.mission as Penumbra
  if(m.phase<2||m.complete||m.phase===6&&m.reply>=1)return null
  const cut=m.divided&&!m.fault
  const arc=cut?m.escape:m.approach
  const state=arc.sample(cut?m.after:m.plunge)
  const shift=logShift(state,arc.body)
  const tracked=cut?1-smooth(0,.87,m.after-arc.duration):smooth(0,.47,m.plunge)
  const mode=g.mode
  const moving=mode!==1&&(mode===-1?g.journey.rewind>0&&(cut||m.plunge>0):!m.spilled)
  const distance=offset.subVectors(m.seed,g.pos).length()
  const pan=offset.dot(g.spatial?.right??g.right)/Math.max(1,distance)
  const gain=clamp(m.gain/.0663)
  const back=cut?returnFlux(returns,Math.hypot(g.pos.x,g.pos.z)/MASS,m.after/second):0
  const call=cut?m.call:0,answer=cut?m.answer:0
  const secondPulse=cut&&m.paired?Math.exp(-((m.after-m.beat)**2)/.044):0
  // The carrier's proper clock starts the first beacon at division and
  // the second a quarter proper second later. A late listener can hear
  // the recorded pair with exactly the original arrival spacing.
  const beacon=call?logShift(arc.sample(0),arc.body,m.signal):
    answer?logShift(arc.sample(m.beat),arc.body,m.replyRay):0
  return {shift,pan,gain,mode,proper:m.watchTime??0,beacon,
    tracking:moving&&!m.fault?tracked/(1+distance/4900):0,
    echo:moving?clamp(Math.cbrt(back*540)):0,
    call:moving?call:0,answer:moving?answer:0,departure:moving?secondPulse:0,
    reply:moving?m.response:0}
}
export type Reading=ReturnType<typeof pickup>

// A contact transducer in the helmet. Sparse microscopic discharges excite
// two broad flexural modes and a narrow band of glass noise. The electrical
// noise is generated only once. There is no propagating sound in vacuum.
export function excitation(c:BaseAudioContext){
  const noise=c.createBuffer(1,65536,24000)
  const x=noise.getChannelData(0),rand=rng(89271)
  let charge=0
  for(let i=0;i<x.length;i++){
    const previous=charge
    charge=charge*.76+(rand()<.065?rand(-1,1):0)
    x[i]=.62*charge+1.7*(charge-previous)+rand(-.095,.095)
  }
  return noise
}

// Avoid filling the automation timeline during long waits, high-rate XR
// frames or frozen shots. Zero always schedules an exact release.
function target(param:AudioParam,decay:number){
  let last=NaN
  return (t:number,v:number)=>{
    if(Math.abs(v-last)<=.0007*Math.abs(v))return
    param.setTargetAtTime(v,t,decay)
    last=v
  }
}

function band(c:BaseAudioContext,s:AudioBufferSourceNode,bus:GainNode,q:number){
  const b=c.createBiquadFilter(),g=c.createGain(),p=c.createStereoPanner()
  b.type='bandpass'
  b.Q.value=q;g.gain.value=0
  s.connect(b).connect(g).connect(p).connect(bus)
  const pitch=target(b.frequency,.036),weight=target(g.gain,.021),pan=target(p.pan,.053)
  return (t:number,f:number,level:number,side:number)=>{
    pitch(t,f)
    weight(t,level)
    pan(t,clamp(side,-.76,.76))
  }
}

export class Transducer{
  readonly source:AudioBufferSourceNode
  private readonly speed
  private readonly body
  private readonly rim
  private readonly glass
  private readonly edge
  constructor(c:BaseAudioContext,bus:GainNode,noise:AudioBuffer,t:number){
    const s=this.source=c.createBufferSource()
    s.buffer=noise;s.loop=true
    this.speed=target(s.playbackRate,.087)
    this.body=band(c,s,bus,9.7)
    this.rim=band(c,s,bus,26.3)
    this.glass=band(c,s,bus,93)
    this.edge=band(c,s,bus,41)
    s.start(t)
  }
  sample(r:NonNullable<Reading>,t:number){
    const {proper,pan,shift,mode,gain,tracking,echo,call,answer,departure,reply,beacon}=r
    // A fast compression and slower release follow proper time. Rewind
    // turns the envelope around, even when a time limit clips a flight.
    const u=proper/properInterval,phase=u-Math.floor(u)
    const swell=smooth(0,.045,phase)*(1-smooth(.045,.47,phase))
    const heel=smooth(.31,.4,phase)*(1-smooth(.4,.61,phase))
    const reverse=mode===-1
    const speed=reverse?.84:mode===2?1.24:1
    const flex=speed*Math.exp(.51*shift),rim=speed*Math.exp(.38*shift)
    const level=tracking*(.78+.22*gain)
    this.speed(t,.67+.3*rim)
    this.body(t,194*flex,1.02*level*(.24+.76*swell+.16*heel)/Math.sqrt(flex),.32*pan)
    this.rim(t,617*rim*(1+.043*swell),(.211*level*(.24+.76*swell+.49*heel+gain*.26)+.29*echo)/Math.sqrt(rim),
      .43*pan+(reverse?-.17:.17))
    const flash=call**18+1.42*answer**18+.53*reply**6+.31*departure**2
    const f=reply?1424*(1+.07*reply):2236*Math.exp(.34*beacon)*(1+.065*(call-answer))
    this.glass(t,f,.68*flash,.19*pan+.39*(answer-call)-.27*reply)
    this.edge(t,1.538*f,.31*flash,.4*(answer-call)-.24*pan)
  }
  release(t:number){
    this.body(t,210,0,0);this.rim(t,830,0,0);this.glass(t,1760,0,0)
    this.edge(t,2980,0,0)
    this.source.stop(t+.22)
  }
}
