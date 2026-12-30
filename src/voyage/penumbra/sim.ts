import type {Vector3} from 'three'
import type {Game} from '../../game'
import {V,Y,angleDiff,clamp,ease,smooth,type Age} from '../../math'
import type {Mission} from '../types'
import {Penrose,MASS,SPIN,LIGHT,second,receiverRadius,pairedGain} from './orbit'
import {station,front,right,up,rail,home,start,injector,barrel,receiverContact,driverContact,boatContact,
  bounds,railContact,ReturnRoute} from './course'
import {clockRate,coast,releaseVelocity,suspended} from './coast'
import {Sextant} from './sextant'
import {Tracers} from './tracers'
import {Sounding} from './sounding'
import {Cuff} from './cuff'
import {LastOrbit} from './circuit'
import {railRibs} from './driver-course'
export {forkPoint} from './course'
export {MASS,SPIN,LIGHT,station,front,right,up,rail,home,start,injector,barrel}

const gold=V(2.24,.89,.17),blue=V(.18,.85,2.8),red=V(2.52,.17,.043)
const dir=V(),offset=V(),tangent=V(),previous=V(),anchor=V(),ray=V()
const sight=(g:Game,p:Vector3)=>dir.subVectors(p,g.pos).normalize().dot(g.spatial?.front??g.forward)
const close=(g:Game,p:Vector3,r:number)=>g.pos.distanceToSquared(p)<r*r&&sight(g,p)>(g.aimAssist?.79:.89)
const owner='alcyone'
const receiverRate=Math.sqrt(1-2/receiverRadius)
const pulse=(t:number)=>smooth(0,.16,t)*(1-smooth(.16,1.4,t))

export class Penumbra implements Mission{
  readonly id='penumbra'
  readonly title='Penumbra'
  readonly objective=station.clone()
  readonly last=new LastOrbit()
  readonly sounding=new Sounding()
  readonly cuff=new Cuff()
  readonly flight=new Penrose()
  readonly approach=this.flight.approach
  readonly escape=this.flight.escape
  readonly capture=this.flight.capture
  readonly signal=this.flight.signal
  readonly replyRay=this.flight.replyRay
  readonly traces=new Tracers()
  readonly sextant=new Sextant()
  readonly aperture=V()
  private clearSights(g:Game){
    // Keep rescue, docking and exposure inputs exclusively for their own
    // interactions. Opening the instrument never resets mission progress.
    return (this.phase===0&&g.pos.distanceToSquared(station)>378**2||
      this.complete&&(!this.last.active||this.last.quiet))
      &&!g.loan.owner
  }
  private muzzle(g:Game){
    return g.spatial?this.aperture.copy(g.pos).add(g.spatial.fire):
      this.aperture.copy(g.pos).addScaledVector(g.forward,1.57).addScaledVector(g.up,-.42).addScaledVector(g.right,.64)
  }
  readonly seed=injector.clone()
  readonly dark=V()
  readonly light=V()
  readonly echo=V()
  readonly secondEcho=V()
  readonly boat=station.clone().addScaledVector(front,-22)
  readonly nose=front.clone()
  // φ in turns, r in units of M. These describe emission events, so
  // neither the source azimuth nor its radius follows the moving boat.
  readonly firstEvent=V()
  readonly laterEvent=V()
  private readonly detour=new ReturnRoute()
  phase=0
  since=0
  complete=false
  task=''
  hint=''
  progress:number|null=null
  targetRadius=70
  requiredAge:Age|null=null
  hideBearing=false
  watchTime:number|null=null
  private coasting=false
  private elapsedProper=0
  private coastRate=1
  lensDrive=0
  private lensGoal=0
  readonly lensVelocity=V()
  private matchingVelocity=false
  private observed=0
  get lastOrbit(){return this.last.active&&!this.last.done}
  get silence(){return !this.sextant.active&&(this.last.active?this.last.quiet:this.complete&&this.observed>12)}
  get frequency(){
    if(this.coasting&&!this.riding&&!this.last.lending)return this.coastRate
    if(this.last.active)return this.last.rate
    if(this.phase<2||this.phase>4)return null
    if(this.divided&&this.after>=this.escape.duration)return receiverRate
    const arc=this.divided?this.escape:this.approach
    const {E,L,m}=arc.body
    return clockRate(arc.sample(this.divided?this.after:this.plunge).r,E,L,m)
  }
  get probe(){
    if(this.coasting||this.phase!==0&&!(this.complete&&(!this.last.active||this.last.quiet)))return
    if(this.sextant.observed)return this.sextant.pair?.head
  }
  get pilotClock(){
    if(this.coasting&&!this.riding&&!this.last.lending)return this.elapsedProper
    return this.last.active?this.last.wrist:this.watchTime
  }
  iris=0
  sail=0
  charge=0
  reply=0
  lift=0
  plunge=0
  after=0
  ready=false
  fault=false
  spilled=false
  arrival=Infinity
  heard=Infinity
  heardAgain=Infinity
  leg=0
  private splitAt=Infinity
  private launch=0
  private launchAt=Infinity
  private lastShot=-100
  private pressed=false
  private lastGain=-1
  private lastHint=-100
  private opened=0
  private playback=Infinity
  private ignited=false
  private wound=Infinity
  get gain(){return this.flight.gain}
  get beat(){return this.divided?this.flight.beat:Infinity}
  get paired(){return this.beat<Infinity}
  get recorded(){return this.playback<Infinity&&this.playback>this.signal.duration}
  private get interval(){return this.beat+this.replyRay.duration-this.signal.duration}
  private get readout(){return this.after-(this.recorded?this.playback:this.signal.duration)}
  get call(){return this.divided&&this.signal.duration?pulse(this.readout):0}
  get answer(){return this.paired?pulse(this.readout-this.interval):0}
  get response(){return smooth(0,.32,this.reply)*(1-smooth(.65,1,this.reply))}
  get distinct(){return this.last.active||this.phase>=2&&this.phase<6||this.coasting}
  get riding(){return this.phase===2||this.phase===3}
  get divided(){return this.splitAt<Infinity}

  start(g:Game){
    g.pos.copy(start);g.vel.set(-6,-13,-22)
    this.lensVelocity.copy(g.vel)
    g.yaw=-.106;g.pitch=-.435
    this.since=g.now
    g.loan.register(owner)
    this.guide(g)
  }
  private enter(g:Game,phase:number){
    this.phase=phase;this.since=g.now;this.leg=0
    this.progress=null
  }
  press(g:Game,key:string){
    if(key==='KeyE'){
      if(this.complete)this.last.press(g)
      else if(this.phase===0&&this.clearSights(g)&&!g.input.focus)this.sounding.strike(g)
      else this.touch(g)
    }
    if(key==='Mouse2')this.grip(g)
    if(key==='Mouse0'){this.pressed=true;this.fire(g)}
    this.guide(g)
  }
  private warn(g:Game,text:string){
    if(g.now-this.lastHint<1.4)return
    this.lastHint=g.now;g.note(text,1.38)
  }
  private docked(g:Game){
    return close(g,station,105)&&offset.subVectors(g.pos,station).dot(front)>16
  }
  private touch(g:Game){
    if(this.phase===0&&this.docked(g)){
      if(g.age!==0){this.warn(g,'The iris is intact in the Past');return}
      if(!g.loan.lend(g,owner,station))this.warn(g,'Freeze the receiver first')
    }else if(this.phase===5&&this.opened>=1&&this.docked(g)){
      this.enter(g,6)
      this.launchAt=g.now
      g.cue('watch',this.boat,undefined,4)
      g.ignite(this.boat,gold,2.6);g.power=.54
    }
  }
  private grip(g:Game){
    if(this.phase!==1||this.leg!==2||!close(g,injector,114))return
    if(g.age!==1){this.warn(g,'The seed is in the Present');return}
    if(g.input.rewind)return
    this.enter(g,2)
    this.watchTime=0
    g.gripping=true;g.grip=1;g.lastGrip=g.now
    g.cue('grip',injector);g.cue('spool',injector)
    g.ignite(injector,blue,3.8);g.kick=.24
  }
  private fire(g:Game){
    if(g.now-this.lastShot<.24)return
    this.lastShot=g.now
    const aimed=this.phase===2&&!this.fault&&close(g,this.seed,142)
    const muzzle=this.muzzle(g)
    if(!aimed&&this.clearSights(g)&&this.sextant.shoot(g,this.traces,muzzle))return
    const sight=g.spatial?.front??g.forward
    const target=aimed?this.seed:ray.copy(g.pos).addScaledVector(sight,1000)
    if(!aimed&&!g.input.rewind){
      // The very short induction flash belongs to the hand. The trace
      // continues from the actual aperture, along its own geodesic.
      this.traces.send(g,muzzle,dir.subVectors(target,muzzle).normalize())
      target.copy(muzzle).addScaledVector(dir,28.5)
    }
    g.emitLance(muzzle,target,aimed)
    g.kick=.16;g.fire=1;g.lastLance=g.now
    if(!aimed||g.input.rewind)return
    if(this.plunge<this.flight.closest-4.1*second){
      this.warn(g,'Outside the firing arc')
      g.cue('blocked',this.seed);g.ignite(this.seed,red,1.7)
      return
    }
    this.splitAt=this.plunge
    this.ready=false
    this.dark.copy(this.seed);this.light.copy(this.seed);this.echo.copy(this.seed)
    if(!this.flight.predict(this.plunge,true)){
      this.fail(g)
      return
    }
    const origin=this.escape.sample(0)
    this.firstEvent.set(origin.phi/(2*Math.PI),origin.r,0)
    if(this.paired){
      const follow=this.escape.sample(this.beat)
      this.laterEvent.set(follow.phi/(2*Math.PI),follow.r,this.beat/second)
    }else this.laterEvent.set(0,1.77,-1)
    this.enter(g,3)
    g.ignite(this.seed,gold,6.4)
    g.cue('burst',this.seed,undefined,1.83);g.cue('throw',this.seed)
    g.kick=.42;g.flash=.19;g.power=.89
    g.note('Spin extracted  ·  +'+(100*this.gain).toFixed(2)+'%',2.63)
  }
  private fail(g:Game){
    this.fault=true
    g.cue('break',this.seed,undefined,.73);g.ignite(this.seed,red,3.7)
    g.hurt=.19;g.kick=.29
  }
  private rescue(g:Game,dt:number){
    if(g.age!==0&&g.loan.has(owner))g.loan.recall()
    if(g.input.absorb&&g.stopped>0&&!g.loan.has(owner)&&g.age===0)this.touch(g)
    if(g.loan.has(owner)){
      this.iris=clamp(this.iris+g.loan.delta(owner)/2.12)
      if(this.iris>=1){
        g.loan.recall();this.enter(g,1)
        g.cue('hinge',station);g.ignite(station,gold,3)
      }
    }
    g.grip+=(Number(g.loan.has(owner))-g.grip)*ease(7,dt)
  }
  private fall(g:Game,w:number){
    if(this.fault){
      // Pin the failed event even if a player spends several minutes
      // looking at it. Reversing clears the failed fork at the split.
      this.after=clamp(this.after+w,0,1.4)
      if(this.divided){
        this.capture.at(this.after,this.dark)
        this.escape.at(this.after,this.seed)
        this.light.copy(this.seed)
      }
      if(w>=0||this.after>0)return
      this.fault=false;this.splitAt=Infinity
    }
    this.plunge=clamp(this.plunge+w,0,this.approach.duration)
    this.approach.at(this.plunge,this.seed)
    this.watchTime=this.approach.sample(this.plunge).proper*second
    if(this.plunge!==this.lastGain){
      const old=this.ready
      this.ready=this.flight.predict(this.plunge)
      this.lastGain=this.plunge
      if(!old&&this.ready&&w>0){
        g.ignite(this.seed,gold,3.1);g.cue('ward',this.seed)
      }
    }
    if(this.plunge>=this.approach.duration)this.fail(g)
  }
  private branches(g:Game,w:number){
    // If the unfurled sail misses its first pass, keep that instant
    // accessible to reverse, just like the missed seed.
    if(this.spilled&&w>=0&&this.after>=this.escape.duration)return
    this.after+=w
    if(this.after<0&&this.riding){
      const extra=this.after
      this.after=this.sail=0;this.splitAt=this.wound=Infinity
      this.lastGain=-1
      this.enter(g,2);this.fall(g,extra)
      return
    }
    this.after=Math.max(0,this.after)
    if(this.after<this.wound)this.wound=Infinity
    if(g.age===2&&this.wound===Infinity)this.wound=this.after
    this.sail=smooth(0,1.95,this.after-this.wound)
    if(this.after<this.escape.duration-3.7||this.sail===1)this.spilled=false
    if(this.after>=this.escape.duration&&this.sail<1){
      this.after=this.escape.duration
      if(!this.spilled){g.cue('blocked',station);g.hurt=.25}
      this.spilled=true
    }
    this.capture.at(this.after,this.dark)
    this.escape.at(this.after,this.light)
    this.signal.at(this.after,this.echo)
    if(this.paired)this.replyRay.at(this.after-this.beat,this.secondEcho)
    this.seed.copy(this.light)
    const power=this.after-this.escape.duration
    this.watchTime=this.escape.sample(this.after).proper*second+receiverRate*Math.max(0,power)
    if(power<0)this.arrival=Infinity
    if(power>=0&&!this.spilled&&this.arrival===Infinity){
      this.arrival=g.now
      g.cue('ward',station);g.cue('hinge',station);g.ignite(station,gold,6)
    }
    this.charge=smooth(0,1.44,power)
    this.receive(g,w)
  }
  private receive(g:Game,w:number){
    // The receiver timestamps arrivals regardless of the suit's position.
    // For a late approach keep one recording, including the measured
    // interval between the pulses. Play it as the pilot reaches the glass.
    const delay=this.after-this.signal.duration
    if(delay<0&&this.phase<6){
      this.heard=this.playback=Infinity
    }
    if(delay>=0&&this.heard===Infinity){
      this.heard=g.now
      if(g.pos.distanceTo(station)<490)this.playback=this.signal.duration
      g.cue('heal',station);g.cue('watch',station,undefined,4);g.ignite(station,blue,4.7)
    }
    const replyDelay=this.after-this.beat-this.replyRay.duration
    if(replyDelay<0&&this.phase<6)this.heardAgain=Infinity
    if(replyDelay>=0&&this.heardAgain===Infinity){
      this.heardAgain=g.now
      g.cue('watch',this.boat,undefined,4);g.ignite(this.boat,gold,4.7)
    }
    if(delay>=0&&w>0&&this.playback===Infinity&&this.leg===home.length-1&&g.pos.distanceTo(station)<158){
      this.playback=this.after
    }
    const t=this.after-this.playback
    if(this.recorded&&w>0){
      if(t>=0&&t-w< -1e-8){g.cue('watch',station,undefined,4);g.ignite(station,blue,4.7)}
      if(t>=this.interval&&t-w<this.interval){g.cue('watch',this.boat,undefined,4);g.ignite(this.boat,gold,4.7)}
    }
    this.opened=this.phase===6?1:smooth(0,1.94,t)
    if(this.phase===5&&this.opened<1){this.enter(g,4);this.leg=home.length-1}
  }
  private tether(g:Game,dt:number){
    // The electromagnetic coupling carries the suit's frame, never
    // steering the eye. Local thrusters, strafe, roll and stasis are
    // independent of the ballistic carrier. A spring limits excursions.
    const arc=this.divided?this.escape:this.approach
    const time=this.divided?this.after:this.plunge
    const angle=angleDiff(Math.atan2(previous.x,previous.z),Math.atan2(this.seed.x,this.seed.z))
    // Ramp up the coupling over the first few metres of the rail. The
    // spring can draw the pilot into formation without a step in speed.
    const coupling=smooth(0,.34,this.plunge)
    offset.subVectors(g.pos,previous).applyAxisAngle(Y,angle*coupling)
    g.pos.copy(this.seed).add(offset)
    if(coupling<1)g.pos.addScaledVector(dir.subVectors(previous,this.seed),1-coupling)
    g.vel.applyAxisAngle(Y,angle*coupling)
    arc.velocity(time,tangent)
    const speed=tangent.length()
    // A short one-sided difference estimates map-space acceleration.
    // Sample forwards at departure and back at arrival, independent of
    // the player's display refresh and current direction through time.
    const span=time<.05?.05:-.05
    const bend=arc.velocity(time+span,dir).distanceTo(tangent)/.05
    tangent.normalize()
    anchor.copy(this.seed).addScaledVector(tangent,-65)
    anchor.y+=21
    anchor.addScaledVector(dir.copy(this.seed).normalize(),20)
    offset.subVectors(anchor,g.pos)
    this.cuff.pull(dt,offset.length(),offset.dot(g.spatial?.right??g.right),bend,
      this.phase===3?this.after:-1)
    g.vel.addScaledVector(offset,dt*18)
    if(offset.lengthSq()>40**2)g.pos.addScaledVector(offset,ease(3.7,dt))
    g.grip=1;g.speed=g.pos.distanceTo(g.prev)/dt
    g.surge+=(clamp(g.speed/180)-g.surge)*ease(7,dt)
    if(this.phase===3&&this.seed.length()>=4.42*MASS){
      this.enter(g,4);g.gripping=false
      // Cut the line with the full outgoing impulse. Coasting keeps
      // that velocity, ordinary thrust lets the suit bleed it away.
      g.vel.addScaledVector(tangent,speed)
      g.cue('rush');g.cue('throw',this.seed)
      g.kick=.25;g.power=.41
    }
  }
  private sailboat(g:Game,w:number){
    if(this.phase===6){
      this.reply=clamp((g.now-this.launchAt)/1.91)
      this.launch=Math.max(0,this.launch+w)
      if(this.launch>1.9&&!this.ignited){
        this.ignited=true
        g.cue('rush',this.boat);g.ignite(this.boat,gold,3.2)
      }
      this.lift=clamp((this.launch-1.58)/(6.9-14*this.gain))
      if(this.lift===1)this.complete=true
    }
    // The launch burns to half stroke, then coasts on the tangent.
    const t=Math.min(.5,this.lift)
    const coast=clamp((this.launch-1.58)/(6.9-14*this.gain)-.5,0,18)
    this.boat.copy(station).addScaledVector(front,-22+39*this.opened+600*(t*t+coast))
      .addScaledVector(right,-735*(t*t+coast)).addScaledVector(up,860*t*t*t+645*coast)
    this.nose.copy(front).addScaledVector(right,-1.225*smooth(0,.23,t)).addScaledVector(up,2.15*t).normalize()
  }
  private fly(g:Game,dt:number,w:number){
    g.grip*=Math.exp(-7*dt)
    if(g.drifting){
      // Flight has already applied the pilot's local thrust. With the
      // dampers off, replace the linear drift by a timelike geodesic.
      if(!this.coasting){this.coasting=true;this.elapsedProper=this.watchTime??g.world-w}
      if(w!==0){
        const elapsed=coast(g.prev,g.pos,g.vel,w)
        this.elapsedProper+=elapsed
        this.coastRate=elapsed/w
      }else this.coastRate=suspended(g.prev,g.pos,g.vel,dt)
      g.speed=g.vel.length()
    }else{
      if(this.coasting){
        // Flight has begun braking in the old local frame. Replace the
        // first linear step with the tangent of the orbit at release.
        releaseVelocity(g.prev,g.vel)
        g.pos.copy(g.prev).addScaledVector(g.vel,dt)
      }
      // Assisted flight damps most frame dragging to preserve aim.
      const r=Math.max(1.15,g.pos.length()/MASS)
      const area=(r*r+SPIN*SPIN)**2-SPIN*SPIN*(r*r-2*r+SPIN*SPIN)
      const omega=2*SPIN*r/area/second
      const angle=Math.min(.025,omega*.12)*w
      if(this.coasting){
        // The tangent already contains frame dragging. Subtract the
        // residual rotation the assisted controls add on later steps.
        this.coasting=false
        g.vel.x-=angle*g.prev.z/dt
        g.vel.z+=angle*g.prev.x/dt
        g.speed=g.vel.length()
      }else g.pos.applyAxisAngle(Y,angle)
    }
  }
  private approachPoint(g:Game,target:Vector3,stop:number){
    if((target===station||this.phase===5)&&this.detour.route(g)){
      target=this.detour.point
      stop=0
    }
    this.objective.copy(target);this.targetRadius=stop
    const a=Math.atan2(g.pos.x,g.pos.z),b=Math.atan2(target.x,target.z)
    const d=angleDiff(a,b)
    if(Math.abs(d)>1.85||g.pos.length()<690&&Math.abs(d)>1.03){
      const turn=a+Math.sign(d)*.83
      this.objective.set(910*Math.sin(turn),70,910*Math.cos(turn));this.targetRadius=0
    }
  }
  private guide(g:Game){
    this.requiredAge=null;this.progress=null
    this.hideBearing=false
    const frozen=g.stopped>0
    const fly=(what:string)=>'[G] '+what+(g.distance>465?'  ·  [Boost]':'')
    const recover=(what:string,span:number)=>g.reverseSeconds<(g.input.rewind?.015:span)?
      'Release [R] to recharge':'Hold [R] to recover the '+what
    const age=(a:Age)=>{
      this.requiredAge=a
      return a===g.age?'':'['+(a+1)+'] Shift to the '+['Past','Present','Future'][a]
    }
    if(this.sextant.active){
      const held=this.sextant
      this.hideBearing=true
      this.targetRadius=40000
      this.task=held.observed?'Two paths through the light':'Find the edge of escape'
      this.hint=g.input.rewind?'Release [R]':!held.aligned?'Aim at the broken circle':
        held.observed?g.stopped?'[F] Release the pair':'[T] Follow the split':'[Fire] Send twin pulses'
      const blue=held.pair,amber=held.companion
      if(held.observed&&blue&&amber){
        this.progress=clamp(blue.time/blue.path.duration)
        if(blue.time>=blue.path.duration&&blue.path.outcome==='escaped')
          this.task='Blue reached the Far Shore'
        else if(blue.time>1.35){
          const d=blue.head.p.distanceTo(amber.head.p)
          this.task='Separation  ·  '+(d<10?d.toFixed(1):Math.round(d))+' m'
        }
      }
    }else if(this.last.active){
      const d=this.last
      this.task=d.task;this.hint=d.hint;this.progress=d.progress
      this.hideBearing=d.stop;this.targetRadius=d.targetRadius
      this.objective.copy(d.objective)
    }else if(this.phase===0){
      this.approachPoint(g,station,70)
      this.task='Wake Alcyone’s receiver'
      this.hint=!this.docked(g)?fly('Reach the iris'):age(0)||
        (g.loan.has(owner)?'Let the iris open':!frozen?'[F] Freeze the receiver':'[E] Lend time to the iris')
      if(this.iris)this.progress=this.iris
      const ping=this.sounding,quiet=!g.input.focus&&this.clearSights(g)
      if(quiet&&ping.reading){
        this.task=ping.target>0?'Sampled light  ·  '+ping.target.toFixed(2)+' s':
          ping.unresolved?'Beyond scan range':'No disk on this bearing'
        this.hint=frozen?'[F] Resume  ·  [G] Fly to rescue':'[F] Hold the wave  ·  [G] Fly to rescue'
        this.progress=clamp(ping.delay/(ping.target>0?ping.target:ping.end))
      }else if(quiet&&g.now-this.since<5.8&&!this.sextant.count){
        this.hint='[G] Fly to rescue  ·  [E] Read light'
      }else if(!this.sextant.count&&quiet&&g.now-this.since>5.8&&g.now-this.since<12.5){
        this.hint='[Grip] Sight light paths  ·  [G] Fly to rescue'
      }
    }else if(this.phase===1){
      this.approachPoint(g,rail[this.leg],this.leg===2?82:0)
      this.task=this.leg===2?'Latch onto the Penrose seed':'Enter the mass driver'
      this.hint=frozen?'[F] Resume time':this.leg<2?fly('Follow the rail'):
        !close(g,injector,114)?fly('Reach the seed'):age(1)||'[Grip] Link to the seed'
    }else if(this.phase===2){
      this.objective.copy(this.seed);this.targetRadius=82
      this.task=this.fault?(this.divided?'Insufficient energy':'Firing window missed'):
        this.ready?'Split the seed':this.seed.length()>2*MASS?'Dive into the ergosphere':'Watch for the gold flash'
      this.progress=this.fault||this.plunge<this.flight.closest-4.1*second?null:clamp(this.gain/.0663)
      this.hint=this.fault?recover('seed',1.9):g.input.rewind?'Release [R]':
        this.ready?(!close(g,this.seed,142)?'[G] Face the seed':
          this.gain>=pairedGain?'[Fire] Split  ·  Two pulses':'[Fire] Split  ·  Reach 6% for both'):
        frozen?'[F] Resume the dive':this.plunge>this.flight.closest?'Hold [R] to realign':'[G] Track the seed'
    }else if(this.phase===3){
      this.objective.copy(this.light);this.targetRadius=82
      this.task=this.sail===1?'Escape the ergosphere':'Deploy Alcyone’s sail'
      this.progress=this.sail===1?null:this.sail
      this.hint=frozen?'[F] Release the light':this.sail<1&&this.wound===Infinity?age(2):'[G] Ride the escaping fragment'
    }else if(this.phase===4){
      this.approachPoint(g,home[this.leg],this.leg===home.length-1?71:0)
      this.task=this.spilled?'The sail missed the pulse':this.wound===Infinity?'Deploy Alcyone’s sail':
        this.leg<2?'Return to Alcyone':this.recorded?'Replay Aster’s call':'Catch Aster’s delayed call'
      this.progress=this.heard===Infinity?clamp(this.after/this.signal.duration):null
      this.hint=this.spilled?recover('pulse',3.8):g.input.rewind?'Release [R]':
        this.wound===Infinity&&g.age!==2?age(2):frozen?'[F] Let the light run':
          this.leg<2?fly('Sweep over the sail'):!this.docked(g)?fly('Return to the iris'):
            this.heard===Infinity?'[T] Bring the echo closer':''
    }else{
      this.approachPoint(g,this.boat,this.phase===5?58:this.complete?40000:190)
      this.task=this.phase===5?(this.paired?'Aster called twice':'Answer Aster'):this.complete?'Alcyone is clear':'Alcyone'
      this.hint=this.phase===5?(!this.docked(g)?fly('Approach the boat'):'[E] Wave back'):
        this.complete?'[E] Send a memory':frozen?'[F] Release Alcyone':''
      this.hideBearing=this.phase===6
    }
  }
  step(g:Game,dt:number,w:number){
    if(this.phase===0)this.rescue(g,dt)
    if(this.phase===1){
      if(this.leg<2&&g.pos.distanceTo(rail[this.leg])<59){
        g.cue('flyby',rail[this.leg],undefined,.6)
        this.leg++
      }
      if(g.input.grab)this.grip(g)
    }
    previous.copy(this.seed)
    if(this.phase===2)this.fall(g,w)
    else if(this.phase>=3)this.branches(g,w)
    if(this.coasting&&(this.riding||!g.drifting))this.matchingVelocity=true
    if(this.riding){this.coasting=false;this.tether(g,dt)}
    else {this.cuff.slack(dt);this.fly(g,dt,w)}
    if(this.phase===4){
      if(this.leg<home.length-1&&g.pos.distanceTo(home[this.leg])<64)this.leg++
      if(this.leg===home.length-1&&this.opened>=1&&this.docked(g))this.enter(g,5)
    }
    if(this.phase>=4)this.sailboat(g,w)
    if(this.phase===5&&g.input.absorb)this.touch(g)
    this.sextant.step(g,dt,this.clearSights(g),this.muzzle(g))
    if(this.sextant.active){
      g.grip+=(.75-g.grip)*ease(22,dt)
    }
    if(g.input.fire&&!this.pressed)this.fire(g)
    this.pressed=g.input.fire
    this.traces.step(g,w)
    this.sextant.observe(g)
    this.sounding.step(g,this.phase===0&&this.clearSights(g))
    receiverContact(g,this.sail)
    driverContact(g)
    railContact(g,railRibs)
    boatContact(g,this.boat,this.nose)
    if(this.phase<=2)g.solid(this.seed,19)
    bounds(g)
    // A two-pole lens motor follows sharp changes in carrier speed.
    // This is simulation state, independent of frame rate, replay or XR.
    const f=ease(12.9,dt)
    this.lensGoal+=(clamp((g.speed-32)/76)-this.lensGoal)*f
    this.lensDrive+=(this.lensGoal-this.lensDrive)*f
    // A change of velocity basis must not flash the whole sky. Match
    // the new frame at the braking rate, then resume direct sampling.
    if(this.matchingVelocity){
      this.lensVelocity.lerp(g.vel,ease(7.8,dt))
      if(this.lensVelocity.distanceToSquared(g.vel)<.01)this.matchingVelocity=false
    }else this.lensVelocity.copy(g.vel)
    if(this.complete){
      this.observed+=dt
      this.last.tick(g,dt,w)
    }
    this.guide(g)
  }
}
export function createMission(){return new Penumbra()}
