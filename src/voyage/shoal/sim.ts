import type {Game} from '../../game'
import type {Mission} from '../types'
import {V,angleDiff,clamp,ease,smooth} from '../../math'
import {segmentHit} from '../../gravity'
import {COUNT,Fleet} from './fleet'
import {PaperBird} from './bird'
import {JET,CLEFT,NEEDLE,SCAR,FOUNT,RIM,EXIT,ICE,EMBER,WARM,altitude,axis,bed,width,leader,clinic,scar,guide,escape,jetRadius,ventRadius,floes,floe,shockPosition,moorings} from './course'

const delta=V(),aim=V(),before=V(),anchor=V(),temp=V()
const curtain=scar(.5,V())
const towSnap=108
const portOfCall=V(23,70,-SCAR+187)
const stride=8

// Age and flight belong to the player. Every skiff has its own reversible
// trajectory. The clinic keeps a much smaller record, as an unmoored rigid body.
export class Exodus implements Mission {
  readonly id='shoal'
  readonly title='The Exodus'
  phase=0
  since=0
  complete=false
  completedAt=Infinity
  readonly objective=V()
  targetRadius=27
  task=''
  hint=''
  progress:number|null=null
  get hostile(){return this.phase===6&&this.inRange}

  readonly fleet=new Fleet()
  readonly bird=new PaperBird()
  get paperBird(){return this.bird.returned}
  readonly mother=V()
  readonly ark=V()
  readonly drift=V()
  yaw=-.17
  readonly cover=portOfCall
  readonly strike=V()
  private readonly arc=new Float32Array(184*stride)
  private lastRow=-1
  private lastWarn=-100
  private lastLoss=-100
  private gripEdge=false
  private passedAt=Infinity
  private attachedAt=0
  private pushback=false
  private casualty=0
  private carried=0
  inRange=false
  side=1
  regroup=0
  breach=1
  rupturedAt=-100
  scrapeAt=-100
  readonly scrape=V()
  readonly normal=V()
  force=0
  surface:'ice'|'jet'|'plate'='ice'
  signaled=Infinity
  mendedAt=-100
  attached=false
  loose=false
  launched=false
  landed=-100
  tension=0
  cut=0
  readonly cutAt=new Float32Array(48).fill(-100)
  draft=0
  throttle=0
  lift=0
  readonly shock=V()
  readonly puncture=V()
  shatteredAt=-100
  repelledAt=-100
  repelled=false
  shockDistance=Infinity
  get shielded(){return this.shatteredAt>0}
  get afloat(){return this.fleet.live}
  get rescued(){return this.carried}
  get sailed(){return this.fleet.port+this.fleet.starboard}

  start(g:Game){
    this.since=g.now
    leader(g.world,this.mother)
    clinic(g.world,this.ark)
    this.fleet.reset(g,this)
    this.direct(g)
  }
  private phaseTo(g:Game,n:number){
    this.phase=n;this.since=g.now;this.passedAt=Infinity
    this.inRange=false
  }
  private signal(g:Game){
    if(this.phase!==0&&!this.regroup)return
    if(g.pos.distanceTo(this.objective)>63){
      if(g.now-this.lastWarn>.94){g.note('Move into the amber wake',1);this.lastWarn=g.now}
      return
    }
    g.siphonAt.copy(this.objective);g.lastDrain=g.now
    g.cue('drain',this.objective);g.ignite(this.objective,WARM,6)
    g.power=1;g.flash=.19;g.kick=.25;g.freezeCharge=1
    if(this.regroup){
      this.regroup=0
      this.fleet.reset(g,this)
      this.casualty=0
      this.passedAt=Infinity
      g.note('Signal restored  ·  All accounted for',2.05)
    }else{
      this.signaled=g.world
      this.phaseTo(g,1)
      g.note('2,048 ships have your signal',2.12)
    }
  }
  private tether(g:Game){
    if(this.phase!==4)return
    delta.subVectors(this.ark,g.pos)
    if(delta.length()>towSnap||delta.normalize().dot(g.forward)<.55){
      if(g.now-this.lastWarn>1.1){g.note('Reach for the hospital ship',1.12);this.lastWarn=g.now}
      return
    }
    this.phaseTo(g,5)
    this.attached=true;this.loose=true;this.launched=false
    this.attachedAt=g.now
    this.lastRow=-1;this.tension=0;this.arc.fill(0)
    g.ignite(this.ark,ICE,4);g.cue('grip',this.ark);g.kick=.19;g.power=.71
  }
  private unhook(g:Game){
    this.attached=false
    const d=this.ark.distanceTo(FOUNT)
    aim.subVectors(FOUNT,this.ark).normalize()
    const clear=g.forward.dot(aim)>.85||d<95
    this.launched=clear&&(this.tension>=.56||d<93)
    if(this.launched){
      this.drift.copy(aim).multiplyScalar(142+66*this.tension)
      g.flash=.18;g.kick=.43;g.power=1
      g.ignite(this.ark,WARM,6);g.cue('throw',this.ark,FOUNT,1)
      g.note('Ark away',1.1)
    }else{
      this.phaseTo(g,4)
      this.drift.clampLength(0,53)
      g.cue('blocked',this.ark)
      g.note(clear?'Too little momentum  ·  Grip again':'Aim for the updraft',1.66)
    }
    this.lastRow=-1
  }
  press(g:Game,key:string){
    if(this.complete)return
    if(key==='KeyE')this.signal(g)
    else if(key==='Mouse2')this.tether(g)
    else if(key==='Mouse0')this.lance(g,0)
  }
  private lance(g:Game,dt:number){
    const painting=this.phase===6&&this.inRange
    const ray=(SCAR+g.pos.z)/Math.max(.001,-g.forward.z)
    this.strike.copy(g.pos).addScaledVector(g.forward,painting?Math.min(630,ray):185)
    if(painting){
      // Compare the beam and the fracture in world space.
      // A stationary beam bores a hole one spot wide. A continuous stroke or
      // a succession of overlapping strokes carves an actual passage.
      scar(this.cut,aim)
      const reach=this.strike.distanceTo(aim)
      if(reach<49){
        const u=.5+(this.strike.x-axis(SCAR))/266
        const limit=clamp(u+.088)
        if(limit>this.cut){
          const cell=Math.floor(this.cut*this.cutAt.length)
          this.cut=Math.min(limit,this.cut+dt*1.36)
          for(let i=cell;i<Math.floor(this.cut*this.cutAt.length);i++)this.cutAt[i]=g.now
          g.markAt=g.now
          g.ignite(this.strike,EMBER,3.2)
        }
      }
    }
    if(g.now-g.lastLance>.148){
      g.lastLance=g.now;g.fire=1;g.kick=Math.max(g.kick,.082)
      anchor.copy(g.pos).addScaledVector(g.forward,2.42).addScaledVector(g.right,.79).addScaledVector(g.up,-.58)
      g.emitLance(anchor,this.strike,painting)
    }
  }
  private firstLeg(g:Game,w:number){
    const s=-g.pos.z,f=this.fleet
    if(this.regroup){
      if(g.input.absorb)this.signal(g)
      return
    }
    if(s<698&&Math.abs(g.pos.x-NEEDLE.x)>13)this.side=g.pos.x>NEEDLE.x?1:-1
    const grip=g.input.grab
    if(grip!==this.gripEdge){
      this.gripEdge=grip
      g.cue(grip?'grip':'notify',g.pos)
      g.power=.74;g.kick=.14
    }
    if(w>0&&f.live<COUNT-this.casualty){
      this.casualty=COUNT-f.live
      if(g.now-this.lastLoss>.79){
        this.lastLoss=g.now
        g.cue('burst',temp.set(axis(s),g.pos.y,this.phase===1?-JET:-CLEFT),undefined,.52)
        g.note('Ships slipping away  ·  Reverse time',1.31)
      }
    }
    if(w<=0)return
    const split=this.phase===1
    const crossed=split?
      Math.min(f.port,f.starboard)>COUNT*.303&&this.sailed>=f.live*.993&&s>JET+44:
      f.merged>f.live*.954&&s>CLEFT+34
    if(crossed&&f.live>=COUNT*.7){
      this.phaseTo(g,this.phase+1)
      g.power=.6;g.freezeCharge=1
      if(split){
        g.cue('heal',g.pos)
        g.note('Both wings clear',1.64)
      }else{
        g.cue('break',this.ark,undefined,1.48)
        g.note('Distress call  ·  Hospital ship',2.36)
        this.rupturedAt=g.world
        this.breach=.064
        g.ignite(this.ark,EMBER,5)
        g.kick=.29;g.flash=.19
      }
      return
    }
    // The return point stays on the safe side. Returning by hand lets the
    // player rewind a bad split before choosing to reconstruct the formation.
    if(s>(split?JET+83:CLEFT+78)){
      this.passedAt=Math.min(this.passedAt,g.world)
      if(g.world-this.passedAt>1.86){
        this.regroup=split?588:988
        g.note(split?'The wings missed the channel':'The wings hit the ice',2)
        g.cue('blocked',g.pos);g.power=.68;g.flash=.15
      }
    }else this.passedAt=Infinity
  }
  private sample(g:Game,w:number){
    const tick=Math.max(0,Math.floor(g.world*30))
    const i=tick%184*stride,a=this.arc
    if(w<0){
      if(this.lastRow!==-1&&a[i+7]===tick+1){
        this.ark.fromArray(a,i);this.drift.fromArray(a,i+3);this.yaw=a[i+6]
      }
    }else if(w>0&&this.lastRow!==tick){
      this.ark.toArray(a,i);this.drift.toArray(a,i+3)
      a[i+6]=this.yaw;a[i+7]=tick+1
      this.lastRow=tick
    }
  }
  private rescue(g:Game,dt:number,w:number){
    if(this.phase===3){
      const d=this.ark.distanceTo(g.pos)
      // The initial bolt rips the wards apart. Once the shock has passed,
      // escaping pressure prises a partial repair open more slowly.
      if(w>0)this.breach=clamp(this.breach+w*(.33+1.16*(1-smooth(.15,1.01,g.now-this.since))))
      // The reverse field reaches into the breach. Pull both cut decks to the
      // same proper time. Once closed the pressure lock latches irreversibly.
      if(w<0&&d<212)this.breach=clamp(this.breach+w*(g.age===0?.73:.34))
      if(!this.breach){
        this.phaseTo(g,4)
        this.mendedAt=g.now
        g.note('Pressure restored  ·  All wards alive',1.89)
        g.ignite(this.ark,ICE,5);g.cue('heal',this.ark);g.flash=.17;g.freezeCharge=1
      }
      return
    }
    if(this.phase===4&&g.input.grab)this.tether(g)
    if(this.attached&&!g.input.grab)this.unhook(g)
    before.copy(this.ark)
    if(this.attached){
      this.yaw+=angleDiff(this.yaw,-g.yaw)*ease(5.31,dt)
      // The tow is anchored in player time. Stopping the whole storm and
      // moving only the clinic is a valid way out.
      anchor.copy(g.pos).addScaledVector(g.forward,56+(.5+.5*Math.sin(g.now*1.67))*3)
        .addScaledVector(g.up,-8).addScaledVector(g.right,-3.8)
      delta.subVectors(anchor,this.ark)
      this.drift.addScaledVector(delta,dt*47).lerp(g.vel,ease(11.2,dt)).clampLength(0,175)
      this.ark.addScaledVector(this.drift,dt)
      aim.subVectors(FOUNT,this.ark).normalize()
      const velocity=g.vel.dot(aim)
      if(velocity>14&&g.now-this.attachedAt>.28)
        this.tension=clamp(this.tension+dt*velocity/141)
      else this.tension=clamp(this.tension-dt*.097)
      g.ignite(this.ark,ICE,1.4+this.tension)
    }else if(this.loose){
      if(w>0){
        if(!this.launched)this.drift.multiplyScalar(Math.exp(-w*1.5))
        this.ark.addScaledVector(this.drift,w)
        if(this.launched){
          const direction=Math.atan2(-this.drift.x,-this.drift.z)
          this.yaw+=angleDiff(this.yaw,direction)*ease(3.84,w)
        }else{
          // A dropped line drifts back into the channel. The pilot can reach
          // it again even after an attempted throw into the wall or the floor.
          const s=clamp(-this.ark.z,1290,SCAR-64),x=axis(s),r=width(s)-67
          this.ark.z=-s;this.ark.x=clamp(this.ark.x,x-r,x+r)
          this.ark.y=clamp(this.ark.y,bed(s)+37,altitude(s)+351)
        }
      }
      this.sample(g,w)
    }
    if(this.launched&&segmentHit(before,this.ark,FOUNT,33)){
      this.landed=g.now
      this.ark.copy(FOUNT)
      this.phaseTo(g,6)
      this.launched=false
      g.power=1;g.kick=.32;g.flash=.21
      g.cue('break',FOUNT,undefined,2.13);g.ignite(FOUNT,WARM,8)
      g.note('The fleet has your lance',2.56)
    }
  }
  private storm(g:Game,dt:number,w:number){
    const s=-g.pos.z
    if(this.phase===6){
      this.inRange=g.pos.distanceTo(curtain)<342
      if(this.cut>=1){
        this.phaseTo(g,7)
        g.cue('break',curtain,undefined,2.7)
        g.power=1;g.flash=.37;g.freezeCharge=1
        g.note('Fracture open  ·  Make a wake',2.39)
      }
      return
    }
    if(!this.shielded)this.breaker(g,dt,w)
    // The last lift comes from momentum. A time-accelerated run can make
    // the expanding magnetic wake even without the thruster boost.
    const along=-g.vel.z
    const rate=along*(g.mode===2?2.75:1)
    this.throttle=smooth(42,81,rate)
    this.draft=clamp(this.draft+dt*(this.throttle*Math.max(0,rate)/207-(1-this.throttle)*.12))
    const wind=smooth(RIM-307,RIM-4,s)
    if(w>0)g.vel.z+=dt*wind*(1-this.draft)*(g.input.boost||g.mode===2?61:369)
    if(s>RIM-87&&this.draft<.62&&!this.pushback){
      this.pushback=true
      g.cue('blocked',g.pos);g.kick=.21
      if(g.now-this.lastWarn>3){g.note('The wake needs speed',2);this.lastWarn=g.now}
    }
    if(this.pushback&&w>0){
      g.vel.z+=Math.max(0,124-g.vel.z)*ease(17,dt)
      if(s<RIM-319)this.pushback=false
    }
    if(s>=RIM&&this.draft>=.71&&w>0&&this.shielded){
      this.carried=this.afloat
      this.phaseTo(g,8)
      this.complete=true;this.completedAt=g.now
      g.power=1;g.kick=.41;g.flash=.26
      g.cue('drain',this.objective)
      g.note(this.afloat.toLocaleString('en-US')+' ships clear of the storm',3.2)
    }
  }
  // The compression wave is a curved sheet. Crossing its nose while time
  // runs normally throws the convoy back. Freeze or reverse the front and
  // let inertia carry you through. One breach discharges the whole sheet.
  private breaker(g:Game,dt:number,w:number){
    const dx=g.pos.x-this.shock.x,dy=g.pos.y-this.shock.y
    this.shockDistance=g.pos.z-this.shock.z+.00034*(dx*dx+dy*dy)
    const cold=w<0||g.mode===1
    if(this.repelled&&(cold||this.shockDistance>216))this.repelled=false
    if(this.shockDistance<24&&!this.repelled){
      this.puncture.copy(g.pos);this.puncture.z-=this.shockDistance
      if(cold){
        this.shatteredAt=g.now
        g.cue('heal',this.puncture);g.ignite(this.puncture,ICE,5.2)
        g.kick=.21;g.power=1;g.flash=.14
        g.note('The wave broke',1.16)
      }else{
        this.repelled=true;this.repelledAt=g.now
        g.freezeCharge=1;g.kick=.34;g.hurt=.44
        g.cue('blocked',this.puncture);g.ignite(this.puncture,EMBER,4)
        g.note('Freeze the wave before impact',1.77)
      }
    }
    if(this.repelled){
      g.vel.z+=Math.max(0,153-g.vel.z)*ease(19,dt)
      this.draft*=Math.exp(-dt*2.19)
    }
  }
  private impact(g:Game,speed:number,material:Exodus['surface']){
    if(speed<9||g.now-this.scrapeAt<.45)return
    this.scrapeAt=g.now
    this.surface=material
    this.force=clamp(speed/82,.21,1)
    this.scrape.copy(g.pos).addScaledVector(this.normal,-.38)
    g.hurt=Math.max(g.hurt,this.force*(material==='jet'?.61:.28))
    g.ignite(this.scrape,material==='ice'?ICE:EMBER,1.1+2.32*this.force)
    if(g.lastCollision!==g.now){
      g.kick=Math.max(g.kick,.52*this.force)
      g.lastCollision=g.now
      g.cue('impact',this.scrape,undefined,speed)
    }
  }
  private contact(g:Game,center:typeof delta,radius:number,material:Exodus['surface']){
    const last=g.lastCollision
    const touched=g.solid(center,radius)
    if(g.lastCollision!==last){
      this.normal.subVectors(g.pos,center).normalize()
      this.impact(g,g.speed,material)
    }
    return touched
  }
  private bounds(g:Game){
    const p=g.pos,v=g.vel
    const stop=this.phase<=2?(this.phase===1?1030:this.phase===2?1376:615):this.phase<=6?SCAR-91:RIM+373
    const s=clamp(-p.z,-226,stop),x=axis(s),r=width(s)-22
    const y=clamp(p.y,bed(s)+12,altitude(s)+389)
    let q=clamp(p.x,x-r,x+r)
    if(Math.abs(s-CLEFT)<132&&y<304){
      const throat=1-smooth(52,132,Math.abs(s-CLEFT))
      const radius=r+(ventRadius(g.world)-8-r)*throat
      q=clamp(q,30-radius,30+radius)
    }
    if(s!==-p.z){
      p.z=-s;v.z=0
      if(g.now-this.lastWarn>3&&this.phase<6){
        g.note('The flotilla needs your signal',1.51);this.lastWarn=g.now
      }
    }
    if(p.x!==q){
      if(Math.abs(v.x)>9&&g.now-this.scrapeAt>=.45){
        this.normal.set(Math.sign(q-p.x),0,0)
        this.impact(g,Math.abs(v.x),'ice')
      }
      p.x=q;v.x=0
    }
    if(y!==p.y){
      if(y>p.y&&v.y< -9&&g.now-this.scrapeAt>=.45){
        this.normal.set(0,1,0)
        this.impact(g,-v.y,'ice')
      }
      p.y=y;v.y=0
    }
    if(Math.abs(s-JET)<81){
      temp.copy(NEEDLE);temp.y=p.y
      const touched=this.contact(g,temp,jetRadius(g.world,g.age)+5,'jet')
      if(touched&&g.now-this.lastWarn>1.87){
        g.note('Stay clear of the column',1.74);g.hurt=.61;this.lastWarn=g.now
      }
    }
    if(s<399){
      for(const {base,hand} of moorings){
        if(Math.abs(p.z-base.z)>31||Math.abs(p.x-base.x)>58)continue
        temp.copy(base);temp.y=clamp(p.y,base.y-3,base.y+86)
        this.contact(g,temp,14.3,'plate')
        temp.copy(base);temp.y=clamp(p.y,base.y+79,base.y+108)
        this.contact(g,temp,7.84,'plate')
        const x=clamp((p.x-base.x)*hand,1,40)
        temp.set(base.x+x*hand,base.y+59,base.z+clamp(p.z-base.z,-8,8))
        this.contact(g,temp,7.2,'plate')
      }
    }
    if(s>2310){
      for(let i=0;i<floes.length;i++){
        const f=floes[i]
        if(Math.abs(f.base.z-p.z)>f.radius+28)continue
        this.contact(g,floe(i,g.world,temp),f.radius,'ice')
      }
    }
    if(!this.phase)this.contact(g,this.mother,13.4,'plate')
    if(this.phase>=3&&this.phase<=5&&!this.attached){
      // The old envelope spans both halves of the broken ship. Ease it
      // back just at the service lock, where the actual panel takes over.
      const port=this.phase===3?smooth(12,5,p.distanceTo(this.bird.slot))*this.breach:0
      this.contact(g,this.ark,27.5+8*this.breach-5.9*port,'plate')
      for(let side=-1;side<=1;side+=2){
        const dx=side*(16+14*this.breach)
        temp.set(dx*Math.cos(this.yaw)+4*Math.sin(this.yaw),side*7*this.breach,
          -dx*Math.sin(this.yaw)+4*Math.cos(this.yaw)).add(this.ark)
        this.contact(g,temp,18.5,'plate')
      }
    }
  }
  step(g:Game,dt:number,w:number){
    leader(g.world,this.mother)
    if(!this.loose){
      clinic(g.world,this.ark)
      this.yaw=.09*Math.cos(g.world*.19)-.26
    }
    shockPosition(g.world,this.shock)
    this.bounds(g)
    this.fleet.update(g,this,w)
    if(!this.complete){
      if(g.input.fire)this.lance(g,dt)
      if(!this.phase){
        if(g.input.absorb)this.signal(g)
      }else if(this.phase<=2)this.firstLeg(g,w)
      else if(this.phase<=5)this.rescue(g,dt,w)
      else this.storm(g,dt,w)
    }
    this.lift=this.landed>-90?smooth(0,5.1,g.now-this.landed):0
    if(this.phase>=6){
      this.ark.copy(FOUNT).addScaledVector(temp.set(-112,285,-52),this.lift)
      this.yaw+=angleDiff(this.yaw,.54)*ease(1.07,dt)
    }
    if(this.phase>=3&&this.phase<=6)this.bird.step(g,this,dt,w)
    const grip=this.bird.held||this.attached||this.phase<=2&&this.fleet.field>.08
    g.grip+=((grip?1:0)-g.grip)*ease(7.8,dt)
    this.direct(g)
  }

  private direct(g:Game){
    const s=-g.pos.z,f=this.fleet,p=this.objective
    const sailing=f.live>=1000?Math.floor(f.live/1000)+','+String(f.live%1000).padStart(3,'0'):String(f.live)
    this.progress=null
    this.targetRadius=25
    const fly=g.input.focus?'':'[G]   Follow'
    if(this.regroup){
      guide(this.regroup,this.side,p)
      this.task='Recover the scattered ships'
      this.hint=g.pos.distanceTo(p)<63?'[E]   Recall the fleet':'[G]   Fly back to the signal'
      return
    }
    if(this.phase===0){
      p.copy(this.mother).addScaledVector(temp.set(0,-2,1),8)
      this.task='Catch the lead ark'
      this.hint=g.pos.distanceTo(p)<63?'[E]   Borrow the signal':'[G]   Fly into the amber wake'
    }else if(this.phase===1){
      guide(clamp(s+139,450,991),this.side,p)
      this.task='Split the fleet  ·  '+sailing
      this.hint=g.mode===1?'[F]   Release the fleet':
        !g.input.grab?'Hold [Grip]   ·   [G]   Fly wide':
        !g.input.focus?'[G]   Bank wide   ·   Keep [Grip]':'Keep [Grip]   ·   [G]   Bank wide'
      this.progress=Math.min(1,this.sailed/Math.max(COUNT*.7,f.live*.993),Math.min(f.port,f.starboard)/(COUNT*.304))
    }else if(this.phase===2){
      guide(clamp(s+157,919,1323),this.side,p)
      this.task='Close ranks  ·  '+sailing
      this.hint=g.input.grab?'Release [Grip]   ·   Fold their wings':'[G]   Thread the ice cleft'
      this.progress=Math.min(1,f.merged/Math.max(COUNT*.7,f.live*.954))
    }else if(this.phase===3){
      p.copy(this.ark)
      this.targetRadius=67
      this.task='Mend the hospital ship'
      this.hint=g.pos.distanceTo(p)>212?'[G]   Approach the breach':
        g.input.rewind&&g.reverseSeconds<.09?'Release [R]   ·   Restore time':'Hold [R] + [G]   ·   Reverse the breach'
      this.progress=1-this.breach
      this.bird.guide(g,this)
    }else if(this.phase===4){
      p.copy(this.ark)
      this.targetRadius=55
      this.task='Take the ark in tow'
      this.hint=g.pos.distanceTo(p)>towSnap?'[G]   Reach the ark':
        temp.subVectors(p,g.pos).normalize().dot(g.forward)<.55?'[G]   Face the ark':'Hold [Grip]   ·   Take the bow'
    }else if(this.phase===5){
      p.copy(FOUNT)
      this.targetRadius=92
      this.task='Cast it into the updraft'
      this.progress=this.tension
      const ready=this.tension>=.56||this.ark.distanceTo(FOUNT)<93
      const aiming=this.ark.distanceTo(FOUNT)<95||g.forward.dot(temp.subVectors(FOUNT,this.ark).normalize())>.85
      this.hint=this.launched?(g.mode===1?'[F]   Resume time':g.mode===-1?'Release [R]   ·   Resume time':fly):
        !aiming?(g.input.focus?'Keep [Grip]   ·   [G]   Aim at the lift':'[G]   Aim at the lift   ·   Keep [Grip]'):
        ready?'Release [Grip]   ·   Launch':'Keep [Grip]   ·   [G]   Tow at speed'
    }else if(this.phase===6){
      this.task='Cut through the storm'
      if(this.inRange){
        scar(this.cut,p)
        this.targetRadius=184
        this.hint=g.input.fire&&!g.input.focus?'[G]   Guide the sweep   ·   Hold [Fire]':'Sweep [Fire] across the scar  ·  [G]   Aim'
        this.progress=this.cut
      }else{
        p.copy(this.cover)
        this.hint='[G]   Lead the fleet to the storm'
      }
    }else if(this.phase===7){
      escape(clamp(s+161,SCAR,3996),p)
      this.targetRadius=0
      this.task='Launch the migration'
      this.hint=g.mode===1?'[F]   Release the fleet':this.draft>.8?'[Boost] + [G]   Clear the rim':'[Boost] + [G]   Build a slipstream'
      this.progress=this.draft
      if(!this.shielded&&this.shockDistance<418){
        this.task='Cross the pressure wave'
        this.progress=1-smooth(24,418,this.shockDistance)
        if(g.mode===1)this.hint='[Boost] + [G]   Pierce the frozen wave'
        else if(g.mode===-1)this.hint=g.reverseSeconds>.01?'Hold [R] + [G]   ·   Fly through':'Release [R]   ·   Recover time'
        else if(this.repelled)this.hint='[G]   Turn back into the wave'
        else if(this.shockDistance>186)this.hint='[G]   Approach the white crest'
        else if(g.input.fast)this.hint='Release [T]   ·   [F]   Freeze the wave'
        else this.hint=g.freezeCharge<.3?'Hold [R]   ·   [G]   Reverse through it':'[F]   Freeze before impact'
      }
    }else{
      p.copy(EXIT)
      this.task='The Exodus  ·  '+sailing+' safe'
      this.hint=''
    }
  }
}
export function createMission(){return new Exodus()}
