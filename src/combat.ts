import {Vector3,Quaternion} from 'three'
import {Powers,Target} from './gravity'
import { V,X,Y,Age,clamp,smooth,ease,CHOIR,IRIS,CUSTODIAN,GATE_DIR,tau } from './math'
import {HistoryActor,LAUNCHED_LIFE} from './history'
import {cutWreck} from './salvage'
import {ArmorContact} from './armor-contact'
import {leadTime,sweepHit,frontage,muzzle,ReturnPath,reachAfterFire,wardenNozzle} from './trajectory'

export interface Sentinel extends HistoryActor,Target{
  v:Vector3
  hp:number,max:number,period:number,charge:number,hit:number,boss:boolean,prev:Vector3
}
function sentinel(id:number):Sentinel{
  const boss=id===3,max=boss?242:83
  return {id,p:V(),v:V(),prev:V(),facing:V(0,0,1),lock:V(),clock:.42+id*.58,period:boss?2.82:3.66+id*.37,
    hp:max,max,r:boss?16:4.85,hit:0,charge:0,boss}
}
const direction=V(),offset=V(),temp=V(),past=V(),cross=V(),vertical=V()
const nozzle=V(),dest=V(),rotor=new Quaternion()
const shells=[462,484,660]
export const bossAges:Age[]=[0,2,1]
export class Combat extends Powers{
  actors:Sentinel[]=[sentinel(0),sentinel(1),sentinel(2),sentinel(3)]
  private armorContact:(ArmorContact|undefined)[]=[]
  collapse=-10
  collapseWorld=-10
  tracking=-1
  armor=0
  invuln=0
  lastHurt=-50
  lastBlocked=-50
  shieldUntil=0
  hp=100
  deaths=0
  nextBullet=0
  wingTime=0
  bossTime=0
  respawnTime=-50
  get learned(){return false}
  readonly paths=new ReturnPath()
  // Memory is causal. A broken mirror survives both death and rewind.
  mirror=true
  breach=-100
  get reflecting(){return this.learned&&this.stage===6&&this.armor===1&&this.mirror}
  get copying(){return this.learned&&this.stage===6&&this.armor===2}
  get boss(){return this.actors[3]}
  // The two apertures are real short-range targets. Disarming one stops
  // its next volley. A spent defence, like a broken collar, stays broken
  // when the pilot rolls local time back. The other hand remains live.
  readonly palms=[-1,1].map(side=>({
    p:V(),prev:V(),r:3.31,id:side<0?4:5,side,down:-Infinity,recover:-Infinity,precision:true
  }))
  palmReach(side:number){
    const a=this.boss
    const stroke=reachAfterFire(a.clock,a.charge)
    const fail=this.interrupt(side)
    return stroke*(1-fail)-fail*.37
  }
  interrupt(side:number){
    const p=this.palms[side<0?0:1]
    return smooth(.01,.28,this.now-p.down)*(1-smooth(-.37,0,this.world-p.recover))
  }
  get exposedHands(){
    const a=this.boss
    frontage(a.facing,this.world,true,a.id,rotor)
    for(const h of this.palms){
      muzzle(a.p,rotor,h.side,this.world,this.palmReach(h.side),h.p)
      h.p.sub(a.p).multiplyScalar(this.bodyScale).add(a.p)
    }
    return this.palms
  }
  get bodyScale(){return .08+.92*smooth(.04,1.38,this.now-this.lastDrain)}
  private get canAimHands(){return this.learned&&this.stage===6&&this.bodyScale>.91}
  private repairHands(){for(const h of this.palms)h.down=h.recover=-Infinity}
  protected traceShot(origin:Vector3){
    if(this.copying)this.paths.remember(origin,this.age,this.now)
  }
  get bossAge(){return bossAges[Math.min(this.armor,2)]}
  get activeWing(){return this.actors.filter(x=>!x.boss&&x.hp>0)}
  get hostiles():Target[]{
    if(this.stage===4)return this.activeWing
    if(this.stage===6)return this.canAimHands?[this.boss,...this.exposedHands]:[this.boss]
    return []
  }
  get inBattle(){return this.stage===4||this.stage===6}
  get nextFoe(){
    if(this.stage===6)return this.boss
    const previous=this.actors[this.tracking]
    if(this.stage===4&&this.input.focus&&previous&&previous.hp>0&&previous.p.distanceTo(this.pos)<179)return previous
    let best=null as Sentinel|null,score=Infinity
    for(const actor of this.actors)if(actor.hp>0&&!actor.boss){
      const d=actor.p.distanceTo(this.pos)
      if(d<score){score=d;best=actor}
    }
    return best
  }
  protected clearShots(){
    this.shots.forEach(s=>s.life=0)
    this.history.reset()
  }
  private locus(a:Sentinel,t:number,point:Vector3){
    if(a.boss){
      const base=CUSTODIAN
      const speed=this.armor*.052+.182
      point.set(Math.sin(t*speed)*28,Math.sin(t*.348)*17,Math.cos(t*speed)*14)
      point.add(base)
    }else{
      const angle=a.id*tau/3+t*(.27+a.id*.037)
      point.copy(CHOIR).addScaledVector(GATE_DIR,-41+Math.sin(t*.43+a.id)*13)
      point.x+=Math.cos(angle)*34
      point.z+=Math.sin(angle)*27
      point.y+=Math.sin(angle*1.53)*18+5
    }
  }
  protected encounter(boss:boolean){
    this.clearShots()
    if(boss)this.bossTime=this.world
    else this.wingTime=this.world
    this.stage=boss?6:4
    for(const a of this.actors)if(a.boss===boss){
      this.locus(a,0,a.p)
      a.prev.copy(a.p);a.facing.subVectors(this.pos,a.p).normalize();a.lock.copy(this.pos)
      a.v.set(0,0,0)
      if(this.learned){
        if(boss)a.clock=.58
        a.hp=a.max=boss?shells[0]:117
        a.period=boss?2.48:2.98+a.id*.29
      }
    }
    this.invuln=this.now+1.4
    this.cue('ward',boss?this.boss.p:CHOIR)
    this.kick=.64
  }
  protected strike(t:Target,amount:number,thrown:boolean,travel=this.forward,stored=false){
    if(t.precision&&this.inBattle&&this.canAimHands){
      const h=this.palms[t.id-4]
      if(!h)return false
      if(this.age!==this.bossAge||this.now<this.shieldUntil||this.world<h.recover){
        if(this.now-this.lastBlocked>.45)this.cue('blocked',h.p)
        this.lastBlocked=this.now
        return false
      }
      h.down=this.now
      h.recover=this.world+Math.max(.25,this.boss.period-this.boss.clock)+.46
      this.kick=.24
      this.power=Math.max(.41,this.power)
      this.cue('break',h.p,undefined,1.12)
      this.ruptureArmor(h.p,3.6,4)
      this.note(this.palms.every(p=>this.world<p.recover)?'Both hands silenced':'One hand silenced',1.28)
      return true
    }
    const actor=this.actors[t.id]
    if(!actor||actor.hp<=0||!this.inBattle)return false
    if(actor.boss&&(this.age!==this.bossAge||this.now<this.shieldUntil)){
      if(this.now-this.lastBlocked>.49){
        this.cue('blocked',actor.p)
        this.note(this.now<this.shieldUntil?'Shell reforming':'Shielded  ·  Shift reality',.78)
      }
      this.lastBlocked=this.now
      return false
    }
    if(actor.boss&&this.reflecting){
      if(!thrown&&!stored){
        if(this.now-this.lastBlocked>.51){
          this.note('Mirror  ·  Return a bolt or store fire in stasis',1.76)
          this.cue('blocked',actor.p)
          this.lastBlocked=this.now
        }
        return false
      }
      this.mirror=false;this.breach=this.now
      this.cue('break',actor.p,undefined,1.69)
      this.note('Mirror broken',1.7)
      this.power=.96;this.kick=.58
    }
    if(this.learned&&actor.boss&&thrown)amount*=1.68
    if(stored)amount*=1.34
    actor.hit=1;actor.hp=Math.max(0,actor.hp-amount)
    actor.v.addScaledVector(travel,thrown?29:7.4)
    if(actor.hp>0)return true
    if(!actor.boss||this.armor===2)this.armorContact[actor.id]=undefined
    this.cue('break',actor.p,undefined,actor.boss?3.7:1.54)
    this.ruptureArmor(actor.p,actor.boss?21:6.32,actor.boss?(this.armor===2?41:15):11)
    this.kick=actor.boss?.79:.44
    this.freezeCharge=clamp(this.freezeCharge+.24)
    this.hp=clamp(this.hp+14,0,100)
    if(!actor.boss){
      if(!this.activeWing.length){
        this.stage=5
        this.clearShots()
        this.note('The nave is open')
      }
    }else{
      this.armor++
      this.repairHands()
      this.clearShots()
      this.flash=.37
      if(this.armor>=3){
        this.stage=7
        this.collapse=this.now;this.collapseWorld=this.world
        this.cue('ending',actor.p)
        this.note('The horizon is open',3)
        this.hp=100
      }else{
        if(this.learned)actor.max=shells[this.armor]
        actor.hp=actor.max
        this.shieldUntil=this.now+1.1
        actor.period-=this.learned?.22:.34
        this.paths.reset()
        actor.clock=.26
        this.note(this.learned?(this.armor===1?'It turns your light away':'It remembers where you fired'):'Outer shell broken',1.65)
      }
    }
    return true
  }
  private volley(a:Sentinel){
    const {shots}=this
    frontage(a.facing,this.world,a.boss,a.id,rotor)
    cross.copy(X).applyQuaternion(rotor)
    vertical.copy(Y).applyQuaternion(rotor)
    const launch=(side:number,x:number,y:number,speed:number,delay=0,recall=-1)=>{
      if(a.boss&&side&&this.world<this.palms[side<0?0:1].recover)return
      const s=shots[(this.nextBullet++)%shots.length]
      s.age=this.age;s.returned=false;s.echo=recall>=0
      s.life=LAUNCHED_LIFE;s.delay=delay
      if(a.boss){
        muzzle(a.p,rotor,side,this.world,1,nozzle)
        nozzle.sub(a.p).multiplyScalar(this.bodyScale).add(a.p)
      }
      else wardenNozzle(a.id,side,1,nozzle).applyQuaternion(rotor).add(a.p)
      s.p.copy(nozzle)
      if(s.echo){
        const cast=this.paths.recent(recall)
        s.age=cast.age
        dest.copy(cast.where)
      }else dest.copy(a.lock).addScaledVector(cross,x).addScaledVector(vertical,y)
      s.v.subVectors(dest,nozzle)
      if(s.v.lengthSq()<.01)s.v.copy(a.facing)
      s.v.normalize().multiplyScalar(speed)
    }
    if(!a.boss){
      launch(0,0,0,this.learned?34:28)
      // Three optics, three firing solutions. One intercepts. The other
      // two close off a different axis of escape each.
      if(this.learned&&a.id){
        for(const k of [-1,1])launch(k,a.id===1?8*k:0,a.id===2?8*k:0,32,.09)
      }
    }else if(this.copying){
      // The last shell opens its palms and replies to the pilot's last
      // six firing positions, newest first. The trace belongs to its age.
      let replies=0
      for(let i=0;i<this.paths.casts.length;i++){
        const cast=this.paths.recent(i)
        if(this.now-cast.time>4.3)break
        launch(i%2?1:-1,0,0,57,.086*i,i)
        replies++
      }
      launch(0,0,0,48)
      if(!replies)for(const k of [-1,1])launch(k,k*7,0,44)
    }else if(this.learned&&this.armor===1){
      // A bright, slower centre round gives a long parry window.
      launch(0,0,0,31)
      for(const k of [-1,1])for(let j=-1;j<=1;j++)launch(k,k*11,j*9,45,.06*(j+1))
    }else{
      // Two palms fire at the same point in space at different times.
      const count=this.learned?2:1+this.armor
      for(const k of [-1,1])for(let i=0;i<=count;i++)launch(k,k*(i*8),k*(i*3),48+this.armor*4,k>0?.12:0)
      launch(0,0,0,42)
    }
    this.cue('enemy',a.p)
  }
  damage(amount:number){
    if(this.now<this.invuln||this.beyond)return
    this.hp=Math.max(0,this.hp-amount)
    this.hurt=.92;this.kick=.53
    this.cue('hurt',this.pos)
    this.lastHurt=this.now;this.invuln=this.now+.45
    if(this.hp<=0)this.reconstitute()
  }
  private reconstitute(){
    this.deaths++;this.volleyBank.length=0;this.paths.reset();this.repairHands()
    this.invuln=this.now+3.5
    this.hp=100;this.freezeCharge=1;this.stopped=0
    this.respawnTime=this.now
    this.flash=.94;this.hurt=.1;this.held=-1;this.gripping=false
    this.clearShots()
    if(this.stage===6)this.pos.copy(CHOIR).addScaledVector(GATE_DIR,32)
    else if(this.stage===4)this.pos.copy(IRIS).addScaledVector(GATE_DIR,17)
    else this.pos.copy(IRIS).addScaledVector(GATE_DIR,-49)
    this.vel.setScalar(0);this.resetAttitude()
    const target=this.nextFoe?.p??this.objective
    direction.subVectors(target,this.pos).normalize()
    this.yaw=Math.atan2(direction.x,-direction.z);this.pitch=Math.asin(direction.y)
    this.aim()
    this.cue('respawn',this.pos)
    this.note('Body reconstituted',1.95)
  }
  protected fight(dt:number,w:number){
    if(this.now-this.lastHurt>4)this.hp=clamp(this.hp+dt*5,0,100)
    if(!this.inBattle)return
    this.tracking=this.input.focus&&this.stage===4?(this.nextFoe?.id??-1):-1
    if(this.canAimHands)for(const h of this.exposedHands)h.prev.copy(h.p)
    for(const a of this.actors){
      if(a.hp<=0||a.boss!==(this.stage===6))continue
      a.hit*=Math.exp(-dt*7)
      a.prev.copy(a.p)
      if(w>0){
        this.locus(a,this.world-(a.boss?this.bossTime:this.wingTime),offset)
        const distance=this.pos.distanceTo(a.p)
        if(distance<(a.boss?55:17)){
          temp.subVectors(a.p,this.pos).normalize()
          offset.addScaledVector(temp,(a.boss?58:18)-distance)
        }
        a.v.addScaledVector(offset.sub(a.p),w*(a.boss?6:10))
        a.v.multiplyScalar(Math.exp(-w*(a.boss?4.7:5.6)))
        a.p.addScaledVector(a.v,w)
        a.clock+=w
        // Finish tracking, then commit the lead. Players can dodge the
        // projected line. During stasis both the rig and its aim stand still.
        const hold=a.boss?.46:.36
        if(a.clock<a.period-hold){
          const speed=a.boss?52:34
          const eta=leadTime(a.p,this.pos,this.vel,speed)
          a.lock.copy(this.pos).addScaledVector(this.vel,Math.min(eta,.7)*.59)
        }
        const pointing=direction.subVectors(a.lock,a.p)
        if(pointing.lengthSq()>.0001){
          a.facing.lerp(pointing.normalize(),ease(a.boss?6:9,w)).normalize()
          if(a.facing.lengthSq()<.5)a.facing.copy(pointing)
        }
        if(a.clock>=a.period){
          if(distance<234)this.volley(a)
          a.clock=0
        }
      }
      a.charge=smooth(a.period-.97,a.period,a.clock)
      this.solid(a.p,a.r+.9)
      // The crown reaches 64 m off axis, but even a fully straightened
      // finger reaches only 42 m forward. Keep the normal guided approach
      // outside both the geometry allocation and the contact tests.
      offset.subVectors(this.pos,a.p)
      if(offset.lengthSq()<(a.boss?68*68:17*17)&&offset.dot(a.facing)<(a.boss?45:12)){
        const links=this.armorContact[a.id]??=new ArmorContact(a.id)
        if(links.slide(this,a,dt))this.solid(a.p,a.r+.9)
      }
    }
    if(w<=0)return
    for(const s of this.shots){
      if(s.life<=0)continue
      const wait=Math.min(w,s.delay)
      s.delay-=wait
      const dtFlight=Math.min(w-wait,s.life)
      if(dtFlight<=0)continue
      past.copy(s.p)
      s.p.addScaledVector(s.v,dtFlight)
      s.life-=dtFlight
      if(s.age!==this.age)continue
      // All intersections use one clock. Test the earliest *time* of
      // impact, even when cover and its target share a single substep.
      const path=direction.subVectors(s.p,past)
      const span=path.length()
      // A delayed bolt can be in flight for just the end of this step.
      const start=wait/w,end=clamp((wait+dtFlight)/w)
      let first=Infinity,enemy:Target|undefined
      const held=this.bodies[this.held]
      let parried=false
      if(s.returned){
        for(const actor of this.actors){
          if(actor.boss!==(this.stage===6)||actor.hp<=0)continue
          const at=sweepHit(past,s.p,temp.lerpVectors(actor.prev,actor.p,start),dest.lerpVectors(actor.prev,actor.p,end),actor.r+1.54)
          if(at<first){first=at;enemy=actor}
        }
        if(this.canAimHands)for(const h of this.exposedHands){
          const at=sweepHit(past,s.p,temp.lerpVectors(h.prev,h.p,start),dest.lerpVectors(h.prev,h.p,end),h.r+1.54)
          if(at<first){first=at;enemy=h}
        }
      }else{
        first=sweepHit(past,s.p,temp.lerpVectors(this.prev,this.pos,start),dest.lerpVectors(this.prev,this.pos,end),this.stage===6?3.17:2.79)
        // The pilot's damage radius can extend through a nearby bulkhead.
        // Check visibility at contact time. A blocked round keeps its real
        // path and hits the plate only when it reaches the metal.
        if(first<=1&&this.field){
          const point=nozzle.lerpVectors(past,s.p,first)
          const inward=temp.lerp(dest,first).sub(point)
          const reach=inward.length()
          if(reach>.0001&&this.field.intercept(this,point,inward.divideScalar(reach),reach))first=Infinity
        }
        if(held){
          const at=sweepHit(past,s.p,temp.copy(held.p).addScaledVector(held.v,-dt*(1-start)),dest.copy(held.p).addScaledVector(held.v,-dt*(1-end)),held.radius+1.3)
          if(at<=1&&at<=first){first=at;parried=true}
        }
      }
      if(span>.001&&first>0){
        path.normalize()
        const hit=this.field?.intercept(this,past,path,span*Math.min(1,first)+.00001)
        const chip=cutWreck(this.bodies,past,path,span,this.pos,this.held,this.stage>=2,dtFlight)
        if(chip&&chip.t<=first*span&&(!hit||chip.t<hit.d)){
          s.life=0
          s.p.copy(chip.point)
          this.chip(chip,path,s.returned)
          continue
        }
        if(hit){
          s.life=0
          s.p.copy(hit.p)
          this.melt(hit,path)
          continue
        }
      }
      if(first>1)continue
      s.p.lerpVectors(past,s.p,first)
      s.life=0
      if(enemy){
        if(this.strike(enemy,124,true,temp.copy(s.v).normalize()))this.markAt=this.now
        this.cue('burst',s.p,undefined,.87)
      }else if(parried){
        held.flash=1;held.v.addScaledVector(s.v,.27);this.cue('burst',s.p,undefined,.56)
      }else{
        this.damage(s.echo?16:this.stage===6?24:17)
      }
    }
  }
}
