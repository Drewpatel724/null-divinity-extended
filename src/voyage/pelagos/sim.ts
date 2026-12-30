import { Quaternion, type Vector3 } from 'three'
import type { Game } from '../../game'
import { V, X, Y, Z, type Age, clamp, smooth, angleDiff, ease } from '../../math'
import type { Mission } from '../types'
import {
  frame, inverseFrame, axis, arrival, mooring, mount, mirrorHome,
  dockRadius, dockHeight, railRadius, railHeight, span, floor, spindle,
  light, honey, mint, orbit, dockVelocity, relay, orbitLimit
} from './frame'
import { contacts,contactMirror,cushionMirror,detour } from './contact'
import { Signal } from './signal'

const short=V(),relative=V(),player=V(),prior=V(),moved=V()
const arm=V(),desired=V(),desiredVelocity=V(),contact=V(),fireOrigin=V()
const guide=V(),throat=V()
const axisTurn=new Quaternion(),handTurn=new Quaternion(),yawTurn=new Quaternion()
const driftAxis=V(-.305,.757,.577).normalize()
const driftRate=.49
const railLead=.23
const nominal=.029
const fullGravity=Math.sqrt(9.81/floor)
const focusRadius=relay.distanceTo(spindle)+12
const inView=(g:Game,p:Vector3)=>short.subVectors(p,g.pos).normalize().dot(g.forward)
const floorTurn=(theta:number)=>axisTurn.setFromAxisAngle(Z,theta).premultiply(frame)

// A free mirror has a weak station-keeping thruster. Integrating its velocity
// analytically also gives exact stasis and reversal, including after a miss.
// Each release starts a new trajectory. Rewinding cannot undo a severed cable.
class Reflector {
  p=mirrorHome.clone()
  v=V()
  q=mount.clone()
  private base=mirrorHome.clone()
  private turn=mount.clone()
  private launch=V()
  epoch=0
  release(g:Game,cut:boolean){
    this.base.copy(this.p)
    this.turn.copy(this.q)
    this.epoch=g.world
    if(cut)this.launch.set(8.8,5.3,-4.2).applyQuaternion(mount)
    else this.launch.copy(this.v).multiplyScalar(.44).addScaledVector(g.forward,4).clampLength(0,23)
    this.v.copy(this.launch)
  }
  drift(world:number){
    const t=Math.max(0,world-this.epoch),speed=Math.exp(-driftRate*t)
    this.v.copy(this.launch).multiplyScalar(speed)
    this.p.copy(this.base).addScaledVector(this.launch,(1-speed)/driftRate)
    this.q.copy(this.turn).multiply(axisTurn.setFromAxisAngle(driftAxis,t*.79))
    this.p.clampLength(0,orbitLimit-13)
  }
}

export class Pelagos implements Mission {
  readonly id='pelagos'
  readonly title='The Tidal Refuge'
  phase=0
  complete=false
  task=''
  hint=''
  hideBearing=false
  requiredAge:Age|null=0
  targetRadius=43
  objective=mooring.clone()
  get progress(){return this.phase===3?this.spin:null}
  angle=0
  spin=0
  traction=0
  get omega(){return nominal+(fullGravity-nominal)*this.spin}
  get gravity(){return (this.omega/fullGravity)**2}
  mirror=new Reflector()
  readonly signal=new Signal()
  dock=orbit(0,dockRadius,dockHeight)
  dockV=V()
  private slew=-1.05
  private tilt=.46
  trunnion=frame.clone().multiply(new Quaternion().setFromAxisAngle(Y,this.slew))
  socket=this.trunnion.clone().multiply(new Quaternion().setFromAxisAngle(X,this.tilt))
  separation=Infinity
  relativeSpeed=Infinity
  ready=false
  coupled=false
  azimuth=0
  attachment=V()
  focusing=false
  focusSpot=V()
  focusError=Infinity
  get aligned(){return this.focusing&&this.focusError<=54}
  cutAt=Infinity
  dockedAt=Infinity
  restoredAt=Infinity
  dawnAt=Infinity
  private lastShot=-Infinity
  private lastHint=-Infinity
  private bestQuarter=0
  private meter=-1
  private wasLinked=false
  private braking=false
  start(g:Game){
    g.pos.copy(arrival)
    if(g.aimAssist)g.yaw=-.18
    this.navigate(g)
  }
  press(g:Game,key:string){
    if(this.complete)return
    if(key==='Mouse0')this.lance(g)
    else if(key==='Mouse2'&&this.phase===1)this.catchMirror(g)
    else if(key==='KeyE'){
      if(this.visiting&&this.signal.tap(g))this.hint=''
      else this.refract(g)
    }
  }
  private get visiting(){return !this.complete&&this.phase!==2&&!this.coupled&&!this.focusing}
  private lance(g:Game){
    if(g.now-this.lastShot<.18)return
    this.lastShot=g.now
    g.fire=1
    g.kick=Math.max(g.kick,.107)
    fireOrigin.copy(g.pos).addScaledVector(g.forward,2).addScaledVector(g.up,-.54).addScaledVector(g.right,.8)
    const d=g.pos.distanceTo(mooring)
    const aimed=this.phase===0&&d<137&&inView(g,mooring)>(g.aimAssist?.912:.978)-.16*smooth(46,9,d)
    if(aimed){
      contact.copy(mooring)
      if(g.age===0){
        this.phase=1
        this.cutAt=g.now
        this.mirror.release(g,true)
        g.markAt=g.now
        g.ignite(mooring,honey,5)
        g.cue('break',mooring,undefined,.69)
        g.note('Mirror released',1.5)
        g.kick=.29
      }else if(g.now-this.lastHint>1.6){
        g.note('Release sealed in ice',1.4)
        this.lastHint=g.now
        g.cue('blocked',mooring)
      }
    }else contact.copy(g.pos).addScaledVector(g.forward,337)
    g.emitLance(fireOrigin,contact)
  }
  private catchMirror(g:Game){
    if(g.age!==1||this.mirror.p.distanceTo(g.pos)>104)return
    if(inView(g,this.mirror.p)<(g.aimAssist?.46:.68))return
    this.phase=2
    this.ready=false
    g.grip=.42
    g.kick=.14
    g.power=.67
    g.cue('grip',this.mirror.p)
    g.ignite(this.mirror.p,light,2.5)
    g.note('Gravity tether linked',1.3)
  }
  // A fork rides on the two tangential bearings. The inner collar can
  // tilt independently on its radial pins. Approach tracking stops in
  // stasis and both drives park as the mirror opens to the star.
  private track(g:Game,w:number){
    const ring=floorTurn(this.angle)
    if(this.phase===2&&w>0){
      relative.subVectors(g.pos,this.dock)
      const pull=smooth(410,111,relative.length())*ease(2.41,w)
      if(pull>0){
        relative.normalize().applyQuaternion(handTurn.copy(ring).invert())
        const slew=clamp(Math.atan2(relative.x,Math.max(.017,relative.z)),-1.34,1.34)
        const tilt=clamp(Math.asin(clamp(-relative.y,-1,1)),-.83,.83)
        this.slew+=clamp((slew-this.slew)*pull,-w*1.34,w*1.34)
        this.tilt+=clamp((tilt-this.tilt)*pull,-w*.98,w*.98)
      }
    }
    const t=g.world-this.dockedAt
    this.trunnion.copy(ring).multiply(handTurn.setFromAxisAngle(Y,this.slew*(1-smooth(.27,2.1,t))))
    this.socket.copy(this.trunnion).multiply(handTurn.setFromAxisAngle(X,this.tilt*(1-smooth(.09,1.39,t))))
  }
  private release(g:Game){
    if(this.ready||(g.age===1&&this.separation<9&&this.relativeSpeed<13)){
      this.phase=3
      this.dockedAt=g.world
      this.mirror.p.copy(this.dock)
      this.mirror.q.copy(this.socket)
      this.mirror.v.copy(this.dockV)
      g.power=1;g.kick=.22;g.flash=.16
      g.ignite(this.dock,mint,5)
      g.cue('drain',this.dock)
      g.note('Sun mirror secured',1.8)
    }else{
      this.mirror.release(g,false)
      this.phase=1
      g.cue('throw',this.mirror.p,this.dock,1)
      g.note(g.age!==1?'Docking requires the Present':this.separation<43?'Too fast  ·  Freeze the dock':'Mirror in free drift',1.5)
    }
    this.ready=false
  }
  // A critically damped gravity link. The cradle's magnets can only take
  // over in the last few metres. Match the velocity of its turning socket,
  // including the sign and scale of the player's current time manipulation.
  private tow(g:Game,dt:number,speed:number){
    const {p,v,q}=this.mirror
    const d=g.pos.distanceTo(this.dock)
    const aimed=Math.max(smooth(.28,.8,inView(g,this.dock)),smooth(57,37,d))
    const k=this.ready&&d<67?1:smooth(91,45,d)*aimed
    const center=Math.max(smooth(179,112,d)*aimed,k)
    // On narrow touch screens, hold the mass above the left hand so the
    // whole rim stays visible without covering the dock or the captions.
    const reach=g.aimAssist?39:35
    desired.copy(g.pos).addScaledVector(g.forward,reach)
      .addScaledVector(g.right,g.aimAssist?-8.9:-15)
      .addScaledVector(g.up,g.aimAssist?10.9:-7.4)
    // Centre the folded petals before they reach the throat. Project out
    // lateral drift in the frame of the moving socket, keeping the pilot's
    // actual closing speed until the final magnetic catch.
    guide.copy(Z).applyQuaternion(this.socket)
    throat.copy(this.dock).addScaledVector(guide,Math.max(0,d-reach))
    desired.lerp(throat,center).lerp(this.dock,k)
    relative.subVectors(g.vel,this.dockV)
    arm.copy(guide).multiplyScalar(relative.dot(guide))
    desiredVelocity.copy(this.dockV).addScaledVector(relative.lerp(arm,center),1-k)
    const spring=6.2+2.3*k
    v.addScaledVector(arm.subVectors(desired,p),spring*spring*dt)
      .addScaledVector(arm.subVectors(desiredVelocity,v),2*spring*dt).clampLength(0,171)
    p.addScaledVector(v,dt)
    cushionMirror(p,v,this.angle,speed)
    yawTurn.setFromAxisAngle(Y,-g.yaw)
    handTurn.setFromAxisAngle(X,g.pitch).premultiply(yawTurn)
    if(g.roll)handTurn.multiply(yawTurn.setFromAxisAngle(Z,g.roll))
    handTurn.slerp(this.socket,center)
    q.slerp(handTurn,ease(4.7,dt))
    this.separation=p.distanceTo(this.dock)
    this.relativeSpeed=relative.subVectors(v,this.dockV).length()
    const stable=this.separation<(this.ready?10:5.7)&&this.relativeSpeed<(this.ready?14:7.5)
    const lock=stable&&g.age===1
    if(lock&&!this.ready){
      g.cue('heal',this.dock)
      g.ignite(this.dock,mint,2.2)
    }
    this.ready=lock
    if(!g.input.grab)this.release(g)
  }
  // A distributed induction rail takes the tangential component of the
  // player's actual displacement. A stationary grip, radial dive or time
  // acceleration supplies no torque. Pulling backwards brakes the wheel.
  private crank(g:Game){
    player.copy(g.pos).applyQuaternion(inverseFrame)
    prior.copy(g.prev).applyQuaternion(inverseFrame)
    this.azimuth=Math.atan2(player.y,player.x)
    const r=Math.hypot(player.x,player.y)
    const gain=smooth(197,312,r)*smooth(471,402,r)*smooth(218,109,Math.abs(player.z-railHeight))
    this.coupled=g.input.grab&&gain>.05
    orbit(this.azimuth+.111,386.61,19,this.attachment)
    if(this.coupled){
      if(!this.wasLinked)g.cue('grip',this.attachment)
      // Swept geometry can move the pilot without adding angular work.
      moved.applyQuaternion(inverseFrame)
      const da=angleDiff(Math.atan2(prior.y,prior.x),Math.atan2(moved.y,moved.x))
      this.braking=da<-.00014
      this.spin=clamp(this.spin+da*gain/span)
      const quarter=Math.floor(this.spin*4)
      if(quarter>this.bestQuarter){
        this.bestQuarter=quarter
        g.power=Math.max(g.power,.257)
        g.ignite(this.attachment,light,2.1)
        g.cue('notify',this.attachment)
      }
      if(this.spin>=1){
        this.phase=4
        this.coupled=false
        this.restoredAt=g.world
        g.cue('ward',spindle)
        g.kick=.23;g.power=.83
        g.note('Gravity restored  ·  1 g',2)
      }
    }
    this.wasLinked=this.coupled
  }
  // Project the player's optical axis onto the plane of the rotating
  // receiver. The yellow caustic is the real intersection, in metres.
  private aim(g:Game){
    const d=g.forward.dot(axis)
    if(!this.focusing||d>-.41){this.focusError=Infinity;return}
    const range=short.subVectors(spindle,g.pos).dot(axis)/d
    this.focusSpot.copy(g.pos).addScaledVector(g.forward,range)
    this.focusError=this.focusSpot.distanceTo(spindle)
  }
  private refract(g:Game){
    if(this.phase!==4||g.age!==2||!this.focusing)return
    this.aim(g)
    if(!this.aligned)return
    this.complete=true
    this.dawnAt=g.now
    this.navigate(g)
    g.ignite(spindle,honey,7.5)
    g.cue('drain',spindle)
    g.power=1;g.flash=.19;g.kick=.19
    g.note('Dawn on Pelagos',2.4)
  }
  private navigate(g:Game){
    const {objective}=this
    this.requiredAge=this.phase===0?0:this.phase<3?1:this.phase===4?2:null
    if(this.phase===0){
      this.task='Free the sun mirror'
      objective.copy(mooring)
      this.targetRadius=43
      const far=g.pos.distanceToSquared(mooring)>137*137
      this.hint=g.age!==0?'[1] Past  ·  Expose the cable':far?'Hold [G] to reach the wreck':'[Fire] Cut the cable'
    }else if(this.phase===1){
      this.task='Catch the drifting mirror'
      objective.copy(this.mirror.p)
      this.targetRadius=34
      const far=g.pos.distanceTo(objective)>104
      this.hint=g.age!==1?'[2] Present  ·  Catch the mirror':far?'Hold [G] to intercept':'Hold [Grip] to tether'
    }else if(this.phase===2){
      objective.copy(this.dock)
      this.targetRadius=40
      this.task=this.ready?'Lock the mirror in place':'Tow the mirror to the dock'
      this.hint=g.age!==1?'[2] Return to the Present':this.ready?'Release [Grip] to dock':
        this.separation<148&&!g.aimAssist&&g.mode!==1&&this.relativeSpeed>10?'[F] Freeze the dock  ·  Hold [Grip]':
        g.input.focus?'Hold [Grip] until green':'[G] Tow  ·  Keep holding [Grip]'
    }else if(this.phase===3){
      const reading=Math.round(100*this.gravity)
      if(reading!==this.meter){
        this.meter=reading
        this.task='Spin the habitat  ·  '+(reading*.01).toFixed(2)+' g'
      }
      const lead=railLead
      orbit(this.azimuth+lead,railRadius/Math.cos(lead),railHeight,objective)
      this.targetRadius=12
      this.hint=!this.coupled?'Hold [Grip] and [G] to pull the rail':
        this.braking?'Wrong way  ·  [G] Follow the arrows':'Pull along the rail  ·  [G] Follow'
    }else{
      this.task=this.complete?'Gardens illuminated':this.focusing?'Send sunlight to the gardens':'Fly to the solar focus'
      objective.copy(this.focusing?spindle:relay)
      this.targetRadius=this.focusing?focusRadius:10
      this.hint=this.complete?'':g.age!==2?'[3] Future  ·  Find the new lens':!this.focusing?
        g.input.focus?'Hold [G]  ·  [Boost] for speed':'Hold [G] to enter the beam':
        !this.aligned?'Hold [G] to align the beam':'[E] Refract the sunlight'
    }
    const route=detour(g,this.angle,this.phase,objective)
    if(route&&!this.complete){
      this.objective.copy(route)
      this.targetRadius=7
      this.hint=this.phase===2?'Hold [Grip] and [G] to clear the rim':'Hold [G] to clear the rim'
    }
    this.hideBearing=this.visiting&&this.signal.looking(g)
    if(this.hideBearing){
      this.hint=this.signal.hint
      this.requiredAge=null
    }
  }
  step(g:Game,dt:number,w:number){
    this.angle+=this.omega*w
    this.traction+=this.spin*w
    orbit(this.angle,dockRadius,dockHeight,this.dock)
    const speed=this.omega*w/dt
    dockVelocity(this.angle,speed,this.dockV)
    this.track(g,w)
    moved.copy(g.pos)
    contacts(g,this.angle,this.phase,this.dock)
    this.signal.step(g,w)
    if(g.input.fire&&!this.complete)this.lance(g)
    if(this.phase===1){
      this.mirror.drift(g.world)
      cushionMirror(this.mirror.p,this.mirror.v,this.angle,speed)
    }
    if(this.phase<=1)contactMirror(g,this.mirror.p,this.mirror.q)
    if(this.phase===1&&g.input.grab)this.catchMirror(g)
    if(this.phase===2)this.tow(g,dt,speed)
    if(this.phase>=3){
      this.mirror.p.copy(this.dock)
      this.mirror.v.copy(this.dockV)
      this.mirror.q.copy(this.socket)
    }
    if(this.complete)return
    if(this.phase===3)this.crank(g)
    if(this.phase===4){
      if(!this.focusing&&g.pos.distanceTo(relay)<33&&g.age===2){
        this.focusing=true;g.cue('heal',relay)
        g.ignite(relay,honey,2)
      }
      if(this.focusing&&(g.pos.distanceTo(relay)>95||g.age!==2))this.focusing=false
      this.aim(g)
      if(g.input.absorb)this.refract(g)
    }
    const active=this.phase===2||this.coupled
    g.grip+=((active?1:0)-g.grip)*ease(9,dt)
    this.navigate(g)
  }
}

export const createMission=()=>new Pelagos()
