import {Matrix4,type ShaderMaterial,type Vector3} from 'three'
import {Articulation,Link} from './articulation'
import {registerDistricts} from './cisterns'
import {StructureField,type FrameQuery} from './contact'
import {Forge,Mat as M,q,shapes} from './forge'
import type {Game} from './game'
import {SOURCE,V,Y,clamp} from './math'

const pi=Math.PI
const stations=[V(-283,170,-502),V(-170,175,-381),V(-103,140,-343)]
const platform=(lane:number)=>SOURCE.clone().add(V(0,6+lane*7,0))
const berths=stations.map((_,i)=>platform(i))
const sag=stations.map((_,i)=>V(-112+i*38,-17,0))
const across=V(),rise=V(),tangent=V(),at=V(),frame=new Matrix4()
export function railPoint(out:Vector3,lane:number,t:number){
  return out.lerpVectors(berths[lane],stations[lane],t).addScaledVector(sag[lane],Math.sin(t*pi))
}
function basis(axis:Vector3){
  across.crossVectors(Y,axis).normalize()
  rise.crossVectors(axis,across)
}

// The wide side of each rail is level across the track. Short overlapping
// shoes close the outside of a bend. Pylons end underneath the running bed.
export function rails(bridges:Forge){
  for(let i=0;i<3;i++)for(let j=0;j<42;j++){
    const a=railPoint(V(),i,j/42),b=railPoint(V(),i,(j+1)/42)
    const length=tangent.subVectors(b,a).length()
    basis(tangent.normalize())
    const rotation=q().setFromRotationMatrix(frame.makeBasis(across,rise,tangent))
    const p=V().lerpVectors(a,b,.5)
    bridges.box(M.Steel,p,V(2.4,1.07,length+.13),rotation)
    bridges.box(M.Amber,p.clone().addScaledVector(rise,-.656),V(1.3,.34,length+.096),rotation)
    if(j%5===0)bridges.put('flute',M.City,a.add(V(0,-3.34,0)),V(2.4,6.14,2.4),q(pi))
  }
}

// Stop at the approach platforms before either end of the train would
// run into a tower. The same derivative drives the whole rigid car set.
const pace=.283,first=.027,span=.81
export function trainPose(g:{world:number},world:Matrix4){
  const t=first+span*(.5+.5*Math.sin(g.world*pace))
  railPoint(at,0,t)
  tangent.subVectors(stations[0],berths[0]).addScaledVector(sag[0],pi*Math.cos(t*pi)).normalize()
  basis(tangent)
  world.makeBasis(across,rise,tangent).setPosition(at.addScaledVector(rise,1.94))
}

const pitch=4.8,roof=1.01
export function carriages(steel:ShaderMaterial){
  const train=new Forge(steel)
  for(let j=0;j<3;j++){
    const z=j*pitch
    train.put('shell',M.Porcelain,V(0,0,z),V(2,4.42,1.66),q(pi/2))
    train.box(M.Neon,V(0,.23,z),V(2.06,.42,3.9))
    train.box(M.Black,V(0,-.51,z),V(1.9,.49,4.2))
    train.box(M.Steel,V(0,.852,z),V(1.71,.224,3.82))
    train.box(M.Rib,V(0,roof-.03,z),V(1.38,.06,3.62))
    for(const k of [-1,1]){
      // Brake shoes, the two staggered pairs of window mullions and a
      // swept grab rail just above each edge of the service walk.
      train.box(M.Steel,V(0,-.89,z+1.28*k),V(1.42,.31,.79))
      train.box(M.Brass,V(0,-1.039,z+1.28*k),V(1.28,.083,.61))
      for(const h of [-1,1]){
        train.box(M.Steel,V(.771*k,1.062,z+1.54*h),V(.094,.24,.108))
        train.box(M.Amber,V(.751*k,.988,z+1.76*h),V(.11,.055,.164))
        for(const gap of [.43,1.27])
          train.box(M.Dark,V(1.032*k,.23,z+gap*h),V(.061,.48,.055))
      }
      train.box(M.Gold,V(.771*k,1.185,z),V(.087,.089,3.176))
      train.box(M.Brass,V(.961*k,-.214,z),V(.051,.093,3.89))
    }
    if(j)train.box(M.Dark,V(0,-.37,z-pitch*.5),V(.46,.49,1.21))
  }
  return train
}

const centre=V(),point=V(),motion=V(),up=V(),relative=V(),from=V(),candidate=V(),exit=V()
function onRoof(p:Vector3){
  const z=Math.abs(p.z-pitch*clamp(Math.round(p.z/pitch),0,2))
  const x=Math.abs(p.x)
  return z<=1.82&&x<.87&&p.y>=roof+.675&&p.y<=(x<.19?roof+.715:1.94)
}

// A gentle touchdown lets the boots take the load. The suit's jets then
// move it relative to the deck. Merely brushing the side of a fast train
// cannot fire the pilot across the district.
class Rider{
  private solver=new Articulation()
  private last=-Infinity
  private standing=false
  private pilot?:Game
  private hull:Link
  constructor(train:Forge){this.hull=new Link(train)}
  private escape(g:Game){
    // A fracture may put a viewer between two adjoining cars or beneath
    // a brake shoe. Clear both the train and the rail in the same step.
    const car=this.hull
    if(!car.intersects(g.pos,.52)&&!g.field?.sweep(g.pos,g.pos,.54,0))return false
    let best=Infinity
    for(let i=0;i<5;i++){
      candidate.copy(from).applyMatrix4(car.inverse)
      if(i===0)candidate.y=1.94
      else if(i<=2)candidate.x=(i===1?1:-1)*(candidate.y<-.47?1.975:1.79)
      else candidate.z=i===3?-2.96:2*pitch+2.96
      candidate.applyMatrix4(car.frame)
      const d=candidate.distanceToSquared(from)
      if(d>=best||car.intersects(candidate,.67)||g.field?.sweep(candidate,candidate,.66,0))continue
      best=d
      exit.copy(candidate)
    }
    if(best===Infinity)return false
    g.pos.copy(exit)
    exit.sub(from).normalize()
    g.vel.addScaledVector(exit,-Math.min(0,exit.dot(g.vel)))
    this.standing=false
    return true
  }
  resolve(g:Game){
    const dt=g.now-this.last
    if(g.age!==0||g.pos.z> -55||g.pos.z< -468||g.pos.x> -64||g.pos.x< -343){
      this.standing=false;this.pilot=undefined
      return
    }
    trainPose(g,frame)
    centre.setFromMatrixPosition(frame)
    if(g.pos.distanceToSquared(centre)>18**2){
      this.standing=false;this.pilot=undefined
      return
    }
    const reset=this.pilot!==g||dt<=0||dt>.01001||g.fractureTime===g.now
    this.pilot=g;this.last=g.now
    this.solver.begin(g.now,dt,reset)
    const car=this.hull
    this.solver.attach(car,frame)
    from.copy(reset?g.pos:g.prev)
    point.copy(from).applyMatrix4(car.before)
    up.setFromMatrixColumn(frame,1)
    motion.copy(point).applyMatrix4(frame).sub(from)
    const supported=!reset&&this.standing&&onRoof(point)
    const release=g.input.focus||g.input.boost||g.vel.dot(up)>.5&&supported
    if(supported)g.pos.add(motion)
    relative.subVectors(g.pos,from).sub(motion)
    const contact=this.solver.resolve(g,from)
    point.copy(g.pos).applyMatrix4(car.inverse)
    // Re-entering the broad phase beside a rail is not a collision with
    // the shuttle. Let the normal static slide handle the track itself.
    const pinched=contact&&(reset||point.y<1.49)
    if((pinched||reset&&car.intersects(g.pos,.52))&&this.escape(g))return
    const soft=contact&&!reset&&relative.lengthSq()<(11*dt)**2&&relative.dot(up)<.5*dt
    this.standing=!release&&(supported||soft)&&onRoof(point)
    if(!supported&&this.standing)g.vel.setScalar(0)
    if(supported&&!this.standing&&g.drifting)g.vel.addScaledVector(motion,1/dt).clampLength(0,114)
  }
}

export function registerTrain(field:StructureField,train:Forge){
  const rider=new Rider(train),batch=new StructureField()
  for(const p of train.list)batch.insert(shapes[p.shape],frame.compose(p.at,p.orient,p.size),p.mat,-1,0)
  const pose:FrameQuery=(g,out)=>{
    if(g.age!==0)return false
    trainPose(g,out)
    return true
  }
  registerDistricts(field,g=>rider.resolve(g))
  return {pose,batch,center:SOURCE,reach:550}
}
