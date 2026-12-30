import * as T from 'three'
import { Mat as M, Pattern, q, shapes, type Part, type Shape } from './forge'
import type {Body} from './matter'
import { V, clamp } from './math'
import { faces } from './contact'

// Built at flight scale. Every module can survive a different trajectory
// after the hull comes apart. A continuous keel aligns the joints at rest.
function courier(index:number){
  const f=new Pattern(73+index)
  const fore=index===0,aft=index===3
  f.put(fore?'wedge':'flute',M.Dark,V(),V(2.66,4.39,2.35),q(-Math.PI/2))
  f.box(M.Alloy,V(0,-.22),V(1.32,1.11,4.54))
  f.box(M.Brass,V(0,.02),V(.6,1.25,4.43))
  for(const k of [-1,1]){
    const p=(x:number,y:number,z:number)=>V(x*k,y,z)
    f.put('wedge',M.Black,p(1.19,0,-.2),V(1.43,5.78,1.6),q(-Math.PI/2))
    f.box(M.Gold,p(1.39,.01,-.1),V(.27,.81,4.48))
    f.box(M.Cyan,p(1.55,-.19,.21),V(.061,.057,3.97))
    for(let j=0;j<7;j++){
      const l=1.89-j*.606
      f.box(j%2?M.Rib:M.Steel,p(1.1,.21,l),V(1.43,.31,.57),q(.12,k*.49,.52*k))
      f.box(M.Dark,p(.74,-.61,l),V(1.44,.14,.53),q(.12,k*.29,-.34*k))
      f.box(j%3===1?M.White:M.Amber,p(.93,.824,l),V(.13,.042,.34))
    }
    if(index===1||index===2){
      const a=q(-.45,-.48*k,k*-.69)
      f.put('jewel',M.Steel,p(1.94,.85,.63),V(.84,4.13,2.84),a)
      f.put('jewel',M.Gold,p(2.26,1.34,.41),V(.61,3.81,1.1),a)
      f.put('jewel',M.Fire,p(2.46,1.61,.32),V(.64,2.04,.64),a)
    }
    if(fore)f.put('spire',M.Gold,p(1.06,0,-2.62),V(.76,3.47,.92),q(-Math.PI/2))
    if(aft){
      f.put('flute',M.Steel,p(1.18,0,1.75),V(1.44,2.24,1.42),q(Math.PI/2))
      f.put('shaft',M.Fire,p(1.18,0,2.93),V(1,.21,1),q(Math.PI/2))
      f.put('shaft',M.Amber,p(1.18,0,3.04),V(.73,.09,.73),q(Math.PI/2),1.71)
    }
  }
  if(index===2){
    f.put('flute',M.Steel,V(0,1.08,0),V(1,2.17,2.11),q(-.69))
    f.box(M.Glass,V(0,1.44,-.41),V(.72,.55,1.6))
    f.box(M.Amber,V(0,1.61,-.63),V(.81,.09,1.46))
  }
  return f
}
function brokenRib(index:number){
  const f=new Pattern(91+index)
  for(const sign of [-1,1]){
    f.box(M.Dark,V(sign*.65,0,0),V(.31,6.3,.71))
    f.box(M.Gold,V(sign*.65,-.14,.35),V(.21,5.6,.071))
    f.box(M.Amber,V(sign*.65,-.28,.4),V(.035,4.5,.034))
    for(let j=0;j<5;j++){
      const y=-2.62+j*1.16
      f.beam(V(0,y,0),V(sign*.65,y+.56,0),.14,M.Steel)
      f.beam(V(0,y+1.16,0),V(sign*.65,y+.56,0),.14,M.Steel)
    }
    f.put('spire',M.Steel,V(sign*.65,3.29,0),V(.27,.98+index,.54),q(0,0,sign*.29))
  }
  for(let j=0;j<4;j++)f.box(M.Mirror,V(0,-2.12+j*.99,-.12),V(1.08,.94,.062),q(.17*j,.27*j))
  return f
}

// A local subassembly is shared by the simulation, visible instances and
// the contact solver. A rail, window or coolant hinge hit by a ray cannot
// become an invisible blocker after its own mounting has sheared away.
type Lamina = Part & {bay:number,inverse:T.Matrix4,extent:number,reach:number}
type Section={parts:Lamina[],radius:number,max:number}
export type Chip={index:number,point:T.Vector3,normal:T.Vector3,bay:number,t:number,material:M}
const patterns=new WeakMap<Body,Section>()
const modules=Array.from({length:6},(_,i)=>i<4?courier(i):brokenRib(i-4))
const make=(f:Pattern,t:number)=>{
  const parts:Lamina[]=[]
  let radius=0
  for(const p of f.list){
    const {size,at,orient}=p
    // For a small plate the whole component is sacrificial. A ship keeps
    // seven rib pairs per segment and a continuous load-bearing keel.
    let bay=0
    if(t>=7&&t<=10&&Math.abs(at.x)>.72){
      if(size.z<=1.68&&size.y<1.6){
        bay=1<<(Math.round(clamp((1.89-at.z)/.606,0,6))+(at.x<0?7:0))
      }else if(Math.abs(at.x)>1.7)bay=1<<(at.x>0?14:15)
    }
    if(t>10){
      if(p.mat===M.Mirror)bay=1<<Math.round((at.y+2.12)/.99)
      else if(size.y<2.7)bay=1<<(4+Math.floor(clamp(at.y+2.81,0,5))+(at.x<0?6:0))
    }
    const inverse=new T.Matrix4().compose(at,orient,size).invert()
    const extent=.91*size.length()
    radius=Math.max(radius,at.length()+extent)
    const reach=t>=7||!parts.length?452:204
    parts.push({...p,inverse,bay,extent,reach})
  }
  return {parts,radius,max:t>10?4:t>=7?5:0}
}
const layouts=modules.map((f,i)=>make(f,i+7))
const lights=new Pattern(5119)
for(let j=0;j<7;j++)for(const k of [-1,1]){
  lights.put('block',j%3?M.Amber:M.Cyan,V(k*.91,.91,j*.556-1.67),V(.28,.21,.32),undefined,1.38)
}
const windows=make(lights,7).parts

function plates(b:Body){
  const t=b.type
  const shape:Shape=t<=1?'block':t===2?'wedge':t===3?'flute':t===4?'rubble':t===5?'rock':'jewel'
  const mat=t===4||t===5?M.Basalt:t===1?M.Brass:t===6?M.Mirror:M.Steel
  const {x:w,y:h,z:l}=b.size
  const f=new Pattern(481+t)
  f.put(shape,mat,V(),b.size.clone())
  if(w>=.45){
    if(t===6){
      f.put('jewel',M.Brass,V(),V(w*1.06,h*.17,l*1.06))
      f.put('jewel',M.Amber,V(),V(w*1.075,h*.045,l*1.075),undefined,.56)
      f.put('jewel',M.Dark,V(),V(w*.23,h*1.37,l*.23))
      f.put('jewel',M.Mirror,V(),V(w*.59,h*1.1,l*.59))
    }else if(t===2||t===3){
      f.put(shape,M.Brass,V(0,-h*.38,0),V(w*1.048,h*.34,l*1.048))
      f.put(shape,M.Amber,V(0,-h*.38,0),V(w*1.07,h*.09,l*1.07),undefined,.66)
      f.put(shape,M.Rib,V(0,h*.39,0),V(w*.39,h*.72,l*.39))
      f.box(M.Dark,V(w*.24,.05*h,-l*.09),V(w*.11,h*1.1,l*.48))
    }else if(t<=1){
      f.box(M.Dark,V(0,h*.55,0),V(w*.86,h*.36,l*.8))
      f.box(t===1?M.Fire:M.Amber,V(w*.08,h*.77,l*.28),V(w*.52,w*.021,w*.036),undefined,.72)
      for(let k=-1;k<=1;k++)f.box(M.Rib,V(w*.25*k,-.15*h,0),V(w*.068,h*1.46,l*1.08))
    }
  }
  const section=make(f,t)
  for(let i=0;i<section.parts.length;i++){
    const p=section.parts[i]
    if(i>=3&&t<=1)p.reach=68
    if(i===4&&(t===2||t===3))p.reach=86
    p.variation=i===2&&t===6?.37:.52
  }
  return section
}
function section(b:Body){
  if(b.type>=7)return layouts[b.type-7]
  let item=patterns.get(b)
  if(!item){item=plates(b);patterns.set(b,item)}
  return item
}
export function moduleBounds(b:Body){return section(b).radius}
export function limit(b:Body){return section(b).max}
export function eachPart(b:Body,d:number,rescued:boolean,add:(p:Lamina)=>void){
  for(const p of section(b).parts)if(d<=p.reach&&!(b.torn&p.bay))add(p)
  if(rescued&&b.type>=7&&b.type<=10)for(const p of windows)if(!(b.torn&p.bay))add(p)
}

const rotation=new T.Quaternion(),orient=new T.Quaternion(),point=V()
type Draw=(shape:Shape,mat:M,at:T.Vector3,size:T.Vector3,rot:T.Quaternion,v:number,e:number)=>void
export function drawLaminae(b:Body,d:number,lit:boolean,rescued:boolean,draw:Draw){
  rotation.setFromAxisAngle(b.axis,b.rot)
  eachPart(b,d,rescued,p=>{
    let mat=p.mat,e=p.energy
    if(lit&&b.type<7){
      if(mat===M.Amber||mat===M.Fire){mat=M.Cyan;e*=1.64}
      if(mat===M.Mirror&&b.type===6&&p.size.x===b.size.x)mat=M.Neon
    }
    point.copy(p.at).applyQuaternion(rotation).add(b.p)
    draw(p.shape,mat,point,p.size,orient.multiplyQuaternions(rotation,p.orient),p.variation,e)
  })
}

// Test in the rest frame of the moving wreck. Transform the local ray
// direction without normalizing it, so its parameter remains metres in
// world space under any non-uniform scale, including foil-thin plating.
const ray=new T.Ray(),inverse=new T.Quaternion(),at=V(),dir=V(),to=V(),pierce=V(),normal=V()
const hit=V(),axis=V(),bearing=V(),incoming=V()
function quick(p:T.Vector3,d:T.Vector3,r:number,range:number){
  const t=p.dot(d)
  return t+r>0&&t-r<range&&p.lengthSq()-t*t<r*r
}
export function cutWreck(bodies:Body[],from:T.Vector3,direction:T.Vector3,range:number,eye:T.Vector3,held=-1,rescued=false,motion=0):Chip|null{
  if(range<.002||direction.lengthSq()<1e-10)return null
  let found=-1,bay=0,material:M=M.Black
  bearing.copy(direction).normalize()
  incoming.copy(bearing)
  const travel=range
  for(let i=0;i<bodies.length;i++){
    const b=bodies[i]
    if(!b.life||i===held||b.thrown>0)continue
    // For live shells test the finite step in relative motion, using
    // original range to convert contact time back to a world distance.
    const t=to.subVectors(b.p,from)
    let factor=1
    if(motion){
      // For a short substep the whole relative trace fits inside the
      // segment's swept box. Test its long axes before the square roots.
      const reach=(b.type<7?b.size.x*3.1:8)+travel
      if(Math.abs(t.z)>reach+Math.abs(b.v.z)*motion||
         Math.abs(t.x)>reach+Math.abs(b.v.x)*motion||
         Math.abs(t.y)>reach+Math.abs(b.v.y)*motion)continue
      t.addScaledVector(b.v,-motion)
      bearing.copy(incoming).addScaledVector(b.v,-motion/travel)
      factor=bearing.length()
      if(factor<1.e-9)continue
      bearing.multiplyScalar(1/factor)
    }
    if(!quick(t,bearing,b.type<7?b.size.length()*1.71:8,range*factor))continue
    const d=b.p.distanceTo(eye)
    if(d>452)continue
    inverse.setFromAxisAngle(b.axis,-b.rot)
    at.copy(t).negate().applyQuaternion(inverse)
    dir.copy(bearing).applyQuaternion(inverse)
    eachPart(b,d,rescued,p=>{
      if(!quick(to.subVectors(p.at,at),dir,p.extent,range*factor))return
      ray.origin.copy(at).applyMatrix4(p.inverse)
      const a=p.inverse.elements
      ray.direction.set(a[0]*dir.x+a[4]*dir.y+a[8]*dir.z,
        a[1]*dir.x+a[5]*dir.y+a[9]*dir.z,a[2]*dir.x+a[6]*dir.y+a[10]*dir.z)
      const length=ray.direction.length()
      ray.direction.multiplyScalar(1/length)
      for(const f of faces(shapes[p.shape])){
        if(!ray.intersectTriangle(f.a,f.b,f.c,false,pierce))continue
        const time=pierce.distanceTo(ray.origin)/(length*factor)
        if(time<.001||time>range)continue
        range=time;found=i;bay=p.bay;material=p.mat
        hit.copy(from).addScaledVector(incoming,range)
        T.Triangle.getNormal(f.a,f.b,f.c,normal)
        axis.copy(normal).divide(p.size).applyQuaternion(p.orient).applyAxisAngle(b.axis,b.rot).normalize()
        if(axis.dot(bearing)>0)axis.negate()
      }
    })
  }
  return found<0?null:{index:found,t:range,bay,material,point:hit.clone(),normal:axis.clone()}
}
