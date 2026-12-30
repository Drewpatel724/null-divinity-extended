import {Matrix4,Vector3} from 'three'
import {bankFrame,freeImpulse,localTurn,manualDrive,recover,rollStep} from './attitude'
import { V,HOME,HOLE,HORIZON,SEED,clamp,smooth,ease,angleDiff,Age } from './math'
import {hulls} from './hulls'
import type {StructureField,Anchor,Footprint} from './contact'
import {Navigator} from './navigator'

export const actions=()=>({
  forward:0,strafe:0,lift:0,turn:0,pitch:0,roll:0,coast:false,boost:false,focus:false,
  fire:false,grab:false,absorb:false,rewind:false,fast:false,inspect:false
})
export type Actions=ReturnType<typeof actions>
export type Signal='awaken'|'stasis'|'normal'|'accelerate'|'reverse'|'impact'|'rush'|'notify'|'shift'|'grip'|'throw'|'hit'|'fire'|'burst'|'drain'|'enemy'|'break'|'hurt'|'respawn'|'horizon'|'ending'|'ward'|'blocked'|'heal'|'voice'|'fold'|'arrive'|'plate'|'graze'|'spool'|'pressure'|'breath'|'flyby'|'watch'|'sonar'|'flock'|'shore'|'loan'|'unwind'|'dawn'|'hinge'|'ebb'|'membrane'|'medium'
export type Cue={kind:Signal,room?:number,banked?:boolean,at?:Vector3,to?:Vector3,value?:number,time?:number,world?:number,age?:Age,pan?:number,distance?:number,rear?:number,doppler?:number,incoming?:Vector3,anchor?:Anchor,footprint?:Footprint}
export const IDLE=0,FLYING=1,PAUSED=2
export const stopTime=3.78
export const exitTime=8.35
export const AIM_RATE=.00235
export const caps=hulls.map(([origin,l,q])=>({a:V(0,0,-l*.384).applyQuaternion(q).add(origin),
  axis:V(0,0,1).applyQuaternion(q),len:l*.72,radius:l*.084}))
const temp=V(),temp2=V(),targetVelocity=V(),direction=V(),change=V()
const reflectionFrame=new Matrix4()

export class Flight {
  field?:StructureField
  nav=new Navigator()
  // In a headset the hand ray, gaze, and direction of thrust are independent.
  spatial?:{front:Vector3,right:Vector3,fire:Vector3,grip:Vector3,reading?:boolean}
  status=IDLE
  pos=HOME.clone().add(V(0,13,5))
  prev=this.pos.clone()
  vel=V()
  forward=V(0,0,-1)
  right=V(1,0,0)
  up=V(0,1,0)
  yaw=0
  pitch=0
  bank=0
  roll=0
  rollRate=0
  free=false
  get drifting(){return this.free&&this.input.coast&&!this.input.focus&&!this.spatial}
  private reserve=0
  private pendingShot?:Cue
  private reflection?:{at:Vector3,local:Vector3,anchor:Anchor,age:Age,world:number}
  resetAttitude(){
    this.roll=this.rollRate=this.reserve=0;this.free=false
    this.pendingShot=this.reflection=undefined
  }
  now=0
  world=0
  elapsed=0
  age:Age=1
  stage=0
  input=actions()
  cues:Cue[]=[]
  sensitivity=1
  motion=1
  boost=0
  surge=0
  speed=0
  strafe=0
  turnX=0
  turnY=0
  kick=0
  flash=0
  hurt=0
  grip=0
  fire=0
  power=0
  pulse=0
  pulseAt=V()
  pulseColor=V(0,.6,1)
  mode=0
  stopped=0
  freezeCharge=1
  raiseWrist=0
  earlyStasis=false
  freezeHappened=false
  lastRush=-10
  lastCollision=-10
  banner=''
  bannerUntil=0
  get active(){return this.status===FLYING}
  get away(){return false}
  protected get wristFree(){return !this.input.grab}
  get beyond(){return this.stage>=8}
  get extended(){return false}
  get mortal(){return false}
  get capacity(){return this.extended?10:4}
  protected get wristPrompt(){return false}
  get objective(){return SEED}
  get targetRadius(){return 17}
  get fall(){return this.status===IDLE?0:1-smooth(1.77,3.6,this.elapsed)}
  private acousticVector=V()
  cue(kind:Signal,at?:Vector3,to?:Vector3,value?:number,incoming?:Vector3,anchor?:Anchor,footprint?:Footprint){
    if(this.spatial&&this.away&&kind==='fire')at=this.pos.clone().add(this.spatial.fire)
    const c:Cue={kind,at:at?.clone(),to:to?.clone(),value,time:this.now,world:this.world,age:this.age,incoming:incoming?.clone(),anchor,footprint}
    if(at){
      const bearing=this.acousticVector.subVectors(at,this.pos)
      const distance=bearing.length()
      if(distance>.002){
        bearing.multiplyScalar(1/distance)
        c.distance=distance
        c.pan=bearing.dot(this.spatial?.right??this.right)*.86
        c.rear=Math.max(0,-bearing.dot(this.spatial?.front??this.forward))
        c.doppler=clamp(this.vel.dot(bearing)/396,-.17,.17)
      }
    }
    this.cues.push(c)
    // Stored discharges are tagged by the weapon immediately after emission.
    // Resolve recoil at the next suit step so a detached packet cannot kick
    // a hand which may already be hundreds of metres away.
    if(kind==='fire'&&c.at&&c.to)this.pendingShot=c
    if(kind==='plate'&&at){
      // Close reflections used to bleach the entire face. Keep the contact
      // hot, with a smaller pool of reflected light on the surrounding hull.
      const near=1-smooth(4,32,c.distance??0)
      if(this.pulseAt.equals(at)){
        this.pulse*=1-.89*near
        this.reflection=anchor?{
          at:at.clone(),local:at.clone().applyMatrix4(anchor.inverse),anchor,age:this.age,world:this.world
        }:undefined
      }
      if(!this.spatial&&this.motion>0){
        const direct=incoming&&to?clamp(-incoming.dot(to)):1
        this.kick=Math.max(this.kick,near*(.16+.15*direct))
      }
    }
  }
  private trackReflection(){
    const mark=this.reflection!
    // A new ignition can reuse the same pulse uniform in the same substep.
    if(this.pulse<.001||!this.pulseAt.equals(mark.at)){this.reflection=undefined;return}
    if(mark.age!==this.age||mark.world>this.world+.01||!mark.anchor.pose(this,reflectionFrame)){
      this.pulse=0;this.reflection=undefined;return
    }
    this.pulseAt.copy(mark.local).applyMatrix4(reflectionFrame)
    mark.at.copy(this.pulseAt)
  }
  private reaction(){
    const shot=this.pendingShot
    this.pendingShot=undefined
    if(!shot?.to||!shot.at||shot.banked||this.spatial)return
    const load=(shot.value??1)>1?1.4:1
    // Stabilizers counter the launch except during a deliberate free coast.
    // The impulse is opposite the actual muzzle ray, including convergence.
    if(this.input.coast&&!this.input.focus){
      change.subVectors(shot.to,shot.at).normalize()
      this.vel.addScaledVector(change,-.84*load)
    }
    if(this.motion>0){
      this.turnY=clamp(this.turnY+.29*load,-1,1)
      this.kick=Math.max(this.kick,.175*load)
    }
  }
  note(str:string,seconds=1.7){
    this.banner=str;this.bannerUntil=this.now+seconds
  }
  start(){
    if(this.status!==IDLE)return
    this.status=FLYING
    this.cue('awaken')
    this.kick=.58
  }
  pause(){
    this.status=PAUSED
    Object.assign(this.input,actions())
  }
  resume(){
    if(this.status===PAUSED)this.status=FLYING
  }
  aim(){
    const cos=Math.cos(this.yaw),sin=Math.sin(this.yaw),t=Math.cos(this.pitch)
    this.forward.set(sin*t,Math.sin(this.pitch),-cos*t)
    this.right.set(cos,0,sin)
    this.up.crossVectors(this.right,this.forward)
    if(this.roll&&!this.spatial)bankFrame(this)
  }
  // The free attitude quaternion can point precisely along either pole.
  // Preserve that sightline until the pilot turns away. Returning to
  // assisted flight then cannot cause a one-frame jump to its safe cone.
  private limitPitch(next:number){
    const limit=Math.max(1.561,Math.abs(this.pitch))
    return clamp(next,-limit,limit)
  }
  look(dx:number,dy:number){
    if(!this.active)return
    if(this.input.coast&&!this.input.focus&&!this.spatial)this.free=true
    if(this.free&&!this.spatial)this.turnFree(dx*AIM_RATE*this.sensitivity,-dy*AIM_RATE*this.sensitivity,0)
    else{
      this.yaw+=dx*AIM_RATE*this.sensitivity
      this.pitch=this.limitPitch(this.pitch-dy*AIM_RATE*this.sensitivity)
    }
    this.turnX=clamp(this.turnX-dx*.008,-1,1)
    this.turnY=clamp(this.turnY+dy*.008,-1,1)
    this.aim()
  }
  private turnFree(yaw:number,pitch:number,roll:number){
    localTurn(this,yaw,pitch,roll)
  }
  private attitude(dt:number){
    const i=this.input
    if(this.spatial){
      this.resetAttitude()
      return
    }
    if(i.coast&&!i.focus){
      this.free=true
      const [speed,angle]=rollStep(this.rollRate,i.roll,dt)
      this.rollRate=speed
      this.turnFree(i.turn*dt*1.7,i.pitch*dt*1.38,angle)
    }else if(this.free){
      const [angle,rate]=recover(this.roll,this.rollRate,dt)
      this.roll=angle
      this.rollRate=rate
      if(rate===0&&angle===0)this.free=false
      if(this.free&&!i.focus)this.turnFree(i.turn*dt*1.7,i.pitch*dt*1.38,0)
    }
  }
  stasis(initial=false){
    if(this.mortal)return
    if(!initial&&this.stopped>0){
      this.stopped=0;this.earlyStasis=false;this.flash=.16;return
    }
    if(!initial&&this.freezeCharge<.3){this.note('Stasis recharging',1);return}
    this.earlyStasis=initial
    this.stopped=initial?exitTime-stopTime:Math.min(this.capacity,this.freezeCharge*(this.capacity+.1))
    this.kick=.66;this.flash=.9;this.power=1
    this.cue('stasis',this.pos)
  }
  press(key:string){
    if(!this.active)return
    if(key==='KeyF')this.stasis()
  }
  protected canReverse(){return false}
  private clock(dt:number){
    if(this.mortal||this.beyond&&!this.extended)return dt
    if(this.elapsed>=stopTime&&!this.freezeHappened){
      this.freezeHappened=true
      this.stasis(true)
    }
    const old=this.mode
    this.stopped=Math.max(0,this.stopped-dt)
    if(this.stopped===0)this.earlyStasis=false
    if(this.input.rewind||this.input.fast)this.stopped=0
    if(this.input.rewind&&this.canReverse())this.mode=-1
    else if(this.input.fast)this.mode=2
    else if(this.stopped>0)this.mode=1
    else this.mode=0
    if(old!==this.mode){
      if(this.mode!==1)this.cue(this.mode===2?'accelerate':this.mode===-1?'reverse':'normal')
      this.power=Math.max(this.power,.55)
    }
    if(!this.earlyStasis)this.freezeCharge=clamp(this.freezeCharge+dt*(this.extended?(this.mode===1?-.099:.24):(this.mode===1?-.246:.103)))
    return this.mode===1?0:this.mode===-1?-dt*1.6:this.mode===2?dt*2.75:dt
  }
  protected onStep(_dt:number,_worldStep:number){}
  protected idleStep(_dt:number){}
  protected move(dt:number){
    const i=this.input
    const target=this.objective
    this.attitude(dt)
    let focusSpeed=0
    if(i.focus&&target){
      direction.subVectors(target,this.pos)
      const d=direction.length()
      direction.normalize()
      const t=ease(7.8,dt)
      const x=angleDiff(this.yaw,Math.atan2(direction.x,-direction.z))*t
      const y=angleDiff(this.pitch,Math.asin(clamp(direction.y,-1,1)))*t
      // Limit the combined turn. Crossing behind the camera should not
      // snap the view through a half rotation in a single frame.
      const step=Math.min(1,(1.48+.91*this.motion)*dt/Math.max(.00001,Math.hypot(x,y)))
      this.yaw+=x*step
      this.pitch=this.limitPitch(this.pitch+y*step)
      focusSpeed=clamp((d-this.targetRadius)*2.85,0,i.boost?104:48)
    }else if(!this.free){
      this.yaw+=i.turn*dt*1.7
      this.pitch=this.limitPitch(this.pitch+i.pitch*dt*1.38)
    }
    this.aim()
    const boost=i.boost&&(i.focus||Math.abs(i.forward)+Math.abs(i.lift)+Math.abs(i.strafe)>.01)
    if(boost&&this.boost<.2&&this.now-this.lastRush>1.2){
      this.lastRush=this.now;this.cue('rush');this.kick=.22
    }
    this.boost+=((boost?1:0)-this.boost)*ease(6,dt)
    const maxSpeed=34+this.boost*79
    if(i.focus&&target){
      // Follow provides a radial thruster, leaving the player free to
      // orbit, climb and dodge while keeping an attacker in their sights.
      const radial=i.forward<0?i.forward*maxSpeed:focusSpeed*smooth(.01,.77,direction.dot(this.forward))
      targetVelocity.copy(direction).multiplyScalar(radial)
        .addScaledVector(this.right,i.strafe*maxSpeed).addScaledVector(this.up,i.lift*maxSpeed)
      this.nav.steer(this,targetVelocity,target)
      targetVelocity.clampLength(0,Math.max(maxSpeed,focusSpeed))
    }
    else{
      this.nav.clear()
      targetVelocity.copy(this.spatial?.front??this.forward).multiplyScalar(i.forward).addScaledVector(this.spatial?.right??this.right,i.strafe)
      targetVelocity.y+=i.lift
      targetVelocity.clampLength(0,1).multiplyScalar(maxSpeed)
    }
    if(this.drifting){
      this.reserve=0
      freeImpulse(this,this.vel,i.strafe,i.lift,i.forward,this.boost,dt)
    }else if(i.focus||this.spatial){
      this.reserve=0
      const thrust=targetVelocity.lengthSq()>1
      const k=thrust?(targetVelocity.dot(this.vel)<0?10:6.1):7.8
      this.vel.lerp(targetVelocity,ease(k,dt))
    }else{
      // Vent the remaining boost through the braking jets on release.
      // Passive drift, impacts and ordinary cruise keep their stopping range.
      this.reserve=boost?smooth(44,104,this.speed):this.reserve*Math.exp(-dt*5.4)
      change.copy(this.vel)
      manualDrive(this.vel,targetVelocity,maxSpeed,this.reserve,dt)
      if(this.motion>0){
        // Let the hands trail the thrust. Look input and the sight are direct.
        change.subVectors(this.vel,change)
        this.turnX=clamp(this.turnX-change.dot(this.right)*.011,-1,1)
        this.turnY=clamp(this.turnY-change.dot(this.up)*.009-change.dot(this.forward)*.006,-1,1)
      }
    }
    if(!this.beyond&&!this.away){
      const delta=temp.subVectors(HOLE,this.pos),radius=delta.length()
      const pull=1-smooth(HORIZON,HORIZON*2.24,radius)
      this.vel.addScaledVector(delta,dt*pull*87/Math.max(.01,radius))
    }
    this.prev.copy(this.pos)
    this.pos.addScaledVector(this.vel,dt)
    // A free impulse layered over steering, with a soft catch before stasis.
    this.pos.y-=4.61*dt*this.fall
    this.pos.z-=1.7*dt*this.fall
    this.speed=this.vel.length()
    this.surge+=(clamp(this.speed/102)-this.surge)*ease(4.2,dt)
    this.strafe+=(this.right.dot(this.vel)/Math.max(this.speed,34)-this.strafe)*ease(6.7,dt)
    this.bank+=(-this.strafe*.079+this.turnX*.035-this.bank)*ease(6,dt)
    this.turnX*=Math.exp(-dt*7)
    this.turnY*=Math.exp(-dt*7)
    if(this.away)return
    if(!this.beyond){
      for(const h of caps){
        const along=clamp(temp.subVectors(this.pos,h.a).dot(h.axis),0,h.len)
        temp.copy(h.a).addScaledVector(h.axis,along)
        const taper=smooth(0,.65,along/h.len)
        this.solid(temp,h.radius*(.56+.49*taper)+.75)
      }
      this.field?.slide(this)
      // Layered fins and the central taper can leave a narrow gap which is
      // inside the pressure hull. Give the sealed spine the last word.
      if(this.field){
        for(const h of caps){
          const along=clamp(temp.subVectors(this.pos,h.a).dot(h.axis),0,h.len)
          temp.copy(h.a).addScaledVector(h.axis,along)
          const taper=smooth(0,.65,along/h.len)
          const radius=h.radius*(.56+.49*taper)+.75
          if(this.pos.distanceToSquared(temp)<(radius-.15)**2){
            // The viewer was buried when a formation materialized. Seek
            // the closest exterior deck in the radial half-plane.
            const radial=direction.subVectors(this.pos,temp).normalize()
            if(radial.lengthSq()<.5||Math.abs(h.axis.dot(radial))>.8){this.solid(temp,radius);break}
            let nearest=4*h.radius
            const exit=targetVelocity
            for(const angle of [0,.48,-.48,.94,-.94,1.42,-1.42]){
              const test=radial.clone().applyAxisAngle(h.axis,angle)
              const start=temp.clone().addScaledVector(test,h.radius*3)
              const hit=this.field.shoot(start,test.clone().negate(),this.age,h.radius*3)
              const dist=Math.max(radius,hit?h.radius*3-hit.d+.78:radius)
              const point=start.copy(temp).addScaledVector(test,dist)
              const cost=point.distanceTo(this.pos)
              if(cost<nearest){nearest=cost;exit.copy(point)}
            }
            if(nearest<h.radius*4)this.pos.copy(exit)
            break
          }
        }
      }
      this.solid(HOLE,HORIZON+(this.stage<7?6:-3))
      this.bound(0,-738,886)
      this.bound(1,-420,414)
      this.bound(2,-1241,438)
    }else{
      this.bound(0,-290,290);this.bound(1,-17.75,220);this.bound(2,-370,190)
    }
  }
  private bound(k:number,low:number,high:number){
    const c=this.pos.getComponent(k)
    if(c<low||c>high){
      this.pos.setComponent(k,clamp(c,low,high))
      this.vel.setComponent(k,0)
      this.note('Outer boundary  ·  Turn back',1.1)
    }
  }
  solid(center:Vector3,radius:number){
    const delta=temp2.subVectors(this.pos,center)
    const d=delta.length()
    if(d>=radius)return false
    if(d<.0001)delta.copy(this.forward).negate()
    else delta.divideScalar(d)
    this.pos.copy(center).addScaledVector(delta,radius)
    const s=this.vel.dot(delta)
    if(s<0)this.vel.addScaledVector(delta,-s*1.12)
    if(s< -8&&this.now>this.lastCollision+.5){
      this.lastCollision=this.now
      this.kick=Math.min(-s*.011,.76)
      this.cue('impact',this.pos,undefined,-s)
    }
    return true
  }
  advance(seconds:number){
    if(this.status===PAUSED||seconds<=0)return
    if(this.status===IDLE){
      this.now+=seconds
      this.world+=seconds*.36
      this.idleStep(seconds*.36)
      return
    }
    const n=Math.max(1,Math.ceil(seconds*100)),dt=seconds/n
    for(let j=0;j<n;j++){
      this.now+=dt
      this.elapsed+=dt
      this.kick*=Math.exp(-dt*6.4)
      this.shade(dt)
      if(this.pendingShot)this.reaction()
      const w=this.clock(dt)
      this.world+=w
      this.move(dt)
      this.onStep(dt,w)
      if(this.reflection)this.trackReflection()
      if(this.now>this.bannerUntil)this.banner=''
    }
  }
  private shade(dt:number){
    const i=this.input
    // The left forearm is shared by the instrument and the tractor field.
    // Combat always wins. The right hand stays free even during the lift.
    const read=(i.inspect||this.wristPrompt)&&!this.spatial&&!i.fire&&this.wristFree&&!i.absorb&&!i.boost
    this.raiseWrist=clamp(this.raiseWrist+dt*(read?2.21:-4.18))
    this.flash*=Math.exp(-dt*4.75)
    this.hurt*=Math.exp(-dt*3.4)
    this.power*=Math.exp(-dt*2.05)
    this.fire*=Math.exp(-dt*13)
    this.pulse*=Math.exp(-dt*5)
  }
}
