import {Quaternion} from 'three'
import type {Game} from '../../game'
import {V,clamp,smooth,ease} from '../../math'
import {LaunchPose} from '../../launch-route'
import {resolveHarbour} from '../../harbour-contact'
import type {Mission} from '../types'
import {coastContact,dayFactor,dueEast,home,jetty,lamp,launch,lightHeight,openDeck,sea,windowPoint,witnessMark} from './coast'

const b=V(),axis=V(0,1,0),roll=V(0,0,1),wing=new Quaternion()
const gold=V(1.93,.76,.17)
export const decisionSeconds=2.24

// The coast has a local sun, so the same stasis field acts on it until
// the clutch is physically removed. The pilot's choice is an irreversible
// event inside this run. Replaying the entrance restores a live watch.
export class Morning implements Mission {
  readonly id='morning'
  readonly title='The First Morning'
  phase=0
  complete=false
  task=''
  hint=''
  progress:number|null=null
  targetRadius=6.28
  readonly objective=lamp.clone()
  readonly asterPose=new LaunchPose()
  readonly bird=V()
  readonly sun=dueEast.clone()
  readonly pedestal=jetty.clone().add(V(-.36,3.18,-2.29))
  readonly facing=V()
  readonly roost=V()
  readonly watchPlace=V()
  private since=0
  private last=0
  private reply=-100
  private signal=0
  private offered=0
  private held=0
  private free=false
  private seen=false
  private approach=0
  private flashAt=-100
  private releaseAge=0
  private handoff=-1
  private crossingAt=-100
  private lightCall=false
  private watchOut=false
  private birdFlight=0
  private sunStart=-1
  private lastShore=0
  private birdFrom=V()
  private choiceWasMade=false
  private ready=false
  private holding=false
  private answered=false
  readonly nearWindow=windowPoint.clone()
  readonly missing=launch.clone()
  readonly carrier=V()
  readonly places=new Float32Array(7)
  greeted=false
  keepTime=true
  greeting=7.6
  hideBearing=false
  dialEpoch:number|undefined
  watchTime:number|null=null
  distinct=true
  silence=false
  asterTime=0
  harbourTime=37
  rise=-1
  get rest(){return this.keepTime?0:smooth(.39,4.96,this.releaseAge)*(1-this.response)}
  get response(){
    return smooth(0,.51,this.last-this.reply)*(1-smooth(1.48,2.29,this.last-this.reply))
  }
  get activation(){return this.signal}
  get lights(){return smooth(0,2.56,this.offered)}
  get winding(){return this.held}
  get choice(){return this.choiceWasMade?(this.keepTime?'keep':'give'):null}
  get caught(){return this.holding}
  get pulseAge(){return this.last-this.flashAt}
  get delivery(){return this.birdFlight}
  get opened(){return this.ready}
  get joined(){return this.handoff}
  get leaving(){return this.releaseAge}
  get glow(){return dayFactor(this.rise)}
  get altitude(){return lightHeight(this.rise)}
  get hasBird(){return this.seen}
  get rescued(){return Math.round(this.places[0])}
  get vessel(){return this.places[1]>.5}
  get nursery(){return this.places[2]>.5}
  get echo(){return this.places[3]>.5}
  get brood(){return this.places[4]>.5}
  get replied(){return this.places[5]>.5}
  get beacon(){return this.places[6]}
  start(g:Game){
    this.since=this.last=g.now
    this.lastShore=g.now
    const j=g.journey,h=j.legacy
    this.places.set([j.rescued,+h.aster,+h.nursery,+h.archiveEcho,+h.brood,+h.waved,
      (j.rescued/2048)*(.64+.09*Number(j.paperBird)+.13*Number(h.nursery)+.14*Number(h.brood))])
    this.seen=j.paperBird
    g.pos.set(36.34,16.7,24.8)
    g.prev.copy(g.pos);g.vel.set(-1.37,-1.03,-5.48)
    g.world=0
    g.age=g.previousAge=1
    g.yaw=-.335;g.pitch=-.14;g.aim()
    g.loan.register('beacon',0)
    g.loan.register('boat',3.5)
    this.missing.y=sea+4.3
    this.pose(g)
    this.guide(g)
  }
  private to(g:Game,n:number){
    this.phase=n;this.since=g.now
    this.progress=null
  }
  press(g:Game,key:string){
    if(key==='KeyE'&&this.phase===0&&g.pos.distanceTo(lamp)<12){
      if(!g.loan.lend(g,'beacon',lamp))g.note('Freeze the lamp first',1.26)
    }
    if(this.phase===2&&g.pos.distanceTo(this.objective)<7.4){
      if(key==='KeyE'&&this.vessel&&g.now-this.reply>3){
        this.reply=g.now;this.greeted=true
        g.cue('watch',this.objective,undefined,4)
      }
      if(key==='Mouse2'&&!this.holding){
        this.holding=true
        this.birdFrom.copy(this.bird)
        this.crossingAt=g.now
        this.to(g,3)
        g.cue('grip',this.bird);g.power=.38
      }
    }
    if(this.phase===4&&key==='KeyE'&&g.pos.distanceTo(this.pedestal)<7.1){
      this.holding=false;this.to(g,5)
      this.birdFrom.copy(this.bird);this.handoff=0
      g.cue('watch',this.pedestal,undefined,16)
      g.cue('hinge',this.pedestal)
      g.journey.glance=g.now+1.76
    }
    if(this.choice==='keep'&&key==='KeyE'&&g.pos.distanceTo(this.pedestal)<7&&g.now-this.reply>2){
      this.reply=g.now;g.cue('watch',this.pedestal,undefined,11)
    }
  }
  private pose(g:Game){
    const t=g.world
    this.harbourTime=37+t
    this.asterTime=g.loan.clock('boat')
    const l=this.asterTime
    const show=this.vessel
    const a=this.asterPose
    const arrive=smooth(-.4,2.4,this.releaseAge)*Number(this.choiceWasMade)
    const air=smooth(2.1,18.1,this.rise)
    const depart=smooth(23,46,this.rise)
    a.position.copy(launch)
    a.position.x+=.32*Math.sin(.53*l)+32*air+48*depart
    a.position.y+=.24*Math.sin(.74*l+.13)+2.7*air+14*depart
    a.position.z+=.17*Math.cos(.61*l)-21*air-206*depart
    a.time=l
    a.quaternion.setFromAxisAngle(axis,.333+.043*Math.cos(l*.725)+.54*arrive)
      .multiply(wing.setFromAxisAngle(roll,.041*Math.sin(l*.781)+.073*air))
    a.scale=show?1.46:0
    a.roll=.041*Math.sin(l*.781)
    const waveAt=this.greeted?g.now-this.reply:this.approach
    this.greeting=8.06+clamp(waveAt*(this.replied?1.18:.87),0,5.47)
    if(this.choiceWasMade)this.greeting=8.15+clamp(this.rise-10.49,0,5.7)
    this.nearWindow.set(.133,.178,.35).multiplyScalar(a.scale).applyQuaternion(a.quaternion).add(a.position)
    if(!show)this.nearWindow.copy(this.missing)
    this.roost.copy(this.nearWindow).addScaledVector(axis,.72)
    if(show)this.roost.addScaledVector(b.set(.72,-.54,.74).applyQuaternion(a.quaternion),a.scale)
    this.carrier.copy(g.pos).addScaledVector(g.spatial?.front??g.forward,1.39).addScaledVector(g.right,-.47).addScaledVector(g.up,-.317)
    this.watchPlace.copy(this.pedestal).addScaledVector(axis,.18+.07*Math.cos(t*1.68))
    if(this.holding){
      this.bird.lerpVectors(this.birdFrom,this.carrier,smooth(0,1,g.now-this.crossingAt))
      if(this.phase===4)this.bird.lerp(this.watchPlace,.44*smooth(10,4,g.pos.distanceTo(this.pedestal)))
    }else if(this.phase<3)this.bird.copy(this.roost)
    else{
      this.bird.lerpVectors(this.birdFrom,this.watchPlace,smooth(0,1.5,this.handoff))
      if(this.choiceWasMade){
        // The marked wing drifts out onto the air above the rising sun.
        const f=this.birdFlight=smooth(1.7,29,this.rise)
        const j=this.rise
        this.bird.addScaledVector(dueEast,116*f*f+6*f)
        this.bird.y+=f*(10.4+2.91*Math.sin(.83*j))
        this.bird.x+=f*(9.2*Math.sin(.43*j)+3.74)
      }
    }
    this.sun.copy(dueEast).setY(this.altitude).normalize()
  }
  private choose(g:Game,keep:boolean){
    this.choiceWasMade=true
    this.keepTime=keep
    this.to(g,7)
    this.releaseAge=0;this.rise=0;this.sunStart=g.world
    g.loan.recall()
    g.stopped=0;g.mode=0;g.freezeCharge=1
    g.age=g.previousAge=1
    g.wave=-1;g.fractureTime=-100
    this.flashAt=g.now
    g.note('',0)
    g.grip=0;g.journey.glance=-10
    g.cue('watch',this.pedestal,undefined,keep?10:16)
    g.cue('dawn',this.pedestal)
  }
  step(g:Game,dt:number,w:number){
    this.last=g.now
    this.dialEpoch=undefined
    const dist=g.pos.distanceTo(this.nearWindow)
    if(this.phase===0){
      if(g.loan.has('beacon')){
        this.signal=clamp(this.signal+Math.max(0,g.loan.delta('beacon'))/2.62)
        if(this.signal===1){
          this.to(g,1);this.flashAt=g.now;g.cue('watch',lamp,undefined,15)
          g.cue('shore',home)
          g.ignite(lamp,gold,1.23)
        }
      }
    }else if(this.phase===1){
      if(w>0){
        this.offered+=w
        if(this.offered>2.72){
          this.to(g,2);g.cue('notify',this.nearWindow)
        }
      }
    }else if(this.phase===2){
      if(dist<9){
        this.approach+=Math.max(0,w)
        if(!this.answered&&this.approach>1.28){
          this.answered=true
          g.cue('watch',this.nearWindow,undefined,this.replied?1:0)
          if(this.replied&&this.vessel)this.reply=g.now
        }
      }
    }else if(this.phase===3){
      if(g.pos.distanceTo(this.pedestal)<6.5&&g.now-this.since>1){
        this.to(g,4)
      }
    }else if(this.phase===5){
      this.handoff=g.now-this.since
      if(this.handoff>2.27&&!this.ready){
        g.cue('watch',this.pedestal,undefined,14)
        this.free=!g.input.absorb&&!g.input.grab
        this.ready=true;this.to(g,6)
      }
    }else if(this.phase===6){
      this.facing.subVectors(witnessMark,g.pos).normalize()
      const attentive=(g.spatial?.front??g.forward).dot(this.facing)>.79
      const close=g.pos.distanceTo(openDeck)<13.65
      const give=g.input.absorb&&!g.input.grab
      const keep=g.input.grab&&!g.input.absorb
      const side=give?1:keep?-1:0
      // Holding both is a conflicting choice, never a release of the gift.
      if(!g.input.absorb&&!g.input.grab)this.free=true
      if(!this.free||!attentive||!close||!side||g.mode!==0){
        this.held=Math.sign(this.held)*Math.max(0,Math.abs(this.held)-dt*2)
      }else{
        if(Math.sign(this.held)!==side)this.held=0
        this.held=clamp(this.held+side*dt/decisionSeconds,-1,1)
        if(Math.abs(this.held)>=1)this.choose(g,keep)
      }
    }else if(this.phase===7){
      this.releaseAge+=dt
      this.rise=Math.max(0,g.world-this.sunStart)
      if(this.releaseAge>1.61&&!this.watchOut){
        this.watchOut=true
        if(!this.keepTime)g.cue('watch',this.pedestal,undefined,9)
      }
      if(this.rise>9.7&&!this.lightCall){
        this.lightCall=true
        if(this.replied&&this.vessel)this.reply=g.now
        g.cue('shore',jetty)
        if(this.brood)g.cue('flock',home,undefined,.39)
      }
      if(this.rise>26.36&&!this.complete){
        this.complete=true;g.cue('breath',undefined,undefined,.86)
      }
    }
    if(g.now-this.lastShore>12.7&&g.mode===0){
      this.lastShore=g.now
      g.cue('ebb',jetty,undefined,.29)
    }
    g.grip+=((this.holding?.49:g.loan.owner?.72:this.phase===6?Math.max(-this.held,0):0)-g.grip)*ease(5.4,dt)
    this.pose(g)
    this.watchTime=this.keepTime?g.loan.clock('beacon'):null
    this.distinct=this.keepTime
    if(!this.keepTime)this.dialEpoch=g.elapsed
    resolveHarbour(g)
    coastContact(g)
    g.solid(lamp,2.52)
    if(!this.vessel)g.solid(this.missing,1.09)
    g.solid(this.pedestal,1.16)
    this.guide(g)
  }
  private guide(g:Game){
    const stop=g.mode===1
    this.targetRadius=6.28;this.progress=null;this.hideBearing=false
    if(this.phase===0){
      this.task='Wake the harbour'
      this.objective.copy(lamp)
      this.hint=g.distance>11.98?'[G] Approach the dark lantern':!stop?'[F] Still the sea':g.loan.owner?'Listen for the answer':'[E] Lend it a heartbeat'
      this.progress=this.signal||null
    }else if(this.phase===1){
      this.task='Call the families home'
      this.objective.copy(home).y=2
      this.targetRadius=107
      this.hideBearing=true
      this.hint=stop?'[F] Let the light travel':g.mode===-1?'Release [R]':''
    }else if(this.phase===2){
      this.task=this.vessel?'Visit Aster':'Find the lost signal'
      this.objective.copy(this.nearWindow)
      this.targetRadius=3.05
      this.hideBearing=g.distance<6.6
      this.hint=g.distance>7?'[G] Follow the lights':this.approach<1.3&&this.vessel&&!stop?'':
        this.seen?'[Grip] Take the paper bird':'[Grip] Take the last light'
    }else if(this.phase===3||this.phase===4){
      this.task=this.seen?'Carry the bird to the pier':'Carry the light to the pier'
      this.objective.copy(this.pedestal);this.targetRadius=4.14
      this.hint=this.phase===4&&g.distance<7?'[E] Place it on the clock':'[G] Follow the pier lights'
    }else if(this.phase===5||this.phase===6){
      const near=g.pos.distanceTo(openDeck)<13.65
      this.objective.copy(near?witnessMark:openDeck)
      this.targetRadius=near?246:2
      this.task=this.phase===5?'':near?'One life, or all of time':'Return to the pier'
      this.hideBearing=near
      const aligned=(g.spatial?.front??g.forward).dot(this.facing)>.79
      const held=g.input.grab&&g.input.absorb?'[E] and [Grip]':g.input.absorb?'[E]':'[Grip]'
      this.hint=this.phase===5?'':!this.free?'Release '+held+' to choose':
        !near?'[G] Return to the pier':!aligned?'[G] Face the horizon':g.mode!==0?'Let time flow':
        this.held>0?'Hold [E] to give up immortality':this.held<0?'Hold [Grip] to keep time':'Hold [E] Give up immortality   ·   [Grip] Keep time'
      this.progress=Math.abs(this.held)||null
    }else{
      this.task=this.hint=''
      this.objective.copy(g.pos).addScaledVector(this.sun,250)
      this.targetRadius=255
      this.hideBearing=this.silence=true
    }
  }
}
export function createMission():Mission{return new Morning()}
