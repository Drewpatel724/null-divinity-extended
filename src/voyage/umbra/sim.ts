import type {Vector3} from 'three'
import type {Game} from '../../game'
import {angleDiff,clamp,ease,smooth,tau,V} from '../../math'
import type {Mission} from '../types'
import {meetRelays,ProbeFrame} from './structure'
import {lanceRange,muzzle,Repeater} from './repeater'
import {BEGIN,CAUSTIC,FAR,FAR_RATE,first,frequency,imagePeriod,launchAngle,LIGHT,LightHistory,LIMIT,RELAYS,
  metric,orbit,ORBIT,plunge,ReturnRay,sample,secondary,SKIM,tangent} from './gravity'

const OFF=Infinity,reach=58,missing=2.34,sweep=1.86
const radial=V(),along=V(),offset=V(),target=V(),motion=V()
const RED=V(2.6,.21,.034),GOLD=V(2.45,1.12,.31),BLUE=V(.09,1.47,3.45)
const titles=[
  'Take the far clock','Catch the diving skiff','Stretch the transmission',
  'Ride the blue current','Catch the earlier light','Follow the returning signal',
  'Bring the clocks together','The last transmission'
]

export class PhotonSea implements Mission{
  readonly id='umbra' as const
  readonly title='The Photon Sea'
  complete=false
  phase=0
  objective=FAR.clone()
  targetRadius=28
  task=titles[0]
  hint=''
  progress:number|null=null
  far=0
  near=0
  nearRate=first.proper
  angle=launchAngle
  skiff=orbit(V(),launchAngle,ORBIT,132)
  frame=new ProbeFrame()
  readonly chime=new Repeater()
  anchor=V()
  dive=0
  wind=0
  wound=false
  attached=false
  collected=OFF
  released=OFF
  fired=OFF
  received=OFF
  focused=OFF
  heard=OFF
  frequency=1
  coverage=0
  orbitAngle=0
  drag=0
  image=V()
  imageDirection=V()
  echo=sample()
  packet=V()
  ray=new ReturnRay()
  destination=-1
  returnTo=V()
  signal=0
  sync=0
  lock=0
  private history=new LightHistory()
  private lastShot=-100
  private lastRise=-100
  private strain=0
  private savedWorld=0
  private castWorld=0

  get offset(){return Math.min(missing,this.strain)}
  get reference(){return this.near+this.offset}
  sinceRelease(g:Game){return g.world-this.savedWorld}
  get transmission(){
    if(this.heard<OFF)return 3
    if(this.phase>=4)return 2
    if(this.attached)return 1
    if(!this.phase)return 0
    return null
  }
  start(g:Game){
    g.pos.copy(BEGIN);g.vel.set(3,-2,-12)
    g.yaw=.137;g.pitch=-.081
    this.history.put(0,this.angle,ORBIT,132,0)
    this.frame.update(this.skiff,this.angle,g.world,0,0)
    this.guide(g)
  }
  press(g:Game,key:string){
    if(this.complete)return
    if(key==='KeyE')this.take(g)
    if(key==='Mouse2')this.attach(g)
    if(key==='Mouse0')this.shoot(g)
    this.guide(g)
  }
  private take(g:Game){
    if(this.phase!==0||g.pos.distanceTo(FAR)>reach)return
    this.collected=g.now
    this.phase=1
    g.cue('drain',FAR)
    g.ignite(FAR,GOLD,3.6)
    g.kick=.25;g.power=1
  }
  private attach(g:Game){
    if(this.phase!==1||g.pos.distanceTo(this.skiff)>reach)return
    this.phase=2
    this.attached=true
    g.gripping=true
    g.cue('grip',this.skiff)
    g.ignite(this.skiff,RED,2.7)
    g.kick=.27;g.power=.88
  }
  private letGo(g:Game){
    this.attached=false;g.gripping=false
    if(!this.wound){
      this.phase=1
      return
    }
    this.phase=3
    this.released=g.now
    this.savedWorld=g.world
    g.vel.addScaledVector(tangent(along,this.angle),54)
    g.cue('throw',this.skiff)
    g.cue('rush',this.skiff)
    g.ignite(this.skiff,RED,5)
    g.kick=.49;g.power=1
  }
  private clocks(g:Game,dt:number,w:number){
    this.far+=w*FAR_RATE
    if(this.phase<3){
      if(this.attached)this.dive=clamp(this.dive+w,0,18)
      const s=plunge(this.dive)
      this.nearRate=s.proper
      this.near+=s.proper*w
      this.angle+=s.omega*w
      this.history.put(g.world,this.angle,s.r,s.y,this.near)
      motion.copy(this.skiff)
      orbit(this.skiff,this.angle,s.r,s.y)
      motion.subVectors(this.skiff,motion)
      if(!this.attached)return
      // The tether transports its passenger with the ship, separately
      // from the pilot's own thrusters. Radial manoeuvres stretch the line.
      this.anchor.copy(this.skiff).addScaledVector(tangent(along,this.angle),-37)
      this.anchor.y+=6.7
      this.anchor.x+=Math.sin(this.angle)*10
      this.anchor.z+=Math.cos(this.angle)*10
      g.pos.add(motion)
      offset.subVectors(this.anchor,g.pos)
      g.vel.addScaledVector(offset,15.2*dt)
      if(g.pos.distanceTo(this.skiff)>69)g.pos.lerp(this.anchor,ease(4,dt))
      g.grip=1
      this.strain=Math.max(0,this.strain+(FAR_RATE-s.proper)*w)
      this.wind=clamp(this.strain/missing)
      if(this.wind<1)this.wound=false
      if(this.wind===1&&!this.wound){
        this.wound=true
        g.cue('ward',this.skiff)
        g.ignite(this.skiff,RED,4.2);g.kick=.21
      }
      if(!g.input.grab)this.letGo(g)
    }else{
      // Continue replaying the actual old orbit. If the observer takes
      // another lap, a more delayed image remains on the photon ring.
      const since=g.world-this.savedWorld
      const winding=Math.max(1,1+Math.floor(since/imagePeriod))
      this.history.read(g.world-imagePeriod*winding,this.echo)
      secondary(this.image,g.pos,this.echo)
      this.imageDirection.subVectors(this.image,g.pos).normalize()
      this.near+=w*this.nearRate*(1-smooth(0,6.5,since))
    }
  }
  private current(g:Game,dt:number,w:number){
    const angle=this.orbitAngle=Math.atan2(g.pos.x,g.pos.z)
    const radius=Math.hypot(g.pos.x,g.pos.z)
    tangent(along,angle)
    const k=metric(g.pos.length())
    const speed=this.drag=radius*k.spin
    if(!this.attached){
      // The spin acts on space itself. A pilot at rest drifts prograde.
      // Permit steering during stasis, reverse the drift with local time.
      g.pos.addScaledVector(along,speed*w)
      const fall=7.5*(LIMIT/Math.max(LIMIT,radius))**2
      g.vel.addScaledVector(radial.set(Math.sin(angle),0,Math.cos(angle)),-fall*w)
      g.vel.y-=clamp(g.pos.y/97,-1,1)*fall*.26*w
    }
    const beta=g.vel.dot(along)/LIGHT
    this.frequency=frequency(this.nearRate,k.lapse,beta)
    if(this.phase===3&&w>0){
      const dAngle=angleDiff(Math.atan2(g.prev.x,g.prev.z),Math.atan2(g.pos.x,g.pos.z))
      // The received blue interval is an integral along the stream. Mere
      // waiting, radial boosts and retrograde laps cannot recover it.
      const skim=(1-smooth(103,261,Math.abs(g.pos.y)))*(1-smooth(140,349,Math.abs(radius-SKIM)))
      const band=smooth(1.025,1.24,this.frequency)*smooth(.025,.13,beta)*skim
      this.coverage=clamp(this.coverage+Math.max(0,dAngle)*band/sweep)
      if(this.coverage>=1){
        this.phase=4
        this.focused=g.now
        g.cue('heal',this.image);g.kick=.22;g.power=.93
      }
    }
    if(this.phase===4)this.aim(g)
    if(this.phase!==2)g.grip*=Math.exp(-9*dt)
  }
  private aim(g:Game){
    const dot=g.forward.dot(this.imageDirection)
    this.lock=smooth(g.aimAssist?.88:.93,g.aimAssist?.954:.983,dot)
  }
  private shoot(g:Game){
    if(g.now-this.lastShot<.29||this.phase>4)return
    if(this.phase===4)this.aim(g)
    this.lastShot=g.now;g.kick=.17;g.fire=1;g.power=.66
    const hit=this.phase===4&&this.lock>.74
    if(hit){
      this.phase=5
      this.fired=g.now
      this.castWorld=g.world
      this.packet.copy(this.image)
      const n=RELAYS.length
      this.destination=(Math.round(n*(this.orbitAngle+1.21)/tau)+n)%n
      this.returnTo.copy(RELAYS[this.destination])
      const bend=orbit(target,this.orbitAngle+.62,Math.max(1000,Math.hypot(g.pos.x,g.pos.z)),281)
      this.ray.cast(this.image,bend,this.returnTo)
      g.ignite(this.image,BLUE,5.25)
      g.cue('ward',this.image)
      g.kick=.37
    }
    const to=hit?this.image:this.chime.hit(g,this)??target.copy(g.pos).addScaledVector(g.forward,lanceRange)
    g.emitLance(muzzle(offset,g),to)
  }
  private answer(g:Game,dt:number){
    if(this.phase<5)return
    const distance=this.phase===7?this.ray.distance:(g.world-this.castWorld)*LIGHT
    this.signal=clamp(distance/this.ray.distance)
    this.ray.at(this.packet,distance)
    if(this.signal<1&&this.phase<7){
      this.received=OFF
      this.phase=5
      this.sync=0
    }else if(this.received===OFF){
      this.received=g.now
      g.cue('ward',this.returnTo)
    }
    if(this.phase===5&&this.signal===1&&g.pos.distanceTo(this.returnTo)<reach){
      this.phase=6;g.ignite(this.returnTo,BLUE,3.2)
    }
    if(this.phase===6){
      const open=!g.input.fire&&!g.input.grab&&!g.input.absorb
      const inFocus=g.pos.distanceTo(this.returnTo)<reach*1.17
      this.sync=clamp(this.sync+dt*(open&&inFocus?.71:-.54))
      g.grip=open?0:Math.max(g.grip,.78)
      if(this.sync>=1){
        this.heard=g.now
        this.phase=7
        g.cue('heal',this.returnTo);g.ignite(this.returnTo,GOLD,6.4)
        g.flash=.37;g.kick=.46;g.power=1
      }
    }
    if(this.phase===7&&g.now-this.heard>2.86)this.complete=true
  }
  private bounds(g:Game){
    const radius=Math.hypot(g.pos.x,g.pos.z)
    if(radius<LIMIT||radius>3040){
      const extent=clamp(radius,LIMIT,3040)
      if(radius<.01)radial.set(0,0,1)
      else radial.set(g.pos.x/radius,0,g.pos.z/radius)
      g.pos.x=radial.x*extent;g.pos.z=radial.z*extent
      const v=g.vel.dot(radial)
      if(v*(radius<LIMIT?-1:1)>0)g.vel.addScaledVector(radial,-1.12*v)
      if(g.now-this.lastRise>2.6&&radius<LIMIT&&v<-8){
        g.cue('graze',g.pos);g.kick=.23;this.lastRise=g.now
      }
    }
    if(g.pos.y<-449||g.pos.y>736){
      g.pos.y=clamp(g.pos.y,-449,736)
      if(g.pos.y*g.vel.y>0)g.vel.y=0
    }
    meetRelays(g)
    this.frame.collide(g)
  }
  private approach(g:Game,goal:Vector3,stop:number){
    this.objective.copy(goal)
    this.targetRadius=stop
    const delta=angleDiff(this.orbitAngle,Math.atan2(goal.x,goal.z))
    // An approach against the spin must take the outer lane. Near the
    // inner limit, accelerated frame drag can outrun ordinary thrusters.
    if(delta>1.29||delta<(g.mode===2?-.74:-1.04)){
      const back=delta<0&&(g.mode!==2||delta> -1.46)
      orbit(this.objective,this.orbitAngle+(back?-.66:.78),back?1430:1170,162)
      this.targetRadius=5
    }
  }
  private guide(g:Game){
    this.task=titles[this.phase]
    this.progress=null
    let hint=''
    switch(this.phase){
      case 0:
        this.approach(g,FAR,33)
        hint=g.pos.distanceTo(FAR)<reach?'[E] Take the far clock':g.pos.distanceTo(FAR)>260?'[G] Approach · [Boost] Boost':'[G] Approach the relay'
        break
      case 1:
        this.approach(g,this.skiff,32)
        hint=g.pos.distanceTo(this.skiff)<reach?'Hold [Grip] on the near clock':g.pos.distanceTo(this.skiff)>230?'[G] Follow red · [Boost] Boost':'[G] Follow its red light'
        break
      case 2:
        this.objective.copy(this.skiff);this.targetRadius=37
        this.progress=this.wind
        hint=this.wound?'Release [Grip] into the current':g.mode===1?'[F] Let the clocks run':'Hold [Grip] · '+(missing*this.wind).toFixed(1)+' s'+(g.mode===0?' · [T] Speed up':'')
        break
      case 3:
        orbit(this.objective,this.orbitAngle+.455,SKIM,54)
        this.targetRadius=5
        this.progress=this.coverage
        hint=g.mode===1?'[F] Let the light move':this.frequency<1.1?'[G] Fly with the spin to shift blue':'[G] Skim the blue stream'
        break
      case 4:
        this.objective.copy(this.image);this.targetRadius=CAUSTIC
        hint=this.lock>.74?'[Fire] Pulse the second image':'[G] Face the second image'
        break
      case 5:
        this.approach(g,this.returnTo,33)
        this.progress=this.signal<1?this.signal:null
        hint=g.mode===1?'[F] Release the light':g.pos.distanceTo(this.returnTo)>380?'[G] Meet the light · [Boost] Boost':'[G] Meet the light at the relay'
        break
      default:
        this.approach(g,this.returnTo,32)
        if(this.phase===6){
          this.progress=this.sync
          hint=g.pos.distanceTo(this.returnTo)>=reach*1.17?'[G] Return to the clocks':'Open both hands'
        }
    }
    this.hint=hint
  }
  step(g:Game,dt:number,w:number){
    if(this.complete)return
    if(g.input.absorb)this.take(g)
    if(g.input.grab)this.attach(g)
    this.clocks(g,dt,w)
    this.current(g,dt,w)
    this.frame.update(this.skiff,this.angle,g.world,this.wind,this.phase<3?0:Math.max(0,this.sinceRelease(g)))
    this.chime.update(g,this,dt,w)
    if(g.input.fire)this.shoot(g)
    this.answer(g,dt)
    this.bounds(g)
    this.guide(g)
  }
}
export function createMission(){return new PhotonSea()}
