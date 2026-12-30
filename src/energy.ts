import * as T from 'three'
import { Shared } from './sky'
import pocketVertex from './shaders/pocket.vert'
import pocketFragment from './shaders/pocket.frag'
import { Forge,Mat as M,spin,q } from './forge'
import {V,Z,tau,rng,SEED} from './math'

const haloVertex=`
varying vec2 vUv;uniform float uSize;
void main(){
 vUv=position.xy;
 vec4 view=modelViewMatrix*vec4(0,0,0,1);
 float scale=length(modelMatrix[0].xyz);
 view.xy+=position.xy*scale*uSize;
 gl_Position=projectionMatrix*view;
}`
const haloFragment=`varying vec2 vUv;
uniform vec3 uColor;
uniform float uIntensity;
void main(){
 float d=length(vUv);
 float v=.61*exp(-d*14.)+.29*exp(-d*6.9)+.03*exp(-d*2.7);
 float streak=.15*exp(-abs(vUv.y)*155.)*exp(-abs(vUv.x)*6.);
 gl_FragColor=vec4(uColor*uIntensity*(v+streak)*(1.-smoothstep(.34,.5,d)),1.);
}`
const plane=new T.PlaneGeometry()
export function glow(color:T.Vector3,size:number,intensity:number){
  const m=new T.Mesh(plane,new T.ShaderMaterial({
    vertexShader:haloVertex,fragmentShader:haloFragment,
    uniforms:{uColor:{value:color},uSize:{value:size},uIntensity:{value:intensity}},
    depthWrite:false,transparent:true,blending:T.AdditiveBlending
  }))
  m.renderOrder=4;m.frustumCulled=false
  return m
}
const coreVertex=`varying vec3 n,p,v;
void main(){
 n=normalize(normalMatrix*normal);p=normalize(position);
 vec4 mv=modelViewMatrix*vec4(position,1.);v=normalize(-mv.xyz);
 gl_Position=projectionMatrix*mv;
}`
const coreFragment=`varying vec3 n,p,v;
uniform float uTime,uStrength;
uniform vec3 uColor;
uniform sampler2D uNoise;
void main(){
 vec3 nn=normalize(n);
 float edge=1.-max(0.,dot(nn,normalize(v)));
 vec2 uv=vec2(atan(p.x,p.z)*.15915494,asin(clamp(p.y,-1.,1.))*.31830989);
 vec2 a=texture2D(uNoise,uv*3.+vec2(.041,-.072)*uTime).rg;
 vec2 b=texture2D(uNoise,uv*5.+a*.21+vec2(-.1,.013)*uTime).rg;
 float c=abs(a.x*.65+b.y*.61-.62);
 vec3 energy=uColor*(.24+pow(1.-c,6.)*1.65+b.r*.64)+vec3(1.9)*pow(1.-c,45.);
 energy+=uColor*(edge*edge*2.8+.26*pow(edge,9.));
 gl_FragColor=vec4(energy*uStrength,1.);
}`
export function starCore(s:Shared,color:T.Vector3,radius:number,pocket=false){
  const sphere=new T.Mesh(new T.SphereGeometry(radius,pocket?80:42,pocket?56:32),new T.ShaderMaterial({
    vertexShader:pocket?pocketVertex:coreVertex,fragmentShader:pocket?pocketFragment:coreFragment,uniforms:{...s,
      uColor:{value:color},uStrength:{value:1}
    }
  }))
  return sphere
}

export function motesAround(color:T.Vector3,count=520){
  const geo=new T.BufferGeometry(),r=rng(7472),a:number[]=[]
  for(let i=0;i<count;i++){
    const theta=r(0,tau),radius=.74+r()**1.6*1.5
    a.push(Math.sin(theta)*radius,Math.cos(theta)*radius,r(-.53,.53)*radius)
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(a,3))
  return new T.Points(geo,new T.ShaderMaterial({
    vertexShader:`void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;
      gl_PointSize=clamp(length(modelMatrix[0].xyz)*55./-p.z,1.,3.);}`,
    fragmentShader:`uniform vec3 uColor;void main(){gl_FragColor=vec4(uColor*(1.-smoothstep(.04,.5,length(gl_PointCoord-.5))),1.);}`,
    uniforms:{uColor:{value:color}},depthWrite:false,transparent:true,blending:T.AdditiveBlending
  }))
}

export class Seed{
  root=new T.Group()
  metalwork:T.Group
  wisps=motesAround(V(.09,.78,1.38),189)
  star
  flare
  constructor(shader:T.ShaderMaterial,u:Shared,position=SEED){
    const f=new Forge(shader)
    for(let i=0;i<3;i++){
      const z=spin(Z,i*tau/3)
      const at=(x:number,y:number,d=0)=>V(x,y,d).applyQuaternion(z)
      f.put('jewel',M.Brass,at(0,2.28),V(.47,1.65,.44),z)
      f.put('jewel',M.Neon,at(0,2.19,.175),V(.2,1.11,.19),z)
      f.band(V(),2.06,.123,.25,M.Dark,z,11,.94,.14,1.53)
      f.band(V(),1.91,.036,.065,M.Gold,z,11,1,.14,1.53)
      f.put('wedge',M.Gold,at(.42,1.77),V(.36,.83,.31),z)
    }
    f.put('wire',M.Neon,V(),V(3.07,3.07,3.07),q(.41,.21,.18))
    this.metalwork=f.bake('Seed • cradle')
    this.flare=glow(V(.035,.72,1.45),12.2,1.86)
    this.star=starCore(u,V(.045,.82,1.6),.96)
    this.root.add(this.metalwork,this.star,this.flare,this.wisps)
    this.root.position.copy(position)
  }
  update(t:number,eye:T.Vector3,available:boolean,scale=1){
    this.root.visible=available
    if(!available)return
    this.root.lookAt(eye)
    this.root.scale.setScalar(scale)
    this.metalwork.rotation.z=t*.49
    this.star.rotation.y=t*.38
    this.star.scale.setScalar(.99+.073*Math.sin(t*4.81))
    this.wisps.rotation.z=-t*.62
    this.flare.material.uniforms.uIntensity.value=.78+Math.cos(t*6.22)*.21
  }
}
