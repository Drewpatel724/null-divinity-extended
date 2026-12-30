import * as T from 'three'
import {V,Y,Z,rng,tau} from '../../math'
import {q,spin} from '../../forge'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

export enum M{
  Pitch,Slate,Steel,Brass,Gold,Pearl,Quartz,Glass,City,
  Gilt,Blue,White,Live,Rose,Visor
}
type Vec=T.Vector3
type Rot=T.Quaternion
const unit=q()

// Cut this section out of a slab with a smaller second cut on each face.
// Both bevels are real facets and pick up the backlight as the eye moves.
function cut(outline:number[][],scale=.91){
  const xyz:number[]=[]
  function tri(a:number[],b:number[],c:number[]){xyz.push(...a,...b,...c)}
  const point=(index:number,z:number,f=1)=>{
    const [x,y]=outline[index%outline.length]
    return [x*.5*f,y*.5*f,z]
  }
  for(let i=0;i<outline.length;i++){
    const j=i+1
    for(const s of [1,-1]){
      const lo=s>0?i:j,hi=s>0?j:i
      const a=point(lo,s*.39),b=point(hi,s*.39)
      const c=point(hi,s*.5,scale),d=point(lo,s*.5,scale)
      tri(a,b,c);tri(c,d,a)
      if(i&&j<outline.length)tri(point(0,s*.5,scale),d,c)
    }
    const a=point(i,-.39),b=point(j,-.39),c=point(j,.39),d=point(i,.39)
    tri(a,b,c);tri(c,d,a)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geo.computeVertexNormals()
  return geo
}
function drum(n:number,top=1){
  const g=new T.CylinderGeometry(.5*top,.5,1,n,1,false,Math.PI/n).toNonIndexed()
  g.computeVertexNormals()
  return g
}
// Shells are spun from a profile. Keep the lips and chin sharper than
// the crown as they catch different strips of the reflected light.
function spun(profile:number[][]){
  return new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),18)
}
const forms={
  block:new T.BoxGeometry(),
  slab:cut([[-.83,-1],[.71,-1],[1,-.8],[1,.9],[.76,1],[-.84,1],[-1,.82],[-1,-.91]]),
  taper:cut([[-.85,-1],[.85,-1],[1,-.48],[.38,1],[-.38,1],[-1,-.48]],.8),
  scale:cut([[0,-1],[1,-.16],[.83,.61],[0,1],[-.83,.61],[-1,-.16]],.86),
  plate:cut([[-1,-1],[1,-1],[1,1],[-1,1]],.938),
  armor:new RoundedBoxGeometry(1,1,1,1,.178),
  shell:spun([[0,-.5],[.24,-.46],[.44,-.31],[.493,-.16],[.5,.09],
    [.465,.261],[.342,.409],[.18,.478],[0,.5]]),
  shield:spun([[0,-.5],[.094,-.47],[.29,-.291],[.428,-.126],[.5,.13],
    [.471,.292],[.388,.41],[.247,.471],[0,.5]]),
  drum:drum(16),hex:drum(6),claw:drum(4,.09),
  gem:new T.IcosahedronGeometry(.5,0),prism:new T.OctahedronGeometry(.5,0)
}
type Form=keyof typeof forms
type Part={form:Form,m:M,p:Vec,s:Vec,r:Rot,h:number,seed:number,w:number}
export const polar=(a:number,r:number,z=0)=>V(-Math.sin(a)*r,Math.cos(a)*r,z)

// A component typically combines thousands of small, dissimilar parts.
// Emit one indexed draw for the component, with filigree sorted last so
// that software rendering can trim it without changing major silhouettes.
export class Carve{
  private base:Part[]=[]
  private filigree:Part[]=[]
  r:(min?:number,max?:number)=>number
  // Coordinate in the fourth spatial dimension for projected architecture.
  w=0
  fine=false
  constructor(seed=1861){this.r=rng(seed)}
  put(form:Form,m:M,p:Vec,s:Vec,r=unit,h=1){
    const dst=this.fine?this.filigree:this.base
    dst.push({form,m,p,s,r,h,seed:this.r(),w:this.w})
    return this
  }
  box(m:M,p:Vec,s:Vec,r=unit,h=1){return this.put('block',m,p,s,r,h)}
  rail(a:Vec,b:Vec,width:number,m:M,z=width,h=1,form:Form='block'){
    const v=V().subVectors(b,a)
    const size=V(width,v.length(),z)
    return this.put(form,m,V().lerpVectors(a,b,.5),size,new T.Quaternion().setFromUnitVectors(Y,v.normalize()),h)
  }
  rim(radius:number,width:number,depth:number,z:number,m:M,n=32,fill=1,lo=0,hi=tau,h=1){
    const step=(hi-lo)/n
    for(let i=0;i<n;i++){
      const theta=lo+(i+.5)*step
      this.box(m,polar(theta,radius,z),V(2*radius*Math.tan(step*.5)*fill,width,depth),spin(Z,theta),h)
    }
  }
  bake(name:string,material:T.ShaderMaterial){
    const parts=this.base.concat(this.filigree)
    let n=0,k=0,base=0
    for(const part of parts){
      const g=forms[part.form]
      n+=g.attributes.position.count
      k+=g.index?.count??g.attributes.position.count
    }
    const xyz=new Float32Array(n*3),normal=new Float32Array(n*3)
    const uv=new Float32Array(n*4),coat=new Float32Array(n*4)
    const index=n<65536?new Uint16Array(k):new Uint32Array(k)
    const point=V(),N=V(),inv=V()
    let i=0,h=0
    for(const [j,part] of parts.entries()){
      if(j===this.base.length)base=h
      const {p,s,r,m,seed,w,form}=part
      const g=forms[form],a=g.attributes.position,b=g.attributes.normal
      const start=i
      inv.set(1/s.x,1/s.y,1/s.z)
      for(let l=0;l<a.count;l++,i++){
        point.fromBufferAttribute(a,l).multiply(s)
        N.fromBufferAttribute(b,l).multiply(inv).normalize()
        const x=Math.abs(N.x),y=Math.abs(N.y),z=Math.abs(N.z)
        const ca=x>Math.max(y,z)?2:0,cb=y>Math.max(x,z)?2:1
        uv[4*i]=m===M.Visor?point.x:point.getComponent(ca)
        uv[4*i+1]=m===M.Visor?point.y:point.getComponent(cb)
        uv[4*i+2]=form==='block'?s.getComponent(ca)*.5:1e4
        uv[4*i+3]=form==='block'?s.getComponent(cb)*.5:1e4
        point.applyQuaternion(r).add(p).toArray(xyz,i*3)
        N.applyQuaternion(r).toArray(normal,i*3)
        coat[4*i]=m;coat[4*i+1]=seed;coat[4*i+2]=part.h;coat[4*i+3]=w
      }
      if(g.index){
        for(let l=0;l<g.index.count;l++)index[h++]=start+g.index.getX(l)
      }else for(let l=start;l<i;l++)index[h++]=l
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.BufferAttribute(xyz,3))
    g.setAttribute('normal',new T.BufferAttribute(normal,3))
    g.setAttribute('uv4',new T.BufferAttribute(uv,4))
    g.setAttribute('coat',new T.BufferAttribute(coat,4))
    g.setIndex(new T.BufferAttribute(index,1))
    g.userData.coarse=base||k
    const mesh=new T.Mesh(g,material)
    mesh.name=name
    return mesh
  }
}
