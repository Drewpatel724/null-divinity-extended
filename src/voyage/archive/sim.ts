import {Quaternion,type Vector3} from 'three'
import type {Game} from '../../game'
import {V,clamp,ease,smooth,type Age} from '../../math'
import {axes} from '../../escapement'
import type {Mission} from '../types'
import {ASTER,BRANCH,ECHO,INDEX,KEEPER,LOCK,LOST,MOVEMENT,PORTALS,SPINE,VESPER,
  crosses,faceHit,migrate,nextCell,through,ward,wheelCenter,SHELTERS,WINDING,windingInverse,type Portal} from './fold'

export const AMBER=V(2.73,.89,.13),BLUE=V(.082,.99,2.15),MINT=V(.28,1.61,1.08),BLOOD=V(2.27,.21,.043)
export const ESCAPEMENT='escapement',LAST_NOTE='Aster’s echo'
export const FOLD_TIME=3.2, WIND_TIME=2.4
const tasks=[
  'Enter the shattered watch','Mend the memory of Aster','Follow the last signal',
  'Rewind the broken movement','Wind the escapement','Wake the five shelters',
  'Find the first universe','Draw the last fingers shut','Read the last imprint',''
]
const approach='[G]  Approach'
const d=V(),a=V(),b=V(),p=V(),turn=new Quaternion()
const forward=V(0,0,-1)

export function caption(address:number){
  if(address===INDEX)return '7,429 dead universes'
  if(address===LOST)return 'Aster  ·  No signal'
  if(address===VESPER)return 'Vesper  ·  Five shelters lost'
  if(address===LOCK)return 'The first hand'
  return 'Universe '+String(address).padStart(4,'0')
}
const stops=[INDEX,LOST,LOST,VESPER,VESPER,VESPER,VESPER,LOCK,LOCK,LOCK]
const ages:(Age|null)[]=[null,0,null,1,1,1,2,2,null,null]

/** Mechanical poses are functions of a signed clock or a committed catch.
 * Neither looking through a portal nor drawing the earlier age can advance them. */
export class Archive implements Mission{
  readonly id='archive' as const
  readonly title='The Archive of Dead Gods'
  phase=0
  complete=false
  objective=V()
  targetRadius=-10
  task=tasks[0]
  hint=''
  progress:number|null=null
  watchTime=0
  address=INDEX
  arrivals=0
  since=0
  began=0
  lastCrossing=-100
  seam=0
  mend=0
  carry=0
  heard=false
  rewind=0
  wind=0
  awake=0
  squeeze=0
  imprint=0
  exit=0
  lastShot=-100
  release=0
  strike=V()
  decoded=false
  pulse=-100
  private inspection=0
  private warned=-100
  private chargeStart=0
  private ejected=0
  private annotated=false
  get expected(){return stops[this.phase]}
  get offCourse(){return this.address!==this.expected}
  get requiredAge(){return this.offCourse?null:ages[this.phase]}
  get destination(){
    if(this.offCourse)return this.expected
    if(this.phase===0)return LOST
    if(this.phase===2)return VESPER
    if(this.phase===6)return LOCK
    return 0
  }
  get distinct(){return this.phase===4||this.phase===8}
  get echoOffered(){return !this.offCourse&&this.phase===2&&!this.heard}
  get grip(){return this.phase===1?this.mend:this.phase===7?this.squeeze:0}
  get turned(){return smooth(.04,1,this.rewind)}
  get locked(){return this.phase>=7&&!this.offCourse}
  get open(){return this.seam>.94}
  get closure(){return smooth(.03,1,this.squeeze)}
  start(g:Game){
    g.loan.register(ESCAPEMENT)
    g.loan.register(LAST_NOTE)
    this.began=this.since=g.now
    this.heard=g.journey.legacy.archiveEcho
    this.seam=1
    this.guide(g)
  }
  private beat(g:Game,point:Vector3,color=AMBER){
    g.cue('hinge',point);g.ignite(point,color,2.9)
    g.power=.84;g.kick=Math.max(g.kick,.2)
  }
  private progressTo(g:Game,phase:number){
    this.phase=phase;this.since=g.now
    this.guide(g)
  }
  private warn(g:Game,t:string){
    if(g.now-this.warned<1.82)return
    g.note(t,1.81);this.warned=g.now
  }
  private shot(g:Game){
    if(g.now-this.lastShot<.18)return
    this.lastShot=g.now
    const dial=this.address===VESPER&&!this.offCourse
    const struck=(dial||this.offCourse)&&faceHit(g.pos,g.forward,this.strike,dial)
    const live=struck&&!this.offCourse&&this.phase===5&&g.age===1&&g.stopped<=0&&
      !g.input.rewind&&g.pos.distanceTo(MOVEMENT)<65
    if(!struck)this.strike.copy(g.pos).addScaledVector(g.forward,410)
    g.fire=1;g.kick=.13;g.cue('fire',g.pos,this.strike)
    if(live){
      // A short travelling arc jumps to one shelter per returning impulse.
      this.awake=Math.min(5,this.awake+1)
      this.beat(g,this.strike,AMBER)
      if(this.awake===5){
        g.note('Five windows in the dark',2.7)
        this.progressTo(g,6)
      }
    }else if(this.offCourse&&struck&&!dial&&!this.decoded){
      this.decoded=true;this.pulse=g.now
      g.cue('sonar',this.strike);g.ignite(this.strike,BLUE,1.87)
      g.note('Each door is locked from our side.',3.1)
    }
  }
  private facing(g:Game,target:Vector3,alignment:number){
    d.subVectors(target,g.pos)
    return d.lengthSq()<4||d.normalize().dot(g.forward)>alignment
  }
  press(g:Game,key:string){
    if(this.complete||this.phase===9)return
    if(key==='Mouse0')this.shot(g)
    if(this.offCourse)return
    if(key==='Mouse2'&&this.grabbable(g)){
      g.cue('grip',this.objective)
      g.grip=.85
    }
    if(key!=='KeyE')return
    if(this.echoOffered&&g.pos.distanceTo(ECHO)<58){
      if(!g.loan.lend(g,LAST_NOTE,ECHO))this.warn(g,'Stop the fleet first')
    }else if(this.phase===4&&g.pos.distanceTo(MOVEMENT)<56&&g.age===1){
      if(!g.loan.has(ESCAPEMENT)){
        if(g.loan.lend(g,ESCAPEMENT,MOVEMENT))this.chargeStart=g.loan.clock(ESCAPEMENT)
        else this.warn(g,'Stop the other wheels first')
      }
    }else if(this.phase===8&&g.pos.distanceTo(KEEPER)<114&&this.imprint>=1){
      g.siphonAt.copy(KEEPER)
      g.cue('drain',KEEPER);this.beat(g,KEEPER,BLOOD)
      g.note('Something found another way through.',3.36)
      this.progressTo(g,9)
    }
  }
  private grabbable(g:Game){
    if(this.offCourse||g.wrong)return false
    const target=this.phase===1?ECHO:this.phase===7?KEEPER:null
    return !!target&&g.pos.distanceTo(target)<(this.phase===1?58:114)&&this.facing(g,target,.68)
  }
  private memories(g:Game,dt:number,w:number,grabbing:boolean){
    const near=g.pos.distanceTo(MOVEMENT)<56
    if(this.phase===1){
      this.mend=clamp(this.mend+(grabbing?dt/1.87:-dt*.39))
      if(this.mend>=1){
        this.beat(g,ECHO,BLUE);g.note('One last heartbeat on Aster',2.46)
        this.progressTo(g,2)
      }
    }else if(this.phase===2&&this.echoOffered){
      if(g.loan.has(LAST_NOTE)){
        this.carry=clamp(this.carry+g.loan.delta(LAST_NOTE)/1.58)
        if(this.carry>=1){
          this.heard=g.journey.legacy.archiveEcho=true
          this.beat(g,ECHO,MINT)
          g.note('Aster’s echo will travel with you.',2.48)
        }
      }else this.carry=Math.max(0,this.carry-dt)
    }else if(this.phase===3&&near&&g.age===1){
      // Releasing too early lets the plates drift apart again. Once a
      // pawl seats it does not reopen on the next tick of the universe.
      this.rewind=clamp(this.rewind-w/FOLD_TIME)
      if(this.rewind>=1){
        this.beat(g,MOVEMENT,BLUE)
        this.progressTo(g,4)
      }
    }else if(this.phase===4){
      if(g.loan.has(ESCAPEMENT)&&g.age===1){
        this.wind=clamp((g.loan.clock(ESCAPEMENT)-this.chargeStart)/WIND_TIME)
        if(this.wind>=1){
          this.beat(g,MOVEMENT,MINT)
          this.progressTo(g,5)
        }
      }else if(this.wind>0||g.loan.has(ESCAPEMENT)){
        this.wind=0
        if(g.loan.has(ESCAPEMENT))g.loan.recall()
        this.warn(g,'The spring slipped. Lend it another beat.')
      }
    }else if(this.phase===7){
      this.squeeze=clamp(this.squeeze+(grabbing?dt/3.34:-dt*.33))
      if(this.squeeze>=1){
        this.beat(g,KEEPER,AMBER);g.cue('pressure',KEEPER)
        g.note('All 7,429 of us held this door shut.',3.76)
        this.progressTo(g,8)
      }
    }else if(this.phase===8){
      this.imprint=clamp(this.imprint+w/4.25)
      if(this.imprint>.58&&!this.annotated){
        this.annotated=true
        g.cue('membrane',KEEPER)
      }
    }else if(this.phase===9){
      this.exit=clamp((g.now-this.since)/3.44)
      if(this.exit===1)this.complete=true
    }
  }
  private cross(g:Game,gate:Portal){
    const address=gate===SPINE?this.destination:nextCell(this.address)
    if(!address)return
    const main=gate===SPINE&&!this.offCourse
    migrate(g,gate,!!g.spatial)
    g.aim();g.nav.clear()
    this.arrivals++
    this.address=address
    this.lastCrossing=g.now
    this.ejected=g.pos.z<0?1:-1
    this.seam=0
    g.loan.recall()
    this.wind=this.phase<5?0:1
    if(main)this.progressTo(g,this.phase===0?1:this.phase===2?3:7)
    if(this.phase===1)this.mend=0
    if(this.phase===2&&!this.heard)this.carry=0
    if(this.phase===7)this.squeeze=0
    this.pulse=-100
    g.note(caption(address),2.66)
    g.cue('rush')
    g.kick=Math.max(.13,g.kick);g.power=.48
    this.guide(g)
  }
  private portals(g:Game,dt:number){
    const unlock=this.destination&&(this.offCourse||!g.wrong)
    this.seam=clamp(this.seam+dt*(unlock?1.17:-1.96))
    for(const portal of PORTALS){
      if(portal===BRANCH&&this.phase>=8)continue
      const isOpen=portal===BRANCH||this.open&&!!unlock
      const {radius:r,position:o}=portal
      if(isOpen&&crosses(g.prev,g.pos,portal)){this.cross(g,portal);return}
      // A swept test above handles a crossing even at full boost. The
      // aperture itself remains solid while its membrane is closed.
      through(d,g.pos,portal)
      const h=Math.hypot(d.x,d.y)
      if(Math.abs(d.z)>18||h>r+22)continue
      if(!isOpen&&h<r+2&&Math.abs(d.z)<1.6){
        const sign=Math.sign(through(a,g.prev,portal).z)||1
        g.pos.addScaledVector(portal.normal,1.62*sign-d.z)
        const v=portal.normal.dot(g.vel)
        if(v*sign<0)g.vel.addScaledVector(portal.normal,-v*1.22)
      }else if(h>r-1){
        const scale=r/SPINE.radius
        const rr=clamp(h,r+5*scale,r+16*scale)
        p.set(d.x*rr/h,d.y*rr/h,0).applyQuaternion(portal.rotation).add(o)
        g.solid(p,5*scale+.86)
      }
    }
  }
  private contacts(g:Game){
    if(this.address===LOST&&g.pos.distanceToSquared(ASTER)<110*110){
      g.solid(ECHO,2.08)
      for(const k of [-1,1]){
        ward(k,smooth(0,1,this.mend),g.world,p,turn)
        for(const x of [5.61,16]){
          a.set(x*k,0,0).applyQuaternion(turn).add(p)
          b.copy(forward).applyQuaternion(turn)
          const along=clamp(d.subVectors(g.pos,a).dot(b),-23,24)
          a.addScaledVector(b,along)
          g.solid(a,x===16?5.38:7.51)
        }
      }
    }
    if(this.address===VESPER){
      for(const window of SHELTERS){
        if(window.distanceToSquared(g.pos)>125*125)continue
        a.copy(window);a.z-=12;a.y+=clamp(g.pos.y-window.y,-22,56)
        g.solid(a,21.41)
      }
      d.subVectors(g.pos,MOVEMENT).applyQuaternion(windingInverse)
      if(Math.abs(d.z)<20&&Math.hypot(d.x,d.y)<32){
        a.copy(d);a.z=-.89
        a.applyQuaternion(WINDING).add(MOVEMENT)
        if(Math.hypot(d.x,d.y)<23.4)g.solid(a,4.31)
        for(let i=0;i<axes.length;i++){
          wheelCenter(i,this.turned,g.world,a).applyQuaternion(WINDING).add(MOVEMENT)
          g.solid(a,axes[i][2]+1.1)
        }
      }
    }
    if(this.locked)g.solid(KEEPER,24)
    // At distances beyond the nave a single unfolded repetition places
    // the pilot in the neighbouring address. Position and momentum remain
    // continuous in the covering space, and the main path always returns.
    if(this.phase>=8)return
    for(const i of [0,1,2]){
      const center=i===2?-190:0
      const x=g.pos.getComponent(i)-center
      if(Math.abs(x)<=1250)continue
      const shift=Math.sign(x)*2500
      g.pos.setComponent(i,g.pos.getComponent(i)-shift)
      g.prev.setComponent(i,g.prev.getComponent(i)-shift)
      this.address=nextCell(this.address)
      this.wind=this.phase<5?0:1
      if(!this.heard)this.carry=0
      if(this.phase===1)this.mend=0
      if(this.phase===7)this.squeeze=0
      this.seam=0
      g.nav.clear()
      this.arrivals++
      g.loan.recall()
      g.note(caption(this.address),1.91)
      this.lastCrossing=g.now
    }
  }
  step(g:Game,dt:number,w:number){
    if(this.complete)return
    this.watchTime=g.loan.clock(ESCAPEMENT)
    // Each drive pin has a catch. Reversing an unfinished stroke lets the
    // pin fall back to that catch. The previous windows stay open.
    if(this.release<this.awake){
      const catchAt=Math.floor(this.release)
      this.release=clamp(this.release+w/.167,catchAt,this.awake)
    }
    this.portals(g,dt)
    this.contacts(g)
    const grabbing=g.input.grab&&this.grabbable(g)
    g.grip+=((grabbing||g.loan.owner?1:0)-g.grip)*ease(8,dt)
    if(g.input.fire)this.shot(g)
    if(!this.offCourse)this.memories(g,dt,w,grabbing)
    if(this.phase===0&&!this.offCourse&&g.now-this.began>1.9&&!this.inspection){
      this.inspection=g.now
      g.note(caption(INDEX),2.75)
    }
    this.guide(g)
  }
  private guide(g:Game){
    this.progress=null
    this.task=this.offCourse?caption(this.address):tasks[this.phase]
    this.targetRadius=-11
    this.objective.copy(SPINE.position)
    const wrong=g.wrong
    if(this.destination){
      // A pilot arriving from the rim needs an oblique approach. Giving
      // focus a waypoint on the near side avoids dragging it into metal.
      const side=Math.sign(g.pos.z-SPINE.position.z)||this.ejected||1
      if(Math.abs(g.pos.z-SPINE.position.z)<60&&Math.hypot(g.pos.x,g.pos.y)>SPINE.radius-7){
        this.objective.z+=side*112
      }
      if(this.offCourse)this.hint=!this.decoded&&g.now-this.lastCrossing>3?
        '[Fire]  Sound the gold  ·  [G]  Return':'[G]  Gold returns  ·  Blue explores'
      else if(this.phase===0)this.hint='[G]  Enter gold  ·  Blue explores'
      else if(this.phase===2){
        const near=g.pos.distanceTo(ECHO)<58
        this.hint=this.echoOffered&&near?(g.loan.has(LAST_NOTE)?'Hold still  ·  Listen':
          g.stopped?'[E]  Keep her echo   ·   [G]  Leave':'[F]  Keep her echo   ·   [G]  Leave'):'[G]  Fly through the watch'
        if(this.carry>0&&!this.heard)this.progress=this.carry
      }else{
        this.hint=wrong?'[3]  Find the Future':'[G]  Cross the last watch'
        if(wrong)this.targetRadius=82
      }
      return
    }
    // Behind a shut watch the straight line to a restored artefact can
    // run through the dial. Plot a two-leg approach via its outer edge.
    if(g.pos.z<SPINE.position.z+21){
      const side=g.pos.x<0?-1:1
      const rear=Math.abs(g.pos.x)<107&&g.pos.z<SPINE.position.z
      this.objective.set(side*137,-24,SPINE.position.z+(rear?-21:91))
      this.targetRadius=2
      this.hint=approach
      return
    }
    if(this.phase===1){
      this.objective.copy(ECHO);this.targetRadius=31
      this.progress=this.mend
      this.hint=g.pos.distanceTo(ECHO)>=58?approach:wrong?'[1]  Aster in the Past':'Hold [Grip]  Join the two wards'
    }else if(this.phase<=5){
      this.objective.copy(MOVEMENT);this.targetRadius=35
      if(g.pos.distanceTo(MOVEMENT)>=56)this.hint=approach
      else if(wrong)this.hint='[2]  Return to the Present'
      else if(this.phase===3)this.hint=g.reverseSeconds+.001<(1-this.rewind)*FOLD_TIME?
        'Release [R]  Let the watch run':'Hold [R]  Reseat the gears'
      else if(this.phase===4)this.hint=g.loan.has(ESCAPEMENT)?'The escapement is turning':
        g.stopped?'[E]  Lend a beat':'[F]  Stop the other wheels'
      else this.hint=g.stopped?'[F]  Release the spring':g.input.rewind?'Release [R]  Run the watch':
        'Hold [Fire]  Strike the dial'
      this.progress=this.phase===3?this.rewind:this.phase===4?this.wind:this.awake/5
    }else{
      this.objective.copy(KEEPER);this.targetRadius=91
      if(this.phase===9){this.hint='';return}
      this.progress=this.phase===7?this.squeeze:this.imprint
      if(g.pos.distanceTo(KEEPER)>=114)this.hint=approach
      else if(this.phase===7)this.hint=wrong?'[3]  Reach into the Future':'Hold [Grip]  Close the breach'
      else this.hint=this.imprint>=1?'[E]  Take the imprint':g.stopped?'[F]  Let time pass':''
    }
  }
}
export function createMission(){return new Archive()}
