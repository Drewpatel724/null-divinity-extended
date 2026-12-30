import {Quaternion,type Vector3} from 'three'
import type {Game} from '../../game'
import {V,basis,clamp,smooth} from '../../math'
import type {Exodus} from './sim'
import {deckPose,hatch,opening,paneTouch,shutAt,firstKnock,secondKnock} from './ward'

const wind=V(-8.33,.37,2.62),drag=.238
const maxSpeed=14.4,windowX=opening.x-.119,windowY=opening.y-.061
const d=V(),a=V(),end=V(),target=V(),force=V()
type Point=Vector3

// Integrate v' = wind - drag * v. Aster's hull is the moving reference
// frame. The preview and the actual throw use the same path through the jet.
function arc(to:Point,p:Point,v:Point,t:number){
  const distance=-Math.expm1(-t*drag)/drag
  return to.copy(p).addScaledVector(v,distance).addScaledVector(wind,(t-distance)/drag)
}
function speed(to:Point,v:Point,t:number){
  const damp=Math.exp(-drag*t)
  return to.copy(v).multiplyScalar(damp).addScaledVector(wind,(1-damp)/drag)
}

// Find the first crossing, even if a single fast-time frame reaches the far
// side of the shutter. A gust can turn the bird around before it gets there.
function crossing(p:Point,v:Point){
  if(v.z>=0||p.z<=0)return Infinity
  let l=0,r=Math.min(1.48,Math.log1p(-drag*v.z/wind.z)/drag)
  if(arc(end,p,v,r).z>0)return Infinity
  for(let j=0;j<14;j++){
    const t=(r+l)*.5
    if(arc(end,p,v,t).z>0)l=t
    else r=t
  }
  return r
}

export class PaperBird {
  // All lengths in metres. Keep camera-facing geometry and controls in the
  // same space in both eyes, including the position of the left glove.
  readonly position=V()
  readonly slot=V()
  readonly rotation=new Quaternion()
  readonly releaseFrame=new Quaternion()
  releaseRoll=0
  readonly local=V()
  readonly velocity=V()
  readonly landing=V()
  readonly impact=V()
  private readonly inverse=new Quaternion()
  private readonly anchor=V()
  private readonly previous=V()
  private readonly from=V()
  private readonly throwVelocity=V()
  private readonly eye=V()
  elapsed=0
  private arrival=Infinity
  private aimTime=0
  private retry=false
  private latched=false
  private taps=0
  held=false
  flying=false
  available=false
  ready=false
  tooFast=false
  reachedAt=Infinity
  grabbedAt=-100
  looseAt=-100
  struckAt=-100
  travel=0
  get returned(){return this.reachedAt!==Infinity}
  get remaining(){return this.flying?this.arrival-this.elapsed:Infinity}
  private get engaged(){return this.held||this.flying}
  toWorld(p:Point,out:Point){
    return out.copy(p).applyQuaternion(this.rotation).add(this.slot)
  }
  private toLocal(p:Point,out:Point){
    return out.subVectors(p,this.slot).applyQuaternion(this.inverse)
  }
  path(t:number,out:Point){
    return this.toWorld(arc(out,this.from,this.throwVelocity,this.travel*t),out)
  }
  private approach(t:number){
    // A slip of the thermal blanket is caught in a recirculating eddy.
    const h=smooth(.18,3.28,t)*(.615+.385*Math.cos(.726*(t-4.22)))
    this.local.set(
      h*(26.64+2.48*Math.cos(1.28*(t-4.46))),
      h*(-14.41-5.48*Math.sin(.97*(t-3.57))),
      .21+h*(18.12+4.48*Math.sin(1.12*(t-2.26)))
    )
  }
  private catch(g:Game){
    this.held=true;this.flying=this.retry=this.available=false
    this.grabbedAt=g.now
    this.velocity.setScalar(0)
    this.previous.copy(this.anchor)
    g.cue('grip',this.position)
    g.grip=Math.max(.42,g.grip)
    g.power=Math.max(.32,g.power)
    g.kick=Math.max(.052,g.kick)
  }
  private reach(g:Game){
    const hand=this.anchor.copy(g.pos)
    if(g.spatial)hand.add(g.spatial.grip).addScaledVector(g.forward,.53)
    else hand.addScaledVector(g.forward,1.31).addScaledVector(g.right,-.223).addScaledVector(g.up,-.16)
    this.toLocal(hand,hand)
    hand.z=Math.max(.64,hand.z)
  }
  private carry(g:Game,dt:number){
    const v=this.velocity,p=this.local
    // The sheet lags behind the glove as the pilot banks. Preserve that
    // momentum when the grip opens, including an actual wrist flick in XR.
    d.subVectors(this.anchor,this.previous).multiplyScalar(1/dt).clampLength(0,64)
    this.previous.copy(this.anchor)
    const pull=18.4
    force.subVectors(this.anchor,p).multiplyScalar(pull*pull)
      .addScaledVector(d,1.6*pull).addScaledVector(v,-1.81*pull)
    v.addScaledVector(force,dt).clampLength(0,68)
    p.addScaledVector(v,dt)
    if(p.z<.53){p.z=.53;v.z=Math.max(0,v.z)}
    // Aim through the point under the reticle, from the hand itself.
    this.from.copy(p)
    a.copy(g.forward).applyQuaternion(this.inverse)
    const distance=clamp(this.eye.z/Math.max(.04,-a.z),1.4,67)
    this.throwVelocity.copy(this.eye).addScaledVector(a,distance)
      .sub(p).normalize().multiplyScalar(11.63).addScaledVector(v,.51)
    if(g.aimAssist)this.throwVelocity.x+=Math.min(1.36,.139*p.z)
    this.arrival=crossing(p,this.throwVelocity)
    this.travel=Math.min(1.48,this.arrival)
    arc(this.landing,p,this.throwVelocity,this.travel)
    this.tooFast=speed(a,this.throwVelocity,this.travel).length()>maxSpeed
    this.ready=!this.tooFast&&this.arrival<Infinity&&
      Math.abs(this.landing.x)<windowX&&Math.abs(this.landing.y)<windowY
  }
  private release(g:Game){
    this.held=false;this.flying=true;this.elapsed=0
    this.looseAt=g.now
    this.releaseFrame.copy(basis(d.copy(g.forward).negate(),g.up))
    this.releaseRoll=g.bank
    g.cue('watch',this.position,undefined,4)
  }
  private sail(g:Game,w:number){
    const t=this.elapsed=Math.min(this.arrival,this.elapsed+w)
    arc(this.local,this.from,this.throwVelocity,t)
    speed(this.velocity,this.throwVelocity,t)
    if(t===this.arrival){
      this.flying=false
      this.local.z=.014
      this.toWorld(this.local,this.impact)
      if(this.ready){
        this.available=false
        this.reachedAt=g.now
        g.cue('heal',this.impact)
        g.power=Math.max(g.power,.42)
        this.velocity.setScalar(0)
        return
      }
      this.retry=true
      this.struckAt=g.now
      this.velocity.z=Math.min(8,1.6-.44*this.velocity.z)
      this.velocity.x*=.31
      this.velocity.y=this.velocity.y*.31+.83
      if(Math.abs(this.local.x)<2.4&&Math.abs(this.local.y)<2.4){
        g.cue('graze',this.impact,undefined,.18)
        g.kick=Math.max(.019,g.kick)
      }
    }else if(t>1.48||t>.38&&this.velocity.z>0){
      this.flying=false;this.retry=true;this.ready=false
    }
  }
  private eddy(t:number,w:number){
    // A missed throw circles back to the pressure vent, within reach of
    // someone who stayed to watch. It can be caught again in flight.
    target.set(-1.72+.83*Math.sin(t*1.85),.13+.68*Math.cos(t*1.54),2.71+.43*Math.sin(t*1.73))
    this.velocity.addScaledVector(d.subVectors(target,this.local),14.5*w)
      .multiplyScalar(Math.exp(-5.86*w)).clampLength(0,18)
    this.local.addScaledVector(this.velocity,w)
    if(this.local.z<.18){this.local.z=.18;this.velocity.z=Math.abs(this.velocity.z)*.5}
  }
  step(g:Game,m:Exodus,dt:number,w:number){
    // Grip couples the pilot to the ward's moving frame inside its wake.
    // Translation and bank remain under the pilot's control. Carry the body
    // with the deck as it rolls, then fade out of that frame after release.
    const age=g.now-(this.returned?this.reachedAt:this.looseAt)
    const coupling=this.engaged?1:1-smooth(2.36,3.48,age)
    const sync=m.phase===3&&!g.input.rewind?coupling*smooth(29,14,g.pos.distanceTo(this.slot)):0
    if(sync)this.toLocal(g.pos,d)
    deckPose(m,g.world,-1,this.slot,this.rotation)
    this.slot.add(a.copy(hatch).applyQuaternion(this.rotation))
    this.inverse.copy(this.rotation).invert()
    if(sync)g.pos.lerp(this.toWorld(d,a),sync)
    // The return lock projects a short way beyond the two original hulls.
    if(this.slot.distanceToSquared(g.pos)<49&&m.phase<5){
      this.toLocal(g.pos,d)
      a.set(clamp(d.x,-1.74,1.74),clamp(d.y,-.82,1.84),clamp(d.z,-3.83,-.14))
      g.solid(this.toWorld(a,d),.82)
    }
    if(this.returned){
      const t=g.now-this.reachedAt
      this.local.z=-smooth(0,.27,t)*.71
      this.toWorld(this.local,this.position)
      if(!this.latched&&t>=shutAt){
        this.latched=true
        g.cue('watch',this.slot,undefined,16)
      }
      if(this.taps<2&&t>=(this.taps?secondKnock:firstKnock)){
        this.taps++
        g.cue('watch',this.toWorld(paneTouch,d),undefined,15)
      }
      return
    }
    const t=g.world-m.rupturedAt
    const open=m.phase===3&&m.breach>.46&&t>.18
    if(!open||g.input.rewind){
      this.held=this.flying=this.available=this.ready=this.retry=false
      this.velocity.setScalar(0)
      this.aimTime=0
    }
    if(m.phase!==3)return
    if(!this.engaged&&!this.retry)this.approach(t)
    this.toWorld(this.local,this.position)
    this.toLocal(g.pos,this.eye)
    if(this.held&&this.eye.z<-.86){
      // Passing behind the lock breaks the grip at the edge of its wake.
      this.held=this.ready=false;this.retry=true;this.looseAt=g.now
    }
    const distance=d.subVectors(this.position,g.pos).length()
    const reach=clamp((g.aimAssist?.165:.093)*distance+1.02,1.31,g.aimAssist?5.9:3.89)
    const dot=d.dot(g.forward)
    this.available=open&&!g.input.rewind&&!this.held&&(!this.flying||this.elapsed>.108)&&this.eye.z>1.2&&distance<38&&dot>0&&
      distance*distance-dot*dot<reach*reach
    this.aimTime=this.available?this.aimTime+dt:0
    if(this.held||this.available&&g.input.grab){
      this.reach(g)
      if(!this.held)this.catch(g)
      this.carry(g,dt)
      if(!g.input.grab)this.release(g)
    }else if(this.flying&&w>0)this.sail(g,w)
    else if(this.retry&&w>0)this.eddy(t,w)
    this.toWorld(this.local,this.position)
  }

  guide(g:Game,m:Exodus){
    if(this.returned&&g.now-this.reachedAt<1.93){
      m.objective.copy(this.slot);m.targetRadius=7;m.progress=null
      m.task='The paper bird  ·  Returned'
      m.hint=''
      return
    }
    if(this.engaged){
      m.task='Return the paper bird';m.progress=null
      // Approach from aft. A straight line to the lip can cross the wing.
      const lead=Math.max(smooth(8.2,25,this.eye.length()),1-smooth(1,4.7,this.eye.z))
      this.toWorld(a.set(0,0,8.48*lead),m.objective)
      m.targetRadius=6.87-3.8*lead
      if(this.flying)m.hint=g.mode===1?'[F]   Let it fly':''
      else if(this.ready)m.hint='Release [Grip]   ·   Through the slot'
      else if(this.eye.length()>14.2||this.eye.z<1.7)m.hint='Keep [Grip]   ·   [G]   Reach the slot'
      else if(this.tooFast)m.hint='Slow down   ·   Keep [Grip]'
      else{
        const error=d.copy(this.landing).applyQuaternion(this.rotation)
        const dx=error.dot(g.right),dy=error.dot(g.up)
        const bank=Math.abs(dx)>.87*Math.abs(dy)?dx>0?'left':'right':dy>0?'lower':'higher'
        m.hint=g.input.focus?'Release [G]   ·   Aim '+bank:'Aim '+bank+'   ·   Release [Grip] on blue'
      }
      return
    }
    if(this.returned||g.input.rewind)return
    if(this.retry&&g.now-this.looseAt<3.76){
      m.task='Return the paper bird';m.progress=null
      m.objective.copy(this.position);m.targetRadius=5.86
      m.hint=g.now-this.struckAt<.79&&this.tooFast?'Too fast   ·   Catch it again':'[G] + [Grip]   Catch it again'
    }else if(this.available&&this.aimTime>.19&&!g.input.focus)m.hint='[Grip]   Catch the paper bird'
  }
}

