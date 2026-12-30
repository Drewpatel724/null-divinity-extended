import type {Game} from '../../game'
import {V,Z,clamp,ease,smooth} from '../../math'
import {mooring,mount} from './frame'

// The pane is above PELAGOS on the tug, inside the existing pressure hull's
// contact sphere. Positions are metres in the tug's local frame.
export const pane=V(-43,3.13,13.64)
export const windowCentre=pane.clone().applyQuaternion(mount).add(mooring)
export const windowNormal=Z.clone().applyQuaternion(mount)
export const toCabin=mount.clone().invert()
const eye=V(),sight=V()
const pause=.79
type Reply={heard:number,start:number,end:number,beats:number[],sounded:number}

function pulse(t:number,span=.168){
  return t>=0&&t<span?smooth(0,.021,t)*(1-smooth(span*.51,span,t)):0
}

export class Signal {
  // X and Y are where to look. Z is the engineer's interest in the visitor.
  readonly gaze=V()
  private lastTap=-Infinity
  private firstTap=0
  private heardAt=Infinity
  private sentAt=0
  private taps:number[]=[]
  private replies:Reply[]=[]
  private firstReply=Infinity
  private firstFinish=Infinity

  // Test the pane itself. It is possible to get very close to this room
  // from behind the tug or while looking at the mooring through the corner.
  looking(g:Game){
    if(g.pos.distanceToSquared(windowCentre)>(g.aimAssist?18*18:15*15))return false
    eye.subVectors(g.pos,windowCentre).applyQuaternion(toCabin)
    sight.copy(g.forward).applyQuaternion(toCabin)
    if(eye.z<.05||sight.z>-.37)return false
    const tolerance=g.aimAssist?.67:.16
    eye.addScaledVector(sight,-eye.z/sight.z)
    return Math.abs(eye.x)<2.02+tolerance&&Math.abs(eye.y)<.96+tolerance
  }
  tap(g:Game){
    if(!this.looking(g))return false
    // Only edges reach here, never held Absorb. This also bounds the rate
    // of bright pulses, even if two input devices report the same tap.
    if(g.now-this.lastTap<.124||this.taps.length>=8)return true
    if(!this.taps.length){
      const last=this.replies[this.replies.length-1]
      if(last&&last.end>g.world+5.8)return true
      this.firstTap=g.now
      this.sentAt=g.world
      if(!last)this.heardAt=g.world
    }
    this.lastTap=g.now
    this.taps.push(g.now-this.firstTap)
    g.cue('watch',undefined,undefined,13)
    g.power=Math.max(g.power,.64)
    return true
  }
  step(g:Game,w:number){
    const t=g.world
    if(w>0&&g.pos.distanceToSquared(windowCentre)<26*26){
      eye.subVectors(g.pos,windowCentre).applyQuaternion(toCabin)
      const interest=smooth(23,5,eye.length())*smooth(0,1,eye.z)
      sight.set(clamp(Math.atan2(eye.x+.13,eye.z+.68),-.77,.77),
        clamp(Math.atan2(eye.y-.34,eye.z+.68),-.53,.55),interest)
      this.gaze.lerp(sight,ease(4.6,w))
    }else if(w>0&&this.gaze.z>.0001)this.gaze.multiplyScalar(Math.exp(-5*w))

    // Only the first forward crossing of each reply edge makes a sound.
    // A second eye, a frozen frame or a rewind must not retrigger it.
    if(w>0)for(const r of this.replies){
      while(r.sounded<r.beats.length&&t>=r.start+r.beats[r.sounded]){
        g.cue('watch',windowCentre,undefined,14)
        r.sounded++
      }
    }
    // The pilot measures intervals on the suit clock, even in stasis.
    // Once the engineer receives the phrase it belongs to local time, so
    // the identical flashes can be played backwards and forwards.
    if(!this.taps.length||g.now-this.lastTap<pause)return
    const previous=this.replies[this.replies.length-1]
    const start=Math.max(Math.max(t,this.sentAt)+.47,previous?previous.end+.75:t)
    const end=start+this.taps[this.taps.length-1]
    if(!previous){
      this.firstReply=start
      this.firstFinish=end+.24
    }
    this.replies.push({heard:this.sentAt,start,end,beats:this.taps,sounded:0})
    this.taps=[]
    // Keep enough history for the entire 5.8 second rewind and the wave.
    while(this.replies[0].end<t-10)this.replies.shift()
  }
  get hint(){return this.heardAt===Infinity?'Tap [E]   ·   Answer the light':''}
  suit(now:number){return pulse(now-this.lastTap,.154)}
  restored(t:number){return t>this.firstFinish?smooth(this.firstFinish,this.firstFinish+.89,t):0}
  private call(t:number){return (t+.54)%4.31}
  // Lean towards the first flash, then straighten to aim the work light.
  listening(t:number){
    if(this.taps.length&&t>=this.sentAt)return smooth(0,.418,t-this.sentAt)
    for(let i=this.replies.length-1;i>=0;i--){
      const {heard,start}=this.replies[i]
      if(t>=heard)return smooth(0,.418,t-heard)*smooth(start,start-.479,t)
    }
    return 0
  }
  // The wave follows the final beat, never interrupting a longer phrase.
  greeting(t:number){
    for(let i=this.replies.length-1;i>=0;i--){
      const dt=t-this.replies[i].end
      if(dt>=0)return dt
    }
    return Infinity
  }
  raised(t:number){
    let amount=0
    if(t<this.firstReply){
      const dt=this.call(t)
      amount=smooth(0,.51,dt)*(1-smooth(1.56,2.51,dt))
    }
    for(const {start,end} of this.replies){
      amount=Math.max(amount,smooth(-.46,-.086,t-start)*(1-smooth(.13,1.06,t-end)))
    }
    return amount
  }
  light(t:number){
    if(t<this.firstReply){
      if(t>=this.heardAt+.13)return 0
      const dt=this.call(t)
      const fade=t>this.heardAt?smooth(this.heardAt+.13,this.heardAt,t):1
      return (pulse(dt-.68,.12)+pulse(dt-1.02,.29))*fade
    }
    for(const {start,end,beats} of this.replies){
      if(t<start||t>end+.17)continue
      for(let i=0;i<beats.length;i++){
        const width=i===beats.length-1?.168:Math.min(.168,.68*(beats[i+1]-beats[i]))
        const glow=pulse(t-start-beats[i],width)
        if(glow)return glow
      }
    }
    return 0
  }
}
