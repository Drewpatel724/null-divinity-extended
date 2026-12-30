import {AudioGate} from './audio-gate'
import {Hull} from './propagation'
import spring from '../assets/spring.mp3'
import strata from '../assets/strata.mp3'
import ledger from '../assets/ledger.mp3'
import heart from '../assets/heart.mp3'
import east from '../assets/east.mp3'
import soundtrack from '../assets/vesper.mp3'
import transmission from '../assets/awakening.mp3'
import witness from '../assets/interval.mp3'
import effects from '../assets/resonance.mp3'
import mechanisms from '../assets/alloy.mp3'
import calls from '../assets/refuge.mp3'
import garden from '../assets/pelagos.mp3'
import shoal from '../assets/shoal.mp3'
import archive from '../assets/parallax.mp3'
import ark from '../assets/pellicle.mp3'
import ion from '../assets/vespers.mp3'
import river from '../assets/umbra.mp3'
import word from '../assets/lastword.mp3'
import suit from '../assets/suit.mp3'
import type {Cue} from './flight'
import {clamp} from './math'
import {caseStrike} from './chime'
import type {Game} from './game'
import type {Penumbra} from './voyage/penumbra/sim'
import {Winch} from './voyage/penumbra/winch'
import {Transducer,excitation,pickup,type Reading} from './voyage/penumbra/acoustic'
import returning from '../assets/returning.mesh'

const returns=new Uint16Array(returning.buffer,returning.byteOffset,512*260)

// Sample windows in the dry effects reel. Velocity, panorama, plate layers
// and the short reflection from each suit are added at the time of the event.
export const bank={
  awaken:[0,3.45,.63,1],stasis:[4.012,1.8,.87,.88],normal:[4.012,1.6,.46,1.3],
  shift:[8.01,1.8,.68,.86],drain:[11.98,3.92,.58,.87],burst:[15.96,2.4,.69,1],
  throw:[20,2.52,.63,1.1],fire:[23.97,.37,.23,1.38],enemy:[24.5,.63,.36,.62],
  ward:[27.07,4.89,.81,.92],rush:[31.96,2.12,.5,.87],ending:[35.95,3.95,.82,.77],
  grip:[20,.49,.45,.7],reverse:[8.01,1.7,.55,.56],accelerate:[31.96,1.8,.38,1.51],
  impact:[15.98,.89,.35,.7],hit:[24.49,.37,.27,1.72],hurt:[15.95,.7,.42,1.18],
  respawn:[35.96,3.44,.69,.95],horizon:[27.07,4.75,.78,.74],blocked:[24.49,.37,.24,.5],
  heal:[36,.88,.29,1.53],break:[15.96,2.4,.96,.69],notify:[36,.49,.27,1.81]
} as const
// Mechanical and spoken reels occupy 1–5 and 12–13. New music follows
// the original reel order to keep older effect maps sample-accurate.
// The Penumbra radio picks up the same transmission as the Photon Sea.
const suite=(area:number)=>area===12?11:area>6?area+7:area?area+5:0
const movement=(n:number)=>n>=6&&n<=11||n>=14&&n<19
export const tracks=[soundtrack,transmission,effects,witness,mechanisms,calls,garden,shoal,archive,ark,ion,river,word,suit,spring,strata,ledger,heart,east]
async function request(url:string):Promise<ArrayBuffer>{
  // The offline build already contains the bytes. Avoid sending multi-MB
  // strings through the browser's networking process, even on older engines.
  if(url.startsWith('data:audio/')){
    const comma=url.indexOf(',')
    if(comma>0&&url.slice(0,comma).endsWith(';base64')){
      const data=url.slice(comma+1)
      const decode=(Uint8Array as typeof Uint8Array & {
        fromBase64?:(source:string)=>Uint8Array<ArrayBuffer>
      }).fromBase64
      if(decode)return decode(data).buffer
      const chars=atob(data),bytes=new Uint8Array(chars.length)
      for(let j=0;j<chars.length;j++)bytes[j]=chars.charCodeAt(j)
      return bytes.buffer
    }
  }
  const incoming=await fetch(url)
  if(!incoming.ok)throw Error('Audio load error')
  return incoming.arrayBuffer()
}
type Intake={s:AudioBufferSourceNode,g:GainNode,p:StereoPannerNode}
type Bed={s:AudioBufferSourceNode;g:GainNode;index:number}
export class Soundscape{
  context?:AudioContext
  engine?:BaseAudioContext
  master?:GainNode
  music?:GainNode
  duck?:GainNode
  filter?:BiquadFilterNode
  clips:AudioBuffer[]=[]
  muted=false
  running=false
  failed=false
  last=new Map<string,number>()
  sources=new Set<AudioBufferSourceNode>()
  // Keep the four arrivals independent. A missing score or a blocked file
  // cannot silence the whisper or prevent later spatial effects.
  private prefetch:Promise<ArrayBuffer|null>[]=[]
  constructor(streamed=false){
    // At the public title protect the first spoken line and suit cues.
    // The score and later narration join on activation, when we know
    // which flight was chosen. A gesture in this task calls connect().
    setTimeout(()=>{
      if(this.engine)return
      for(const i of streamed?[1,2]:[1,2,0,3])this.prefetch[i]=request(tracks[i]).catch(()=>null)
    },0)
  }
  private clockGate=new AudioGate()
  private wanted=false
  private connected=false
  private scoreAt=0
  private bed?:Bed
  private wind: Intake[]=[]
  private wash: AudioBuffer[]=[]
  private pressure={flow:0,side:0}
  private seated=false
  private scene=0
  private round=0
  private clock=0
  private loading=new Map<number,Promise<void>>()
  private queued=-1
  // A decode may outlive the crossing that requested it. Keep the audible
  // score plus at most one approaching movement. A preview can rejoin the
  // same in-flight decode without giving the old scene permission to play.
  private retain(index:number){
    return !this.portable||!movement(index)||this.running&&(index===this.scene||index===this.queued)
  }
  private queue(index:number){
    const prev=this.queued
    this.queued=index
    if(prev>=0&&!this.retain(prev))delete this.clips[prev]
    return index>=0?this.load(index):Promise.resolve()
  }
  entry={area:0,movement:0,opening:true}
  private serial=0
  private pendingVoice?:Cue
  private hull?:Hull
  private transducer?:Transducer
  private winch?:Winch
  private excitation?:AudioBuffer
  private medium={wet:0,room:0}
  private get portable(){return !!this.context}
  private ready?:Promise<void>
  prime(){
    if(!window.AudioContext||this.failed||this.context)return
    try{
      const ctx=this.context=new AudioContext({latencyHint:'interactive'})
      this.clockGate.watch(ctx)
      if(ctx.state!=='running')this.clockGate.play(ctx)
      this.ready=this.connect(ctx).catch(()=>{this.failed=true})
    }catch{this.failed=true}
  }
  async begin(){
    this.prime()
    this.resume()
    await this.ready
  }
  async connect(ctx:BaseAudioContext){
    this.engine=ctx
    const master=this.master=ctx.createGain()
    this.hull=new Hull(ctx,master)
    const limiter=ctx.createDynamicsCompressor()
    limiter.threshold.value=-7;limiter.ratio.value=7
    master.gain.value=this.muted?0:.89
    master.connect(limiter).connect(ctx.destination)
    const music=this.music=ctx.createGain(),duck=this.duck=ctx.createGain()
    const filter=this.filter=ctx.createBiquadFilter()
    filter.type='lowpass';filter.frequency.value=20000
    music.gain.value=.41
    music.connect(filter).connect(duck).connect(master)
    const core:Promise<void>[]=[]
    for(const i of [1,2,0,3])core[i]=this.load(i,this.prefetch[i])
    if(this.portable){
      // Start with the spoken warning. A streamed score can catch up to
      // the current playhead without changing the suit's audio clock.
      await Promise.race([core[1],new Promise<void>(resolve=>setTimeout(resolve,245))])
      this.connected=true
      void this.loadMore()
    }else{
      await Promise.all(core)
      this.connected=true
      await this.loadMore()
      for(const [i,url] of tracks.entries())if(!this.clips[i])throw Error('Incomplete audio reel '+url.slice(-45))
    }
    this.prefetch=[]
  }
  private load(index:number,initial?:Promise<ArrayBuffer|null>):Promise<void>{
    if(this.clips[index])return Promise.resolve()
    if(this.loading.has(index))return this.loading.get(index)!
    const pending=(initial??request(tracks[index])).then(file=>{
      if(!file)throw Error('Audio unavailable')
      return this.engine!.decodeAudioData(file)
    })
      .then(buffer=>{if(this.retain(index))this.clips[index]=buffer})
      .catch(()=>{}).finally(()=>this.loading.delete(index))
    this.loading.set(index,pending)
    return pending
  }
  private async loadMore(){
    if(!this.portable){for(let i=4;i<tracks.length;i++)await this.load(i);return}
    // Load the effects and the two small narration reels. Decode expedition
    // scores at the preceding transfer so even long sessions stay bounded.
    await Promise.all([4,5,12,13].map(i=>this.load(i)))
    if(this.running&&!this.wind.length&&this.clips[13])this.regulator(this.engine!.currentTime,this.pressure.flow,this.pressure.side)
    if(this.entry.opening&&this.running&&this.scene===0&&this.queued===-1)await this.queue(6)
  }
  private add(s:AudioBufferSourceNode){
    this.sources.add(s);s.onended=()=>this.sources.delete(s)
  }
  private score(index:number,t:number,fade=1.75){
    const ctx=this.engine!
    const from=this.bed
    if(index===from?.index)return
    if(!this.clips[index]){
      const generation=this.serial
      void this.load(index).then(()=>{
        if(this.running&&generation===this.serial&&this.scene===index&&this.clips[index]){
          const start=Math.max(ctx.currentTime,t)
          this.scoreAt=start-t
          this.score(index,start,Math.max(fade,.19))
        }
      })
      return
    }
    if(from){
      from.g.gain.setTargetAtTime(0,t,.22*fade)
      from.s.stop(t+fade*1.42)
      if(this.portable&&movement(from.index))delete this.clips[from.index]
    }
    const s=ctx.createBufferSource(),g=ctx.createGain()
    s.buffer=this.clips[index];s.loop=true
    const level=([1,0,0,0,0,0,1.09,1.16,1.14,1.18,1,.87,0,0,1.13,1.02,1.16,.94,1.45])[index]??1
    g.gain.setValueAtTime(fade>0?0:level,t)
    if(fade>0)g.gain.linearRampToValueAtTime(level,t+fade)
    s.connect(g).connect(this.music!)
    // Re-enter the main suite at a different movement after each rescue.
    this.add(s);s.start(t,((index===0?this.clock:0)+this.scoreAt)%s.buffer.duration)
    this.scoreAt=0
    this.bed={s,g,index}
  }
  launch(at?:number){
    if(!this.engine||this.running||!this.connected)return
    const c=this.engine,t=at??c.currentTime
    const {area,movement,opening}=this.entry
    this.clock=[0,0,21,32,43,50,58,70,78][movement]??0
    this.scene=suite(area);this.round=0
    this.running=true
    this.seated=movement===8&&!area||area===7||area===11
    this.hull?.update(t,this.medium.wet,this.medium.room)
    if(this.clips[13])this.regulator(t,this.pressure.flow,this.pressure.side)
    this.score(this.scene,t,0)
    if(!opening){
      if(this.pendingVoice){this.signal(this.pendingVoice);this.pendingVoice=undefined}
      return
    }
    const generation=this.serial
    const speak=()=>{
      if(generation!==this.serial||!this.running||!this.clips[1])return
      const first=t,start=Math.max(first,c.currentTime)
      if(start-first>.83)return
      const v=c.createBufferSource(),a=c.createGain()
      v.buffer=this.clips[1];v.connect(a).connect(this.master!)
      a.gain.value=1;this.add(v);v.start(start)
    }
    if(this.clips[1])speak()
    else void this.load(1).then(speak)
  }
  stop(){
    this.serial++;this.wanted=false;this.scoreAt=0;this.queued=-1
    this.pendingVoice=undefined
    for(const s of this.sources)try{s.stop()}catch{}
    this.medium={wet:0,room:0}
    if(this.portable)for(let i=6;i<tracks.length;i++)if(movement(i))delete this.clips[i]
    this.bed=undefined
    this.transducer=undefined
    this.winch=undefined
    this.wind.length=0
    this.pressure={flow:0,side:0}
    this.running=false;this.last.clear()
    if(this.context&&this.filter&&this.music){
      const t=this.context.currentTime
      this.filter.frequency.cancelScheduledValues(t).setValueAtTime(20000,t)
      this.music.gain.cancelScheduledValues(t).setValueAtTime(.41,t)
      this.duck!.gain.cancelScheduledValues(t).setValueAtTime(1,t)
    }
  }
  // Resuming a preserved flight must recover the spectral state, even
  // though there has been no new stasis edge or one-shot sound.
  timeMode(mode:number,time?:number){
    if(!this.engine||!this.filter||!this.music)return
    const t=time??this.engine.currentTime
    const frequency=mode===1?380:mode===-1?950:Math.min(20200,this.engine.sampleRate*.49)
    const level=mode===1?.165:.41
    if(time===undefined){
      this.filter.frequency.cancelScheduledValues(t).setValueAtTime(frequency,t)
      this.music.gain.cancelScheduledValues(t).setValueAtTime(level,t)
    }else{
      this.filter.frequency.setTargetAtTime(frequency,t,.1)
      this.music.gain.setTargetAtTime(level,t,.23)
    }
  }
  toggle(){
    this.muted=!this.muted
    if(this.context)this.master?.gain.setTargetAtTime(this.muted?0:.89,this.context.currentTime,.015)
  }
  suspend(){
    this.wanted=false
    if(this.context)this.clockGate.pause(this.context)
  }
  resume(){
    if(this.failed)return
    this.wanted=true
    if(this.context)this.clockGate.play(this.context)
    if(this.running)return
    if(this.connected)this.launch()
    else {
      const generation=this.serial
      void this.ready?.then(()=>{
        if(this.wanted&&this.serial===generation)this.launch()
      })
    }
  }
  // The offline mix can capture the same readings and schedule them on
  // its own clock, including explicit null readings at scene cuts.
  readPenumbra(g:Game){return pickup(g,returns)}
  penumbra(g:Game,at?:number){
    if(!this.running||!this.engine)return
    const m=g.mission?.id==='penumbra'?g.mission as Penumbra:undefined
    if(this.transducer||m)this.telemetry(this.readPenumbra(g),at)
    const t=at??this.engine.currentTime
    if(!m||!g.active||!m.cuff.active){
      this.winch?.release(t)
      this.winch=undefined
      return
    }
    if(!this.winch){
      this.winch=new Winch(this.engine,this.master!,this.excitation??=excitation(this.engine),t)
      this.add(this.winch.source)
    }
    const click=this.winch.sample(m.cuff,t,g.mode,m.phase===3,m.riding)
    if(click)this.layer(13,t,m.riding?38.046:39.374,.16,click.amount,click.rate,click.pan)
  }
  telemetry(r:Reading,at?:number){
    if(!this.running||!this.engine)return
    const c=this.engine,t=at??c.currentTime
    if(!r){this.transducer?.release(t);this.transducer=undefined;return}
    if(!this.transducer){
      this.transducer=new Transducer(c,this.master!,this.excitation??=excitation(c),t)
      this.add(this.transducer.source)
    }
    this.transducer.sample(r,t)
  }
  // Two independent pneumatic circuits, one following throttle and the
  // other the actual load on the suit. An equal-power overlap closes each
  // recording into a seamless loop using its native sample rate.
  private regulator(t:number,flow:number,side:number){
    this.pressure.flow=flow;this.pressure.side=side
    const c=this.engine!,reel=this.clips[13]
    if(!reel)return
    if(!this.wind.length){
      for(const [i,begin,end] of [[0,.5,4.76],[1,6.35,11.51]]){
        if(!this.wash[i]){
          const hz=reel.sampleRate
          const first=Math.round(begin*hz),last=Math.round(end*hz)
          const fade=Math.floor(hz*.182),n=last-first-fade
          const loop=this.wash[i]=c.createBuffer(reel.numberOfChannels,n,hz)
          for(let ch=0;ch<reel.numberOfChannels;ch++){
            const input=reel.getChannelData(ch),dst=loop.getChannelData(ch)
            dst.set(input.subarray(first,first+n))
            for(let j=0;j<fade;j++){
              const a=Math.PI*.5*j/fade
              dst[j]=dst[j]*Math.sin(a)+input[first+n+j]*Math.cos(a)
            }
          }
        }
        const s=c.createBufferSource(),g=c.createGain(),p=c.createStereoPanner()
        s.buffer=this.wash[i]
        s.loop=true
        g.gain.value=0
        s.connect(g).connect(p).connect(this.master!)
        this.add(s);s.start(t)
        this.wind.push({s,g,p})
      }
    }
    const load=this.seated?0:clamp(flow)
    for(const [i,{s,g,p}] of this.wind.entries()){
      p.pan.setTargetAtTime((i?.8:-.42)*side,t,.091)
      g.gain.setTargetAtTime(i?.78*load*load:.05+.42*load,t,i?.1:.18)
      s.playbackRate.setTargetAtTime(i?.77+.66*load:.69+.51*load,t,.125)
    }
  }
  private layer(id:number,t:number,offset:number,len:number,amount:number,speed:number,pan:number,rear=0,swipe?:number){
    const c=this.engine!
    if(!this.clips[id]||amount<=0)return
    const s=c.createBufferSource(),gain=c.createGain()
    const p=c.createStereoPanner()
    p.pan.value=clamp(pan,-.93,.93)
    s.buffer=this.clips[id]
    s.playbackRate.value=speed
    const end=t+len/speed
    gain.gain.setValueAtTime(0,t)
    gain.gain.linearRampToValueAtTime(amount,t+Math.min(.005,len/speed*.05))
    gain.gain.setValueAtTime(amount,end-Math.min(.15,len/speed*.36))
    gain.gain.linearRampToValueAtTime(0,end)
    if(swipe!==undefined){
      p.pan.setValueAtTime(p.pan.value,t)
      p.pan.linearRampToValueAtTime(clamp(swipe,-.93,.93),t+len/speed*.78)
    }
    if(rear>.12){
      const b=c.createBiquadFilter()
      b.type='lowpass';b.frequency.value=18700*Math.exp(-rear*2.6)
      b.Q.value=-2.5
      s.connect(b).connect(gain)
    }else s.connect(gain)
    const spatial=id===2||id===4||id===13||id>=tracks.length
    gain.connect(p).connect(spatial&&this.hull?this.hull.filter:this.master!)
    this.add(s)
    s.start(t,offset,len)
  }
  signal(cue:Cue,pan=0,at?:number){
    if(cue.kind==='medium'){
      this.medium={wet:cue.value??0,room:cue.room??0}
      if(this.engine&&this.running)this.hull?.update(at??this.engine.currentTime,this.medium.wet,this.medium.room)
      return
    }
    if(!this.engine||!this.running){
      if(cue.kind==='voice')this.pendingVoice=cue
      if(cue.kind==='pressure')this.pressure={flow:cue.value??0,side:cue.pan??0}
      return
    }
    const c=this.engine,t=at??c.currentTime,key=cue.kind
    const val=cue.value??1
    pan=cue.pan??pan
    if(key==='pressure'){this.regulator(t,val,pan);return}
    // Sound in vacuum here means the suit reconstructs the event via
    // conduction and onboard telemetry. Only off-suit sources are delayed.
    const side=cue.rear??0
    const distance=cue.distance??0
    const falloff=1/Math.sqrt(1+distance*.005)
    const pitch=1+(cue.doppler??0)
    const latency=Math.min(.147,distance/(2240-772*this.medium.wet))
    const foley=(start:number,d:number,amp:number,speed:number,balance=pan,delay=0,behind=0,sweep?:number)=>
      this.layer(13,t+delay,start,d,amp,speed,balance,behind,sweep)
    if(key==='watch'){
      // Each hand on the geodesic clocks has its own escapement. The
      // simultaneous ticks at crossing must survive voice limiting.
      if(val>=10&&val<=16){
        const part=val-10,index=tracks.length+part
        let buffer=this.clips[index]
        if(!buffer){
          const data=caseStrike(part,c.sampleRate)
          buffer=c.createBuffer(1,data.length,c.sampleRate)
          buffer.copyToChannel(data,0)
        }
        this.clips[index]=buffer
        const amount=[.195,.265,.265,.32,.29,.52,.35][part]
        this.layer(index,t+latency,0,buffer.duration,amount*falloff,pitch,val===13?-.31:pan,side)
        if(val<=12)foley(part===0?38.046:39.374,.19,.89*falloff,part===0?.74:part===1?1.74:1.13,pan,latency,side)
        if(val===13||val===14)foley(val===13?38.043:36.012,.17,val===13?1.04:1.18,val===13?1.41:1.02,val===13?-.25:pan,latency,side)
        if(val===16){
          this.layer(4,t+latency,9.032,.38,.297*falloff,1.32*pitch,pan,side)
          foley(38.046,.17,1.3*falloff,.91,pan,latency+.074,side)
        }
      }else if(val===5)foley(36.012,.24,.76,1.49,-.31)
      else if(val===6||val===7)foley(38.046,.31,.87,val===7?.68:.87,.034)
      else if(val===8||val===9)this.layer(4,t,9.04,.22,val===8?.129:.096,val===8?1.47:1.13,-.4)
      else if(val===0)foley(36.012,.27,1.38,1.23,-.61)
      else if(val===1)foley(38.046,.35,1.56,.77,.57+pan*.21)
      else if(val===4)foley(39.374,.38,1.29,1.56,pan*.6)
      else {
        foley(39.369,.37,1.82,val===2?1.12:.78,pan,0,side)
        foley(36.01,.28,1.3,val===2?1.52:1.05,pan,.112,side)
      }
      return
    }
    if(key==='loan'){
      foley(36.012,.25,1.06,1.33,-.26)
      foley(38.046,.36,.72,.94,pan,latency+.111,side)
      this.layer(4,t+latency,9.04,1.37,.32*falloff,.69*pitch,pan,side)
      this.layer(2,t+.083,11.98,1.32,.28,.79,-pan*.35,side)
      return
    }
    if(key==='unwind'){
      foley(39.369,.26,1.29,.85,-.42)
      foley(36.013,.29,.98,.92,.06,.118)
      return
    }
    if(key==='hinge'){
      this.layer(4,t+latency,12.07,1.63,.52*falloff,.63*pitch,pan,side)
      foley(39.372,.46,.9,.83,pan,.24,side)
      return
    }
    if(key==='dawn'){
      this.music!.gain.setTargetAtTime(.449,t,1.37)
      foley(66.09,5.81,14,.74,-.47,.14,.1,.4)
      foley(12.06,4.41,.76,.92,.04,.81)
      return
    }
    if(key==='ebb'||key==='membrane'){
      const inside=key==='membrane'
      foley(inside?30.12:66.03,inside?4.6:5.6,(inside?.59:12)*val*falloff,(inside?.65:.72)*pitch,pan,latency,side,-pan)
      return
    }
    if(key==='breath'){foley(12.06,5.72,.38*val,val>1?1.22:.92,-.09,0,0,.09);return}
    if(key==='flyby'){
      const pass=pan===0?.58:Math.sign(pan)*.83
      foley(48.42,5.44,3.27*val,(1.77+val*.48)*pitch,-pass*.32,0,.14,pass)
      return
    }
    if(key==='sonar'){foley(18.004,4.07,.72*val,.86,pan*.59);return}
    if(key==='flock'){foley(48,5.89,4.34*val,.97*pitch,pan-.4,latency,.1,pan+.36);return}
    if(key==='shore'){foley(66.01,5.93,21,.87,pan*.25);return}
    if(key==='voice'){
      const i=cue.value??0,id=i<5?3:i<15?5:12
      const offset=i<5?i:i<15?i-5:i-15
      if(!this.clips[id]){
        const generation=this.serial
        void this.load(id).then(()=>{
          if(this.clips[id]&&this.serial===generation&&this.running&&c.currentTime-t<3)this.signal(cue,pan)
        })
        return
      }
      foley(54.013,4.61,5.31,.98,-.12)
      this.duck!.gain.setTargetAtTime(.53,t,.15)
      this.duck!.gain.setTargetAtTime(1,t+4.94,.51)
      this.layer(id,t,offset*6,5.96,i<5?1.32:i<15?1.09:.66,1,0)
      return
    }
    if(t-(this.last.get(key)??-1)<.064)return
    this.last.set(key,t)
    if(key==='stasis'||key==='normal'||key==='reverse'||key==='accelerate'){
      this.timeMode(key==='stasis'?1:key==='reverse'?-1:0,t)
    }
    const metal=(start:number,d:number,amp:number,speed:number,side=pan,delay=0)=>this.layer(4,t+delay,start,d,amp,speed,side)
    if(key==='horizon'){
      this.seated=true
      this.regulator(t,0,0)
      this.filter!.frequency.setTargetAtTime(20000,t,.24)
      this.music!.gain.setTargetAtTime(.41,t,.18)
      foley(66.01,5.93,24,.87,0,.97)
    }
    if(key==='arrive'){
      const n=suite(val)
      this.seated=val===7||val===11
      if(n)this.clock=[0,21,43,58,32,50,70,0,0,0,0,0][val]??0
      this.scene=n
      if(this.portable)void this.queue(-1)
      this.score(n,t,2.05)
      metal(12,2.59,.36,.8,0)
      return
    }
    if(key==='fold'){if(this.portable&&val>0)void this.queue(suite(val));metal(29.43,3.39,.68,1.21,0,.63);return}
    if(key==='plate'){metal(9,1.41,.57,.87+(val%7)*.064);return}
    if(key==='graze'){metal(15,1.35,.32+val*.24,1.1);return}
    if(key==='spool'){metal(0,1.7,.36,1.48);return}
    if(key==='fire'){
      // An aperture, a pressure wave and a ceramic slap, transmitted via bone.
      const n=this.round++,u=Math.sin(n*2.39996)
      metal(n%3===0?2.994:5.992,.38,val>1?.42:.34,(val>1?.85:1.14)+u*.072,.21)
      metal(9,.25,.125,1.34+u*.2,.33,.043)
      if(val>1||n%4===0)foley(59.976,.73,val>1?.23:.14,(val>1?1.01:1.37)+u*.044,.2,.012)
    }
    if(this.scene===9){
      if(key==='throw')foley(23.99,4.18,val<.5?.28:.65,val<.5?.67:1,pan*.39)
      if(key==='ward')foley(18,4.05,.87,.57)
      if(key==='drain')foley(30,5.57,.71,1.01,0)
    }
    if(key==='enemy')foley(59.976,2.6,.26*falloff,.71*pitch,pan,latency,side)
    if(key==='break'&&val===1.69)foley(42,3.92,.91,.79,pan,latency,side)
    if(key==='rush')metal(18,2.51,.27,.94,pan)
    if(key==='grip')metal(24,1.95,.34,1.67,-.32)
    if(key==='break')metal(12,1.88,.48,.64,pan,.028)
    if(key==='impact')metal(12,1.2,.32,.85)
    if(key==='hurt')metal(9,1.12,.35,1.73,-pan)
    const [offset,len,volume,speed]=bank[key]
    if(distance>1.5&&(key==='enemy'||key==='break'||key==='hit'||key==='ward'||key==='blocked')){
      this.layer(2,t+latency,offset,len,volume*falloff,speed*pitch,pan,side)
      if(key==='hit'||key==='break')this.layer(2,t+latency+.105,offset,len,volume*falloff*.21,speed*pitch*.93,-pan*.56,.78)
    }else this.layer(2,t,offset,len,volume,speed,pan)
  }
}
