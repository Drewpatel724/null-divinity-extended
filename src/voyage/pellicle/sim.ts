import type {Game} from '../../game'
import {V,clamp,ease,smooth,type Age} from '../../math'
import type {Mission} from '../types'
import {
  arrival,arch,inner,outer,source,eye,pupil,nerve,tangent,direction,length,depth,
  current,outlet,ice,heart,gold,sea,bore,face
} from './frame'
import {approach,constrain,forest} from './contact'

const to=V(),test=V(),origin=V(),inward=V()
const lower=205,upper=272,rest=244
const band=56

export class Pellicle implements Mission {
  readonly id='pellicle'
  readonly title='The Hollow Saint'
  phase=0
  complete=false
  task=''
  hint=''
  requiredAge:Age|null=null
  objective=arch.clone()
  targetRadius=16
  get transmission(){return this.phase===0?0:this.phase<=2?1:this.phase<=5?2:3}
  get progress(){
    if(this.phase===2)return clamp(1-this.offset/Math.max(1,this.distance+this.range))
    if(this.phase===4)return clamp(this.stretch/lower)
    if(this.phase===7)return this.passage
    return null
  }

  inside=false
  callFrom=V()
  pulse=0
  distance=0
  range=0
  echo=0
  offset=0
  enteredAt=Infinity
  caughtAt=Infinity
  caught=V()
  get audible(){return this.phase===2&&this.echo>=0&&Math.abs(this.offset)<band}
  get missed(){return this.phase===2&&this.offset<=-band}
  hand=V()
  draw=direction.clone()
  displacement=V()
  knot=nerve.clone()
  travel=0
  stretch=0
  get tuned(){return this.phase===4&&this.stretch>=lower&&this.stretch<=upper}
  get strained(){return this.phase===4&&this.stretch>upper}
  pluckAt=Infinity
  private speed=0
  private velocity=V()
  wakeAt=Infinity
  awake=0
  passage=0
  clearedAt=Infinity
  flare=V()
  flareAt=-Infinity
  private fired=-Infinity
  private sent=-Infinity
  private mark=-Infinity

  start(g:Game){
    g.pos.copy(arrival)
    g.yaw=g.aimAssist?-.31:-.088
    g.pitch=.073
    this.guide(g)
  }
  press(g:Game,key:string){
    if(this.complete)return
    if(key==='KeyE')this.send(g)
    if(key==='Mouse2')this.grip(g)
    if(key==='Mouse0')this.light(g)
  }

  private send(g:Game){
    if(!this.inside||g.now-this.sent<.38||this.phase!==1&&!this.missed)return
    this.sent=g.now
    this.phase=2
    this.pulse=0
    this.callFrom.copy(g.pos)
    this.distance=this.callFrom.distanceTo(source)
    this.echo=-this.distance
    this.offset=2*this.distance
    g.power=.83
    g.ignite(g.pos,ice,1.8)
    g.cue('ward',g.pos)
  }
  private grip(g:Game){
    if(!this.inside)return
    if(this.audible){
      this.phase=3
      this.caughtAt=g.world
      this.caught.copy(g.pos)
      g.power=1
      g.grip=.58
      g.ignite(g.pos,gold,2.6)
      g.cue('grip',g.pos)
      g.note('Echo caught',1.4)
      return
    }
    if(this.phase!==3)return
    const d=to.subVectors(nerve,g.pos).length()
    if(d>68||d>35&&to.normalize().dot(g.forward)<.49)return
    this.phase=4
    this.draw.copy(direction)
    // Close grabs must pull out from the side the pilot is touching.
    // Drawing through the knot would pin the pilot against the strand.
    to.subVectors(g.pos,nerve).projectOnPlane(tangent)
    if(to.lengthSq()<38*38&&to.dot(direction)<0)this.draw.copy(to).normalize()
    this.hand.copy(g.pos)
    this.knot.copy(nerve)
    this.pluckAt=Infinity
    this.displacement.setScalar(0)
    this.velocity.setScalar(0)
    this.stretch=this.travel=0
    g.grip=.51
    g.power=.61
    g.cue('grip',nerve)
    g.ignite(nerve,ice,1.7)
  }

  private pull(g:Game,dt:number){
    if(!g.input.grab){
      // Preserve the shape at release. Insufficient tension launches a
      // real low energy wave but the ends stay dark for a second attempt.
      const ok=this.tuned
      this.pluckAt=g.world
      this.speed=(131+Math.sqrt(this.stretch)*3.91)/length
      this.phase=ok?5:3
      g.cue('throw',this.knot,eye,ok?1:.2)
      g.ignite(this.knot,ok?gold:heart,ok?3.2:1.2)
      if(ok){
        g.markAt=g.now
        g.power=.91
        g.kick=.18
        g.note('The nerve sings',1.47)
      }else g.note(this.stretch<lower?'Too slack  ·  Pull farther':'Too tight  ·  Release in gold',1.9)
      return
    }
    // Only transverse displacement does work. The field driving the
    // nerve behaves as a damped spring and pushes back on the pilot.
    to.subVectors(g.pos,this.hand).projectOnPlane(tangent)
    const d=to.length()
    if(d>44)this.draw.copy(to).divideScalar(d)
    to.clampLength(0,389)
    this.velocity.addScaledVector(to,182*dt).addScaledVector(this.displacement,-182*dt)
      .multiplyScalar(Math.exp(-24*dt))
    const previous=this.tuned
    this.displacement.addScaledVector(this.velocity,dt)
    this.stretch=this.displacement.length()
    this.knot.copy(nerve).add(this.displacement)
    const force=clamp(this.stretch/rest,0,1.59)
    g.vel.addScaledVector(this.draw,-dt*11*force*force)
    if(this.tuned&&!previous&&g.now-this.mark>.59){
      this.mark=g.now
      g.cue('notify',this.knot)
      g.ignite(this.knot,gold,1.1)
    }
  }

  // Firing into the dark leaves a short-lived feeding light. The
  // photophores will cluster there even when the pilot is stationary.
  private light(g:Game){
    if(g.now-this.fired<.39)return
    this.fired=g.now
    this.flareAt=g.world
    g.fire=1
    g.kick=.068
    const inside=this.inside&&this.phase!==7
    this.flare.copy(g.pos).addScaledVector(g.forward,4)
    for(let d=6;d<=318;d+=4){
      test.copy(g.pos).addScaledVector(g.forward,d)
      const r=test.length()
      const edge=inside?inner-5:outer+6
      if(inside&&test.y<sea(test.x,test.z,g.world)+3)break
      if(inside&&test.z<face(Math.hypot(test.x,test.y-eye.y))+6)break
      if((inside?r>edge:r<edge)&&this.phase!==7&&
        Math.atan2(Math.hypot(test.x,test.y),test.z)>bore(Math.atan2(test.y,test.x)))break
      this.flare.copy(test)
    }
    origin.copy(g.pos).addScaledVector(g.forward,2).addScaledVector(g.up,-.54).addScaledVector(g.right,.8)
    g.emitLance(origin,this.flare)
    g.ignite(this.flare,ice,1.64)
  }
  private guide(g:Game){
    const o=this.objective
    this.requiredAge=this.phase>=6?2:null
    if(this.complete){
      this.task='Passage to the Iris'
      this.hint=''
      o.copy(outlet)
      this.targetRadius=0
    }else if(this.phase===0||!this.inside){
      this.task=this.phase===0?'Enter the torn hull':'Return through the breach'
      this.hint=g.input.focus?'[Boost] Fly faster':'[G] Follow the breach'
      approach(g,o)
      this.targetRadius=13
    }else if(this.phase===1){
      this.task='Call into the darkness'
      this.hint='[E] Send a sound wave'
      o.copy(source)
      this.targetRadius=47
    }else if(this.phase===2){
      this.task=this.missed?'Recall the echo':'Catch the reflected wave'
      this.hint=this.missed?'[R] Reverse  ·  [E] Call again':this.audible?'[Grip] Catch it now':
        this.echo<0?'Hold [G] and [Grip] to intercept':
        g.input.grab?'Keep holding [Grip]':'Hold [Grip] for the echo'
      o.copy(source)
      this.targetRadius=38
    }else if(this.phase===3){
      this.task='Reach the singing nerve'
      this.hint=g.pos.distanceToSquared(nerve)>101*101?'[G] Follow the gold strand':'Hold [Grip] to take the nerve'
      o.copy(nerve)
      this.targetRadius=26
    }else if(this.phase===4){
      this.task=this.tuned?'Pluck the nerve':this.strained?'Ease the tension':
        'Draw the nerve  ·  '+Math.floor(this.stretch*100/lower)+'%'
      this.hint=this.tuned?'Release [Grip] in gold':this.strained?'Move back  ·  [G] Retune':'Hold [Grip] and [G] to draw'
      o.copy(this.hand).addScaledVector(this.draw,rest+13)
      this.targetRadius=13
    }else if(this.phase===5||this.phase===6){
      o.copy(eye)
      this.task=this.phase===5?'Follow the vibration':'Enter the waking eye'
      if(this.phase===6&&g.age===2)o.z-=35*(1-smooth(5,71,g.pos.z-eye.z))
      this.targetRadius=this.phase===5?258:g.age===2?-38:175
      this.hint=this.phase===5?'[G] Follow the wave':g.age!==2?'[3] Future  ·  Open the pupil':'[G] Fly through the pupil'
    }else{
      this.task='Follow its gaze to the Iris'
      this.hint=g.age===2?'[G] Ride the current':'[3] Future  ·  Restore the current'
      current(clamp(this.passage+.142),o)
      this.targetRadius=4
    }
  }
  step(g:Game,dt:number,w:number){
    const r=g.pos.length()
    if(this.phase===7)this.inside=true
    else{
      if(r<inner-4)this.inside=true
      else if(r>outer+5)this.inside=false
    }
    const open=this.phase===6&&this.awake>.67&&g.age===2
    constrain(g,this.inside,this.phase===7,open,dt)
    forest(g,this,dt)
    if(this.complete)return
    if(g.input.fire)this.light(g)
    if(this.phase===0&&this.inside&&g.pos.length()<inner-83){
      this.phase=1
      this.enteredAt=g.world
      g.cue('notify')
    }
    if(g.input.absorb&&g.mode!==-1)this.send(g)
    if(this.phase===2){
      // Measure return time at the pilot's live position. A stationary
      // receiver, a fast intercept and a reversed front all work.
      const previous=this.echo
      this.pulse+=w*([98,123,154] as const)[g.age]
      this.echo=this.pulse-this.distance
      this.range=g.pos.distanceTo(source)
      this.offset=this.range-this.echo
      if(this.echo>=0&&previous<0){
        g.cue('heal',source)
        g.ignite(source,gold,4.1)
      }
    }
    if(g.input.grab)this.grip(g)
    if(this.phase===4)this.pull(g,dt)
    if(this.pluckAt<Infinity){
      this.travel=Math.max(0,(g.world-this.pluckAt)*this.speed)
      if(this.phase===5&&this.travel>=.5){
        this.phase=6
        this.wakeAt=g.world
        g.cue('drain',eye)
        g.ignite(eye,gold,5.1)
        g.flash=.12
        g.power=.84
      }
    }
    this.awake=smooth(0,3.7,g.world-this.wakeAt)
    const radial=Math.hypot(g.pos.x,g.pos.y-eye.y)
    // The gaze bends the approach into the axis of the pupil. Redirect
    // engaged Follow thrust, leaving manual steering and the view free.
    if(open&&this.inside&&g.input.focus&&g.input.forward>=0&&g.pos.z>eye.z){
      to.subVectors(eye,g.pos).normalize()
      inward.set(to.x,to.y,to.z*.56).normalize().sub(to)
      const k=smooth(8,146,radial)*smooth(0,.94,g.now-g.fractureTime)
      g.vel.addScaledVector(inward,k*6.1*dt*Math.min(g.speed,104))
    }
    if(open&&this.inside&&g.pos.z<eye.z&&radial<pupil-5){
      this.phase=7
      g.cue('rush')
      g.ignite(g.pos,heart,1.7)
    }
    if(this.phase===7){
      this.passage=clamp(depth(g.pos.z))
      if(g.pos.z>eye.z+5)this.phase=6
      else if(g.age===2&&g.pos.distanceToSquared(outlet)<56*56){
        this.complete=true
        this.clearedAt=g.world
        g.cue('heal',outlet)
        g.ignite(outlet,ice,4.7)
        g.power=1
      }
    }
    const hold=this.phase===4||this.phase===2&&g.input.grab
    g.grip+=((hold?1:0)-g.grip)*ease(10,dt)
    this.guide(g)
  }
}

export const createMission=()=>new Pellicle()
