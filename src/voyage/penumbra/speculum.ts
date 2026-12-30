import * as T from 'three'
import {V,basis,smooth,clamp,tau} from '../../math'
import {Form} from '../../harbour-form'
import {q} from '../../forge'
import type {FrameContext} from '../types'
import type {Game} from '../../game'
import type {Effects} from '../../fx'
import type {Penumbra} from './sim'
import {front,right,up} from './course'
import {screens,projection} from './circuit'
import {OrbitMemory,orbitMemoryGLSL} from './memory'
import {PaperLight} from './paper-light'
import orbital from '../../shaders/orbital-light.glsl'
import metal from './speculum.frag'

const {sin,cos,PI}=Math
const enums={seal:0,rim:1,brass:2,edge:3,glass:4,rail:5,pin:6,stripe:7,pointer:8,nickel:9}

// A travelling optical image reconstructed by the metasurface in front
// of the receiver. The field and pointer are made of light, just like
// a lens flare. The support is the solid telescope on the other side.
function lens(){
  const f=new Form(),{seal,rim,brass,edge,glass,rail,pin,stripe,pointer,nickel}=enums
  const w=28,h=15.75
  const grid=(id:number,a:number,b:number,at:(i:number,j:number)=>T.Vector3)=>{
    const cache:T.Vector3[]=[],n=V(),d=V()
    for(let j=0;j<=b;j++)for(let i=0;i<=a;i++)cache.push(at(i/a,j/b))
    for(let j=0,k=0;j<=b;j++)for(let i=0;i<=a;i++,k++){
      d.subVectors(cache[i<a?k+1:k],cache[i>0?k-1:k])
      n.subVectors(cache[j<b?k+a+1:k],cache[j>0?k-a-1:k])
      n.crossVectors(d,n).normalize()
      const v=f.point(cache[k],n,i/a,j/b,id)
      if(i&&j)f.face(v-a-2,v-a-1,v,v-1)
    }
  }
  const sag=(x:number,y:number)=>1.86*x*x+.85*y*y
  const inset=(u:number,v:number)=>{
    // A 16:9 cylinder with a weak second curvature and clipped corners.
    const x=2*u-1,y=2*v-1
    const clip=clamp(Math.abs(x)*13.6-12.6)*clamp(Math.abs(y)*7.6-6.6)
    return V(w*x-x*clip*1.52,h*y-y*clip*1.46,sag(x,y))
  }
  grid(glass,88,52,inset)
  // These are sealed cross sections. Normals are independent at the
  // sharp gold bevel and continuous across the eye-side glass.
  const contour=(k:number,s:number,margin:number,z:number)=>{
    const r=3.52+margin
    const x=k===0||k===3?1:-1,y=k<2?1:-1
    const theta=(k+s)*PI*.5
    return V((w-3.52)*x+r*cos(theta),(h-3.52)*y+r*sin(theta),z)
  }
  const ring=(id:number,b:number,d:number,z:number,y=z)=>{
    for(let i=0;i<4;i++){
      const point=(a:number,u:number,s:number)=>{
        const p=contour(a%4,u,b+s*(d-b),z+s*(y-z))
        p.z+=sag(p.x/w,p.y/h)
        return p
      }
      grid(id,16,1,(u,s)=>point(i,u,s))
      grid(id,40,1,(u,s)=>{
        const p=point(i,1,s),t=point(i+1,0,s)
        const bias=p.z-sag(p.x/w,p.y/h)
        p.lerp(t,u)
        p.z=sag(p.x/w,p.y/h)+bias
        return p
      })
    }
  }
  ring(seal,-.415,.37,.017,.14)
  ring(brass,-.216,-.079,.15,.19)
  ring(pin,.056,.103,.168,.17)
  ring(rim,.21,.36,.155,.51);ring(nickel,.348,.704,.52,.39)
  ring(rim,.704,.825,.39,.197);ring(seal,.822,1.29,.196,.186)
  ring(edge,1.118,1.211,.195,.236)
  ring(nickel,1.282,1.6,.214,.323)
  ring(rim,1.599,1.813,.324,-.14)
  ring(seal,1.814,1.71,-.14,-1.318)
  ring(brass,1.72,1.57,-1.313,-1.5)
  ring(seal,1.57,-.42,-1.48,-.16)
  // Indicator track on the long edges. Every sixth fiducial pin carries
  // a toothed cam. A carriage makes the 3.6 s playback phase spatial.
  for(const side of [-1,1]){
    const at=(x:number,y:number,z:number)=>V(x,y*side,sag(x/w,y/h)+z)
    for(let i=-15;i<=15;i++){
      const x=i*1.54,k=(i+15)%5
      const rot=q(.105*side,-x*.0042,0)
      f.box(k?nickel:brass,at(x,16.67,.286),V(k?.062:.186,k?.245:.46,.165),rot)
      if(k)continue
      f.box(seal,at(x,17.564,-.402),V(1.363,1.04,1.71),rot)
      f.box(rim,at(x,17.678,.667),V(1.129,.938,.54),rot)
      f.box(brass,at(x,17.511,.936),V(.56,.796,.127),rot)
      f.box(pin,at(x,17.441,1.014),V(.18,.42,.062),rot)
    }
    for(let i=0;i<4;i++){
      const a=1+6.7*i,z=-.34+i*.35
      const end=at(a+.48,16.906,z-1.46),start=at(a+4.6,18.95,z-1.824)
      f.pipe(nickel,start,end,.145,.181)
      f.pipe(brass,end.clone().lerp(start,.81),start,.257,.236,9)
    }
  }
  // Circle of the 36 tooth escapement. Local +X faces the outer edge on
  // the right mirror. The left mounting reverses the housing, never the UV.
  const pinion=V(2.7,-22.97,.61)
  const R=(a:number,r:number,z:number)=>V(r*sin(a),r*cos(a),z).add(pinion)
  const wheel=(part:number,a:number,b:number,d:number,e=d)=>{
    grid(part,108,1,(u,v)=>R(u*tau,a+(b-a)*v,d+(e-d)*v))
  }
  wheel(seal,.012,5.5,-.09)
  wheel(nickel,5.93,5.59,-.85,.32)
  wheel(brass,5.59,5.27,.31,.58)
  wheel(seal,5.269,4.16,.578,.529)
  wheel(edge,5.12,5.01,.585,.62)
  wheel(nickel,4.31,4.16,.54,.665)
  wheel(rail,4.153,3.892,.666,.508)
  wheel(seal,3.88,1.486,.507,.881)
  wheel(brass,1.476,1.026,.883,1.17)
  wheel(nickel,1.03,.78,1.18,1.358)
  wheel(pin,.78,.005,1.37,1.46)
  for(let k=0;k<36;k++){
    const a=tau*k/36
    f.box(k%3?nickel:brass,R(a,4.655,.61),V(k%3?.084:.152,k%3?.38:.61,.132),q(0,0,-a))
    if(k%3)continue
    f.box(rim,R(a,5.89,-.349),V(.79,.811,1.09),q(0,0,-a-.145))
    f.box(stripe,R(a,5.89,.28),V(.28,.45,.199),q(0,0,-a-.145))
    f.pipe(brass,R(a,1.24,.91),R(a-.32,3.796,.747),.097,.144)
    f.pipe(rail,R(a,1.46,.948),R(a-.32,3.44,.872),.045,.048)
  }
  for(const s of [-1,1]){
    f.beam(nickel,R(s*1.48,5.43,.05),V(12*s+2.7,-17.124,.55),.428,.483)
    f.beam(brass,R(s*1.662,5.82,-.146),V(15*s+2.7,-17.124,.55),.149,.218)
    f.beam(seal,R(s*1.27,5.36,.17),V(8*s+2.7,-17.93,.42),.346,.495)
  }
  f.box(pointer,R(0,3.5,1.38),V(.174,4.89,.169))
  f.box(pointer,R(0,5.766,1.41),V(.39,.25,.23))
  return f.geometry()
}
const vertexShader=`
attribute vec2 section;
varying vec3 vP,vN,vEye;
varying vec2 vUv;
varying float mat;
uniform vec4 cycle;
uniform float side;
void main(){
  float sideU=side<0.?cycle.x:cycle.y;
  vec3 p=position,n=normal;
  if(abs(section.x-8.)<.5){
    float a=max(0.,sideU)*1.745329252;
    mat2 turn=mat2(cos(a),-sin(a),sin(a),cos(a));
    const vec2 hub=vec2(2.7,-22.97);
    p.xy=turn*(p.xy-hub)+hub;
    n.xy=turn*n.xy;
  }
  vP=p;mat=section.x;vN=mat3(modelMatrix)*n;
  vEye=cameraPosition-(modelMatrix*vec4(p,1.)).xyz;
  vUv=uv;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`

const cold=V(.11,1.08,2.45),gold=V(2.14,.903,.154),signal=V()
export class Speculum{
  readonly root=new T.Group()
  readonly memory:OrbitMemory
  private readonly cycle=new T.Vector4()
  private readonly scene=new T.Vector4()
  private readonly optic
  private readonly plates
  private readonly bird
  private attempt=0
  private recording=false
  private time=0
  constructor(ctx:FrameContext){
    this.root.name='Penumbra • The Last Orbit'
    this.memory=new OrbitMemory(ctx.renderer)
    this.optic=lens()
    this.plates=[0,1].map(i=>{
      const uniform={...ctx.u,...this.memory.uniforms,cycle:{value:this.cycle},status:{value:this.scene},side:{value:2*i-1}}
      const mat=new T.ShaderMaterial({
        uniforms:uniform,vertexShader,fragmentShader:orbital+'\n'+orbitMemoryGLSL+'\n'+metal,side:T.DoubleSide
      })
      const obj=new T.Mesh(this.optic,mat)
      obj.name=i?'Retrograde':'Prograde'
      obj.position.copy(screens[i]);this.root.add(obj)
      return obj
    })
    this.bird=new PaperLight(ctx,this.memory)
    this.root.add(this.bird.root)
    this.root.visible=false
  }
  capture(frame:T.WebGLRenderTarget,coarse:boolean){
    if(this.recording){
      this.memory.capture(frame,this.time,coarse)
      if(this.time>=3)this.recording=false
    }
  }
  update(g:Game,m:Penumbra,fx:Effects,coarse:boolean){
    const e=m.last,now=e.time
    this.root.visible=e.active
    if(!e.active)return
    if(e.attempt!==this.attempt){
      this.attempt=e.attempt;this.memory.reset();this.recording=e.step===1
    }
    this.time=e.captureAge(g)
    this.memory.sample(e.samples[0],e.samples[1])
    const growth=smooth(.162,1.91,now)
    const fold=smooth(0,2.78,e.lensAge)
    const merging=smooth(0,1.388,e.lensAge)
    this.cycle.set(e.samples[0],e.samples[1],now,fold)
    this.scene.set(g.age,e.locked?1:0,e.flash,e.phase)
    for(let i=0;i<2;i++){
      const p=this.plates[i],side=2*i-1
      p.visible=growth>0&&fold<1
      if(!p.visible)continue
      p.position.copy(projection).addScaledVector(right,side*(30.99*growth+34.6*merging))
      p.position.addScaledVector(front,4.4*growth-21*(1-growth)-17*fold).addScaledVector(up,9.1*fold)
      p.quaternion.copy(basis(front,up))
      p.rotateY(-side*(.18+.747*fold))
      p.rotateZ(side*(1-growth)*.417)
      p.scale.set(growth*(1-.769*fold),growth*growth*(1-fold*fold),growth)
      const alpha=i?gold:cold
      const power=e.samples[i]>=0?1.16:.1
      for(let k=0;k<3;k++){
        signal.copy(p.position).addScaledVector(front,4).addScaledVector(right,-side*27*(1-fold))
          .addScaledVector(up,(k-1)*14*growth*(1-fold))
        fx.point(signal,alpha,3+5*power,.16*power*growth)
      }
    }
    this.bird.update(g,m,fx,coarse)
  }
  dispose(){
    this.memory.dispose()
    this.optic.dispose()
    for(const p of this.plates)p.material.dispose()
    this.bird.dispose()
  }
}
