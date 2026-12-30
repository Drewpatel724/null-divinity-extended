import * as T from 'three'
import type {Game} from '../../game'
import {rng,smooth,tau} from '../../math'
import type {PhotonSea} from './sim'
import streamVert from './stream.vert'
import streamFrag from './stream.frag'

const motesVert=`
attribute vec4 phase;
uniform float uTime,uTrack,uSize;
uniform vec3 uEye;
varying vec3 color;
void main(){
  float r=phase.x;
  float v=.42578/(pow(r/256.,1.5)+.867);
  float t=uTime*v+phase.y;
  float lift=phase.z+16.*sin(t*1.7+phase.w*121.);
  vec3 p=vec3(sin(t)*r,lift,cos(t)*r);
  float d=distance(uEye,p);
  float range=smoothstep(1.,7.,d)*(1.-smoothstep(160.,507.,d));
  float circle=phase.w*phase.w;
  float hot=1.4+.6*sin(t*117.+phase.y);
  float blue=uTrack*(1.-smoothstep(20.,207.,abs(r-813.)));
  color=mix(vec3(1.7,.52,.121),vec3(.079,.81,2.27),blue)*(.14+.53*circle)*range*hot;
  vec4 l=modelViewMatrix*vec4(p,1.);
  gl_PointSize=clamp((.17+1.78*circle)*uSize/max(.1,-l.z),1.41,21.);
  gl_Position=projectionMatrix*l;
}`
const motesFrag=`
varying vec3 color;
void main(){
  vec2 p=gl_PointCoord*2.-1.;
  float d=dot(p,p);
  gl_FragColor=vec4(color*(exp(-d*11.)+.23*exp(-d*3.))*(1.-smoothstep(.67,1.,d)),1.);
}`
type Uniforms=Record<string,T.IUniform>
function streams(uniforms:Uniforms){
  const random=rng(42),g=new T.InstancedBufferGeometry()
  const seed:number[]=[],form:number[]=[],position:number[]=[],tri:number[]=[]
  const steps=52
  for(let i=0;i<=steps;i++){
    position.push(i/steps,-1,0,i/steps,1,0)
    const j=i*2
    if(i<steps)tri.push(j,j+1,j+2,j+2,j+1,j+3)
  }
  const put=(kind:number)=>{
    if(kind===0){
      seed.push(random(0,tau),random(681,1630),random(.21,.97),random(-11,29))
      form.push(random(9,71),random(3.4,25),random(.58,2.71),0)
    }else if(kind===1){
      seed.push(random(0,tau),random(736,947),random(.18,.86),random(5,21))
      form.push(random(19,77),random(4.7,18),random(.34,1.66),1)
    }else{
      const k=kind-2
      seed.push((k?.98:.61)+random(-.078,.078),random(799,874),random(189,307),random(-24,7))
      form.push(random(k?162:119,k?349:224),random(16,53),random(-.21,-.08),kind)
    }
  }
  for(let i=0;i<8;i++){
    for(let j=0;j<13;j++)put(0)
    for(let j=0;j<7;j++)put(1)
    put(2);put(3)
  }
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('seed',new T.InstancedBufferAttribute(new Float32Array(seed),4))
  g.setAttribute('shape',new T.InstancedBufferAttribute(new Float32Array(form),4))
  g.setIndex(tri)
  const material=new T.ShaderMaterial({
    uniforms,defines:{RIBBON_STEPS:steps},vertexShader:streamVert,fragmentShader:streamFrag,
    transparent:true,depthWrite:false,side:T.DoubleSide
  })
  material.forceSinglePass=true
  const mesh=new T.Mesh(g,material)
  mesh.frustumCulled=false;mesh.renderOrder=1;mesh.name='Magnetic wind • arches'
  return mesh
}
function motes(uniforms:Uniforms){
  const ran=rng(841),g=new T.BufferGeometry(),n=7680
  const cloud=new Float32Array(n*4)
  for(let i=0;i<n;i++){
    const r=ran()<.64?ran(720,958):ran(670,2070)
    cloud.set([r,ran(0,tau),ran(-23,176)*(1-ran()**3),ran()],i*4)
  }
  g.setAttribute('phase',new T.BufferAttribute(cloud,4))
  g.setAttribute('position',new T.BufferAttribute(new Float32Array(n*3),3))
  const points=new T.Points(g,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:motesVert,fragmentShader:motesFrag
  }))
  points.frustumCulled=false;points.renderOrder=2
  points.name='Magnetic wind • scattering'
  return points
}

export class Wind{
  root=new T.Group()
  uniforms;gas;dust
  constructor(shared:Uniforms,private renderer:T.WebGLRenderer){
    this.uniforms={...shared,uSize:{value:1},uLaunch:{value:0},uSlip:{value:0},uFrequency:{value:1},uTrack:{value:0}}
    this.gas=streams(this.uniforms)
    this.dust=motes(this.uniforms)
    this.root.add(this.gas,this.dust)
  }
  update(g:Game,m:PhotonSea,coarse:boolean){
    const u=this.uniforms
    u.uLaunch.value=m.angle
    u.uSlip.value=m.phase>=3?m.sinceRelease(g):0
    u.uTrack.value=smooth(-.03,1.64,g.now-m.released)*(1-smooth(.12,2.38,g.now-m.focused))
    u.uFrequency.value=m.frequency
    u.uSize.value=this.renderer.domElement.height*.86
    this.gas.geometry.instanceCount=coarse?66:176
    this.dust.geometry.setDrawRange(0,coarse?2793:7680)
  }
  dispose(){
    for(const mesh of [this.gas,this.dust]){
      mesh.geometry.dispose();mesh.material.dispose()
    }
  }
}
