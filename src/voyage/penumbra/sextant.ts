import type {Vector3} from 'three'
import type {Game} from '../../game'
import {clamp,ease,V} from '../../math'
import {MASS,SPIN as a} from './orbit'
import {type Beacon,Tracers} from './tracers'

// The sky shader integrates backwards in time. A cannon needs the
// future light cone. Their apparent rims are mirror images in azimuth.
// Spherical null orbits solve R = dR/dr = 0. At a given latitude Θ >= 0
// clips the two ends where the north and south branches join.
const aa=a*a,d=1-aa
const inner=2*(1+Math.cos(2*Math.acos(-a)/3)),outer=2*(1+Math.cos(2*Math.acos(a)/3))
const delta=(r:number)=>(r-1)**2-d
const direction=V(),probe=V(),polar=V()
export const divisions=96

export class EscapeCone{
  private er=V()
  private east=V()
  private north=V()
  private r=0
  private st=1
  private ct=0
  private lo=0
  private hi=0
  private D=0
  private H=0
  private surface(p:number){
    const A=p*(p-1)-p*d/(p-1)
    const b=(p*p+aa-2*A)/a
    const m=b/this.st-a*this.st
    return 4*p*A/(p-1)-m*m
  }
  set(from:Vector3){
    const r=this.r=from.length()/MASS
    const er=this.er.copy(from).normalize()
    this.ct=er.y
    this.st=Math.max(.00001,Math.hypot(er.x,er.z))
    this.east.set(er.z/this.st,0,-er.x/this.st)
    this.north.crossVectors(er,this.east)
    const D=this.D=delta(r)
    this.H=(r*r+aa)**2-D*aa*this.st*this.st
    // r=2.4 lies safely between the two turning radii throughout
    // the playable belt |cos θ| ≤ .68. Each bracket is monotone.
    let left=inner,right=2.4
    for(let i=0;i<52;i++){
      const mid=(left+right)*.5
      if(this.surface(mid)<0)left=mid
      else right=mid
    }
    this.lo=right;left=2.4;right=outer
    for(let i=0;i<52;i++){
      const mid=(left+right)*.5
      if(this.surface(mid)<0)right=mid
      else left=mid
    }
    this.hi=left
    return this
  }
  // Azimuth around the instrument. A raised cosine clusters evaluations
  // near the joins. Use the analytic double root to cross r=p smoothly.
  direction(angle:number,out:Vector3){
    // A rational warp gives the rapidly bending prograde side
    // enough arc samples even at the inner safety limit.
    const u=Math.sin(angle*.5)**2
    const p=this.lo+(this.hi-this.lo)*u/(1+2*(1-u)/(this.r-1))
    const A=p*(p-1)-p*d/(p-1),b=(p*p+aa-2*A)/a
    const k=4*p*A/(p-1)
    const polar2=k-(b/this.st-a*this.st)**2
    const r=this.r,S=r*r+aa*this.ct*this.ct
    const root=(p-r)*Math.sqrt(Math.max(0,(p+r)**2-k/p))
    const radial=root/Math.sqrt(S*this.D)
    const east=b*Math.sqrt(S/this.H)/this.st
    const north=Math.abs(Math.sin(angle))<1e-13?0:Math.sign(Math.sin(angle))*Math.sqrt(Math.max(0,polar2)/S)
    return out.copy(this.er).multiplyScalar(radial).addScaledVector(this.north,north)
      .addScaledVector(this.east,east).normalize()
  }
  split(angle:number,epsilon:number,out:Vector3,into:Vector3){
    this.direction(angle,probe)
    // Keep the screen bearing. Open the two blades by equal angles
    // towards and away from the hole in the local orthonormal frame.
    polar.copy(this.er).addScaledVector(probe,-probe.dot(this.er)).normalize()
    out.copy(probe).multiplyScalar(Math.cos(epsilon)).addScaledVector(polar,Math.sin(epsilon))
    into.copy(probe).multiplyScalar(Math.cos(epsilon)).addScaledVector(polar,-Math.sin(epsilon))
  }
}

export class Sextant{
  readonly cone=new EscapeCone()
  readonly loop=Array.from({length:divisions},()=>V())
  readonly bearing=V()
  readonly escaping=V()
  readonly falling=V()
  readonly first=V()
  readonly second=V()
  readonly departure=V()
  private phase=0
  private opened=false
  private lastTime=-100
  private lastWorld=0
  private amber?:Beacon
  private blue?:Beacon
  private unique=0
  private firing=false
  active=false
  aligned=false
  light=0
  mark=0
  count=0
  get angle(){return this.phase}
  get observed(){return !!this.pair&&this.mark>0}
  get pair(){
    if(!this.blue||!this.amber||this.amber.index!==this.unique||this.blue.index!==this.unique-1||
      this.blue.time<-.00001||this.amber.time<-.00001)return
    return this.blue
  }
  get companion(){return this.pair&&this.amber}
  get clock(){return this.pair?.head.turns??0}
  get displaying(){return this.active||this.mark>0}
  get busy(){return this.firing}
  aim(g:Game,from:Vector3){
    this.cone.set(from)
    const front=g.spatial?.front??g.forward,h=Math.PI*2/divisions
    let dot=-2,best=0
    for(let i=0;i<divisions;i++){
      const score=this.cone.direction(i*h,this.loop[i]).dot(front)
      if(score>dot){dot=score;best=i*h}
    }
    let x=best-h,y=best+h
    for(let i=0;i<13;i++){
      const l=x+(y-x)/3,r=y-(y-x)/3
      const score=this.cone.direction(l,direction).dot(front)
      if(score<this.cone.direction(r,direction).dot(front))x=l
      else y=r
    }
    this.phase=.5*(x+y)
    this.cone.direction(this.phase,this.bearing)
    // Angular tolerance belongs to the sights, never the integrator.
    this.aligned=this.bearing.dot(front)>Math.cos(g.aimAssist?.208:.129)
    const epsilon=clamp(.00153*MASS*6/from.length(),.00065,.0045)
    this.cone.split(this.phase,epsilon,this.escaping,this.falling)
    return this.aligned
  }
  shoot(g:Game,traces:Tracers,origin:Vector3){
    if(!this.active||g.input.rewind||!this.aim(g,origin))return false
    if(this.firing||g.now-this.lastTime<.55)return true
    this.lastTime=g.now
    this.departure.copy(origin)
    traces.send(g,origin,this.escaping,1)
    this.blue=traces.latest!
    traces.send(g,origin,this.falling,-1)
    this.amber=traces.latest!
    this.unique=this.amber.index
    this.mark=1
    this.firing=true
    this.count++
    this.first.copy(origin).addScaledVector(this.bearing,32)
    g.emitLance(origin,this.first,true)
    g.power=.71
    g.kick=.195;g.fire=1;g.lastLance=g.now
    return true
  }
  step(g:Game,dt:number,usable:boolean,from:Vector3){
    if(!g.input.fire)this.firing=false
    this.active=usable&&g.input.grab&&!g.input.focus&&!g.input.absorb
    if(this.active){
      this.aim(g,from)
      if(!this.opened){this.opened=true;g.cue('spool',g.pos,undefined,.43)}
    }else{this.opened=false;this.aligned=false}
    this.light+=((this.active?1:0)-this.light)*ease(this.active?12:7,dt)
    if(this.light<.001)this.light=0
  }
  observe(g:Game){
    const pair=this.pair
    if(pair){
      const time=pair.time
      this.mark=clamp(1-(time-pair.path.duration)*.55)
      const winding=Math.trunc(Math.abs(pair.head.turns))
      if(winding>Math.trunc(Math.abs(this.lastWorld))&&g.mode!==-1)
        g.cue('watch',g.pos,undefined,1)
      this.lastWorld=pair.head.turns
    }else{this.mark=0;this.lastWorld=0}
  }
}
