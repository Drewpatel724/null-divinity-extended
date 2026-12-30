import {clamp} from '../../math'
import type {Cuff} from './cuff'

// The metal line conducts stick-slip noise and the lock's three impacts
// directly to the left gauntlet. Direction in the audio field is relative
// to the pilot. The web audio clock is independent of the seed's clock.
export class Winch{
  readonly source:AudioBufferSourceNode
  private readonly gain:AudioParam
  private readonly frequency:AudioParam
  private readonly pan:AudioParam
  private readonly speed:AudioParam
  private last=-Infinity
  private split=false
  private seated=false

  constructor(ctx:BaseAudioContext,bus:GainNode,noise:AudioBuffer,t:number){
    const src=this.source=ctx.createBufferSource(),filter=ctx.createBiquadFilter()
    const gain=ctx.createGain(),side=ctx.createStereoPanner()
    src.buffer=noise
    src.loop=true
    this.speed=src.playbackRate
    this.speed.value=.83
    filter.type='bandpass';filter.Q.value=9
    this.gain=gain.gain
    this.gain.value=0
    this.frequency=filter.frequency
    this.pan=side.pan;this.pan.value=-.54
    src.connect(filter).connect(gain).connect(side).connect(bus)
    src.start(t)
  }
  sample(c:Cuff,t:number,mode:number,split:boolean,attached:boolean){
    const change=split!==this.split||attached!==this.seated
    this.split=split;this.seated=attached
    if(!change&&t-this.last<.015)return
    this.last=t
    const speed=clamp(Math.abs(c.speed)*.34)
    const twist=Math.abs(c.shock)
    // Crossing each notch along the spool briefly sticks then unlocks.
    // Drive the modulation with load, not the render or audio clock.
    const slip=(.5+.5*Math.cos(197*c.travel))**5
    const flex=clamp(c.load*(.26+.43*slip)+.67*speed+.69*twist)
    // Extension raises the string's lowest bending mode. The pilot's
    // finger pressure damps the chattering in the cable guide.
    const f=(198+424*Math.sqrt(c.load)+73*c.side+66*twist)*(mode===-1?.86:1)
    const pan=-.525+.173*c.side
    this.pan.setTargetAtTime(pan,t,.024)
    this.speed.setTargetAtTime(.59+.34*c.load+.16*slip,t,.025)
    this.frequency.setTargetAtTime(f,t,.017)
    this.gain.setTargetAtTime(mode===1?0:.72*flex*(1-.27*c.tendons[3]),t,.023)
    if(change&&mode!==1)return {pan,amount:.33+.41*c.load,rate:attached?(split?.87:1.21):.72}
  }
  release(t:number){
    this.gain.setTargetAtTime(0,t,.017)
    this.source.stop(t+.16)
  }
}
