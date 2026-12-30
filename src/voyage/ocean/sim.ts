import type {Vector3} from 'three'
import type {Game} from '../../game'
import {V,clamp,smooth} from '../../math'
import type {Mission} from '../types'
import {
  ARCHES,BELLS,BUDS,CENTRE,CRADLE,DISC,FALL,INNER,LOOKOUT,OUTER,PIERS,PUMP,PORTS,REACH,ROTORS,SAFE,
  SOUND,START,STOP,cradle,fallRate,plunge,procession,shelter
} from './course'
import {Jet,Tide,CX,CZ,Z0} from './tide'

const dir=V(),closest=V(),field=V(),ray=V(),flow=V(),skinSample=V()
const amber=V(1.74,.69,.14),cyan=V(.08,1.2,1.66)
const WEST=0,EAST=1
const winding=1.94,travel=6.1,free=2.32

// Causes that have been installed (a primed pump, a filled siphon, a
// rescued clutch) endure the next rewind. Water between them is reversible.
export class Ocean implements Mission {
  readonly id='ocean'
  readonly title='The Ocean Above'
  readonly objective=V()
  readonly tide=new Tide()
  readonly jet=new Jet()
  readonly nursery=CRADLE.clone()
  readonly shot=V()
  task=''
  hint=''
  targetRadius=0
  progress:number|null=null
  phase=0
  since=0
  complete=false
  fault:'flood'|'miss'|null=null
  pressure=0
  released=false
  tugging=false
  fall=0
  wind=0
  closing=0
  approach=0
  launched=0
  nurserySaved=false
  shotAt=-100
  struck=-100
  birth=-100
  rescue=-100
  filled=[-100,-100]
  private shotEdge=false
  private lastTide=-100
  private missedAt=0
  private totalLost=0
  private wet=false
  private lastWet=-100
  private tick=0
  private loanClock=0
  get side(){return this.phase<8?WEST:EAST}
  get lock(){return this.jet.p.distanceTo(PORTS[this.side])<54}
  get lobe(){return this.phase===7||this.phase===9}
  get split(){return smooth(0,2.65,this.pressure)}
  get waterTime(){return this.phase>=3?this.birth+this.tide.seconds:this.tick}
  get overture(){return this.wind/winding}
  get requiredAge(){return this.phase===8||this.phase===9?0:null}
  get hideBearing(){return this.phase===13}
  get failures(){return this.totalLost}
  get watchTime(){return this.loanClock}
  get distinct(){return this.wind>0}
  get sight(){return .5+.5*Math.cos(this.tick*1.47)}
  start(g:Game){
    this.since=g.now
    g.pos.copy(START)
    g.pitch=-.297;g.yaw=.013
    g.loan.register('pump');g.loan.register('nursery')
    this.wet=this.depthAt(g.pos)>0
    this.guide(g)
  }
  // Signed distance to the underside of the local sea. The same angular
  // displacement, projected 65 x 37 grid and fade lengths drive the vertex
  // shader and the suit. Positive depth is inside the water.
  depthAt(p:Vector3){
    const r=p.distanceTo(CENTRE)
    if(r>=.5*(INNER+OUTER))return OUTER-r
    if(r<1)return r-INNER
    const x=CENTRE.x+(p.x-CENTRE.x)*INNER/r,z=CENTRE.z+(p.z-CENTRE.z)*INNER/r
    const edge=Math.max(Math.abs(x/(2*CX)),Math.abs((z-Z0)/(2*CZ)))
    const elevation=(p.y-CENTRE.y)/r,t=this.waterTime
    const swell=4.2*Math.sin(z*.017+x*.011-t*.83)+1.7*Math.cos(x*.029+t*.71)
    const hydro=edge>=.5||elevation<.32?0:
      .34*this.tide.sample(x,z,skinSample).y*smooth(.32,.94,elevation)*(1-smooth(.41,.5,edge))
    return r-INNER+swell+hydro
  }
  private enter(g:Game,phase:number){
    this.phase=phase;this.since=g.now
    this.shotEdge=false
  }
  private near(g:Game,p:Vector3,max:number,dot=.78){
    return dir.subVectors(p,g.pos).lengthSq()<max*max&&
      (dir.lengthSq()<36||dir.normalize().dot(g.spatial?.front??g.forward)>dot)
  }
  press(g:Game,key:string){
    if(this.complete||this.fault)return
    if(key==='Mouse0')this.shotEdge=true
    if(key!=='KeyE')return
    if(this.phase===4&&this.near(g,PUMP,REACH)&&g.loan.lend(g,'pump',PUMP))
      this.enter(g,5)
    else if(this.phase===10&&this.near(g,this.nursery,REACH)&&g.loan.lend(g,'nursery',this.nursery))
      this.enter(g,11)
  }
  private strike(g:Game){
    if(g.now-this.shotAt<.25)return
    const hit=this.near(g,SOUND,187,g.aimAssist?.92:.958)
    this.shotAt=g.now
    this.shot.copy(SOUND)
    if(!hit)this.shot.copy(g.pos).addScaledVector(g.spatial?.front??g.forward,270)
    g.fire=.94;g.kick=.27
    g.cue('fire',dir.copy(g.pos).addScaledVector(g.spatial?.front??g.forward,1.4),this.shot)
    if(!hit||g.mode===-1)return
    if(this.sight<.36){
      g.cue('blocked',this.shot)
      if(g.mode===1)g.note('The bell is still',1.1)
      return
    }
    this.struck=g.world
    g.ignite(SOUND,amber,1.4);g.cue('sonar',SOUND);g.cue('ebb',SOUND,undefined,.54)
    this.enter(g,2)
  }
  private fail(g:Game,type:'miss'|'flood'){
    this.fault=type;this.totalLost++
    this.tugging=this.released=false
    g.cue('ebb',this.lobe?this.jet.p:PUMP,undefined,1)
    g.kick=.53;g.hurt=.38
    this.missedAt=0
    this.tide.pull=null
  }
  private recover(g:Game,w:number){
    // An immediate second miss can leave < 2.43 seconds in the sector's
    // signed history. Reaching its beginning is a valid retry point.
    const rewound=g.mode===-1&&g.journey.rewind<=1e-9
    if(w>=0&&!rewound)return
    this.missedAt-=w
    this.tide.advance(w)
    if(this.fault==='flood'){
      this.fall=Math.max(0,this.fall+w)
      if(rewound)this.fall=Math.min(this.fall,SAFE+.48)
      if(this.fall>SAFE+.48)return
    }else{
      this.jet.steer(w,null,flow)
      if(this.missedAt<2.43&&!rewound)return
      this.jet.reset(BUDS[this.side])
      this.enter(g,this.side===EAST?8:6)
    }
    this.fault=null
    g.cue('sonar',PUMP)
  }
  private water(g:Game,w:number){
    if(this.phase<3)return
    const {tide}=this
    if(this.fault){this.recover(g,w);return}
    if(this.phase<=5){
      const t=this.fall
      this.fall=clamp(t+w,0,STOP)
      if(t<SAFE&&this.fall>=SAFE){
        g.cue('ebb',PUMP,undefined,.93)
        g.kick=.21
      }
      if(this.fall>=STOP){this.fail(g,'flood');return}
    }else{
      this.pressure=Math.max(0,this.pressure+w)
      tide.split=this.split
    }
    tide.advance(w)
    const p=g.pos
    tide.sample(p.x,p.z,flow)
    if(w!==0&&Math.abs(p.x)<712&&Math.abs(p.z+2350)<415&&p.y>CENTRE.y){
      const under=smooth(-105,-8,this.depthAt(p))
      const falling=smooth(70,22,Math.abs(p.z+2295))*smooth(199,0,Math.abs(p.x))
        *smooth(-70,90,p.y+plunge(this.fall)-168)*(1-this.split)
      const force=w*1.14
      g.vel.x+=force*under*flow.x
      g.vel.z+=force*under*flow.z
      g.vel.y-=force*(under*3.4+falling*fallRate(this.fall))
    }
  }
  private channel(g:Game,w:number){
    const side=this.side,bud=BUDS[side],port=PORTS[side],j=this.jet
    const valid=side===WEST||g.age===0
    if(!this.lobe){
      if(this.split<.74||!g.input.grab||w<=0||!valid||!this.near(g,bud,177,.9))return
      this.tugging=true
      j.reset(bud);this.released=false
      g.cue('grip',bud);g.kick=.19;g.power=.61
      this.enter(g,side===WEST?7:9)
    }
    const current=this.tide.sample(j.p.x,j.p.z,flow)
    const d=dir.subVectors(port,g.pos).length()
    ray.copy(g.spatial?.front??g.forward)
    const dot=dir.normalize().dot(ray)
    const catchment=smooth(g.aimAssist?.841:.917,.997,dot)
    field.copy(g.pos).addScaledVector(ray,Math.min(940,d)).lerp(port,catchment)
    if(this.tugging&&!g.input.grab&&w>0){
      this.tugging=false;this.tide.pull=null
      if(this.lock&&valid){
        this.filled[side]=g.world
        this.tide.drained=side+1
        g.kick=.44;g.power=.68
        g.cue('throw',port,undefined,1)
        g.cue('ebb',port,undefined,.74)
        g.ignite(port,amber,1.5)
        this.enter(g,side===WEST?8:10)
        return
      }
      this.released=true
      j.v.multiplyScalar(.5);j.v.y=Math.min(-27,j.v.y)
    }
    if(this.tugging){
      this.tide.pull=j.p;this.tide.lift=1
      g.grip=1;g.power=Math.max(g.power,.46)
    }
    j.steer(w,this.tugging?field:null,current)
    if(this.released&&j.p.y< -294)this.fail(g,'miss')
  }
  private contact(g:Game){
    // Contact runs at the flight substep. Check the moving nursery against
    // closest approach too, to protect it while passing at full boost.
    const p=g.pos
    for(const bell of BELLS){
      const {at,r,h}=bell
      const y=at.y-p.y
      if(y< -r||y>h+r||Math.abs(p.x-at.x)>r+2||Math.abs(p.z-at.z)>r+2)continue
      closest.copy(at)
      closest.y-=clamp(y-r*.44,0,h-r*.44)
      const radius=r*(.39+.51*(1-smooth(0,r*1.4,y)))
      g.solid(closest,radius+1)
    }
    // Tower piers and the eight submerged masonry booms are capsules.
    // The moving extremities and the far skyline are visual detail.
    for(const pier of PIERS){
      if(Math.abs(p.x-pier.at.x)>83||Math.abs(p.z-pier.at.z)>83)continue
      closest.copy(pier.at)
      closest.y+=clamp(p.y-pier.at.y,-245,221)
      g.solid(closest,p.y-pier.at.y>157?78:56)
    }
    if(Math.abs(p.z-SOUND.z)<91){
      for(const {at,up} of ARCHES){
        closest.copy(at).addScaledVector(up,clamp(dir.subVectors(p,at).dot(up),-163,116))
        g.solid(closest,44)
      }
      dir.subVectors(p,SOUND).z=0
      const distance=dir.length()
      if(distance>122&&distance<302){
        dir.normalize()
        for(const [radius,thickness] of rim){
          closest.copy(SOUND).addScaledVector(dir,radius)
          g.solid(closest,thickness)
        }
      }
    }
    for(let i=0;i<ROTORS.length;i++){
      const {at,r,normal}=ROTORS[i]
      if(p.distanceToSquared(at)>(r*1.5+8)**2)continue
      const broken=i===3&&this.filled[1]<0&&g.age!==0
      // Oblique hinged blades fit a Minkowski sum of a disc and a ball.
      // Keep the axis exactly aligned with its tilted, visible socket.
      dir.subVectors(p,at)
      dir.addScaledVector(normal,-dir.dot(normal)).clampLength(0,r*(broken?.39:.69))
      closest.copy(at).add(dir)
      g.solid(closest,r*(broken?.21:.33)+.97)
      g.solid(at,r*(broken?.31:.51)+.85)
    }
    if(p.distanceToSquared(this.nursery)<22*22){
      dir.subVectors(p,g.prev)
      const alpha=clamp(closest.subVectors(this.nursery,g.prev).dot(dir)/Math.max(1e-10,dir.lengthSq()))
      closest.copy(g.prev).addScaledVector(dir,alpha)
      if(closest.distanceToSquared(this.nursery)<12*12){p.copy(closest);g.solid(this.nursery,12)}
    }
  }
  step(g:Game,dt:number,w:number){
    this.tick=g.world
    this.loanClock=g.loan.clock(this.launched>0?'nursery':'pump')
    this.contact(g)
    const wet=this.depthAt(g.pos)>0
    if(wet!==this.wet){
      if(g.now-this.lastWet>.66){
        g.cue('ebb',g.pos,undefined,wet?.72:.52)
        g.cue('membrane',g.pos,undefined,wet?.49:.28)
        g.kick=.28;g.flash=.17;this.lastWet=g.now
      }
      this.wet=wet
    }
    g.grip*=Math.exp(-6.7*dt)
    this.water(g,w)
    if(this.fault){this.guide(g);this.shotEdge=false;return}
    switch(this.phase){
      case 0:
        if(g.pos.distanceTo(FALL)<137||this.near(g,SOUND,172)){
          this.enter(g,1);g.cue('sonar',SOUND)
        }
        break
      case 1:
        if(this.shotEdge||g.input.fire)this.strike(g)
        break
      case 2:
        if(g.pos.distanceTo(LOOKOUT)<62){
          this.enter(g,3);this.birth=g.world;g.cue('ebb',PUMP,undefined,.76)
        }
        break
      case 3:
        if(this.fall>=SAFE&&g.mode===1)this.enter(g,4)
        break
      case 4:
        if(g.mode!==1)this.enter(g,3)
        break
      case 5:
        if(g.loan.has('pump')){
          this.wind=Math.min(winding,this.wind+g.loan.delta('pump'))
          if(this.wind>=winding){
            g.cue('hinge',PUMP);g.ignite(PUMP,cyan,1.2)
            this.enter(g,6)
          }
        }else this.enter(g,3)
        break
      case 6:case 7:case 8:case 9:this.channel(g,w);break
      case 10:
        if((this.shotEdge||g.input.fire)&&this.near(g,this.nursery,REACH)){
          this.enter(g,12)
          g.cue('notify')
        }
        break
      case 11:
        if(!this.nurserySaved&&!g.loan.has('nursery')){
          this.enter(g,10);break
        }
        this.launched=clamp(this.launched+g.loan.delta('nursery'),this.nurserySaved?free:0,travel)
        cradle(this.launched,this.nursery)
        if(this.launched>=free&&!this.nurserySaved){
          this.nurserySaved=g.journey.legacy.nursery=true
          this.rescue=g.world
          g.cue('shore',this.nursery);g.ignite(this.nursery,amber,1.36)
        }
        if(this.launched>=travel)this.enter(g,12)
        break
      case 12:
        this.closing=Math.max(0,this.closing+w)
        if(this.closing>2.8&&g.pos.distanceTo(DISC)<107){
          this.enter(g,13);g.cue('shore',DISC);g.cue('ebb',DISC,undefined,.69)
        }
        break
      case 13:
        this.closing=Math.max(0,this.closing+w)
        this.approach=clamp(this.approach+w,0,12)
        if(this.nurserySaved)shelter(this.approach,this.nursery)
        if(this.approach>=7.8)this.complete=true
        break
    }
    if(g.mode!==1&&g.now-this.lastTide>8.1&&this.phase>0){
      this.lastTide=g.now
      g.cue('ebb',this.phase<3?SOUND:this.lobe?this.jet.p:PUMP,undefined,.33)
    }
    this.guide(g)
    this.shotEdge=false
  }
  private guide(g:Game){
    const p=this.objective
    this.progress=null
    this.targetRadius=0
    const stopped=g.stopped>0
    if(this.fault){
      p.copy(this.lobe?this.jet.p:PUMP);this.targetRadius=160
      this.task=this.fault==='flood'?'The upper sea has fallen':'The stream missed the sluice'
      this.hint='Hold [R]   ·   Gather the wave'
      this.progress=this.fault==='miss'?clamp(this.missedAt/2.43):clamp((STOP-this.fall)/(STOP-SAFE-.48))
      return
    }
    if(this.phase===0){
      p.copy(FALL)
      this.task='Enter the hanging sea'
      this.hint=g.pos.distanceTo(p)>580?'[Boost] + [G]   Dive from orbit':'[G]   Cross the surface'
    }else if(this.phase===1){
      p.copy(SOUND);this.targetRadius=81
      this.task='Sound the diving bell'
      this.hint=!this.near(g,p,175,.97)?'[G]   Find the turning bell':
        this.sight>.49?'[Fire]   Strike the gold iris':
          stopped?'[F]   Free the iris':'[G]   Wait for gold'
    }else if(this.phase===2){
      p.copy(LOOKOUT)
      this.task='Find the city beneath the waves'
      this.hint='[G]   Pass below the ceiling'
    }else if(this.phase<=5){
      p.copy(PUMP);this.targetRadius=this.phase===3?340:56
      if(this.phase===3){
        this.task='Stop the falling tide'
        this.hint=g.mode===-1?'Release [R]   ·   Watch the surge':
          stopped&&this.fall<SAFE?'[F]   Let the breaker crest':
          this.fall<SAFE?'[G]   Watch for white water':
          g.freezeCharge<.31?'Stasis recharging':'[F]   Freeze the wave'
        this.progress=clamp(this.fall/STOP)
      }else if(this.phase===4){
        this.task='Reach the heart of the wave'
        this.hint=this.near(g,p,REACH)?'[E]   Lend time to the pump':'[Boost] + [G]   Fly through the spray'
      }else{
        this.task='Wind the heart'
        this.hint='[G]   Keep time still'
        this.progress=this.overture
      }
    }else if(this.phase<10){
      const side=this.side,port=PORTS[side],bud=BUDS[side]
      this.task=side===WEST?'Turn the western tide':'Restore the eastern sluice'
      p.copy(this.lobe?port:bud)
      this.targetRadius=this.lobe?185:88
      if(this.released)this.hint='The tide is slipping'
      else if(stopped)this.hint='[F]   Release the wave'
      else if(g.mode===-1)this.hint='Release [R]   ·   Steady the water'
      else if(side===EAST&&g.age!==0)this.hint='[1]   Find the intact sluice'
      else if(!this.lobe){
        this.hint=g.input.grab&&!this.near(g,p,177,.9)?'[G]   Face the blue current':
          this.split<.74||!this.near(g,p,168,.92)?'[G]   Close on the blue current':
          '[Grip]   Hold the current'
      }else{
        this.progress=clamp(1-this.jet.p.distanceTo(port)/bud.distanceTo(port))
        this.hint=this.lock?'Release [Grip]   ·   Fill the sluice':'[Grip] + [G]   Aim at the gold basin'
      }
    }else if(this.phase===10){
      p.copy(this.nursery);this.targetRadius=46
      this.task='A nursery in the flood'
      this.hint=!this.near(g,p,REACH)?'[G]   Reach the stranded young':
        stopped?'[E]   Lend time   ·   [Fire]   Leave':
        g.freezeCharge<.31?'Stasis recharging':'[F]   Shelter them   ·   [Fire]   Leave'
    }else if(this.phase===11){
      p.copy(this.nursery);this.targetRadius=69
      this.task=this.nurserySaved?'The young are clear':'Carry them through still water'
      this.hint=this.nurserySaved&&stopped?'[F]   Let them swim':'[G]   Follow the nursery'
      this.progress=clamp(this.launched/(this.nurserySaved?travel:free))
    }else{
      if(this.phase===12){p.copy(DISC);this.targetRadius=79}
      else{
        procession(this.approach,p)
        p.lerp(DISC,1-smooth(0,1.64,this.approach))
        this.targetRadius=752
      }
      this.task=this.complete?'':this.phase===12?'Return the tide to the sea':'A city breathing'
      this.hint=this.complete?'':stopped?'[F]   Let the water rise':this.phase===12?'[G]   Ride the returning tide':''
    }
  }
}
const rim=[[149,6],[156,3],[209,13],[285,6]]
export function createMission(){return new Ocean()}
