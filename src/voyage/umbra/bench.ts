import * as T from 'three'
import {rng,tau,V,X,Y,Z} from '../../math'

export enum Finish{
  Iron,Steel,Brass,Ivory,Ink,Gold,Tick,Amber,Ice,Signal,Carbon,Copper,Pearl,Window
}
export const q=(x=0,y=0,z=0)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z))
export const turn=(a:number)=>new T.Quaternion().setFromAxisAngle(Z,a)
type P=T.Vector3
type Q=T.Quaternion
const I=new T.Quaternion(),origin=V()
export const radial=(r:number,a:number,z=0)=>V(r*Math.cos(a),r*Math.sin(a),z)

// Small mechanical parts share a single indexed mesh for each rigid body.
// The position and clockwork finish stay local to their own moving piece.
export class Bench{
  private p:number[]=[]
  private n:number[]=[]
  private ink:number[]=[]
  private index:number[]=[]
  random
  constructor(seed=772){this.random=rng(seed)}
  private point(p:P,n:P,mat:Finish,shade:number,grain:number){
    this.p.push(p.x,p.y,p.z)
    this.n.push(n.x,n.y,n.z)
    this.ink.push(mat,shade,grain)
  }
  face(a:P,b:P,c:P,d:P,mat:Finish,shade=1){
    const i=this.p.length/3
    const n=V().subVectors(b,a).cross(V().subVectors(d,a)).normalize()
    const grain=this.random()
    this.point(a,n,mat,shade,grain)
    this.point(b,n,mat,shade,grain)
    this.point(c,n,mat,shade,grain)
    this.point(d,n,mat,shade,grain)
    this.index.push(i,i+1,i+2,i,i+2,i+3)
    return this
  }
  box(p:P,size:P,mat:Finish,orientation=I,shade=1){
    const axis=[X,Y,Z].map((n,i)=>n.clone().multiplyScalar(.5*size.getComponent(i)).applyQuaternion(orientation))
    for(let i=0;i<3;i++){
      const a=axis[(i+1)%3],b=axis[(i+2)%3]
      for(const k of [-1,1]){
        const o=p.clone().addScaledVector(axis[i],k)
        const at=(u:number,v:number)=>o.clone().addScaledVector(a,u*k).addScaledVector(b,v)
        this.face(at(-1,-1),at(1,-1),at(1,1),at(-1,1),mat,shade)
      }
    }
    return this
  }
  beam(a:P,b:P,width:number,mat:Finish,height=width,shade=1){
    const t=V().subVectors(b,a)
    return this.box(V().lerpVectors(a,b,.5),V(width,height,t.length()),mat,new T.Quaternion().setFromUnitVectors(Z,t.normalize()),shade)
  }
  cable(a:P,b:P,diameter:number,mat:Finish,segments=8){
    const t=V().subVectors(b,a)
    const len=t.length()
    this.lathe(a,[[diameter*.5,0],[diameter*.5,len]],mat,segments,new T.Quaternion().setFromUnitVectors(Z,t.normalize()))
    return this
  }
  // Radius, axial location and optional baked occlusion at each station
  // of a turned part. Sharp edges have split normals. Arcs remain smooth.
  lathe(p:P,profile:number[][],mat:Finish,n=72,orientation:Q=I,from=0,to=tau){
    const grain=this.random(),pos=V(),normal=V()
    for(let j=1;j<profile.length;j++){
      const [ra,za,sa=1]=profile[j-1],[rb,zb,sb=1]=profile[j]
      const dr=rb-ra,dz=zb-za
      for(let k=0;k<=n;k++){
        const a=from+(to-from)*k/n,x=Math.cos(a),y=Math.sin(a)
        normal.set(dz*x,dz*y,-dr).normalize().applyQuaternion(orientation)
        const i=this.p.length/3
        this.point(pos.set(ra*x,ra*y,za).applyQuaternion(orientation).add(p),normal,mat,sa,grain)
        this.point(pos.set(rb*x,rb*y,zb).applyQuaternion(orientation).add(p),normal,mat,sb,grain)
        if(k<n)this.index.push(i,i+2,i+3,i,i+3,i+1)
      }
    }
    return this
  }
  ring(r:number,width:number,z:number,depth:number,mat:Finish,n=72,bevel=0,from=0,to=tau){
    const a=r-width*.5,b=r+width*.5,h=z+depth*.5,l=z-depth*.5,c=Math.min(bevel,width*.44,depth*.44)
    return this.lathe(origin,c>0?[[a,l,.47],[b,l,.47],[b,h-c],[b-c,h],[a+c,h],[a,h-c],[a,l,.47]]:
      [[a,l,.55],[b,l,.55],[b,h],[a,h],[a,l,.55]],mat,n,I,from,to)
  }
  boss(x:number,y:number,z:number,r:number,h:number,mat:Finish,n=18){
    return this.lathe(V(x,y,z),[[r,0,.45],[r,h*.78],[.84*r,h],[0,h]],mat,n)
  }
  build(name:string,material:T.ShaderMaterial){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3))
    g.setAttribute('normal',new T.Float32BufferAttribute(this.n,3))
    g.setAttribute('finish',new T.Float32BufferAttribute(this.ink,3))
    g.setIndex(this.index)
    g.computeBoundingSphere()
    const mesh=new T.Mesh(g,material)
    mesh.name=name
    return mesh
  }
}
