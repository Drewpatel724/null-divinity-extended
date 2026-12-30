import {Quaternion} from 'three'
import type {Game} from '../../game'
import type {Mission} from '../types'
import {V,clamp,ease,smooth} from '../../math'
import {Orbit,Transfer,N,RADIUS,SUN,INITIAL,MU,LOW,HIGH,SAFE,BURN} from './kepler'
import {DROP,LENS,IONE,GROUND,SEA,DANGER,LANDING,BEACON,VIEW,pylons,aperture,coast,station,mirror,mirrorAxis} from './course'

const a=V(),old=V(),oldAxis=V(),hand=V(),launch=V()
const near=V(),aim=V()
type Fault='none'|'escaped'|'late'|'eccentric'|'infall'
const within=88

export class Vespers implements Mission {
  readonly id='vespers'
  readonly title='A World in a Drop'
  readonly objective=V()
  readonly orbit=new Orbit()
  readonly course=new Transfer()
  readonly frame=new Quaternion()
  readonly globe=V()
  readonly sun=V()
  readonly lead=V()
  readonly lens=V()
  readonly axis=V()
  readonly beacon=V()
  readonly shot=V()
  readonly sail=V()
  phase=0
  since=0
  changedAt=-100
  shotAt=-100
  lastMiss=-100
  shotHit=false
  complete=false
  task=''
  hint=''
  targetRadius=0
  progress:number|null=null
  open=0
  tug=0
  pulling=false
  released=-100
  fault:Fault='none'
  private fireEdge=false
  private gripEdge=false
  private warned=-100
  private keyed=-100
  private spoken=0
  private voiceAt=0
  get transmission(){return this.spoken}
  get domain(){return this.phase<2?0:this.phase<5||this.phase>=10?1:2}
  get zoom(){return this.phase>=7?this.course.zoom:1}
  get planetRadius(){return this.domain===1?GROUND:RADIUS*this.zoom}
  get solarRadius(){
    const t=this.orbit.time
    const flare=this.phase>=7?smooth(3,26,t-this.course.started):0
    return (78+47*(1-Math.exp(-.027*t))+137*flare)*this.zoom
  }
  get hostile(){return this.phase===3&&this.open>.63||this.phase===8&&this.inWindow}
  get inBand(){return this.orbit.high>=LOW&&this.orbit.high<=HIGH}
  private behind=0
  get inWindow(){return Math.abs(this.course.eta)<BURN&&this.behind>.45&&this.fault==='none'}
  start(g:Game){
    this.since=g.now
    this.voiceAt=g.now+1.18
    this.globe.copy(IONE);this.sun.copy(SUN)
    mirror(g.world,this.lens);mirrorAxis(g.world,this.axis)
    this.direct(g)
  }
  private enter(g:Game,n:number){
    this.phase=n;this.since=g.now
    if(n===2||n===5||n===10){
      this.changedAt=g.now
      g.vel.multiplyScalar(.32)
      g.prev.copy(g.pos)
      g.flash=.76;g.kick=.42;g.power=1;g.freezeCharge=1
      g.cue('rush',g.pos)
    }
  }
  private warn(g:Game,msg:string){
    if(g.now-this.warned>.83){g.note(msg,1.67);this.warned=g.now}
  }
  private touch(g:Game){
    if(g.now-this.keyed<.23)return
    this.keyed=g.now
    if(this.phase===0){
      if(g.pos.distanceTo(DROP)>174){this.warn(g,'Move closer to the drop');return}
      this.enter(g,1)
      g.cue('drain',DROP);g.ignite(DROP,SEA,4.7)
      g.power=1;g.kick=.26;g.flash=.16
    }else if(this.phase===10&&g.pos.distanceTo(this.beacon)<within){
      this.enter(g,11);this.complete=true
      g.cue('heal',this.beacon);g.cue('drain',this.beacon)
      g.ignite(this.beacon,SEA,7);g.kick=.26;g.flash=.24;g.power=1
      g.note('Ione is free',2.73)
    }
  }
  private facing(g:Game,p:typeof a){
    return aim.subVectors(p,g.pos).normalize().dot(g.forward)>(g.aimAssist?.86:.927)
  }
  private fire(g:Game){
    if(g.now-this.shotAt<.26)return
    this.shotAt=g.now;this.shotHit=false
    this.shot.copy(g.pos).addScaledVector(g.forward,265)
    const mirrorShot=this.phase===3&&g.pos.distanceTo(this.lens)<304&&this.facing(g,this.lens)
    const thrust=this.phase===8&&this.fault==='none'&&(this.facing(g,this.globe)||this.facing(g,this.sail))
    if(mirrorShot){
      this.shot.copy(this.lens)
      if(this.open>.63){
        this.shotHit=true
        this.enter(g,4)
        g.cue('break',this.lens,undefined,1.62)
        g.note('Sail deployed',1.83)
      }else{
        this.lastMiss=g.now
        this.warn(g,'The shutters stopped the pulse')
      }
    }else if(thrust){
      this.shot.copy(this.sail)
      if(this.inWindow)this.kick(g)
      else this.warn(g,this.course.eta<=-BURN?'Rewind to the high point':'Wait for the turning point')
    }
    g.lastLance=g.now;g.fire=1;g.kick=this.shotHit?.31:.087
    launch.copy(g.pos).addScaledVector(g.forward,1.73).addScaledVector(g.right,.58).addScaledVector(g.up,-.41)
    g.emitLance(launch,this.shot,this.shotHit)
    if(mirrorShot||thrust){
      g.cue(this.shotHit?'hit':'blocked',this.shot)
      g.ignite(this.shot,this.shotHit?SEA:DANGER,this.shotHit?6:2.2)
      if(this.shotHit){g.flash=.27;g.power=1}
    }
  }
  press(g:Game,key:string){
    if(this.complete)return
    if(key==='KeyE')this.touch(g)
    if(key==='Mouse0')this.fire(g)
  }
  private surface(g:Game){
    g.solid(this.globe,GROUND+27)
    if(g.pos.distanceToSquared(this.globe)>(GROUND+192)**2)return
    for(const {at,r} of pylons)g.solid(a.copy(at).applyQuaternion(this.frame),r)
  }
  private sky(g:Game){
    mirror(g.world,this.lens);mirrorAxis(g.world,this.axis)
    this.open=this.phase<4?aperture(g.world):1
    this.surface(g)
    const d=g.pos.distanceTo(this.lens)
    if(this.phase===2&&d<302)this.enter(g,3)
    if(this.phase===3&&d>361)this.enter(g,2)
    if(this.phase<4)g.solid(this.lens,118)
    else if(d<49){
      this.enterOrbit(g)
    }
  }
  private enterOrbit(g:Game){
    g.pos.setScalar(0)
    this.enter(g,5)
    this.sun.copy(SUN)
    this.globe.addVectors(SUN,this.orbit.p)
    this.reflector()
    this.station()
  }
  private reflector(){
    this.sail.copy(N).multiplyScalar(.89).addScaledVector(this.orbit.tangent,-.34).normalize()
      .multiplyScalar(this.planetRadius*1.31).add(this.globe)
  }
  private station(){
    this.lead.copy(this.globe).addScaledVector(this.orbit.tangent,104).addScaledVector(N,145)
  }
  private pull(g:Game){
    const o=this.orbit
    const d=g.pos.distanceTo(this.lead)
    if(this.phase===5&&d<26)this.enter(g,6)
    if(this.phase===6&&d>64)this.enter(g,5)
    const canPull=this.phase===6&&g.mode>=0&&this.fault==='none'
    this.pulling=canPull&&g.input.grab
    if(this.pulling&&!this.gripEdge){
      g.cue('grip',this.globe);g.power=.79;g.kick=.14
    }
    // Reversing past an over-pull may leave Grip already up when time
    // resumes. Commit the restored trajectory on that frame too.
    if(canPull&&!g.input.grab){
      if(this.inBand){
        this.course.capture(o)
        this.released=g.now
        this.enter(g,7)
        g.cue('throw',this.globe,this.course.goal,1)
        g.note('Transfer orbit  ·  Race to the far side',2.41)
        g.power=1;g.flash=.14;g.freezeCharge=1
      }else if(o.high>HIGH)this.fail(g,'escaped')
      else if(this.gripEdge)this.warn(g,'Short of the belt  ·  Pull again')
    }
    this.gripEdge=this.pulling
  }
  private fail(g:Game,fault:Fault){
    if(this.fault!=='none')return
    this.fault=fault;this.pulling=false;this.gripEdge=false
    g.cue('blocked',this.globe);g.ignite(this.globe,DANGER,4)
    g.hurt=.41;g.kick=.32
    const text=fault==='escaped'?'Too much pull':fault==='late'?'Ione passed the high point':
      fault==='infall'?'Too close to the sun':'The orbit still crosses the flare'
    g.note(text+'  ·  Reverse time',2)
  }
  // The mirror redirects a pulse along its local direction of travel.
  // Pushing from ahead wastes the pulse. At high point a prograde impulse
  // changes the opposite end of the orbit almost without moving this end.
  private kick(g:Game){
    const o=this.orbit
    const behind=near.subVectors(this.globe,g.pos).normalize().dot(o.tangent)
    // The gimballed reflector uses a slice of the pulse to cancel
    // remaining radial motion. Its thrust has a finite budget.
    const circular=Math.sqrt(MU/o.radius)
    const along=circular-o.v.dot(o.tangent),inward=-o.v.dot(o.radial)
    const authority=Math.min(1,circular*.341/Math.max(.001,Math.hypot(along,inward)))
    const efficiency=smooth(.05,.54,behind)*authority
    o.impulse(along*efficiency,inward*efficiency)
    this.shotHit=true
    if(o.low>=SAFE&&o.high<632&&o.eccentricity<.19){
      this.enter(g,9)
      g.cue('heal',this.globe);g.freezeCharge=1
      g.note('Low point clear  ·  Orbit stable',2.6)
    }else this.fail(g,'eccentric')
  }

  private system(g:Game,w:number){
    const o=this.orbit
    old.copy(this.globe);oldAxis.copy(o.radial)
    if(this.phase<=6)this.pull(g)
    // The abort latch holds the last viable instant. Reversal restores the
    // actual cartesian state, not a regenerated ellipse or the observer.
    const delta=this.phase===9?Math.max(0,w):this.fault==='none'?w:Math.min(0,w)
    o.advance(delta,this.pulling?hand.subVectors(g.pos,this.sun):null)
    if(delta<0){
      if(this.fault==='eccentric'||this.fault==='escaped'&&o.high<HIGH-14||
        this.fault==='infall'&&o.low>157)this.fault='none'
      if(this.phase>=7&&o.time<this.course.started){
        this.enter(g,5);this.fault='none';this.sun.copy(SUN)
      }
    }
    if(this.phase>=7){
      this.course.track(o.time)
      this.sun.copy(this.course.center)
      if(this.fault==='late'&&this.course.eta> -1.37)this.fault='none'
    }
    this.globe.copy(this.sun).addScaledVector(o.p,this.zoom)
    this.reflector()
    if(this.phase<=6||this.phase===9){
      // Inside the mirror's wake the observer shares Ione's translation.
      // At the forward station the sail also provides a rotating foothold.
      g.pos.sub(old)
      if(this.phase===6){
        const turn=Math.atan2(a.crossVectors(oldAxis,o.radial).dot(N),oldAxis.dot(o.radial))
        g.pos.applyAxisAngle(N,turn)
      }
      g.pos.add(this.globe)
    }
    g.solid(this.sun,this.solarRadius+17)
    g.solid(this.globe,this.planetRadius+6)
    if(this.phase<=6){
      this.station()
      if(o.high>HIGH+66)this.fail(g,'escaped')
      else if(o.low<148)this.fail(g,'infall')
    }else if(this.phase<9){
      const d=g.pos.distanceTo(this.course.goal)
      if(d<72&&this.phase===7)this.enter(g,8)
      if(d>119&&this.phase===8)this.enter(g,7)
      this.behind=near.subVectors(this.globe,g.pos).normalize().dot(o.tangent)
      if(this.phase===8&&this.course.eta<=BURN&&this.behind<=.45&&d>21)this.enter(g,7)
      if(this.course.eta<=-BURN)this.fail(g,'late')
    }else if(g.pos.distanceTo(this.globe)<this.planetRadius+22){
      this.frame.setFromUnitVectors(VIEW,g.forward)
      this.globe.copy(IONE).applyQuaternion(this.frame)
      this.beacon.copy(BEACON).applyQuaternion(this.frame)
      g.pos.copy(LANDING).applyQuaternion(this.frame)
      this.enter(g,10)
    }
  }
  step(g:Game,dt:number,w:number){
    if(!this.complete){
      if(g.input.absorb)this.touch(g)
      if(g.input.fire&&!this.fireEdge)this.fire(g)
      this.fireEdge=g.input.fire
      if(this.phase<2){
        if(!this.phase)g.solid(DROP,LENS+5)
        else if(g.pos.distanceTo(DROP)<74){
          g.pos.setScalar(0);this.enter(g,2)
          mirror(g.world,this.lens);mirrorAxis(g.world,this.axis)
        }
      }else if(this.phase<5)this.sky(g)
      else if(this.phase<10)this.system(g,w)
      else{
        this.surface(g)
        g.solid(this.beacon,27)
      }
    }
    // Boost can halve the opening flight. Let the next call follow
    // the discovery without interrupting the preceding transmission.
    const report=this.phase<2?0:this.phase<5?1:this.phase<9?2:3
    if(report>this.spoken&&g.now-this.voiceAt>7.31){
      this.spoken++
      this.voiceAt=g.now
    }
    this.tug+=((this.pulling?1:0)-this.tug)*ease(7.2,dt)
    g.grip+=((this.pulling?1:0)-g.grip)*ease(8.6,dt)
    this.direct(g)
  }

  private direct(g:Game){
    const p=this.objective,o=this.orbit,eta=this.course.eta
    this.progress=null
    this.targetRadius=0
    if(this.phase===0){
      p.copy(DROP);this.targetRadius=145
      this.task='Find the living speck'
      this.hint=g.pos.distanceTo(DROP)>174?'[G]   Approach the hanging drop':'[E]   Touch the surface'
    }else if(this.phase===1){
      p.copy(DROP)
      this.task='Enter the drop';this.hint='[G]   Dive through the lens'
    }else if(this.phase===2){
      coast(station(g.pos),g.world,p)
      this.task='Catch the solar mirror'
      this.hint='[G]   Follow the coast'
    }else if(this.phase===3){
      p.copy(this.lens);this.targetRadius=169
      this.task='Open the mirror'
      this.progress=this.open
      this.hint=g.pos.distanceTo(p)>304||!this.facing(g,p)?'[G]   Face the shutter':
        g.input.fire?'Release [Fire]   ·   One pulse':
        this.open>.63?'Tap [Fire]   ·   Ignite the gold hub':
        g.mode===1?'[F]   Let the shutter turn':'[G]   Watch for the gold opening'
    }else if(this.phase===4){
      p.copy(this.lens)
      this.task='Rise through the mirror';this.hint='[G]   Cross the open sail'
    }else if(this.phase<=6){
      this.task='Fly ahead of Ione'
      this.hint='[G]   Enter the forward station'
      p.copy(this.lead);this.targetRadius=8
      if(this.phase===6){
        p.copy(this.globe);this.targetRadius=211
        this.task='High point  ·  '+Math.round(Math.min(999,o.high))+' / '+LOW
        this.progress=clamp((o.high-INITIAL)/(LOW-INITIAL))
        this.hint=this.inBand?'Release [Grip]   ·   In the belt':
          o.high>HIGH?'Hold [R]   ·   Undo the pull':
          g.mode===1?'[F]   Resume the orbit':
          g.mode===-1?'Release [R]   ·   Orbit restored':
          !this.facing(g,p)?'[G]   Look back at Ione':'Hold [Grip] + [G]   ·   Raise the orbit'
      }
    }else if(this.phase===7){
      this.course.guide(g.pos,p)
      this.task='Reach the far side'
      this.hint=eta<8&&g.mode!==1?'[F]   Hold the high point':
        eta<17||g.mode===1?'[Boost] + [G]   Race the planet':'[G]   Follow the transfer arc'
    }else if(this.phase===8){
      p.copy(this.globe).lerp(this.sail,.39);this.targetRadius=602
      this.task='Raise the low point'
      this.progress=clamp(1-Math.abs(eta)/(this.course.finish-this.course.started))
      this.hint=g.mode===1&&!this.inWindow?'[F]   Let Ione approach':
        !this.facing(g,p)?'[G]   Face the planet':
        g.input.fire?'Release [Fire]   ·   One pulse':
        this.inWindow?'Tap [Fire]   ·   Kick the sail':
        '[T] + [G]   Bring Ione closer'
    }else if(this.phase===9){
      p.copy(this.globe)
      this.task='Return to Ione'
      this.hint='[G]   Dive into the dawn'
    }else{
      p.copy(this.beacon);this.targetRadius=45
      this.task=this.complete?'A world at daybreak':'Answer the first light'
      this.hint=this.complete?'':g.pos.distanceTo(p)>within?'[G]   Find the beacon':'[E]   Let Ione go'
    }
    if(this.fault!=='none'){
      this.task=this.fault==='late'?'Catch the high point':'Recover the orbit'
      this.hint=this.phase===7?'[Boost] + [G]   Reach the far side':
        g.input.rewind&&g.reverseSeconds<.02?'Release [R]   ·   Recover time':'Hold [R]   ·   Rewind Ione'
    }
  }
}
export function createMission(){return new Vespers()}
