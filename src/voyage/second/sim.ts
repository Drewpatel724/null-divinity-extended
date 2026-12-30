import {Matrix4,Quaternion} from 'three'
import type {Game} from '../../game'
import {V,Y,Z,smooth,clamp,ease} from '../../math'
import {launchPath,LaunchPose} from '../../launch-route'
import {resolveHarbour} from '../../harbour-contact'
import {resolveWitnesses} from '../../witness-contact'
import type {Mission} from '../types'

export const mooring=V(-6.17,4.6,-57.63)
export const mill=V(-36.5,10.68,-71)
export const lock=V(-38.7,11.15,-126)
const rail=V().subVectors(lock,mill)
export const length=rail.length()
export const axis=rail.normalize()
const bearing=V(),rest=new Quaternion(),step=V()
const dockFrame=new Matrix4(),starboard=V(),keel=V()
const white=V(.33,1.12,1.91)
const limit=1.78

// The escapement and the fork share an axle. The waiting weight fires
// only when the two clock domains meet. A single one-dimensional collision
// transfers the angular impulse, leaving some energy at the hinge.
export class Winder{
  phase=0
  angularSpeed=0
  angle=0
  position=0
  launchSpeed=0
  releasedAt=0
  armed=false
  fired=false
  get wound(){return this.phase>=limit-1e-7}
  drive(dt:number,local:number,world:number){
    if(this.fired)return
    if(!this.wound){
      this.phase=clamp(this.phase+(world===0&&local>0?local:0),0,limit)
      this.angle+=local*(.12+2.17*smooth(0,limit,this.phase))
      this.angularSpeed=1.74*smooth(0,limit,this.phase)
    }else this.angle+=this.angularSpeed*local
  }
  release(world:number){
    if(!this.armed||this.fired||!this.wound)return
    const r=4.2,inertia=1225,m=14.4,e=.82
    const impulse=(1+e)*r*this.angularSpeed/(1/m+r*r/inertia)
    this.angularSpeed-=impulse*r/inertia
    this.launchSpeed=impulse/m
    this.releasedAt=world
    this.fired=true
  }
  step(world:number,local:number){
    this.angle+=local*this.angularSpeed
    // Constant opposing acceleration comes from flex in the tether.
    const t=clamp(world-this.releasedAt,0,10)
    this.position=clamp(t*(this.launchSpeed-.052*t),0,length)
  }
}

export class Second implements Mission{
  readonly id='second'
  readonly title='The Second Hand'
  phase=0
  complete=false
  task='Find Aster’s window'
  hint='[G] Fly to the launch'
  targetRadius=2.34
  objective=mooring.clone()
  hideBearing=false
  progress:number|null=null
  harbourTime=0
  asterTime=0
  dialEpoch=0
  watchTime:number|null=null
  distinct=false
  readonly launch=new LaunchPose()
  readonly asterPose=this.launch
  readonly from=new LaunchPose()
  readonly rotor=new Winder()
  readonly weight=mill.clone()
  greeting=7.76
  // An arriving launch is still on the far side of the relic. Finish its
  // turn outboard. Crossing the pilot en route to the wheel's mooring
  // would put the opaque back of the cabin between the child and the eye.
  private live=false
  private readonly jetty=V(-9.46,2.94,-69.43)
  private readonly facing=new Quaternion()
  private readonly mark=V()
  private seeking=0
  private detour=0
  private under=false
  private docking=0
  private approachTime=0
  private drift=0
  private elapsed=0
  private since=0
  private mirror=0
  private notified=-1
  private once=false
  private replyStart=-100
  get response(){return smooth(0,.44,this.elapsed-this.replyStart)*(1-smooth(1.16,1.68,this.elapsed-this.replyStart))}
  private awayAt=0
  private flyTime=0
  private threatAt=0
  private retreat=0
  private ignore=0
  private danger=false
  private emergency=0
  private safeStart=0
  get waveAge(){return this.mirror}
  get sweep(){return this.emergency}
  get offset(){return this.retreat}
  get committed(){return this.danger}
  get shutter(){return smooth(0,1.83,this.flyTime)*Number(this.phase>=4)}
  get answered(){return this.once}
  get hatch(){return smooth(4.27,5.96,this.mirror)}
  get beam(){return this.phase===5?clamp(1-this.emergency/4):0}
  start(g:Game){
    // A live arrival has an actual ending timestamp. A bookmark or a
    // preview starts with the unused (-30) sentinel and needs a new berth.
    if(g.ended<0){
      g.patience=6.6
      g.ended=g.now-7.64;g.entered=g.ended-15.3
      g.world=92.64
      g.pos.set(-6.45,4.88,-53.78);g.prev.copy(g.pos)
      g.vel.set(0,-.18,-1.2)
      g.yaw=.037;g.pitch=-.015;g.aim()
      this.from.position.set(-6.96,4.78,-58.94)
      this.from.scale=1
      this.from.quaternion.setFromAxisAngle(step.set(0,1,0),.38)
      this.docking=2.3
    }else{
      launchPath(g).sample(g.now-g.ended,g.spatial?0:g.motion,this.from)
      this.live=true
      this.facing.copy(this.from.quaternion)
      this.docking=2.38
    }
    this.harbourTime=this.asterTime=g.now-g.ended
    this.dialEpoch=g.world
    this.launch.copy(this.from)
    // Initialize the same sweep used by the moving window collider.
    launchPath(g).advance(g)
    g.loan.register('winder',this.harbourTime)
    g.loan.register('aster',this.asterTime)
    g.loan.autonomous('aster',true)
    this.since=g.now
    this.guide(g)
  }
  private approach(g:Game){
    const d=bearing.subVectors(this.launch.position,g.pos).length()
    const alignment=bearing.normalize().dot(g.spatial?.front??g.forward)
    if(this.live&&this.phase===0){
      const normal=step.copy(Z).applyQuaternion(this.launch.quaternion)
      return this.approachTime>=this.docking&&this.detour<=0&&g.vel.lengthSq()<4&&
        d<3.86&&alignment>.968&&normal.dot(bearing)<-.977
    }
    return d<7.92&&alignment>.71
  }
  private rendezvous(g:Game,dt:number){
    const i=g.input
    if(!i.focus||i.strafe||i.lift||i.forward<0){
      this.seeking=this.detour=0
      return
    }
    // An arriving pilot can be on the far side of a moving robe. Only
    // steer when Follow stalls. Rise clear of the cloth, then slip above
    // the launch. Manual control releases the jets on the next tick.
    const d=bearing.subVectors(g.pos,this.launch.position).length()
    bearing.divideScalar(d||1)
    if(this.detour>0){
      this.detour-=dt
      step.copy(this.jetty).setY(17).sub(g.pos)
      if(this.under&&this.detour>3.38)step.set(0,-1,0)
      else if(this.under&&this.detour>2.62)step.set(this.jetty.x,-16.25,-65).sub(g.pos)
      else if(this.detour>1.75)step.set(0,1,0)
      if(step.length()<1.5&&this.detour<=1.75)this.detour=0
      else g.vel.lerp(step.normalize().multiplyScalar(37),ease(22,dt))
    }else if(d>4){
      if(!this.seeking)this.mark.copy(g.pos)
      this.seeking+=dt
      if(this.seeking>.72){
        if(g.pos.distanceToSquared(this.mark)<.81){
          this.under=g.pos.y<1.2
          this.detour=this.under?4.14:2.62
        }
        this.seeking=0
      }
    }else{
      this.seeking=0
      // Match the local docking speed. Back the suit away gently when
      // an incoming cabin takes up the last of the viewing distance.
      const speed=bearing.dot(g.vel)
      const margin=d-2.53
      const limit=clamp(-margin*3,-4,2.9)
      if(speed<limit)g.vel.addScaledVector(bearing,(limit-speed)*ease(15,dt))
    }
  }
  private to(g:Game,n:number){
    this.phase=n
    this.since=g.now;this.progress=null
  }
  press(g:Game,key:string){
    if(this.complete)return
    const close=g.pos.distanceTo(mill)<13.65
    if(key==='KeyE'){
      if(this.phase===1&&this.mirror>=1&&!this.once&&this.approach(g)){
        this.once=true;g.journey.legacy.waved=true;this.replyStart=this.elapsed;g.cue('watch',this.launch.position,undefined,4)
        g.power=.42;g.grip=.61
      }else if(this.phase===2&&close){
        if(!g.loan.lend(g,'winder',mill))g.note('Stop the harbour first',1.5)
      }else if(this.phase===5&&g.pos.distanceTo(this.launch.position)<17&&!this.danger){
        if(!g.loan.lend(g,'aster',this.launch.position))g.note('Stop the wave first',1.39)
      }
    }
    if(this.phase===3&&key==='Mouse2'&&close&&!this.rotor.armed){
      this.rotor.armed=true;g.cue('hinge',mill)
      g.kick=.25;g.grip=1
    }
    if(this.phase===6&&key==='Mouse0')g.note('The ocean is on the other side',1.8)
  }
  private rescue(g:Game,dt:number,w:number){
    if(this.phase===4){
      if(g.pos.distanceTo(this.launch.position)<15&&this.elapsed-this.awayAt>1.3){
        this.to(g,5)
        this.threatAt=g.world
        g.cue('enemy',this.launch.position,undefined,.85)
        g.ignite(this.launch.position,white,.63)
        g.freezeCharge=1
      }
      return
    }
    if(this.phase===5){
      // Leave the last four seconds of the fall accessible to reversal
      // even after a long pause at the wreck. No restart or lost pilot.
      if(this.danger){
        if(w<0){
          this.danger=false
          this.threatAt=g.world-3.89
          this.ignore=0;this.launch.scale=1
          g.cue('heal',this.launch.position)
        }else{
          this.ignore=clamp(this.ignore+dt*(g.input.grab?1:-3),0,2.5)
          if(this.ignore>=2.49)this.finishRescue(g,false)
          return
        }
      }
      this.emergency=clamp(g.world-this.threatAt,0,4)
      if(g.loan.has('aster'))this.retreat+=Math.max(0,g.loan.delta('aster'))*.74
      if(this.retreat>=1){
        this.retreat=1;this.finishRescue(g,true)
      }else if(this.emergency>=4){
        this.danger=true
        this.launch.scale=0;g.kick=.36;g.flash=.43
        g.cue('break',this.launch.position,undefined,.74)
      }
    }
    if(this.phase>=6&&g.journey.legacy.aster){
      this.retreat=1+smooth(.22,5.8,g.world-this.safeStart)
    }
  }
  private finishRescue(g:Game,success:boolean){
    g.journey.legacy.aster=success
    this.to(g,6);this.safeStart=g.world
    if(success){
      g.cue('heal',this.launch.position)
      g.note('Aster is clear',2.1)
    }else g.note('Aster’s signal has gone quiet',2.46)
  }
  private pose(g:Game,dt:number){
    const dock=smooth(0,this.docking,this.approachTime)
    const t=this.asterTime,bob=.051*g.motion*Math.sin(t*1.27)
    this.launch.position.lerpVectors(this.from.position,this.live?this.jetty:mooring,dock)
    const yaw=.047+.093*Math.sin(t*.81)
    if(this.live){
      if(this.phase===0){
        // Use the launch's steering jets, never the player's camera. A
        // bounded turn leaves the moving hull and the panes on one sweep.
        bearing.subVectors(g.pos,this.launch.position)
        bearing.y-=.2
        if(bearing.lengthSq()>.08){
          bearing.normalize()
          starboard.crossVectors(Math.abs(bearing.y)>.985?Z:Y,bearing).normalize()
          keel.crossVectors(bearing,starboard)
          rest.setFromRotationMatrix(dockFrame.makeBasis(starboard,keel,bearing))
          this.facing.rotateTowards(rest,dt*1.32)
        }
      }
      // The transfer to the rescue berth runs on Aster's own clock.
      const berth=smooth(0,3.8,this.drift)
      this.launch.position.lerp(mooring,berth)
      // Slerp between fixed endpoints. Add the rocking motion afterward
      // so a half-turn never changes direction on a moving wave.
      this.launch.quaternion.slerpQuaternions(this.facing,rest.identity(),berth)
      this.launch.quaternion.multiply(rest.setFromAxisAngle(Y,.048*Math.sin(t*1.55)*dock*(1-berth)+yaw*berth))
    }else this.launch.quaternion.slerpQuaternions(this.from.quaternion,rest.setFromAxisAngle(Y,yaw),dock)
    this.launch.position.y+=dock*bob
    this.launch.position.x+=.098*Math.cos(t*.66)*dock
    this.launch.time=this.greeting
    this.launch.roll=.01*Math.sin(t*.77)*g.motion
    this.launch.scale=this.danger?0:this.from.scale+(1-this.from.scale)*dock
    if(this.phase===1){
      if(this.live){
        step.set(.26*smooth(0,2.7,this.mirror),0,.21*smooth(0,3.4,this.mirror))
        this.launch.position.add(step.applyQuaternion(this.facing))
      }else{
        this.launch.position.x+=.42*smooth(0,2.7,this.mirror)
        this.launch.position.z+=.41*smooth(0,3.4,this.mirror)
      }
    }
    if(this.phase>=2){
      const settle=1-smooth(0,2.84,this.drift)
      if(this.live)this.launch.position.addScaledVector(step.set(.26,0,.21).applyQuaternion(this.facing),settle)
      else{
        this.launch.position.x+=.42*settle
        this.launch.position.z+=.41*settle
      }
    }
    if(this.phase>=4){
      this.launch.quaternion.multiply(rest.setFromAxisAngle(step.set(0,1,0),Math.PI*this.shutter))
      const a=clamp(this.retreat)
      this.launch.position.x-=3.46*a
      this.launch.position.y+=11.7*smooth(0,1.7,this.retreat)+3.4*a
      this.launch.position.z-=2*a
      if(this.retreat>=1){
        this.launch.position.x-=22*(this.retreat-1)
        this.launch.position.z-=44*(this.retreat-1)
      }
      this.launch.quaternion.multiply(rest.setFromAxisAngle(step.set(0,0,1),a*.22))
    }
  }
  step(g:Game,dt:number,w:number){
    this.elapsed+=dt
    this.harbourTime+=w
    // The initial encounter is a one-way event. Rewind after it can
    // move the ship back along its transfer leg, never off the berth
    // into the Chapter 15 flight path.
    if(this.phase<=1)this.approachTime+=dt
    else if(!this.live)this.approachTime+=w
    this.asterTime=g.loan.clock('aster')
    this.dialEpoch=g.world
    g.grip+=(Number(!!g.loan.owner||this.rotor.armed&&!this.rotor.fired)-g.grip)*ease(6,dt)
    if(this.phase===0&&g.mode===1&&this.approach(g)){
      this.to(g,1);this.notified=0
      g.note('',0)
    }
    if(this.phase===1){
      if(g.mode===1){
        this.mirror+=dt
        const beat=Math.floor(this.mirror/.77)
        if(beat>this.notified&&beat<7){
          this.notified=beat
          g.cue('unwind')
          if(beat===4){this.distinct=true;g.journey.glance=g.now+1.88}
        }
        this.greeting=8.56+this.mirror*.87
        this.dialEpoch=g.world-4.27*smooth(1.62,5.15,this.mirror)
        if(this.mirror>=5.33){
          this.to(g,2)
          g.cue('watch',undefined,undefined,13)
          g.freezeCharge=1
        }
      }
    }
    if(this.phase>=2){
      g.loan.autonomous('aster',false)
      this.drift+=g.loan.delta('aster')
    }
    if(this.phase===2){
      this.dialEpoch=g.world-4.27*(1-smooth(0,2.8,g.now-this.since))
      this.rotor.drive(dt,g.loan.delta('winder'),w)
      if(this.rotor.wound){this.to(g,3);g.cue('spool',mill);g.note('The spring is loaded',1.52)}
    }else if(this.phase===3){
      if(!this.rotor.fired){
        this.rotor.drive(dt,g.loan.delta('winder'),w)
        if(w>0&&this.rotor.armed&&!g.input.grab){
          this.rotor.release(g.world)
          g.cue('throw',mill,undefined,.8);g.cue('hinge',mill)
          g.vel.addScaledVector(axis,-3.2);g.kick=.32
          g.ignite(mill,white,1.46)
        }
      }
      if(this.rotor.fired){
        this.rotor.step(g.world,g.loan.delta('winder'))
        this.weight.copy(mill).addScaledVector(axis,this.rotor.position)
        if(this.rotor.position>=length-.001){
          this.to(g,4);this.awayAt=this.elapsed
          g.cue('break',lock,undefined,1.21)
          g.cue('hinge',lock)
          g.ignite(lock,white,2)
          g.freezeCharge=1
        }
      }
    }
    if(this.phase>=4){
      this.flyTime=Math.max(0,this.flyTime+w)
      this.rescue(g,dt,w)
      if(this.phase===6&&g.pos.distanceTo(lock)<5.16){
        this.complete=true;this.to(g,7)
        g.note('',0)
      }
    }
    this.pose(g,dt)
    if(this.live&&this.phase<=1)this.rendezvous(g,dt)
    if(this.distinct)this.watchTime=this.asterTime
    resolveWitnesses(g);resolveHarbour(g)
    if(this.phase>=2){
      const radial=bearing.subVectors(g.pos,mill)
      const depth=radial.dot(axis)
      if(Math.abs(depth)<1.8){
        const r=radial.addScaledVector(axis,-depth).length()
        if(r>.001&&Math.abs(r-4.7)<1.6)g.solid(step.copy(mill).addScaledVector(radial,4.7/r),1.23)
      }
      if(!this.rotor.fired)g.solid(mill,1.74)
      else if(this.phase===3)g.solid(this.weight,1.27)
      if(this.phase<4)g.solid(lock,6.2)
    }
    g.pos.y=clamp(g.pos.y,-17.75,220)
    g.pos.x=clamp(g.pos.x,-290,290);g.pos.z=clamp(g.pos.z,-370,190)
    this.guide(g)
  }
  private guide(g:Game){
    const held=g.mode===1
    this.progress=null
    this.hideBearing=false
    if(this.phase<=1||this.phase===4||this.phase===5){
      this.objective.copy(this.launch.position).add(step.set(.133,.162,.29).applyQuaternion(this.launch.quaternion))
      this.targetRadius=this.phase<=1?2.18:6.7
      if(this.phase===0){
        const close=this.approach(g)
        this.hideBearing=close
        this.task='Find Aster’s window'
        this.hint=close?'[F] Stop time':'Hold [G] to reach Aster'
      }else if(this.phase===1){
        this.hideBearing=held
        this.task=held?'':'The child is waiting'
        this.hint=held?'':'[F] Stop time again'
      }else if(this.phase===4){
        this.task='Return to Aster'
        this.hint='[G] Catch the launch'
      }else{
        this.hideBearing=this.danger
        this.task=this.danger?'Aster fell silent':'Carry Aster through the shock'
        this.hint=this.danger?'Hold [R] to undo  ·  Hold [Grip] to leave':
          g.loan.has('aster')?'Stay in stasis':!held?'[F] Stop the shock':g.pos.distanceTo(this.launch.position)>16.9?'[G] Reach Aster':'[E] Lend Aster a second'
        this.progress=this.danger?(this.ignore?this.ignore/2.5:null):this.retreat||this.beam
      }
    }else if(this.phase<4){
      const near=g.pos.distanceTo(mill)<13.6
      this.objective.copy(this.rotor.fired?lock:mill)
      this.targetRadius=this.rotor.fired?16:9.4
      if(this.phase===2){
        this.task='Wind the harbour clock'
        this.progress=this.rotor.phase/limit
        this.hint=!near?'[G] Approach the brass wheel':!held?'[F] Freeze its housing':g.loan.has('winder')?'Let the wheel turn':'[E] Lend the wheel time'
      }else{
        this.task=this.rotor.fired?'Follow the counterweight':'Release the counterweight'
        this.progress=this.rotor.fired?this.rotor.position/length:null
        this.hint=this.rotor.fired?held?'[F] Set the weight in motion':'[G] Follow its flight':!near&&!this.rotor.armed?'[G] Return to the wheel':!this.rotor.armed?'[Grip] Catch the spring':g.input.grab?'Release [Grip]':held?'[F] Resume time':''
      }
    }else{
      this.task=this.complete?'':'Enter the clock'
      this.objective.copy(lock)
      this.targetRadius=0
      this.hint=this.complete?'':held?'[F] Resume time  ·  [G] Fly through':'[G] Fly through'
      this.hideBearing=this.complete
    }
  }
}
export function createMission():Mission{return new Second()}
