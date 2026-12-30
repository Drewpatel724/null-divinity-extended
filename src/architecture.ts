import * as T from 'three'
import { V,Y,Z,tau,rng,SOURCE,SEAL,IRIS,CHOIR,GATE_DIR,basis,smooth } from './math'
import { Forge,Mat as M,q,spin } from './forge'
import { pillars,ribs,naveRotation } from './nave'
import { lockOrientation,lockOpening,lockRotation,lockCenter } from './lock'
import { StructureField,FrameQuery,Strike } from './contact'
import { cisternDesign } from './districts'
import { registerReservoirs } from './district-contact'
import { carriages,rails,registerTrain } from './train'
export { trainPose } from './train'
import type { Flight } from './flight'
import type { Game } from './game'

const polar=(a:number,r:number,z=0)=>V(-Math.sin(a)*r,Math.cos(a)*r,z)
export const irisRotation=basis(GATE_DIR.clone().negate())
export const generatorRotation=basis(V(.62,-.22,.8).normalize())

// The GPU and the motion solver consume one description of each structure.
// Keep the unmodified shape data available to headless flight tests.
export const docks=[V(-283,156,-502),V(-170,153,-381),V(-103,128,-343),V(497,61,-423),V(352,130,-351)]

// The arcs share the anchor points of the original Vesper spires.
// Material changes are secondary to the different silhouettes in each age.
function garden(m:T.ShaderMaterial){
  const f=new Forge(m,31),r=rng(198)
  for(const [j,o] of docks.entries()){
    const rotation=q(Math.PI*.5+.066,j*.23,.048*Math.sin(j))
    const radius=j===2?30:j===3?79:56
    f.band(o,radius,4.71,3.42,M.Porcelain,rotation,42,.995)
    f.band(o.clone().add(V(0,-1.7)),radius,.48,.7,M.Amber,rotation,42,.95)
    for(let i=0;i<16;i++){
      const a=tau*i/16
      const v=V(radius*Math.sin(a),.4,radius*Math.cos(a)).add(o)
      const end=V(0,74,0).add(o)
      f.beam(v,end,.56,M.Gold)
      if(i%2===0){
        f.put('flute',M.Porcelain,v.clone().add(V(0,8,0)),V(5,28,5))
        f.put('jewel',M.Amber,v.clone().add(V(0,-6.1)),V(1,8,1))
      }
    }
  }
  // A pair of transcontinental causeways anchors the live city together.
  for(let j=0;j<2;j++){
    const way=(s:number)=>V((s-.5)*1490,253+32*j+Math.sin(s*9.4+j)*21.7,
      -384-108*j+Math.sin(s*6.28)*81.4)
    for(let i=0;i<78;i++){
      const a=way(i/78),b=way((i+1)/78)
      f.beam(a,b,6.4,M.Alloy,'block',11.41)
      // The lower tram bed carries vehicles and casts a shadow. Only the
      // inset safety strips along its two edges emit their own light.
      f.beam(a.add(V(0,-4)),b.add(V(0,-4)),1.74,M.Brass,'block',6)
      const side=V(0,0,2.986).applyQuaternion(f.list[f.list.length-1].orient)
      for(const k of [-1,1]){
        f.beam(a.clone().addScaledVector(side,k),b.clone().addScaledVector(side,k),.986,M.Amber,'block',.058)
      }
      if(i%4===0)f.put('spire',M.Porcelain,b,V(9.49,r(41,115),13),q(Math.PI))
    }
  }
  return f.bake('Vesper • suspension gardens')
}

function recursion(m:T.ShaderMaterial){
  const f=new Forge(m,413)
  // Binary carillons fan downward from the remains of the cities. Each
  // cracked spire carries a copy of the machine trying to rebuild it.
  const branch=(a:T.Vector3,d:T.Vector3,w:number,count:number,sign:number)=>{
    const b=a.clone().add(d)
    f.beam(a,b,w,M.Dark,'flute')
    f.beam(a.clone().add(V(0,0,w*.4)),b.clone().add(V(0,0,w*.4)),w*.16,M.Violet)
    if(count===0){
      f.put('jewel',M.Mirror,b,V(w*2.61,w*6,w*3))
      f.put('jewel',M.Violet,b.clone().add(V(0,0,w)),V(.7,w*4.7,1.17))
      return
    }
    for(const k of [-1,1]){
      const next=d.clone().multiplyScalar(.646).applyAxisAngle(Z,.62*k).applyAxisAngle(Y,sign*.67)
      branch(b,next,w*.646,count-1,k)
    }
  }
  for(let i=0;i<docks.length;i++){
    const p=docks[i].clone().add(V(0,32,-18))
    const d=V(0,i===2?-32:-53,0)
    branch(p,d,13.7,4,1)
  }
  for(let i=0;i<8;i++){
    const x=(i<4?-1:1)*(282+113*(i%4))
    const z=-409-i*13
    const center=V(x,178+Math.sin(i*5.72)*39,z)
    const rot=q(-.55,i*.46,-.76)
    // Keep the crystal frame open so that the dying sun and the seams
    // of the Dyson sphere remain visible through the machine.
    const point=(j:number,s:number)=>V((j&1?1:-1)*s,(j&2?1:-1)*s,(j&4?1:-1)*s).applyQuaternion(rot).add(center)
    for(let j=0;j<8;j++){
      const v=point(j,31)
      for(const axis of [1,2,4])if(!(j&axis)){
        f.beam(v,point(j|axis,31),4.83,M.Steel)
        f.beam(point(j,28),point(j|axis,28),.74,M.Violet)
      }
      f.put('jewel',M.Mirror,v,V(11,36,14),rot)
      f.put('jewel',M.Neon,v.clone().add(V(0,0,5.57)),V(2,17,2),rot)
    }
    f.put('jewel',M.Black,center,V(42,91,46),q(.02,0,i*.081))
    f.put('jewel',M.Violet,center.clone().add(V(0,0,17)),V(4,57,7))
  }
  return f.bake('Vesper • self-assembling engines')
}

function architecture(m:T.ShaderMaterial){
  const f=new Forge(m,771),r=rng(6284)
  for(const p of pillars){
    const {x,y,z,r:rad,index}=p
    const side=Math.sign(x),o=V(x,0,z)
    // The lowest part of every pipe is a hanging resonator, the highest
    // is a drawing needle. Each is tuned to a different length.
    f.put('shaft',M.City,V(x,(y-54)*.5,z),V(rad*1.95,54+y,rad*1.95))
    f.put('spire',M.Brass,V(x,y+15,z),V(rad*1.62,32,rad*1.62))
    f.put('spire',M.Steel,V(x,-67,z),V(rad*1.95,35,rad*1.95),q(Math.PI))
    for(const d of [-43,-36,0,13,y-5,y+1]){
      f.put('shaft',M.Brass,V(x,d,z),V(rad*2.37,2.17,rad*2.37))
      f.put('shaft',M.Amber,V(x,d+.93,z),V(rad*2.39,.27,rad*2.39))
    }
    for(let i=0;i<8;i++){
      const a=i*tau/8
      const v=V().copy(o).add(V(Math.sin(a)*rad,0,Math.cos(a)*rad))
      const top=y+r(-19,12),bottom=r(-67,-38),w=rad*.38
      v.y=(top+bottom)*.5
      f.put('shaft',M.Gold,v,V(w,top-bottom,w))
      f.put('spire',M.Porcelain,V(v.x,top+5,v.z),V(w,10,w))
      f.box(M.Amber,V(v.x+Math.sin(a)*w*.44,v.y,v.z+Math.cos(a)*w*.44),V(.12,top-bottom,.13))
    }
    const x2=x+side*(34+index*6)
    f.put('jewel',M.City,V(x2,0,z),V(21,114+18*index,16))
    for(const dir of [-1,1]){
      const pos=(t:number)=>V(x+(x2-x)*t,12+dir*(34-21*t-19*t*t),z)
      for(let j=0;j<9;j++)f.beam(pos(j/9),pos((j+1)/9),2.17,M.Steel,'block',3.74)
    }
    if(index<3){
      for(let j=1;j<=6;j++){
        const dx=x+.62*side,k=(j/7-.5)*2,h=64-k*k*27-index*3.2
        const b=V(dx,2,z+4.14*j)
        f.put('shaft',M.Rib,b,V(1.9,h+14,1.9))
        f.put('jewel',M.Neon,V(dx-1.03*side,2,b.z),V(.54,h,1.06),q(),.49)
        f.put('spire',M.Brass,V(dx,11+h*.5,b.z),V(1.94,10,1.94))
      }
    }
  }
  for(const h of ribs)if(h.kind!=='column'){
    f.beam(h.p,h.q,h.r*2,M.Steel,'block',h.r*2.56)
    const lift=V(0,0,h.r*1.3)
    f.beam(h.p.clone().add(lift),h.q.clone().add(lift),h.r*.45,M.Gold)
    lift.z+=.14
    f.beam(h.p.clone().add(lift),h.q.clone().add(lift),h.r*.154,M.Amber)
  }
  for(let i=0;i<13;i++){
    const x=(i-6)*6.85,base=-59-Math.abs(x)*.44
    const rad=4.75+r(0,1.34)
    f.put('shaft',M.City,V(x,base,-24),V(rad,56,rad*1.7))
    f.put('spire',M.Gold,V(x,base+33,-24),V(rad,12,rad))
    f.put('jewel',M.Amber,V(x,base+14,-20.5),V(.26,37,.61))
  }
  // A rose window assembled from interlocking lenses rather than one solid wall.
  f.band(V(0,0,-7),24.35,4.15,4.7,M.City,q(),60,.99)
  f.band(V(0,0,-4.5),23.74,.28,.56,M.Gold,q(),60,.95)
  f.band(V(0,0,-4.48),25.5,.28,.48,M.Amber,q(),60,.81)
  f.band(V(0,0,-7),21.82,.47,1.76,M.Brass,q(),32)
  for(let i=0;i<12;i++){
    const a=i*tau/12,rot=spin(Z,a)
    f.put('jewel',M.Gold,polar(a,31,-7),V(5.22,25,7.39),rot)
    f.put('jewel',M.Black,polar(a,31,-5.33),V(4.01,22,6.1),rot)
    f.put('jewel',M.Neon,polar(a,31,-2.74),V(1.05,11.8,1.26),rot)
    for(const s of [-1,1]){
      let prev=polar(a,39,-7)
      for(let j=1;j<=6;j++){
        const t=j/6,p=polar(a+s*Math.pow(t,.77)*.26,39-t*14,-7)
        f.beam(prev,p,.83,M.Brass,'block',1.3)
        f.beam(prev.clone().add(Z),p.clone().add(Z),.145,M.Amber)
        prev=p
      }
    }
  }
  return f.bake('Orrery • vault and resonant pipes')
}

function planetarium(m:T.ShaderMaterial){
  const f=new Forge(m)
  f.band(V(),15.42,.78,2.5,M.Dark,q(),64,.95)
  f.band(V(0,0,1.22),15.39,.162,.36,M.White,q(),64,.72)
  for(let i=0;i<12;i++){
    const a=i*tau/12,rot=spin(Z,a)
    f.put('jewel',M.Brass,polar(a,16.94),V(3.7,9.12,3.2),rot)
    f.put('jewel',M.Neon,polar(a,16.15,1.42),V(.52,4.11,.68),rot)
    f.box(M.Gold,polar(a+.27,15.4),V(1,2.48,3.04),rot)
  }
  return f.bake('Orrery • timekeeper')
}

function generator(m:T.ShaderMaterial,field:StructureField,pieces:Moving[]){
    const f=new Forge(m),c=new Forge(m),bridges=new Forge(m)
    f.band(V(),5.45,.48,1.5,M.Steel,q(),48,.91)
    f.band(V(),5.02,.086,.4,M.Gold)
    c.band(V(),5.44,.136,1.58,M.Amber,q(),48,.74)
    f.band(V(),6.07,.5,.6,M.Dark,q(),24,.89)
    for(let i=0;i<6;i++){
      const a=i*tau/6,rot=spin(Z,a)
      f.put('nail',M.Black,polar(a,6),V(.72,5.1,1.8),rot)
      f.put('jewel',M.Gold,polar(a,6,.92),V(.48,2.51,.47),rot)
      c.put('jewel',M.Neon,polar(a,6,1.08),V(.24,1.84,.36),rot)
    }
    rails(bridges)
    const transit=carriages(m)
    pieces.push(registerTrain(field,transit))
    const links=bridges.bake('Vesper • light rail')
    const shuttle=transit.bake('Vesper • train')
    const socket=f.bake('Vesper • generator')
    const conductor=c.bake('Vesper • circuit')
    return {links,shuttle,socket,conductor}
}

function locks(m:T.ShaderMaterial){
    const halves:T.Group[]=[]
    const teeth=new Forge(m),b=new Forge(m),r=rng(22)
    for(let i=0;i<2;i++){
      const hull=new Forge(m,34+i)
      const a=.19+i*Math.PI
      const rot=spin(Z,a)
      hull.band(V(),19,4.4,12,M.City,rot,34,.96,.19,2.85)
      hull.band(V(0,0,6.1),19,.16,.36,M.Amber,rot,28,.81,.26,2.84)
      hull.band(V(),16.21,.4,3.95,M.Brass,rot,25,1,.27,2.99)
      hull.band(V(),21.74,.78,8,M.Dark,rot,19,.876,.33,2.74)
      for(let k=0;k<22;k++){
        const axis=a+.35+k*.104,l=r(1,5.3)
        hull.box(M.Steel,polar(axis,22.96,r(-1,1)),V(1.36,l,8.6),spin(Z,axis))
        if(k%3===0)hull.put('spire',M.Gold,polar(axis,23),V(2,7.3,3.32),spin(Z,axis))
      }
      halves.push(hull.bake('The Armada • split hull '+i))
    }
    for(let i=0;i<6;i++){
      const a=tau*i/6,rot=spin(Z,a)
      teeth.put('flute',M.Steel,polar(a,12.45),V(4.2,10.63,5.82),rot)
      teeth.put('wedge',M.Black,polar(a,7.23),V(4.09,9,4.22),spin(Z,a+Math.PI))
      teeth.put('jewel',M.Fire,polar(a,9.7,2.8),V(.48,8.3,.74),rot)
      teeth.put('jewel',M.Brass,polar(a,9.7,-2.8),V(1.35,6.75,.92),rot)
    }
    b.band(V(),7.9,.31,1.26,M.Gold,q(),32,.94)
    b.band(V(),7.41,.12,.3,M.Fire,q(),48,.79)
    const cage=teeth.bake('The Armada • locking teeth')
    const bands=b.bake('The Armada • target')
    return {halves,cage,bands}
}

function threshold(m:T.ShaderMaterial){
    const blades:T.Group[]=[]
    const f=new Forge(m),s=new Forge(m)
    f.band(V(),27,3.71,8.3,M.Dark,q(),60,.993)
    f.band(V(),29.5,.64,3.26,M.Gold,q(),60,.95)
    for(const k of [-1,1]){
      f.band(V(0,0,k*4.2),26.86,.241,.32,M.Neon,q(),60,.84)
      f.band(V(0,0,k*3.77),25.46,.72,1.54,M.Steel,q(),36,.87)
    }
    s.band(V(),32.39,.26,1.2,M.Neon,q(),48,.864)
    for(let i=0;i<12;i++){
      const a=tau*i/12
      s.put('nail',M.Black,polar(a,33.53),V(2.29,17.7,4.61),spin(Z,a))
      s.put('jewel',M.Neon,polar(a,33.5,2.1),V(.38,9.2,.88),spin(Z,a))
      s.put('jewel',M.Brass,polar(a,33.5,-2.1),V(.51,11,.83),spin(Z,a))
    }
    const spokes=s.bake('Iris • spindle')
    const frame=f.bake('Iris • threshold')
    const tongue=new Forge(m)
    tongue.put('wedge',M.Steel,V(0,.5),V(13.54,1,3.8),q(0,0,Math.PI))
    tongue.put('spire',M.Black,V(0,.52),V(11.27,1.08,5.6),q(0,0,Math.PI))
    tongue.put('jewel',M.Violet,V(0,.42,1.49),V(.68,.83,1.51))
    tongue.put('jewel',M.Neon,V(0,.43,-1.47),V(.94,.84,1.72))
    const rim=new T.Group()
    for(let i=0;i<14;i++){
      const blade=tongue.bake('Iris • blade')
      blades.push(blade)
      rim.add(blade)
    }
    return {frame,spokes,rim,blades}
}

const loc=V(),dir=V(),end=V(),unit=V(1,1,1),origin=V(),scale=V()
const frame=new T.Matrix4(),inv=new T.Matrix4(),spinFrame=new T.Matrix4(),rel=new T.Matrix4(),normalMatrix=new T.Matrix3()
const turn=new T.Quaternion()
const segment=new T.Line3()
type Moving={batch:StructureField,pose:FrameQuery,center:T.Vector3,reach:number}
type Phase={world:number,age:number,stage:number,now:number}

export const socketPhase=(g:Phase)=>g.world*(g.age===0&&g.stage<2?.32:.018)
export function halfFrame(g:Game,i:number,p:T.Vector3){
  const opened=lockOpening(g),rot=lockRotation(g,opened)
  const a=lockCenter(rot,i)
  p.set(-Math.sin(a)*opened*19,Math.cos(a)*opened*19,0)
  return rot
}
export function aperture(g:Game){return g.age===2&&g.stage>=3?g.gateWidth:2.2}
export const ringRate={frame:.102,spokes:-.21,rim:-.41}
export const bladeAngle=(i:number)=>i*tau/14
export function toothAngle(t:number,opening:number){return t*.136+opening*.48}
export function brokenSeal(g:Game){return g.stage>=3&&g.age!==0?smooth(0,1.17,g.now-g.shattered):0}
export function clockFrame(t:number,taken:number){return -.112*t+.47*taken}
export const drained=(g:Game)=>g.stage<6?0:smooth(0,.95,g.now-g.lastDrain)

export class Architecture{
  readonly generator
  readonly lock
  readonly iris
  readonly garden
  readonly reservoirs
  readonly recursion
  readonly nave
  readonly clock
  private pieces:Moving[]=[]
  constructor(m:T.ShaderMaterial,field:StructureField){
    this.generator=generator(m,field,this.pieces)
    this.lock=locks(m)
    this.iris=threshold(m)
    this.garden=garden(m);this.recursion=recursion(m)
    this.reservoirs=cisternDesign(m)
    this.pieces.push(...registerReservoirs(field,this.reservoirs))
    this.nave=architecture(m);this.clock=planetarium(m)
    const add=(mesh:T.Object3D,center:T.Vector3,reach:number,pose:FrameQuery,copy?:StructureField)=>{
      const batch=copy??new StructureField()
      if(!copy)batch.add(mesh)
      this.pieces.push({batch,center,reach,pose})
      return batch
    }
    field.add(this.generator.links,0)
    field.add(this.garden,0)
    field.add(this.recursion,2)
    const staging=new T.Group()
    staging.position.copy(CHOIR);staging.quaternion.copy(naveRotation)
    staging.add(this.nave)
    field.add(this.nave)
    staging.remove(this.nave)
    // The current camera may still be looking at the previous age during
    // a fracture. Query poses at the supplied time, independent of drawing.
    const gen=new T.Matrix4().compose(SOURCE,generatorRotation,unit)
    const guard=new T.Matrix4().compose(SEAL,lockOrientation,unit)
    const gate=new T.Matrix4().compose(IRIS,irisRotation,unit)
    const cathedral=new T.Matrix4().compose(CHOIR,naveRotation,unit)
    add(this.generator.socket,SOURCE,12,(g,m)=>{
      m.multiplyMatrices(gen,spinFrame.makeRotationZ(socketPhase(g)))
      return true
    })
    add(this.generator.conductor,SOURCE,12,(g,m)=>{
      m.multiplyMatrices(gen,spinFrame.makeRotationZ(socketPhase(g)))
      return g.stage<2&&g.age===0
    })
    this.lock.halves.forEach((half,i)=>add(half,SEAL,52,(g,m)=>{
      const rot=halfFrame(g as Game,i,loc)
      m.multiplyMatrices(guard,spinFrame.makeRotationZ(rot).setPosition(loc))
      return true
    }))
    add(this.lock.cage,SEAL,42,(g,m)=>{
      const f=brokenSeal(g as Game)
      if(f>=1)return false
      turn.setFromAxisAngle(Z,toothAngle(g.world,f))
      m.multiplyMatrices(guard,rel.compose(origin,turn,scale.set(1+f*1.34,1+f*1.34,1-f*.99)))
      return true
    })
    for(const key of ['frame','spokes'] as const)add(this.iris[key],IRIS,48,(g,m)=>{
      m.multiplyMatrices(gate,spinFrame.makeRotationZ(g.world*ringRate[key]))
      return key==='frame'||g.age===2
    })
    // All fourteen gate leaves share one triangle grid, each with its
    // own non-uniform, reversible transform around the spindle axis.
    let tooth:StructureField|undefined
    this.iris.blades.forEach((blade,i)=>{
      tooth=add(blade,IRIS,31,(g,m)=>{
        const radius=aperture(g as Game)
        const a=bladeAngle(i)+g.world*ringRate.rim
        turn.setFromAxisAngle(Z,a)
        loc.set(-Math.sin(a)*radius,Math.cos(a)*radius,0)
        m.multiplyMatrices(gate,rel.compose(loc,turn,scale.set(1,26-radius,1)))
        return true
      },tooth)
    })
    add(this.clock,CHOIR,34,(g,m)=>{
      const taken=drained(g as Game)
      turn.setFromAxisAngle(Z,clockFrame(g.world,taken))
      m.multiplyMatrices(cathedral,rel.compose(origin,turn,scale.setScalar(1+.385*taken)))
      return true
    })
    field.assembly=(g,p,aim,range)=>this.intersect(g,p,aim,range)
    field.movingCast=(g,p,q,r,limit)=>this.castBall(g,p,q,r,limit)
  }
  private castBall(g:Flight,p:T.Vector3,q:T.Vector3,r:number,range:number){
    let best:Strike|null=null
    segment.start.copy(p)
    segment.end.copy(q)
    for(const item of this.pieces){
      if(segment.closestPointToPoint(item.center,true,end).distanceToSquared(item.center)>(item.reach+r)**2)continue
      if(!item.pose(g,frame))continue
      inv.copy(frame).invert()
      const hit=item.batch.sweep(p,q,r,g.age,range,frame,inv)
      if(!hit)continue
      hit.anchor={pose:item.pose,inverse:inv.clone()}
      best=hit
      range=hit.d
    }
    return best
  }
  private intersect(g:Flight,p:T.Vector3,aim:T.Vector3,range:number){
    let result:Strike|null=null
    segment.start.copy(p)
    segment.end.copy(p).addScaledVector(aim,range)
    for(const item of this.pieces){
      if(segment.closestPointToPoint(item.center,true,end).distanceToSquared(item.center)>item.reach**2)continue
      if(!item.pose(g,frame))continue
      inv.copy(frame).invert()
      loc.copy(p).applyMatrix4(inv)
      dir.copy(p).addScaledVector(aim,range).applyMatrix4(inv).sub(loc)
      const max=dir.length()
      if(max<.0001)continue
      const hit=item.batch.shoot(loc,dir.multiplyScalar(1/max),g.age,max)
      if(!hit)continue
      hit.p.applyMatrix4(frame)
      hit.d=p.distanceTo(hit.p)
      hit.n.applyNormalMatrix(normalMatrix.getNormalMatrix(frame))
      hit.footprint.frame=new T.Matrix4().multiplyMatrices(frame,hit.footprint.frame)
      hit.anchor={pose:item.pose,inverse:inv.clone()}
      range=hit.d
      result=hit
    }
    return result
  }
}

