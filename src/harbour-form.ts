import * as T from 'three'
import {V,Y,tau} from './math'
import {q,shapes} from './forge'

type Vec=T.Vector3
const id=q()

// One indexed mesh per moving part of the harbour. A vertex carries the
// surface finish and one extra address (arm joint, side of a deck, etc).
export class Form {
  private readonly positions:number[]=[]
  get vertexCount(){return this.positions.length/3}
  private readonly normals:number[]=[]
  private readonly coords:number[]=[]
  private readonly parts:number[]=[]
  private readonly ranges={far:[] as number[],both:[] as number[],near:[] as number[]}
  private indices=this.ranges.both
  // Far-only, shared, then near-only. Both levels use a single draw,
  // without reallocating the attribute arrays as the viewer moves.
  level(name:'far'|'near'|'both'){this.indices=this.ranges[name]}
  point(p:Vec,n:Vec,u:number,v:number,kind:number,tag=0){
    this.positions.push(p.x,p.y,p.z)
    this.normals.push(n.x,n.y,n.z)
    this.coords.push(u,v)
    this.parts.push(kind,tag)
    return this.positions.length/3-1
  }
  face(a:number,b:number,c:number,d:number){
    this.indices.push(a,b,d,b,c,d)
  }
  quad(kind:number,a:Vec,b:Vec,c:Vec,d:Vec,tag=0){
    const n=V().crossVectors(V().subVectors(b,a),V().subVectors(d,a)).normalize()
    this.face(this.point(a,n,0,0,kind,tag),this.point(b,n,1,0,kind,tag),
      this.point(c,n,1,1,kind,tag),this.point(d,n,0,1,kind,tag))
  }
  part(kind:number,g:T.BufferGeometry,at:Vec,size:Vec,rot=id,tag=0){
    const {position,normal,uv}=g.attributes,start=this.positions.length/3
    const p=V(),n=V()
    for(let i=0;i<position.count;i++){
      p.fromBufferAttribute(position,i).multiply(size).applyQuaternion(rot).add(at)
      n.fromBufferAttribute(normal,i).divide(size).normalize().applyQuaternion(rot)
      this.point(p,n,uv?.getX(i)||0,uv?.getY(i)||0,kind,tag)
    }
    const index=g.index
    for(let i=0;i<(index?.count??position.count);i++)this.indices.push(start+(index?.getX(i)??i))
  }
  box(kind:number,at:Vec,size:Vec,rot=id,tag=0){
    this.part(kind,shapes.block,at,size,rot,tag)
  }
  beam(kind:number,a:Vec,b:Vec,width:number,depth=width,tag=0){
    const dir=V().subVectors(b,a),length=dir.length()
    this.box(kind,V().lerpVectors(a,b,.5),V(width,length,depth),q().setFromUnitVectors(Y,dir.normalize()),tag)
  }
  // A tapered section. Adjacent end rings can be hidden inside a socket
  // or the next section so a stem or a pipe uses only two faces per side.
  pipe(kind:number,a:Vec,b:Vec,ra:number,rb=ra,steps=6,tag=0){
    const axis=V().subVectors(b,a),delta=(ra-rb)/axis.length()
    const r=q().setFromUnitVectors(Y,axis.normalize()),p=V(),n=V()
    for(let j=0;j<=steps;j++){
      const u=j/steps,t=u*tau
      const ray=V(Math.sin(t),0,Math.cos(t)).applyQuaternion(r)
      n.copy(ray).addScaledVector(axis,delta).normalize()
      const i=this.point(p.copy(a).addScaledVector(ray,ra),n,u,0,kind,tag)
      this.point(p.copy(b).addScaledVector(ray,rb),n,u,1,kind,tag)
      if(j)this.face(i-2,i,i+1,i-1)
    }
  }
  geometry(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.positions,3))
    g.setAttribute('normal',new T.Float32BufferAttribute(this.normals,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(this.coords,2))
    g.setAttribute('section',new T.Float32BufferAttribute(this.parts,2))
    const {far,both,near}=this.ranges
    g.setIndex(far.concat(both,near))
    g.userData.farCount=far.length+both.length
    g.userData.nearStart=far.length
    g.userData.nearCount=both.length+near.length
    g.setDrawRange(far.length,both.length+near.length)
    g.computeBoundingSphere()
    return g
  }
}

export function detail(geometry:T.BufferGeometry,near:boolean){
  const {nearStart,nearCount,farCount}=geometry.userData
  if(near)geometry.setDrawRange(nearStart,nearCount)
  else geometry.setDrawRange(0,farCount)
}
