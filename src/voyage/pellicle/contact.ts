import {Quaternion,type Vector3} from 'three'
import type {Game} from '../../game'
import {V,clamp,smooth} from '../../math'
import type {Pellicle} from './sim'
import {islands,onLeaf,unfold} from './canopy'
import {pole,fibre,root,tangent,length,arch,inner,outer,limit,bore,shell,sea,eye,pupil,face,current,lumen,depth} from './frame'

const axis=V(),sample=V(),normal=V(),extent=V()
const q=new Quaternion(),inverse=new Quaternion()
const delta=V(),uv=V(),surface=V()
export function forest(g:Game,m:Pellicle,dt:number){
  const p=g.pos
  if(!m.inside||m.phase===7)return
  // The plucked nerve moves strictly across its resting tangent. Its
  // axial coordinate is therefore unchanged by both constituent waves.
  delta.subVectors(p,root)
  const t=clamp(delta.dot(tangent)/length)
  fibre(t,m.displacement,m.travel,sample)
  if(sample.distanceToSquared(p)<21*21){
    const swell=1-smooth(.003,.012,Math.abs(t-.5))
    g.solid(sample,8.6+swell*4.3)
  }
  if(p.z>-364||Math.hypot(p.x,p.y-eye.y)<216)return
  for(let i=0;i<islands.length;i++){
    const b=islands[i]
    delta.subVectors(p,b.origin)
    if(delta.lengthSq()>(b.length+61)**2)continue
    unfold(i,m.awake,q)
    uv.copy(delta).applyQuaternion(inverse.copy(q).invert())
    if(uv.z< -27||uv.z>b.length+27||Math.abs(uv.y)>b.width+42)continue
    const radius=onLeaf(uv,i,surface)
    // Follow may arrive from behind a root splayed against the lid.
    // Skirt the closer edge before turning back into the pupil. Explicit
    // flight and strafing still have full control at the membrane.
    if(g.input.focus&&g.input.forward>=0&&!g.input.strafe&&!g.input.lift&&
      uv.x>=surface.x&&uv.distanceToSquared(surface)<(radius+7)**2){
      const side=uv.y<19*Math.sin(5.17*clamp(uv.z/b.length))?-1:1
      const thrust=g.input.boost?87:43
      g.vel.addScaledVector(normal.set(0,side,0).applyQuaternion(q),6.1*thrust*dt)
    }
    g.solid(surface.applyQuaternion(q).add(b.origin),radius)
  }
}

// A moving hand can slide along surfaces. Remove only that component of
// the velocity pushing into the surface. The wake strips are non-solid.
function slide(g:Game,n:Vector3){
  const v=g.vel.dot(n)
  if(v>=0)return
  g.vel.addScaledVector(n,-v)
  if(v<-21&&g.now-g.lastCollision>.6){
    g.lastCollision=g.now
    g.cue('impact',g.pos,undefined,-v)
    g.kick=Math.min(.36,-v*.005)
  }
}
export function constrain(g:Game,inside:boolean,through:boolean,open:boolean,dt:number){
  const p=g.pos
  if(through){
    const s=clamp(depth(p.z))
    current(s,sample)
    normal.set(p.x-sample.x,p.y-sample.y,0)
    const r=normal.length(),width=lumen(s)-2.3
    if(r>width){
      normal.divideScalar(r)
      p.addScaledVector(normal,width-r)
      slide(g,normal.negate())
    }
    // An inward pressure gradient softens the sides of the stream. It
    // has no axial thrust, so the passage still needs deliberate flight.
    const k=Math.max(0,(r/width-.31))*dt
    g.vel.x-=(p.x-sample.x)*k*.85
    g.vel.y-=(p.y-sample.y)*k*.85
    if(s>=1){
      p.z=sample.z
      g.vel.z=Math.max(0,g.vel.z)
    }
    return
  }
  const radius=p.length()
  if(radius>limit){
    p.setLength(limit)
    slide(g,normal.copy(p).normalize().negate())
    g.note('Outside the wreckage  ·  Turn back',1)
    return
  }
  if(radius>=outer-1&&radius<=outer+53){
    const lat=Math.asin(clamp(p.dot(pole)/radius,-1,1))
    const k=Math.round(lat*5.63)
    const a=Math.atan2(Math.hypot(p.x,p.y),p.z)
    if(k>=-6&&k<=6&&k!==-5&&a>bore(Math.atan2(p.y,p.x))+.096){
      const arc=Math.abs((lat-k/5.63)*outer)
      const wide=k%3===0
      const ridge=wide?1-smooth(27,58,arc):1-smooth(15,35,arc)
      const edge=outer+5+ridge*(wide?43:15)
      if(radius<edge){
        p.setLength(edge)
        slide(g,normal.copy(p).normalize())
      }
    }
  }
  if(radius>=inner-4&&radius<=outer+5&&p.lengthSq()<=(outer+5)**2){
    const az=Math.atan2(p.y,p.x)
    const a=Math.atan2(Math.hypot(p.x,p.y),p.z)
    const safe=bore(az)-.009
    if(a>safe){
      if(radius<inner+1||radius>outer-1||a>safe+.03){
        const outward=radius>=outer-1||!inside&&radius>inner+1
        p.setLength(outward?outer+5:inner-4)
        slide(g,normal.copy(p).normalize().multiplyScalar(outward?1:-1))
      }else{
        // Do not eject the pilot through a metre of hull when grazing
        // a broken flange. Stay at the same depth within the breach.
        shell(az,safe,radius,p)
        shell(az,safe+Math.PI*.5,-1,normal)
        slide(g,normal)
      }
    }
  }
  if(!inside)return
  const water=sea(p.x,p.z,g.world)+2.5
  if(p.y<water){
    p.y=water
    slide(g,normal.set(0,1,0))
  }
  const r=Math.hypot(p.x,p.y-eye.y)
  const v=face(r)+5
  if(p.z<v&&(!open||r>pupil-6)){
    p.z=v
    slide(g,normal.set(p.x*.00084,(p.y-eye.y)*.00084,1).normalize())
  }
}

// On the far side of the ark, an active guide follows a great circle
// round the hull. A direct line to the rip would run into solid armour.
export function approach(g:Game,out:Vector3){
  const p=g.pos
  const a=Math.atan2(Math.hypot(p.x,p.y),p.z)
  const az=Math.atan2(p.y,p.x)
  if(p.length()<outer+7&&a<bore(az)-.006)return out.copy(arch)
  if(a>.112)return shell(az,Math.max(0,a-.37),outer+146,out)
  axis.copy(p).sub(arch)
  const t=clamp((outer+10-arch.z)/Math.max(1,p.z-arch.z))
  extent.copy(axis).multiplyScalar(t)
  if(Math.hypot(extent.x,extent.y)>81&&p.z>outer+6)return out.set(0,0,outer+102)
  return out.copy(arch)
}
