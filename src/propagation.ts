import type {Ocean} from './voyage/ocean/sim'
import {plane} from './voyage/eater/anatomy'
import type {Game} from './game'
import {smooth} from './math'

// Dry path and a wet return, both derived from suit telemetry. Levels feed
// the cross-tapped delay pair in Soundscape. Never feed the score or speech
// back into the cabin microphone. A soft border avoids filter discontinuity.
export function propagation(g:Game){
  const m=g.mission
  if(m?.id==='penumbra'){
    // The sensor compresses long returns. Only the helmet bus is affected.
    const throat=smooth(1710,380,g.pos.length())
    return {absorption:.04+throat*.4,room:.1+throat*.78}
  }
  if(m?.id==='ocean'){
    const immersion=smooth(-6,6,(m as Ocean).depthAt(g.pos))
    return {absorption:immersion,room:.26+.36*immersion}
  }
  if(m?.id==='eater'){
    const within=smooth(plane+38,plane-45,g.pos.z)
    return {absorption:within*.63,room:.22+within*.67}
  }
  if(m?.id==='archive')return {absorption:.15,room:.91}
  if(g.beyond||m?.id==='morning')return {absorption:.018,room:.18}
  if(g.stage===3||m?.id==='vespers')return {absorption:.07,room:.41}
  return {absorption:.0,room:.035}
}

export class Hull{
  readonly filter:BiquadFilterNode
  private readonly late:GainNode
  private readonly echo:BiquadFilterNode
  private readonly reflection:GainNode
  private lastA=-1
  private lastB=-1
  constructor(c:BaseAudioContext,master:GainNode){
    const dry=this.filter=c.createBiquadFilter()
    dry.type='lowpass'
    dry.Q.value=-.84
    dry.frequency.value=20600
    dry.connect(master)
    const late=this.late=c.createGain()
    const echo=this.echo=c.createBiquadFilter()
    const reflection=this.reflection=c.createGain()
    late.gain.value=0;echo.type='lowpass';echo.frequency.value=4300
    reflection.gain.value=.08
    dry.connect(echo);reflection.connect(echo)
    // Unequal return paths avoid a pitched flutter and preserve first arrival.
    for(const [delay,pan,amp] of [[.041,.684,.39],[.073,-.813,.31],[.129,.19,.23],[.221,-.49,.14]]){
      const tap=c.createDelay(.34),panner=c.createStereoPanner(),gain=c.createGain()
      tap.delayTime.value=delay
      panner.pan.value=pan;gain.gain.value=amp
      echo.connect(tap).connect(panner).connect(gain)
      gain.connect(late);gain.connect(reflection)
    }
    late.connect(master)
  }
  update(t:number,absorption:number,room:number){
    if(Math.abs(this.lastA-absorption)<.02&&Math.abs(this.lastB-room)<.02)return
    this.lastA=absorption;this.lastB=room
    const a=Math.max(0,Math.min(1,absorption)),b=Math.max(0,Math.min(1,room))
    this.filter.frequency.setTargetAtTime(20200*Math.exp(-a*2.17),t,.092)
    this.late.gain.setTargetAtTime(b*.51,t,.13)
    this.echo.frequency.setTargetAtTime(6600*Math.exp(-a*1.89),t,.081)
    this.reflection.gain.setTargetAtTime(.13+b*.48,t,.13)
  }
}
