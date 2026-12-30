import * as T from 'three'
import {V,X,Y,Z,rng,tau} from '../../math'
import type {FrameContext} from '../types'
import {PULSAR} from './course'
import vertexShader from './livery.vert'
import fragmentShader from './livery.frag'

export enum Paint{Night,Nickel,Gold,Glass,Enamel,Cabin,Vermilion,Rib,Oxide,White,Ice,Red,Amber,Flame,Telemetry,Radiator}
type P=T.Vector3
export function livery(ctx:FrameContext,fleet=false){
  return new T.ShaderMaterial({
    side:T.DoubleSide,vertexShader,fragmentShader,defines:fleet?{MIGRANTS:1}:{},
    uniforms:{...ctx.u,uPulsar:{value:PULSAR},uAtlas:ctx.steel.uniforms.uAtlas,uAlloy:ctx.steel.uniforms.uAlloy,uState:{value:1},uFan:{value:0},uDamage:{value:0}}
  })
}

// One baked display list per moving rigid section. Common cross-sections
// take a chamfer; station spacing determines the slope of the armoured bow.
export class Yard {
  readonly r
  readonly p:number[]=[]
  readonly inv:number[]=[]
  constructor(seed:number,public handed=1){this.r=rng(seed)}
  tri(a:P,b:P,c:P,id:Paint,e=1,grain=this.r()){
    const s=this.handed
    this.p.push(a.x*s,a.y,a.z,b.x*s,b.y,b.z,c.x*s,c.y,c.z)
    this.inv.push(id,grain,e,id,grain,e,id,grain,e)
  }
  quad(a:P,b:P,c:P,d:P,id:Paint,e=1){
    const v=this.r()
    this.tri(a,b,d,id,e,v);this.tri(d,b,c,id,e,v)
  }
  beam(a:P,b:P,w:number,id:Paint,h=w,e=1,up=Y){
    const z=V().subVectors(a,b).normalize()
    const x=V().crossVectors(z,Math.abs(z.dot(up))>.995?Z:up)
    if(x.lengthSq()<1e-5)x.copy(X)
    x.normalize()
    const y=V().crossVectors(z,x).normalize()
    const p=(v:P,i:number,j:number)=>v.clone().addScaledVector(x,i*w*.5).addScaledVector(y,j*h*.5)
    this.bridge([p(a,1,1),p(a,-1,1),p(a,-1,-1),p(a,1,-1)],
      [p(b,1,1),p(b,-1,1),p(b,-1,-1),p(b,1,-1)],id,e)
  }
  box(p:P,w:number,h:number,d:number,id:Paint,e=1){
    this.beam(V(p.x,p.y,p.z-d*.5),V(p.x,p.y,p.z+d*.5),w,id,h,e)
  }
  cylinder(a:P,b:P,r1:number,r2:number,n:number,id:Paint,e=1){
    const z=V().subVectors(b,a).normalize()
    const x=V().crossVectors(z,Math.abs(z.y)>.995?Z:Y).normalize()
    const y=V().crossVectors(z,x)
    const point=(v:P,r:number,i:number)=>v.clone().addScaledVector(x,r*Math.cos(tau*i/n)).addScaledVector(y,r*Math.sin(tau*i/n))
    for(let i=0;i<n;i++){
      const s=point(a,r1,i),t=point(b,r2,i),q=point(a,r1,i+1),p=point(b,r2,i+1)
      this.quad(s,q,p,t,id,e);this.tri(s,q,a,id,e);this.tri(t,p,b,id,e)
    }
  }
  private bridge(a:P[],b:P[],id:Paint,e:number){
    for(let j=0;j<a.length;j++){
      const k=(j+1)%a.length
      this.quad(a[j],a[k],b[k],b[j],id,e)
    }
    for(let j=1;j<a.length-1;j++){
      this.tri(a[0],a[j],a[j+1],id,e)
      this.tri(b[0],b[j],b[j+1],id,e)
    }
  }
  // Sections are z, x, y, half-beam, half-depth.
  skin(rows:number[][],id:Paint,side=id,bevel=.63){
    const section=([z,x,y,a,b]:number[])=>[
      V(x+a*bevel,y+b,z),V(x+a,y+bevel*b,z),V(x+a,y-bevel*b,z),V(x+a*bevel,y-b,z),
      V(x-a*bevel,y-b,z),V(x-a,y-bevel*b,z),V(x-a,y+bevel*b,z),V(x-a*bevel,y+b,z)]
    let A=section(rows[0])
    for(let j=1;j<rows.length;j++){
      const B=section(rows[j])
      for(let i=0;i<8;i++){
        const k=(i+1)%8
        this.quad(A[i],B[i],B[k],A[k],i===1||i===5?side:id)
        if(j===1)this.tri(A[i],A[k],V(rows[0][1],rows[0][2],rows[0][0]),id)
        if(j===rows.length-1)this.tri(B[i],B[k],V(rows[j][1],rows[j][2],rows[j][0]),id)
      }
      A=B
    }
  }
  geometry(instance=false){
    const g=instance?new T.InstancedBufferGeometry():new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3))
    g.setAttribute('livery',new T.Float32BufferAttribute(this.inv,3))
    g.computeVertexNormals()
    return g
  }
  mesh(name:string,m:T.ShaderMaterial){
    const mesh=new T.Mesh(this.geometry(),m)
    mesh.name=name
    return mesh
  }
}
