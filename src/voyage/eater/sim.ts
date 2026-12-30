import type {Vector3} from 'three'
import {V,clamp,smooth,ease,type Age} from '../../math'
import type {Game} from '../../game'
import type {Mission} from '../types'
import {Assist,cradle,sun,sunRadius,moonRadius} from './assist'
import {Wake} from './wake'
import {heart,egg,root,bypass,thorn,bulb,ice,copper,blood,gate,lee,shoal,lips,plane,contact,field,artery} from './anatomy'

const ray=V(),muzzle=V(),force=V(),impact=V()
const BIG=19999,rate=37,full=234
export const beatLength=2.73,hatchLength=1.73
const heartID='heart',eggID='brood'
const endView=V(-31,60,-4000)
export class Eater implements Mission {
  readonly id='eater'
  readonly title='The Eater of Light'
  readonly objective=V()
  readonly orbit=new Assist()
  readonly disabled=[-100,-100]
  readonly struck=[-100,-100]
  private readonly previousStrike=[-100,-100]
  private readonly trail=new Wake()
  readonly flare=V()
  readonly pulse=V()
  phase=0
  complete=false
  since=0
  task=''
  hint=''
  targetRadius=0
  progress:number|null=null
  requiredAge:Age|null=null
  hostile=false

  pulling=false
  speed=32
  fault=false
  ignition=0
  open=0
  brood=false
  hatch=0
  emerged=0
  wake=0
  beat=0
  flux=0
  routed=false
  release=0
  private hit=-100
  private warned=-100
  private ignitionAt=Infinity
  private lastKnock=-100
  private lastBeat=-1
  private ring=-1
  private borrowed=false
  private fireEdge=false

  get inBand(){return this.orbit.strike==='star'}
  get offspring(){return clamp(this.hatch/hatchLength)}
  get systole(){return clamp(this.beat/beatLength)}
  get exposed(){return this.phase===11}
  get hideBearing(){return this.phase===12}
  get sealed(){return this.phase<4}
  start(g:Game){
    g.pos.set(-387,127,925)
    g.yaw=.225
    g.pitch=-.08
    this.since=g.now
    g.loan.register(heartID);g.loan.register(eggID)
    this.flare.copy(sun)
    this.pulse.copy(heart)
    this.direct(g)
  }

  private enter(g:Game,n:number){
    this.since=g.now
    this.phase=n
    if(n===7||n===8)g.freezeCharge=1
    if(n===9)this.flux=0
    if(n===5){
      g.cue('membrane',lips,undefined,1)
      g.kick=.24;g.power=.32
    }
  }
  private warn(g:Game,text:string){
    if(g.now-this.warned>1.3){this.warned=g.now;g.note(text,1.52)}
  }
  private facing(g:Game,p:Vector3){
    return ray.subVectors(p,g.pos).normalize().dot(g.forward)>(g.aimAssist?.84:.93)
  }
  private near(g:Game,p:Vector3,reach:number){
    return g.pos.distanceToSquared(p)<reach*reach&&this.facing(g,p)
  }
  press(g:Game,key:string){
    if(this.complete)return
    if(g.loan.has(heartID)&&g.age!==0)g.loan.recall()
    if(key==='KeyE')this.lend(g)
    if(key==='Mouse0')this.fire(g)
    if(key==='Mouse2')this.grab(g)
  }
  private lend(g:Game){
    const save=this.phase===7
    if(!save&&this.phase!==8)return
    const target=save?egg:heart
    if(!this.near(g,target,138))return
    if(!save&&g.age!==0){this.warn(g,'The first heart is in the Past');return}
    if(!g.loan.lend(g,save?eggID:heartID,target))this.warn(g,'Stop time first')
  }
  private grab(g:Game){
    if(this.phase!==1||this.pulling||!this.near(g,cradle,234)||g.input.rewind)return
    this.pulling=true;g.cue('grip',cradle);g.lastGrip=g.now
    g.kick=.21;g.ignite(cradle,ice,3)
  }
  private fire(g:Game){
    if(g.now-this.hit<.33)return
    this.hit=g.now
    const i=this.phase===5?0:this.phase===6?1:-1
    const lobe=i<0?null:i===0?thorn:bulb
    const aimed=lobe&&this.near(g,lobe,493)
    const leave=this.phase===7&&this.near(g,egg,138)
    const shot=this.exposed&&this.near(g,root,197)&&g.age===1
    const hit=shot||leave||!!aimed
    if(shot){
      impact.copy(root)
      this.enter(g,12)
      g.cue('break',impact,undefined,2.2);g.cue('membrane',impact,undefined,1)
      g.power=1;g.kick=.67;g.flash=.36
    }else if(leave){
      impact.copy(egg)
      // A partly wound clutch may still be abandoned. Revoke its loan
      // and retract even the partially formed brood before leaving.
      this.hatch=0
      this.brood=g.journey.legacy.brood=false
      g.loan.recall()
      this.enter(g,8)
      g.cue('break',impact,undefined,.6)
      g.note('The brood stays behind',1.8)
    }else if(aimed){
      impact.copy(lobe)
      if(this.disabled[i]-g.world<.4){
        this.previousStrike[i]=this.struck[i]
        this.struck[i]=g.world;this.disabled[i]=g.world+7
        g.cue('membrane',impact,undefined,.6);g.kick=.18
        g.note('Tidal pull weakened',1.1)
      }
    }else{
      impact.copy(g.pos).addScaledVector(g.forward,326)
      const target=this.phase<3?cradle:this.phase<5?lips:this.phase===8?heart:this.phase<11?bypass:root
      if(this.near(g,target,431)){
        impact.copy(target)
        this.warn(g,'The shell scatters light')
      }
      g.kick=.087
    }
    g.fire=1;g.lastLance=g.now
    if(g.spatial)muzzle.copy(g.pos).add(g.spatial.fire)
    else muzzle.copy(g.pos).addScaledVector(g.forward,1.7).addScaledVector(g.right,.58).addScaledVector(g.up,-.42)
    g.emitLance(muzzle,impact,shot)
    g.cue(hit?'hit':'blocked',impact)
    g.ignite(impact,hit?ice:blood,hit?3.5:1.7)
  }

  private wind(g:Game,dt:number){
    if(this.phase===0&&g.pos.distanceTo(cradle)<216)this.enter(g,1)
    if(this.phase!==1)return
    if(g.input.grab)this.grab(g)
    if(!this.pulling)return
    if(g.input.grab){
      if(this.speed===full)return
      const old=this.inBand
      this.speed=Math.min(full,this.speed+rate*dt)
      this.orbit.cast(this.speed)
      if(old!==this.inBand){
        g.ignite(cradle,this.inBand?copper:blood,1.4)
        g.cue(this.inBand?'notify':'blocked',cradle)
      }
    }else{
      this.pulling=false
      this.enter(g,2)
      g.cue('throw',cradle,this.orbit.moon,1)
      g.power=.77;g.kick=.34
    }
  }
  private flight(g:Game,w:number){
    const flight=this.orbit
    if(this.fault&&w>=0)return
    flight.seek(flight.time+w)
    if(w<0&&flight.time===0){
      this.fault=false;this.speed=32;flight.cast(this.speed)
      this.enter(g,1)
      g.ignite(cradle,ice,2);g.cue('notify',cradle)
      return
    }
    if(flight.time>=flight.duration&&w>0){
      if(!this.inBand){
        this.fault=true;g.cue('blocked',flight.cursor)
        g.note(flight.strike==='moon'?'The shard struck the moon':'The shard missed the flare',2)
        g.kick=.21;g.hurt=.2
      }else{
        this.enter(g,3);this.ignitionAt=g.world
        g.cue('burst',flight.cursor,undefined,2.1);g.ignite(flight.cursor,copper,7)
        g.kick=.46;g.flash=.25
      }
    }
  }
  private eruption(g:Game){
    // The impact ionises a closed field line rooted in the gill. Once the
    // aperture has latched, reversing the flare cannot crush a player inside.
    const t=this.ignition=Math.max(this.phase>=4?3.6:0,g.world-this.ignitionAt)
    const f=clamp(t/2.67)
    this.flare.lerpVectors(this.orbit.impact,lips,f)
    this.flare.y+=111*Math.sin(Math.PI*f)
    this.open=smooth(2.11,3.6,t)
    if(this.phase===3&&t>=3.6){
      this.enter(g,4);g.kick=.28
      g.ignite(lips,copper,5);g.cue('membrane',lips,undefined,1)
    }
  }

  private current(g:Game,dt:number){
    if(g.pos.z>=plane)return
    // Gravity remains a field in stasis. A pulse can suppress a well,
    // or the pilot can spend a little more time holding the outside line.
    const acceleration=field(g.pos,g.world,this.disabled,force)
    g.vel.addScaledVector(acceleration,dt)
    if(this.phase===4&&g.pos.z<plane-13)this.enter(g,5)
    if(this.phase===5&&g.pos.z<thorn.z-12)this.enter(g,6)
    if(this.phase===6&&g.pos.z<bulb.z-12)this.enter(g,7)
    if(this.phase===7||this.phase===8){
      const save=this.phase===7
      const id=save?eggID:heartID
      const target=save?egg:heart
      if(g.loan.has(id)&&(save||g.age===0)){
        const delta=g.loan.delta(id)
        if(save)this.hatch+=delta
        else this.beat+=delta
        const knock=Math.floor((save?this.hatch:this.beat)*2.3)
        if(knock!==this.lastBeat){
          g.cue('membrane',target,undefined,.64)
          g.ignite(target,save?ice:copper,1.6)
          this.lastBeat=knock
        }
        if(save?this.offspring>=1:this.systole>=1){
          if(save){
            this.brood=g.journey.legacy.brood=true
            this.enter(g,8);g.note('They’ll follow your light',2)
          }else this.enter(g,9)
          g.loan.recall()
          g.power=1;g.kick=.21;g.flash=.1
          g.cue('heal',target)
        }
      }
    }
  }
  private backflow(g:Game,w:number){
    const old=this.flux
    // A feeding pulse moves down an artery to the filter. In the Future the
    // healed branch catches its return. Receding is essential to the valve.
    this.flux=clamp(old+w*.26)
    artery(this.flux,this.pulse)
    if(this.phase===9&&this.flux>=.98)this.enter(g,10)
    if(this.phase===10&&g.age===2&&w<0&&old>.36&&this.flux<=.36){
      this.routed=true
      this.enter(g,11)
      g.cue('breath',this.pulse,undefined,.8);g.cue('break',root,undefined,.61)
      g.ignite(this.pulse,copper,5);g.kick=.31;g.power=.8
    }
  }
  step(g:Game,dt:number,w:number){
    // Strike cooldown is 6.6 s, so only one earlier suppression can
    // overlap the 5.8 s rewind horizon. Discard the erased strike.
    if(w<0)for(let i=0;i<2;i++)if(g.world<this.struck[i]){
      this.struck[i]=this.previousStrike[i]
      this.disabled[i]=this.struck[i]+7
      this.previousStrike[i]=-100
    }
    if(g.loan.has(heartID)&&g.age!==0)g.loan.recall()
    if(!this.complete&&g.input.absorb&&!this.borrowed)this.lend(g)
    this.borrowed=g.input.absorb
    if(!this.complete&&g.input.fire&&!this.fireEdge)this.fire(g)
    this.fireEdge=g.input.fire
    if(this.phase<=1)this.wind(g,dt)
    if(this.phase===2)this.flight(g,w)
    if(this.phase>=3)this.eruption(g)
    g.solid(sun,sunRadius+8)
    g.solid(this.orbit.moon,moonRadius+3)
    if(this.phase<2)g.solid(cradle,17)
    contact(g,this.phase>=4?this.open:0,this.disabled,this.brood||this.phase<=7,this.phase<12)
    this.current(g,dt)
    if(this.phase===9||this.phase===10)this.backflow(g,w)
    if(this.brood){
      this.wake=this.trail.step(w,clamp(egg.z-g.pos.z+108,0,938))
      this.emerged=this.trail.time
    }
    if(this.phase===12){
      this.release=Math.max(this.complete?4.6:0,this.release+w)
      if(this.release>=4.6)this.complete=true
    }
    if(this.phase<12&&g.pos.z<plane&&w>0){
      const beat=Math.floor(g.world*.43)
      if(beat!==this.ring&&g.now-this.lastKnock>1.35){
        this.ring=beat;this.lastKnock=g.now
        const p=this.phase<7?bulb:this.phase<9?heart:root
        g.cue('membrane',p,undefined,.26)
      }
    }
    g.grip+=((this.pulling?1:0)-g.grip)*ease(9,dt)
    this.direct(g)
  }

  private direct(g:Game){
    const p=this.objective
    this.targetRadius=0;this.requiredAge=null;this.progress=null;this.hostile=false
    const age=(a:Age)=>{
      this.requiredAge=a
      return a!==g.age?['[1]   Find the first heart','[2]   Face the living tether','[3]   Find the return valve'][a]:''
    }
    const paused=g.mode===1?'[F]   Resume time':g.mode===-1?'Release [R]   ·   Let time flow':''
    switch(this.phase){
      case 0:
      case 1:
        p.copy(cradle);this.targetRadius=159
        this.task='Slingshot the shard into the sun'
        if(!this.pulling)this.hint=!this.near(g,p,211)?'[G]   Skim the carapace':paused||'Hold [Grip]   ·   Draw the shard'
        else{
          this.progress=clamp((this.speed-32)/(full-32))
          this.hint=this.inBand?'Release [Grip]   ·   Strike the sun':
            this.orbit.strike==='moon'?'Release [Grip]   ·   Then rewind':'Hold [Grip]   ·   Wait for gold'
        }
        break
      case 2:
        p.copy(this.orbit.cursor);this.targetRadius=BIG
        this.task=this.fault?'Recover the shard':'Ride the gravity assist'
        this.progress=this.orbit.time/this.orbit.duration
        this.hint=this.fault||g.mode===-1?g.input.rewind&&g.reverseSeconds<.01?
          'Release [R]   ·   Recover time':'Hold [R]   ·   Return the shard':paused||'[G]   Follow the shard'
        break
      case 3:
        p.copy(this.flare);this.targetRadius=BIG
        this.task='Open the gill';this.progress=this.open
        this.hint=paused||'[G]   Follow the eruption'
        break
      case 4:
        p.copy(gate)
        if(g.pos.z>plane&&Math.hypot(g.pos.x,g.pos.y-lips.y)>125)p.z=plane+47
        this.task='Enter the Eater'
        this.hint='[G]   Fly through the gill'
        break
      case 5:
      case 6:{
        const i=this.phase-5
        p.copy(i?shoal:lee);p.z-=95
        this.task=i?'Pass the second well':'Pass the first well'
        this.hint=this.disabled[i]>g.world?'[G]   Fly through the lee':this.near(g,i?bulb:thorn,493)?'[G]   Skirt  ·  [Fire]   Weaken the well':'[G]   Skirt the pull'
        break
      }
      case 7:
      case 8:{
        const save=this.phase===7
        const recipient=save?eggID:heartID
        p.copy(save?egg:heart)
        this.targetRadius=91
        this.task=save?'The brood is trapped':'Wake the bypass heart'
        this.progress=save?this.offspring:this.systole
        this.hint=!save&&g.mode===1&&g.age!==0?'[F]   Resume time':!this.near(g,p,132)?(save?'[G]   Fly to the eggs':'[G]   Approach the second heart'):
          (!save&&age(0))||(g.loan.has(recipient)?(save?'Wait for the hatch':'Listen for a second beat'):
          (g.stopped<=0?save?'[F]   Rescue  ·  [Fire]   Leave them':'[F]   Freeze the great heart':
            save?'[E]   Lend time to the brood':'[E]   Lend time to the small heart'))
        break
      }
      case 9:
      case 10:
        p.copy(bypass);this.targetRadius=101
        this.task=this.phase===9?'Trace the feeding pulse':'Reverse the feeding pulse'
        this.progress=this.flux
        this.hint=g.mode===1?paused:
          age(2)||(this.phase===9?paused||'[G]   Follow the artery':
          this.flux<=.36||g.input.rewind&&g.reverseSeconds<.01?'Release [R]   ·   Refill the artery':
          'Hold [R]   ·   Return the flare')
        break
      case 11:
        p.copy(root);this.targetRadius=137
        this.task='Cut the exposed tether'
        this.hostile=true
        this.hint=paused||age(1)||(!this.near(g,p,182)?'[G]   Face the tether':'[Fire]   Sever the gold filament')
        break
      default:
        p.copy(endView);this.targetRadius=BIG
        this.task=this.brood?'The young take flight':'A star released'
        this.progress=null
        this.hint=paused
    }
    if(this.phase>=5&&this.phase<12&&g.pos.z>=plane){
      p.copy(gate)
      if(Math.hypot(g.pos.x,g.pos.y-lips.y)>125)p.z=plane+47
      this.targetRadius=0
      this.hint='[G]   Return through the gill'
    }
  }
}
export function createMission(){return new Eater()}
