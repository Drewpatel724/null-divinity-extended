import type {Game} from '../game'
import {continuation,type Mission,type Realm,type Continuation} from './types'
import {legacy} from './loan'
import type {Manifest} from './route'
import {Age,V,clamp,smooth} from '../math'

export const arrival:Partial<Record<number,Realm>>={
  2:'pelagos',3:'pellicle',4:'shoal',5:'vespers',6:'parallax',7:'umbra'
}
export const region:Record<Realm,number>={pelagos:1,shoal:2,parallax:3,pellicle:4,vespers:5,umbra:6,second:7,ocean:8,archive:9,eater:10,morning:11,penumbra:12}
const firstLine:Partial<Record<Realm,number>>={pellicle:15,vespers:19,umbra:23}
const message:Record<Realm,string>={
  pelagos:'Distress call  ·  Pelagos',
  shoal:'Distress call  ·  The Exodus',
  parallax:'Echo detected  ·  Cycle 7,428',
  pellicle:'Heartbeat detected  ·  Hollow Saint',
  vespers:'Distress call  ·  A world in a drop',
  umbra:'Lost transmission  ·  Photon Sea',
  second:'Aster',ocean:'The Ocean Above',archive:'The Archive of Dead Gods',
  eater:'The Eater of Light',morning:'The First Morning',penumbra:'Penumbra'
}

// A flight folds into a region at a different scale. The pilot keeps their
// powers, while local matter runs on its own clock, isolated from the previous
// region's history. The original sector is left exactly as the player made it.
export class Crossing{
  readonly done=new Set<Realm>()
  rescued=0
  paperBird=false
  legacy=legacy()
  preview=false
  glance=-100
  current:Mission|null=null
  private pending:Realm|null=null
  private origin={pos:V(),vel:V(),age:1 as Age,pitch:0,yaw:0,bank:0,time:0}
  rewind=0
  since=-100
  private launchAt=Infinity
  private returnAt=Infinity
  private landed=-100
  // A continuous impulse used by the compositor to refract the departing view.
  warp=0
  constructor(public itinerary:Manifest){}
  get crossing(){return !!this.pending||this.returnAt<Infinity}
  // A home action can complete on the last substep of a frame. The
  // destination already belongs to the voyage, even before plan() runs.
  nextVoyage(stage:number){
    if(this.current)return
    const id=arrival[stage]
    if(id&&this.itinerary[id]&&!this.done.has(id))return id
  }
  plan(g:Game){
    const id=this.nextVoyage(g.stage)
    if(!id||this.pending)return
    this.pending=id
    this.launchAt=g.now+2.65
    g.cue('fold',undefined,undefined,region[id])
    g.cue('notify')
    g.note(message[id],2.36)
  }
  private reset(g:Game){
    this.glance=-100;g.loan.clear()
    g.volleyBank.length=0;g.nav.clear();g.resetAttitude()
    g.mode=0;g.stopped=0;g.earlyStasis=false;g.freezeCharge=1
    g.history.reset();g.held=-1;g.gripping=false;g.grip=0;g.fire=0
    g.fractureTime=g.lastDrain=g.lastGrip=g.markAt=g.lastLance=-30
    g.wave=-1;g.kick=.23;g.power=.55;g.pulse=0;g.flash=.1;g.fade=0
    g.boost=g.surge=g.speed=g.bank=g.turnX=g.turnY=g.strafe=0
    g.note('',0)
    g.cue('normal')
    g.cue('rush')
    this.landed=g.now
    this.rewind=0
    this.returnAt=Infinity
    this.warp=1
  }
  // The harbour is already in flight. Keep the launch path, eye pose, wave
  // phase and the open water under the pilot as the new objective arrives.
  unseal(g:Game){
    const make=this.itinerary.second
    if(!make||this.current||this.done.has('second'))return
    this.current=make();this.since=g.now
    g.earlyStasis=false;g.freezeCharge=1;g.wave=-1
    this.current.start(g)
    g.cue('arrive',undefined,undefined,region.second)
  }
  enter(g:Game,m:Mission,immediate=false){
    if(m.id==='penumbra'||continuation.includes(m.id as Continuation))g.stage=9
    const origin=this.origin
    origin.pos.copy(g.pos);origin.vel.copy(g.vel);origin.age=g.age
    origin.pitch=g.pitch;origin.yaw=g.yaw;origin.bank=g.bank;origin.time=g.world
    this.pending=null;this.current=m;this.launchAt=Infinity;this.since=g.now
    this.reset(g)
    g.cue('arrive',undefined,undefined,region[m.id])
    if(immediate){this.warp=0;this.landed=-100;g.kick=0;g.flash=0;g.power=0}
    g.world=0;g.age=1
    g.yaw=g.pitch=0;g.pos.setScalar(0);g.vel.setScalar(0);g.aim()
    g.prev.copy(g.pos)
    m.start(g)
    g.prev.copy(g.pos);g.aim()
  }
  private leave(g:Game){
    const index=continuation.indexOf(this.current!.id as Continuation)
    if(index>=0){
      const next=continuation[index+1]
      this.done.add(this.current!.id)
      if(next&&this.itinerary[next])this.enter(g,this.itinerary[next]!())
      else this.returnAt=Infinity
      return
    }
    if(this.current?.id==='shoal'){
      this.rescued=this.current.rescued??0
      this.paperBird=!!(this.rescued&&this.current.paperBird)
    }
    this.done.add(this.current!.id)
    this.current=null
    this.reset(g)
    g.cue('arrive',undefined,undefined,0)
    const o=this.origin
    g.pos.copy(o.pos);g.prev.copy(g.pos);g.vel.copy(o.vel).clampLength(0,8)
    g.age=o.age;g.pitch=o.pitch;g.yaw=o.yaw;g.bank=o.bank;g.world=o.time
    g.aim()
    g.hp=100;g.stageStart=g.now
    g.invuln=g.now+3
    if(g.stage===6){g.lastDrain=g.now;g.bossTime=g.world}
    if(g.stage===4)g.wingTime=g.world
  }
  step(g:Game,dt:number,w:number){
    this.warp=1-smooth(.0,1.27,g.now-this.landed)
    this.plan(g)
    if(this.pending){
      this.warp=Math.max(this.warp,smooth(0,1,1-(this.launchAt-g.now)/1.42))
      if(g.now>=this.launchAt)this.enter(g,this.itinerary[this.pending]!())
      return true
    }
    const m=this.current
    if(!m)return false
    // w has already been added to the local universe by Flight.
    const signed=this.rewind<=0&&w<=0?0:Math.max(-this.rewind,w)
    g.world+=signed-w
    this.rewind=clamp(this.rewind+signed,0,5.8)
    g.wave=g.now-g.fractureTime<.64?(g.now-g.fractureTime)/.64:-1
    g.loan.step(dt,signed,g.mode===1)
    m.step(g,dt,signed)
    if(g.now-this.since>1.18){
      const line=firstLine[m.id]
      if(line!==undefined&&m.transmission!=null&&m.transmission>=0&&m.transmission<4)g.say(line+m.transmission)
      if(m.id==='pelagos'){
        if(m.complete)g.say(7)
        else if(m.phase>=2)g.say(6)
        else g.say(5)
      }
      if(m.id==='shoal'){
        if(m.phase>=6)g.say(10)
        else if(m.phase===3)g.say(9)
        else if(m.phase===0)g.say(8)
      }
      if(m.id==='parallax'){
        if(m.phase>=9)g.say(14)
        else if(m.phase>=6)g.say(13)
        else if(m.phase>=3)g.say(12)
        else g.say(11)
      }
    }
    if(m.complete){
      const index=continuation.indexOf(m.id as Continuation)
      const next=index<0?undefined:continuation[index+1]
      // The optional flight stays at its epilogue until the pilot leaves.
      if(m.id==='penumbra'||index>=0&&(!next||!this.itinerary[next])){
        this.done.add(m.id)
        return true
      }
      if(this.returnAt===Infinity){this.returnAt=g.now+3.41;g.cue('fold',undefined,undefined,next?region[next]:0)}
      this.warp=Math.max(this.warp,smooth(0,1,1-(this.returnAt-g.now)/1.46))
      if(g.now>=this.returnAt)this.leave(g)
    }
    return true
  }
}
