import * as T from 'three'
import {V,Y,Z,basis,tau,smooth,clamp} from '../../math'
import {Form,detail} from '../../harbour-form'
import {spin} from '../../forge'
import {sharedAlloy} from '../../metal'
import type {Game} from '../../game'
import type {Effects} from '../../fx'
import type {FrameContext} from '../types'
import {station,front,right,up,type Penumbra} from './sim'
import surfaceShader from './goldleaf.frag'
import orbitalLight from '../../shaders/orbital-light.glsl'
const fragmentShader=orbitalLight+'\n'+surfaceShader
import vertexShader from './goldleaf.vert'

const pi=Math.PI,{sin,cos}=Math
const rot=(i:number)=>(i+.5)*pi/4
const polar=(r:number,a:number,z:number)=>V(r*cos(a),r*sin(a),z)
const angle=(t:number)=>.054+.20*Math.sqrt(Math.max(0,sin(pi*t)))
const enum Finish{Foil,Web,Gold,Hot,Core,Steel,Light,Bar,Link,Stop,Signal}
const radius=(t:number)=>68+t*252
const relief=(u:number,t:number)=>.84*(Math.cos(6*Math.PI*u+.8*sin(11*t))*.52+.6*cos(2*Math.PI*u))*sin(t*pi)
const skin=(t:number,u:number,z=0)=>polar(radius(t),u*angle(t),32+66*t*t+relief(u,t)+z)

// A single copper leaf and its two pantograph spars repeat eight times.
// Full-width contacts, the angular drawdown and the root coordinates are
// shared with the collision solution. Sentinels >0.5 identify stiff parts.
export function leaf(){
  const f=new Form()
  const hinge=polar(54,0,-4),base=polar(68,0,32)
  const root=V(63,0,18),tip=V(69,0,32)
  f.pipe(Finish.Link,hinge,base,3.56,2.39,16)
  const barrel=(a:number,b:number,r:number,m:Finish)=>
    f.pipe(m,hinge.clone().lerp(base,a),hinge.clone().lerp(base,b),r,r,20)
  for(const k of [.14,.374,.709,.912]){
    const scale=k<.2?1:k<.4?.935:.868
    barrel(k-.051,k+.051,4.43*scale,Finish.Core)
    barrel(k-.048,k-.037,4.58*scale,Finish.Gold)
    barrel(k+.018,k+.048,4.46*scale,Finish.Steel)
    barrel(k-.01,k+.002,4.48*scale,Finish.Light)
  }
  const axis=V(36,0,-14).normalize()
  for(let i=0;i<8;i++){
    const phase=(i+.5)*pi/4
    const p=(t:number,r:number)=>hinge.clone().lerp(base,t)
       .addScaledVector(axis,cos(phase)*r).addScaledVector(Y,sin(phase)*r)
    f.pipe(i%2?Finish.Gold:Finish.Steel,p(.16,3.8),p(.9,3.17),.23,.19,6)
    f.pipe(Finish.Stop,p(.167,3.9),p(.364,3.5),.45,.45,6)
    f.pipe(Finish.Steel,p(.732,3.21),p(.913,3.16),.36,.36,6)
  }
  for(const s of [-1,1]){
    const v=V(0,s,0)
    const axle=(p:number)=>root.clone().addScaledVector(v,p)
    f.pipe(Finish.Steel,root,axle(4.68),3.21,3.21,16)
    f.pipe(Finish.Gold,axle(4.53),axle(4.82),2.9,2.82,16)
    f.pipe(Finish.Stop,axle(4.82),axle(4.91),2.29,2.29,16)
    f.pipe(Finish.Light,axle(4.91),axle(5.01),1.61,1.47,16)
    f.box(Finish.Steel,axle(5.02),V(1.48,.63,1.48),spin(Y,.456))
    f.pipe(Finish.Gold,hinge.clone().addScaledVector(v,2.23),root.clone().addScaledVector(v,1.67),.82,.64,8)
    f.pipe(Finish.Gold,root.clone().addScaledVector(v,1.67),tip.clone().addScaledVector(v,1.12),.67,.76,8)
    for(let i=0;i<6;i++){
      const t=.258+i*.069
      const p=hinge.clone().lerp(base,t).addScaledVector(v,2.92)
      f.box(i===3?Finish.Light:Finish.Gold,p,V(4.7,.45,.76),spin(Y,.356))
    }
  }
  f.box(Finish.Stop,tip,V(4.66,4.54,4.08))
  for(const close of [true,false]){
    f.level(close?'near':'far')
    const S=close?34:14,N=close?68:34
    // Cosine spacing near each root keeps the opening continuous.
    const time=(n:number)=>.5-.5*cos(pi*n/N)
    const n=V()
    for(let j=0;j<=N;j++)for(let i=0;i<=S;i++){
      const v=time(j),u=i/S,t=u*2-1
      const pos=skin(v,t)
      const r=angle(v)
      n.set(-132*v/252*cos(t*r),-132*v/252*sin(t*r),1).normalize()
      const idx=f.point(pos,n,u,v,Finish.Foil,1)
      if(i&&j)f.face(idx-S-2,idx-S-1,idx,idx-1)
    }
    // Fold lines double as tension rods. Reinforcing triangles catch
    // alternating specular highlights as each cell changes curvature.
    const ribs=close?[-1,-.961,-.6667,-.3333,0,.3333,.6667,.961,1]:[-1,0,1]
    for(const s of ribs){
      const bound=Math.abs(s)>.99,h=s===0
      const size=h?1.38:bound?1.07:.27
      for(let i=0;i<N;i++){
        const u=time(i),v=time(i+1)
        const p=skin(u,s),q=skin(v,s)
        f.pipe(h?Finish.Core:bound?Finish.Gold:Finish.Web,p,q,size,size,h&&close?8:4,1)
        if(h||bound){
          f.pipe(h?Finish.Signal:Finish.Hot,skin(u,s,size*.95),skin(v,s,size*.95),.31,.31,4,1)
          if(close&&i%5===3){
            f.box(Finish.Gold,p,V(1.34,2.34*size,2.33*size),spin(Z,s*angle(u)),1)
            f.box(Finish.Light,skin(u,s,1.27*size),V(.78,.84*size,.16*size),spin(Z,s*angle(u)),1)
          }
        }
      }
    }
    // Open truss over a pair of glass service galleries. Separate
    // tension ties meet each chord at a mechanical saddle.
    const run=(t:number,s:number,h:number)=>skin(t,.082*s,h)
    const span=close?24:10
    for(let j=0;j<span;j++){
      const t=.021+j*.951/span,t1=t+.951/span
      const z=(k:number)=>1.58+2.77*sin(pi*k)
      const beam=(k:number)=>skin(k,0,z(k))
      f.pipe(Finish.Steel,beam(t),beam(t1),.711,.711,6,1)
      for(const s of [-1,1]){
        const m=j%2?1:-1
        f.pipe(Finish.Gold,beam(t),run(t,s,.5),.24,.235,4,1)
        f.pipe(Finish.Core,run(t,s,.5),run(t1,s,.5),.62,.62,4,1)
        f.pipe(Finish.Web,run(t+(t1-t)*.5,s,.56),beam(t),.38,.183,4,1)
        if(j%3===1)f.pipe(Finish.Web,beam(t),skin(t1,.66*s),.12,.12,4,1)
        if(close){
          f.pipe(Finish.Hot,run(t,s,.98),run(t1,s,.98),.156,.161,4,1)
          const v=skin(t+.5*(t1-t),s*.175,1.16)
          f.box(Finish.Stop,v,V(4.73,2.42,1.97),spin(Y,-.416*t),1)
          f.box(j%3===0?Finish.Light:Finish.Gold,v.addScaledVector(Z,.993),V(3.31,1.12,.087),spin(Y,-.416*t),1)
          if(s===m)f.pipe(Finish.Steel,run(t,-1,-.36),run(t1,1,-.39),.44,.44,4,1)
        }
      }
    }
    const count=close?14:6
    for(let j=0;j<=count;j++){
      const t=j/count,parts=close?16:8
      for(let i=0;i<parts;i++){
        const k=i/parts,w=(i+1)/parts
        const p=skin(t,2*k-1,.046),q=skin(t,2*w-1,.046)
        f.pipe(Finish.Web,p,q,j%2?.36:.23,j%2?.36:.23,4,1)
        if(j>0&&j<count&&close&&i%3===1)
          f.pipe(Finish.Steel,skin(t,2*k-1,-.19),skin((j+1)/count,2*w-1,-.12),.12,.12,4,1)
      }
    }
    for(const s of [-1,1]){
      const p=skin(1,s),q=skin(1,0)
      f.pipe(Finish.Bar,p,q,1.17,1.17,6,1)
      f.box(Finish.Hot,p,V(2.48,1.01,2.33),spin(Z,s*.054),1)
      if(close){
        for(let i=0;i<12;i++){
          const k=i*.076+.02,v=skin(.91+k*.078,s*.708,-.24)
          f.box(i===7?Finish.Hot:Finish.Steel,v,V(.71,4.27,.81),spin(Y,-.38),1)
        }
      }
    }
  }
  return f.geometry()
}
function crown(){
  const single=leaf()
  const geom=new T.InstancedBufferGeometry()
  for(const [k,attr] of Object.entries(single.attributes))geom.setAttribute(k,attr)
  geom.index=single.index
  geom.userData=single.userData
  geom.instanceCount=8
  const yaw=new Float32Array(8*2)
  for(let i=0;i<8;i++){
    const a=rot(i)
    yaw[2*i]=cos(a);yaw[2*i+1]=sin(a)
  }
  geom.setAttribute('yaw',new T.InstancedBufferAttribute(yaw,2))
  geom.boundingSphere=new T.Sphere(V(0,0,50),342)
  geom.setDrawRange(single.drawRange.start,single.drawRange.count)
  return geom
}

const warm=V(2.46,.79,.172),ice=V(.19,.87,1.73),p=V(),q=V(),contact=V()
export class Collector{
  private readonly geometry=crown()
  private readonly surface
  private readonly strength=new T.Vector4()
  private readonly impulse=new T.Vector4()
  readonly root
  constructor(ctx:FrameContext){
    const mat=this.surface=new T.ShaderMaterial({uniforms:{...ctx.u,uAlloy:{value:sharedAlloy()},
      uDeploy:{value:this.strength},uSignal:{value:this.impulse}},vertexShader,fragmentShader,side:T.DoubleSide})
    this.root=new T.Mesh(this.geometry,mat)
    this.root.name='The eight collectors'
    this.root.position.copy(station)
    this.root.quaternion.copy(basis(front,up))
  }
  update(g:Game,m:Penumbra,fx:Effects,coarse:boolean){
    const d=g.pos.distanceTo(station),charge=m.charge
    const event=m.divided?m.after-m.escape.duration:-10
    const wave=smooth(-.01,.19,event)*smooth(2.7,1.08,event)
    this.strength.set(m.iris,m.sail,charge,wave)
    this.impulse.set(event,m.call,m.answer,m.response??0)
    detail(this.geometry,!coarse&&d<769)
    const R=(i:number,t:number,r:number,out:T.Vector3)=>{
      const a=rot(i)+angle(t)*r*(.53+.47*m.sail)
      return out.copy(station).addScaledVector(front,32+66*t*t)
        .addScaledVector(right,radius(t)*cos(a)).addScaledVector(up,radius(t)*sin(a))
    }
    for(let i=0;i<8;i++){
      const photon=m.call+.72*m.answer
      fx.point(R(i,1,0,p),m.sail>.7?warm:ice,18+charge*19,.513+charge*.24+photon)
      if(d>3180||d<31)continue
      if(wave>0||photon>.01){
        const amount=clamp(event/1.64)
        fx.point(R(i,amount,0,p),warm,60,1.68*wave)
        for(let j=0;j<8;j++){
          R(i,.92,-1+j/4,p);R(i,.92,-1+(j+1)/4,q)
          fx.line(p,q,ice,(photon+.7*wave)*.82)
        }
      }
      if(coarse||d>1317)continue
      const light=m.iris*.29+charge*.58+photon
      for(let k=0;k<5;k++){
        const t=((g.world*.097+k*.2+i/8)%1+1)%1
        R(i,t,0,contact)
        fx.point(contact,charge>.5?warm:ice,3.14+charge*6.12,light*sin(t*pi))
      }
    }
  }
  dispose(){this.geometry.dispose();this.surface.dispose()}
}
