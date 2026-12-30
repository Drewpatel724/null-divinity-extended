import {Vector3} from 'three'
import {resolveHarbour} from './harbour-contact'
import {resolveWitnesses} from './witness-contact'
import {Combat} from './combat'
import {Acoustics} from './acoustics'
import {Loan} from './voyage/loan'
import {Crossing} from './voyage/crossing'
import type {Manifest} from './voyage/route'
import {naveCollision} from './nave'
import {lockCollision} from './lock'
import {vesperCollision} from './cisterns'
import {Target} from './gravity'
import { V,Age,smooth,SEED,SOURCE,SEAL,IRIS,GATE_DIR,CHOIR,CUSTODIAN,HOLE,HORIZON } from './math'

export const RELIC=V(0,4,-66)
export const dispatches=[
  'We live between the seconds. We keep the count.',
  'Look at its hands. That’s you, at the end of time.',
  'This is where you always reach for it.',
  'Just this once… let it be.',
  'We’ve never seen the next second before.',
  "That city hasn’t seen a sunrise in ninety years.",
  "When it turns, they’ll feel their own weight again.",
  "There. Someone opened a window.",
  "Those lights are ships. Each one is a family.",
  "The hospital ship. Go back before it broke.",
  "They’re following your wake. Give them a way out.",
  "We kept every version of you that tried to stop.",
  "That’s your hand. Leave it there.",
  "This time, you don’t have to carry it alone.",
  "You’ve never made it this far together.",
  "There’s a sky inside that wreck.",
  "Call into the dark. Catch what comes back.",
  "That’s a nerve. Pull it like a string.",
  "It remembers the way through.",
  "Do you feel that? Something’s pulling back.",
  "It’s a whole world. They call her Ione.",
  "You lit their sun. Now it’s pulling them in.",
  "Look. It’s morning, and they’re still here.",
  "That clock still keeps their time.",
  "Listen. It’s the same second, stretched thin.",
  "The light took the long way around.",
  "We’re still here."
]
export const chapters=['The Molt','Vesper','The Armada','The Iris','The Wardens','The Orrery','The Recursion','The Last Surface','The Interval','The Interval']
const wall={p:SEAL,r:8.7,id:-1}
const offset=V(),tmp=V()
const tints=[V(2.1,1.12,.18),V(.014,1.14,2.14),V(.93,.14,2.42)]
export class Game extends Combat{
  readonly journey:Crossing
  readonly loan=new Loan()
  readonly acoustics=new Acoustics()
  constructor(route:Manifest={}){super();this.journey=new Crossing(route)}
  // A new suit and fully solved causes at each archived chapter boundary.
  // These launches use a safe approach and fresh motion history so a death
  // or a reload in the middle of a collision cannot trap the pilot.
  recall(stage:number){
    if(this.active||stage<1||stage>8||!Number.isInteger(stage))throw Error('Invalid chapter entrance')
    this.start()
    this.now=this.elapsed=13+stage*9
    this.world=12+stage*8.7
    this.openingDust=6.4
    this.freezeHappened=true
    this.unlocked=true
    this.stage=this.lastStage=stage
    this.stageStart=this.now
    this.age=stage===2?0:stage===4?2:1
    this.previousAge=this.age
    if(stage>=2)this.diverted=this.now-12
    if(stage>=3){this.shattered=this.now-10;this.sealHP=0}
    if(stage>=4)this.encounter(false)
    if(stage>=5){
      this.stage=stage
      for(const a of this.activeWing)a.hp=0
    }
    if(stage===6){this.encounter(true);this.lastDrain=this.now}
    if(stage>=7){
      this.boss.hp=0
      this.armor=3
      this.collapse=this.now-12
      this.collapseWorld=this.world-12
    }
    if(stage===1)this.pos.copy(SEED).add(V(0,3,17))
    if(stage===2)this.pos.copy(SOURCE).add(V(0,0,21))
    if(stage===3)this.pos.copy(SEAL).add(V(0,0,57))
    if(stage===4)this.pos.copy(IRIS).addScaledVector(GATE_DIR,14)
    if(stage===5)this.pos.copy(CHOIR).addScaledVector(GATE_DIR,-86)
    if(stage===6)this.pos.copy(CHOIR).addScaledVector(GATE_DIR,23)
    if(stage===7)this.pos.copy(CUSTODIAN).addScaledVector(GATE_DIR,-66)
    if(stage===8)this.crossHorizon()
    const gaze=this.objective.clone().sub(this.pos).normalize()
    this.yaw=Math.atan2(gaze.x,-gaze.z);this.pitch=Math.asin(gaze.y)
    this.aim();this.prev.copy(this.pos)
    this.invuln=this.now+3
    this.kick=0;this.flash=0
    this.cues.length=0
  }
  get mission(){return this.journey.current}
  // A sampled return is a single event. Even a full 480 ms catch-up
  // step must present it once. Regular combat keeps the brief hit mark.
  get confirmation(){
    const dt=this.now-this.markAt
    const linger=this.mission?.id==='penumbra'&&this.mission.phase===0?.48:0
    return Math.min(1,Math.max(0,1-(dt-linger)*5))
  }
  get changingChapter(){return this.journey.crossing||!!this.journey.nextVoyage(this.stage)}
  get away(){return !!this.mission}
  get beyond(){return this.stage>=8&&(!this.mission||this.mission.id==='second')}
  get extended(){return this.stage===9&&this.away}
  get mortal(){return this.mission?.id==='morning'&&this.mission.keepTime===false}
  get harbourTime(){return this.mission?.harbourTime??(this.now-this.ended)}
  get harbourAge(){return this.mission?.id==='second'?this.harbourTime+this.ended-this.entered:this.now-this.entered}
  get asterTime(){return this.mission?.asterTime??this.harbourTime}
  protected get wristPrompt(){return this.journey?.glance>this.now}
  protected get wristFree(){
    // The skiff line clips to the bracer, so the pilot can still compare
    // all three clocks during the dive without breaking the tether.
    return super.wristFree||this.mission?.id==='umbra'&&this.mission.phase===2
  }
  get inBattle(){return !this.away&&!this.changingChapter&&super.inBattle}
  get reverseSeconds(){return this.away?this.journey.rewind:this.history.available}
  protected canReverse(){
    // At the first recorded instant keep holding that pose, just as History
    // does in orbit. A single new sample must never retrigger the audio cue.
    return this.away?this.mode===-1||this.reverseSeconds>1e-6:super.canReverse()
  }
  protected onStep(dt:number,w:number){
    this.suitStep(dt)
    if(!this.journey.step(this,dt,w))super.onStep(dt,w)
    this.acoustics.update(this,w)
  }
  sealHP=85
  diverted=-30
  shattered=-30
  entered=-30
  ended=-30
  // The first launch passes the clock between seconds 8 and 16. Leave
  // the sight line clear so the child can hand the ending to the player.
  get codaTime(){return this.now-this.ended-(this.journey.rescued>0?17.1:6.8)}
  get canReplay(){return this.stage===9&&!this.away&&!this.journey.itinerary.second&&this.codaTime>0}
  exploring=false
  get quietCoda(){return this.canReplay&&(this.exploring||this.codaTime>=10.5)}
  sealedHit=-30
  lastGateHit=-20
  patience=0
  line=-1
  lineStart=-30
  told=0
  previousAge:Age=1
  stageStart=0
  lastStage=0
  get title(){return this.mission?.title??chapters[this.stage]}
  get desiredAge():Age|null{
    if(this.mission)return this.mission.requiredAge??null
    if(this.stage===1)return 0
    if(this.stage===2)return 1
    if(this.stage===3)return 2
    if(this.stage===6)return this.bossAge
    return null
  }
  get wrong(){return this.desiredAge!==null&&this.desiredAge!==this.age}
  get objective():Vector3{
    if(this.mission)return this.mission.objective
    switch(this.stage){
      case 0:return SEED
      case 1:return SOURCE
      case 2:return SEAL
      case 3:return IRIS
      case 4:return this.nextFoe?.p??CHOIR
      case 5:return CHOIR
      case 6:return this.boss.p
      case 7:return HOLE
      default:return RELIC
    }
  }
  get targetRadius(){
    if(this.mission)return this.mission.targetRadius
    if(this.stage===2)return 46
    if(this.stage===3)return this.wrong?36:-8
    if(this.stage===4)return 33
    if(this.stage===6)return 75
    if(this.stage===7)return HORIZON-40
    if(this.stage===5)return 21
    if(this.beyond)return 15
    return 16
  }
  get hostiles(){
    if(this.away||this.changingChapter)return []
    return this.stage===2?[wall]:super.hostiles
  }
  get gateWidth(){
    return 10.62+10.51*Math.cos(this.world*1.16)
  }
  get distance(){
    return this.stage===7&&!this.away?Math.max(0,this.pos.distanceTo(HOLE)-HORIZON):this.pos.distanceTo(this.objective)
  }
  get voiceLine(){
    return this.line>=0&&this.now-this.lineStart<5.31?dispatches[this.line]:''
  }
  say(id:number){
    if(this.told&(1<<id)||this.voiceLine||this.elapsed<7||this.now-this.lineStart<6.09)return false
    this.told|=1<<id
    this.line=id;this.lineStart=this.now;this.cue('voice',undefined,undefined,id)
    return true
  }
  press(key:string){
    if(!this.active)return
    if(this.changingChapter)return
    if(this.mission){
      if(this.mortal)return
      if(key==='KeyF')this.stasis()
      if(key==='KeyQ')this.shift((this.age+1)%3 as Age)
      if(/^Digit[123]$/.test(key))this.shift((Number(key.slice(-1))-1) as Age)
      this.mission.press(this,key==='KeyZ'?'Mouse0':key==='KeyX'?'Mouse2':key)
      return
    }
    if(this.beyond){
      // Restraint is already earned during the harbour coda.
      if(this.stage===8&&(key==='KeyE'||key==='KeyZ'||key==='Mouse0'||key==='KeyX'||key==='Mouse2')){
        this.patience=0;this.note('Let it be',1.6)
      }
      return
    }
    if(key==='KeyQ')this.shift((this.age+1)%3 as Age)
    else if(/^Digit[123]$/.test(key))this.shift((Number(key.slice(-1))-1) as Age)
    else super.press(key)
  }
  shift(age:Age){
    if(!this.unlocked){this.note('Absorb the stellar seed first',1.5);return}
    if(age===this.age||this.beyond||this.mortal)return
    this.previousAge=this.age
    this.age=age
    this.fractureTime=this.now
    this.wave=0
    this.kick=.47;this.power=1;this.flash=.115
    this.cue('shift',this.pos,undefined,age)
    this.ignite(this.pos,tints[age],4)
    this.note('',0)
    if(this.away)return
    this.resolveGate()
    lockCollision(this)
    vesperCollision(this)
  }
  protected drain(){
    if(this.now-this.lastDrain<.5)return
    if(this.stage===0){
      if(this.elapsed<3.78){this.note('The seed is forming',1);return}
      if(this.consume(SEED))this.note('Reality Fracture unlocked',2.5)
    }else if(this.stage===1){
      if(this.age!==0){this.note('The circuit lives in the Past');return}
      if(this.consume(SOURCE)){
        this.diverted=this.now
        this.note('Power diverted  ·  Shield offline',2.32)
      }
    }else if(this.stage===5){
      if(this.consume(CHOIR)){
        this.note('Lance amplified',2.6)
        this.hp=100
        this.encounter(true)
      }
    }else this.note('No free energy nearby',1.26)
  }
  get learned(){return !!this.journey?.itinerary.parallax}
  protected strike(t:Target,amount:number,thrown:boolean,direction=this.forward,stored=false){
    if(t.id!==-1)return super.strike(t,amount,thrown,direction,stored)
    if(this.stage!==2||this.age!==1){
      if(this.now-this.lastBlocked>.52){
        this.lastBlocked=this.now;this.cue('blocked',SEAL);this.note('The fracture is in the Present')
      }
      return false
    }
    this.sealHP=Math.max(0,this.sealHP-amount)
    this.sealedHit=this.now
    if(this.sealHP===0){
      this.shattered=this.now;this.stage=3
      this.ruptureArmor(SEAL,13.2,21)
      this.flash=.33;this.power=1;this.kick=.8
      this.cue('break',SEAL,undefined,2.4)
      this.note('Passage restored in the Future',2.5)
    }
    return true
  }
  private resolveGate(){
    if(this.beyond)return
    const v=offset.subVectors(this.pos,IRIS)
    const z=v.dot(GATE_DIR)
    const r=v.addScaledVector(GATE_DIR,-z).length()
    if(Math.abs(z)>6||r>33)return
    const ready=this.age===2&&this.stage>=3
    if(ready&&r<this.gateWidth-1.05){
      if(this.stage===3&&Math.abs(z)<1.34){
        this.encounter(false)
        this.power=1;this.flash=.26;this.note('Wardens awakened',1.74)
      }
      return
    }
    if(Math.abs(z)>4.7)return
    const prev=tmp.subVectors(this.prev,IRIS).dot(GATE_DIR)
    const side=prev<0?-1:1
    this.pos.addScaledVector(GATE_DIR,side*4.8-z)
    const speed=this.vel.dot(GATE_DIR)
    if(speed*side<0)this.vel.addScaledVector(GATE_DIR,-1.05*speed)
    if(this.now-this.lastGateHit>1.6){
      this.lastGateHit=this.now;this.kick=.24
      if(!ready)this.note(this.stage<3?'Iris sealed':'Shift to the Future')
      else this.note(this.gateWidth<1.5?(this.mode===1?'Resume time':'Wait for the iris'):'Aim for the opening')
    }
  }
  private crossHorizon(){
    this.clearShots()
    this.volleyBank.length=0
    this.stage=8
    this.resetAttitude()
    this.entered=this.now;this.fade=1;this.age=1
    this.held=-1;this.stopped=0;this.mode=0
    this.pos.set(0,5,79);this.vel.set(0,0,-7)
    this.yaw=0;this.pitch=0;this.bank=0;this.aim()
    this.cue('horizon',this.pos)
    this.kick=.37
  }
  private interval(dt:number){
    const elapsed=this.now-this.entered
    this.fade=1-smooth(.28,1.58,elapsed)
    if(elapsed>1.2)this.say(2)
    if(elapsed>7.03)this.say(3)
    resolveWitnesses(this)
    const distance=this.distance
    if(this.stage===8){
      this.solid(RELIC,5)
      const waiting=distance<28&&!this.input.fire&&!this.input.grab&&!this.input.absorb
      if(waiting&&elapsed>5.9)this.patience+=dt
      else this.patience=0
      if(this.patience>=6.6&&this.told&8){
        this.ended=this.now
        this.stage=9
        this.cue('ending',RELIC)
        this.power=1;this.flash=.67
      }
    }else if(this.now-this.ended>1)this.say(4)
    if(this.stage===9){
      resolveHarbour(this)
      if(this.codaTime>=0&&this.journey.itinerary.second){
        this.journey.unseal(this)
        return
      }
      const i=this.input
      if(this.codaTime>3.1&&(i.focus||i.inspect||Math.hypot(i.forward,i.strafe,i.lift,i.turn,i.pitch)>.13))this.exploring=true
    }
  }
  protected evolve(dt:number,w:number){
    if(this.beyond){this.interval(dt);return}
    this.fight(dt,w)
    if(this.stage!==this.lastStage){
      this.stageStart=this.now
      this.lastStage=this.stage
    }
    this.resolveGate()
    lockCollision(this)
    vesperCollision(this)
    if(this.stage<2)this.solid(SOURCE,3.2)
    naveCollision(this)
    if(this.stage===1&&this.now-this.lastDrain>1.15)this.say(0)
    if(this.stage===6&&this.now-this.lastDrain>1.32)this.say(1)
    if(this.stage===7){
      this.fade=.9*(1-smooth(0,25,this.distance))
      if(this.distance<=.05)this.crossHorizon()
    }
  }
}
