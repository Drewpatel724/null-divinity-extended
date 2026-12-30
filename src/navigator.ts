import {naveRotation} from './nave'
import {districtAt} from './cisterns'
import { GATE_DIR, IRIS, V, clamp, tau, CHOIR } from './math'
import type {Flight} from './flight'
import type {Vector3} from 'three'

const toward=V(),side=V(),test=V(),offset=V(),right=V(),up=V(),base=V()
const radial=V(),projected=V(),inverse=naveRotation.clone().invert()
// Manual flight is never redirected. G has a low-level obstacle response for
// the main sector. Pitch/yaw continue to follow what the pilot wants to see.
// A front cone looks for slip lanes only after radial progress stalls.
export class Navigator{
  private aim=V()
  private goal=V()
  private previous=V()
  private since=-1
  private release=-1
  private lane=0
  private choice=0
  clear(){this.since=this.release=-1;this.choice=0;this.lane=0}
  steer(g:Flight,velocity:Vector3,target:Vector3){
    const input=g.input
    if(g.away||g.beyond||input.forward<0||input.strafe||input.lift||!input.focus){
      if(this.since>0)this.clear()
      return
    }
    const d=toward.subVectors(target,g.pos).length()
    if(d<Math.max(7,g.targetRadius+5)){
      this.clear();return
    }
    toward.normalize()
    if(this.since<0||this.goal.distanceToSquared(target)>1600){
      this.since=g.now;this.goal.copy(target);this.previous.copy(g.pos);this.release=-1;this.choice=0
    }
    // The five narrow service slots between a row of organ pipes are
    // impassable in a suit. Choose the nearer end of that row, clear the
    // projecting ribs and enter the nave from its open axial approach.
    if(g.stage===5&&d<(this.lane?216:157)){
      const p=offset.subVectors(g.pos,CHOIR).applyQuaternion(inverse)
      const x=Math.abs(p.x),s=Math.sign(p.x)
      const z=44*p.z/Math.max(44,x)
      if(!this.lane&&x<117&&x>39&&z>-52&&z<76&&p.y>-97&&p.y<110){
        this.lane=z<8?-1:1
      }
      if(this.lane){
        const end=this.lane>0?86:-66
        const clear=p.z*this.lane>Math.abs(end)-12
        if(x<32||clear&&x<39)this.lane=0
        else{
          const aisle=x>72?Math.max(69,x-14):x>43?64:35
          const goal=clear?19:aisle
          const dz=end-p.z
          base.set((goal-x)*s,clamp(-p.y,-19,19),dz)
          if(!clear&&x>43&&x<57)base.z=clamp(dz,-12,12)
          velocity.copy(base).applyQuaternion(naveRotation).normalize().multiplyScalar(input.boost?76:45)
          this.since=g.now;this.previous.copy(g.pos)
          return
        }
      }
    }else this.lane=0
    if(this.release>g.now){
      velocity.copy(this.aim).multiplyScalar(input.boost?76:47)
      return
    }
    // For sealed crossings, follow the rim instead of flying into a flat
    // plane. Remember which side of the axis we approached.
    if(g.stage<3||g.age!==2){
      const k=toward.dot(GATE_DIR)
      const plane=offset.subVectors(g.pos,IRIS).dot(GATE_DIR)
      const contact=-plane/k
      if(Math.abs(plane)<48&&contact>0&&contact<d&&Math.abs(k)>.015){
        radial.copy(offset).addScaledVector(GATE_DIR,-plane)
        projected.copy(offset).addScaledVector(toward,contact)
        if(projected.lengthSq()<36*36&&radial.lengthSq()<43*43){
          if(radial.lengthSq()<6)radial.set(0,1,0).addScaledVector(GATE_DIR,-GATE_DIR.y)
          radial.normalize()
          base.copy(GATE_DIR).multiplyScalar(-plane+Math.sign(plane)*8)
          base.addScaledVector(radial,44).sub(offset.addScaledVector(GATE_DIR,-plane))
          velocity.copy(base).normalize().multiplyScalar(input.boost?78:44)
          this.previous.copy(g.pos);this.since=g.now
          return
        }
      }
    }
    if(g.now-this.since<.27)return
    const progress=offset.subVectors(g.pos,this.previous).dot(toward)
    this.previous.copy(g.pos);this.since=g.now
    if(progress>2.8||toward.dot(g.forward)<.69||velocity.length()<16){
      if(progress>7)this.choice=0
      return
    }
    // Seek a clear tangent ray with a line of sight back to our objective.
    // Vary attempts at a concave corner, avoiding a two-direction oscillation.
    const trial=this.choice++
    let best=-Infinity
    right.copy(g.right);up.copy(g.up)
    if(!g.field)return
    const wide=trial>=1
    const samples=wide?178:18
    // The saved ocean, rotating vanes and burnt piers are queried at the
    // current instant. Only a stalled pilot inside a district needs them.
    const field=g.field,district=districtAt(g)>=0
    const reach=(p:Vector3,n:Vector3,r:number)=>
      (district?field.intercept(g,p,n,r):field.shoot(p,n,g.age,r))?.d
    let open=0
    for(let i=0;i<samples;i++){
      const theta=(wide?2.39996323*i:i*tau/samples)+trial*1.376
      const forward=wide?1-(2*i+1)/samples:.12
      const lateral=Math.sqrt(1-forward*forward)
      side.copy(right).multiplyScalar(Math.cos(theta)).addScaledVector(up,Math.sin(theta))
      test.copy(toward).multiplyScalar(forward).addScaledVector(side,lateral).normalize()
      const distance=reach(g.pos,test,56)??56
      if(wide&&distance<Math.max(8,open*.64))continue
      base.copy(g.pos).addScaledVector(test,clamp(distance-2,1,27))
      const n=offset.subVectors(target,base).normalize()
      const visible=reach(base,n,Math.min(60,d))??60
      const score=distance+visible*.55+Math.cos(theta)*2.1+Math.sin(trial*2.92+i)*1.09+forward*6.5
      if(score>best){best=score;open=distance;this.aim.copy(test)}
    }
    this.release=g.now+.54+(trial%4)*.115
    this.since=this.release
    velocity.copy(this.aim).multiplyScalar(input.boost?76:47)
  }
}
