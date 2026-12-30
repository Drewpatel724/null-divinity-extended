import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {V,Y,Z,rng,tau} from './math'
export enum Mat {
  Black,Steel,Gold,Rib,City,Cyan,Amber,White,Fire,Violet,Hostile,Mirror,Brass,Porcelain,Dark,Basalt,Neon,Window,Alloy,Leather,Glass,Ice
}
export const q=(x=0,y=0,z=0,order:T.EulerOrder='XYZ')=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z,order))
export const spin=(axis:T.Vector3,a:number)=>new T.Quaternion().setFromAxisAngle(axis,a)
const I=new T.Quaternion()
type Vector=T.Vector3
type Rotation=T.Quaternion

function prism(top:number,bottom:number,n=6){
  const g=new T.CylinderGeometry(top*.5,bottom*.5,1,n,1,false,Math.PI/n).toNonIndexed()
  g.computeVertexNormals()
  return g
}
function diamond(){
  const g=new T.OctahedronGeometry(.5,0)
  g.computeVertexNormals()
  return g
}
function rock(seed:number){
  const g=new T.IcosahedronGeometry(.5,1),p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const v=V().fromBufferAttribute(p,i)
    v.multiplyScalar(1+.46*Math.sin(11*v.x+seed)*Math.cos(18*v.y-v.z*9.5+seed))
    p.setXYZ(i,v.x,v.y,v.z)
  }
  g.computeVertexNormals()
  return g
}
// A thin, curved plate with chamfered edges and a tapered fingertip.
function carapace(nose:number){
 const sides=[[-.68,1],[.68,1],[.98,.54],[1,-.48],[.6,-1],[-.6,-1],[-1,-.48],[-.98,.54]]
 const levels=[[-1,.72,-.04],[-.84,1,0],[-.32,1,.07],[.68,nose+.07,0],[.91,nose,-.11],[1,nose*.64,-.17]]
 const point=(j:number,i:number)=>{
   const [x,z]=sides[i%8],[y,k,off]=levels[j]
   return V(x*k,y,z*k+off).multiplyScalar(.5)
 }
 const positions:number[]=[]
 function tri(a:T.Vector3,b:T.Vector3,c:T.Vector3){positions.push(...a.toArray(),...b.toArray(),...c.toArray())}
 for(let i=0;i<8;i++){
   for(let j=1;j<levels.length;j++){
     const a=point(j-1,i),b=point(j-1,i+1),c=point(j,i+1),d=point(j,i)
     tri(a,b,c);tri(c,d,a)
   }
   tri(V(0,-.5,0),point(0,i+1),point(0,i))
   tri(V(0,.5,0),point(5,i),point(5,i+1))
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.computeVertexNormals()
 return g
}
export const shapes={
  shell:carapace(.86),nail:carapace(.59),
  block:new T.BoxGeometry(),armor:new RoundedBoxGeometry(1,1,1,1,.135),
  shaft:prism(1,1),spire:prism(.035,1),flute:prism(.64,1,8),
  wedge:prism(.19,1,4),edge:prism(.97,1,3),bar:prism(1,1,12),
  jewel:diamond(),rubble:rock(15),rock:rock(658),
  gem:new T.IcosahedronGeometry(.5,1),orb:new T.SphereGeometry(.5,24,16),
  drum:new T.CylinderGeometry(.5,.5,1,24),sleeve:new T.CylinderGeometry(.47,.5,1,12),
  cable:new T.CylinderGeometry(.5,.5,1,5),dish:new T.CylinderGeometry(.32,.5,1,24),
  // Only the visible top deck and its brass lip need the finer arc.
  cover:new T.CylinderGeometry(.32,.5,1,72),lip:new T.CylinderGeometry(.47,.5,1,72),
  torus:new T.TorusGeometry(.5,.016,6,48),
  wire:new T.TorusGeometry(.5,.005,4,64)
}
export type Shape=keyof typeof shapes
export type Part={shape:Shape,mat:Mat,at:Vector,size:Vector,orient:Rotation,variation:number,energy:number}

export class Pattern{
  list:Part[]=[]
  random:(from?:number,to?:number)=>number
  constructor(seed=123){this.random=rng(seed)}
  put(shape:Shape,mat:Mat,at:Vector,size:Vector,orient=I,energy=1){
    this.list.push({shape,mat,at,size,orient,variation:this.random(),energy})
    return this
  }
  box(mat:Mat,at:Vector,size:Vector,orient=I,e=1){return this.put('block',mat,at,size,orient,e)}
  beam(a:Vector,b:Vector,width:number,mat:Mat,shape:Shape='block',depth=width,e=1){
    const d=V().subVectors(b,a),len=d.length()
    return this.put(shape,mat,V().lerpVectors(a,b,.5),V(width,len,depth),new T.Quaternion().setFromUnitVectors(Y,d.normalize()),e)
  }
  // A polar band in the local XY plane. Its normal is local +Z.
  band(c:Vector,r:number,w:number,d:number,mat:Mat,rot=I,count=64,fill=1.01,from=0,to=tau){
    for(let i=0;i<count;i++){
      const step=(to-from)/count,a=from+(i+.5)*step
      this.box(mat,V(-Math.sin(a)*r,Math.cos(a)*r,0).applyQuaternion(rot).add(c),
        V(2*r*Math.tan(step/2)*fill,w,d),rot.clone().multiply(spin(Z,a)))
    }
    return this
  }
  stamp(other:Pattern,at:Vector,rot=I,scale=1){
    for(const p of other.list)this.list.push({...p,at:p.at.clone().multiplyScalar(scale).applyQuaternion(rot).add(at),
      size:p.size.clone().multiplyScalar(scale),orient:rot.clone().multiply(p.orient)})
    return this
  }
}
export class Forge extends Pattern{
  constructor(public shader:T.ShaderMaterial,seed=123){super(seed)}
  bake(name:string){
    const g=new T.Group()
    g.name=name
    const batches=new Map<Shape,Part[]>()
    for(const p of this.list){
      if(!batches.has(p.shape))batches.set(p.shape,[])
      batches.get(p.shape)!.push(p)
    }
    const m=new T.Matrix4(),c=new T.Color()
    for(const [key,parts] of batches){
      const mesh=new T.InstancedMesh(shapes[key],this.shader,parts.length)
      mesh.name=name+' / '+key
      parts.forEach((p,i)=>{
        mesh.setMatrixAt(i,m.compose(p.at,p.orient,p.size))
        mesh.setColorAt(i,c.setRGB(p.mat,p.variation,p.energy))
      })
      mesh.computeBoundingSphere()
      g.add(mesh)
    }
    return g
  }
}

// A reusable dynamic batch shares exactly the same shading as the built world.
export class Swarm extends T.InstancedMesh {
  constructor(shape:Shape,shader:T.ShaderMaterial,max:number){
    super(shapes[shape],shader,max)
    this.count=0;this.frustumCulled=false
    this.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.instanceColor=new T.InstancedBufferAttribute(new Float32Array(max*3),3)
    this.instanceColor.setUsage(T.DynamicDrawUsage)
  }
  reset(){this.count=0}
  draw(mat:Mat,p:Vector,s:Vector,r=I,v=.52,e=1){
    if(this.count>=this.instanceMatrix.count)return
    this.setMatrixAt(this.count,_m.compose(p,r,s))
    this.setColorAt(this.count++,_c.setRGB(mat,v,e))
  }
  part(a:Part,base:T.Matrix4){
    if(this.count>=this.instanceMatrix.count)return
    this.setMatrixAt(this.count,_m.compose(a.at,a.orient,a.size).premultiply(base))
    this.setColorAt(this.count++,_c.setRGB(a.mat,a.variation,a.energy))
  }
  push(){
    this.instanceMatrix.needsUpdate=true
    this.instanceColor!.needsUpdate=true
  }
}
const _m=new T.Matrix4(),_c=new T.Color()

