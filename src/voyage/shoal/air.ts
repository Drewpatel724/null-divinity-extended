import * as T from 'three'
import {V,rng,smooth,tau} from '../../math'
import type {Shared} from '../../sky'
import type {Game} from '../../game'
import type {Effects} from '../../fx'
import {PULSAR,altitude,axis,bed,floes,width} from './course'

const localCount=3320,beltCount=17920,vapourCount=231

// Dust near the pilot is genuinely three-dimensional. Wrap a box around
// the observer and fade by *radius* so the join is never in view.
const lightsVS=`
attribute vec4 spin;
varying vec3 radiance;
varying vec2 heading;
uniform vec3 uEye,uPulsar;
uniform float uTime,uScale,uAge,uMotion;
void main(){
  float t=uTime;
  float phase=t*(.61+.74*abs(spin.x))+position.x*.616;
  #ifdef DISTANT
    vec3 p=position+spin.xyz*sin(t*.28+position.z*.003)*15.;
    vec3 v=p-uEye;
    float dist=length(v);
    float visible=smoothstep(77.,204.,dist)*(1.-smoothstep(1240.,2260.,dist));
    float light=pow(max(0.,cos(phase*1.33)),7.);
  #else
    vec3 v=mod(position-uEye+t*spin.xyz*2.61+125.,250.)-125.;
    vec3 p=v+uEye;
    float dist=length(v);
    float visible=smoothstep(2.,12.,dist)*(1.-smoothstep(76.,124.,dist));
    float light=pow(max(0.,cos(phase*1.71)),11.);
  #endif
  vec4 local=viewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*local;
  float size=uScale*spin.w/max(1.,-local.z);
  gl_PointSize=clamp(size,1.,8.);
  float key=max(0.,dot(normalize(v),normalize(uPulsar-uEye)));
  float near=1./(1.+dot(p.xz-vec2(-44.,-846.),p.xz-vec2(-44.,-846.))*.000019);
  vec3 frost=vec3(.18,.32,.44);
  vec3 sun=vec3(.93,.97,1.06);
  #ifdef DISTANT
    float base=.18+.36*abs(spin.z);
    float glint=.21*light+.41*light*pow(key,9.);
  #else
    float base=.52+.26*abs(spin.z);
    float glint=.67*light+1.73*light*pow(key,9.);
  #endif
  vec3 col=frost*base+sun*glint+vec3(1.23,.36,.046)*near*(.42+.57*light);
  if(uAge>1.5)col*=vec3(1.3,.69,1.66);
  heading=vec2(cos(phase),sin(phase));
  radiance=col*visible*min(1.,size*1.36)*(.46+.54*uMotion);
}`
const lightsFS=`
varying vec3 radiance;
varying vec2 heading;
void main(){
  vec2 uv=gl_PointCoord-.5;
  vec2 p=vec2(dot(heading,uv),dot(heading,vec2(-uv.y,uv.x))*1.61);
  float d=dot(p,p);
  gl_FragColor=vec4(radiance*(exp(-d*31.)+.12*exp(-d*13.)),1.);
}`

function flakes(u:Shared,far:boolean){
  const r=rng(far?13897:92431)
  const count=far?beltCount:localCount
  const p=new Float32Array(count*3),spin=new Float32Array(count*4)
  for(let i=0;i<count;i++){
    if(far){
      // Dust off the rolling leading face of each floe, dispersed into a
      // long tilted stream by the magnetic gradient.
      const rock=floes[i%floes.length],d=rock.radius,l=i*3
      const angle=r(0,tau),rad=d*r(.76,2.54)
      const plume=r()**2*241,h=r(-27,32)
      p[l]=rock.base.x+rad*Math.cos(angle)+plume*.44+h*.51
      p[l+1]=rock.base.y+h+rad*.31*Math.sin(angle)+plume*.26
      p[l+2]=rock.base.z+rad*.63*Math.sin(angle)-plume
    }else{
      for(let j=0;j<3;j++)p[i*3+j]=r(-125,125)
    }
    for(let j=0;j<3;j++)spin[i*4+j]=r(-1,1)
    spin[i*4+3]=far?.76+r()**2*5.7:.071+r()**3*.35
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(p,3))
  g.setAttribute('spin',new T.BufferAttribute(spin,4))
  const material=new T.ShaderMaterial({
    vertexShader:lightsVS,fragmentShader:lightsFS,defines:far?{DISTANT:1}:{},
    uniforms:{...u,uPulsar:{value:PULSAR},uScale:{value:500}},
    blending:T.AdditiveBlending,transparent:true,depthWrite:false
  })
  const mesh=new T.Points(g,material)
  mesh.renderOrder=far?-4:2
  mesh.frustumCulled=false
  mesh.name=far?'Dust belts':'Ice flecks'
  return mesh
}

const sprayVS=`
attribute vec4 cradle;
attribute vec4 wind;
varying vec3 local;
varying vec3 hue;
varying float density;
uniform float uTime,uAge;
uniform vec3 uEye,uPulsar;
void main(){
  float t=uTime;
  float phase=t*.16+wind.w;
  vec3 p=cradle.xyz+vec3(7.*sin(phase),11.*cos(phase*.62),8.*cos(phase*.59));
  vec4 view=viewMatrix*vec4(p,1.);
  vec3 to=p-uEye;
  float depth=length(to);
  float size=cradle.w;
  float appear=smoothstep(.71*size,1.87*size,depth)*(1.-smoothstep(756.,1452.,depth));
  float f=pow(max(0.,dot(normalize(to),normalize(uPulsar-uEye))),12.);
  float back=1./(1.+dot(p.xz-vec2(-44.,-846.),p.xz-vec2(-44.,-846.))*.000021);
  float thermal=1./(1.+dot(p-vec3(-98.,112.,-1862.),p-vec3(-98.,112.,-1862.))*.000018);
  hue=vec3(.047,.119,.16)+vec3(.24,.37,.49)*f+vec3(.44,.098,.012)*back+vec3(.034,.35,.69)*thermal;
  if(uAge>1.5)hue*=vec3(1.47,.74,1.56);
  density=appear*wind.z;
  local=vec3(position.xy,wind.w);
  float a=wind.x+cos(phase*1.31)*.06;
  mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a));
  view.xy+=R*(position.xy*vec2(1.,wind.y)*size);
  gl_Position=projectionMatrix*view;
}`
const sprayFS=`
precision highp float;
varying vec3 local;
varying vec3 hue;
varying float density;
uniform float uTime,uCoarse;
uniform sampler2D uNoise;
void main(){
  float edge=1.-dot(local.xy,local.xy);
  if(edge<.01||density<.003)discard;
  float phase=local.z,t=uTime*.031;
  vec2 uv=local.xy*vec2(.49,.31)+phase;
  vec2 a=texture2D(uNoise,uv+vec2(t,-.37*t)).xy;
  vec2 b=texture2D(uNoise,uv*1.63+.17*a+vec2(-.67*t,.45*t)).xy;
  float fog=.36*a.x+.63*b.y+.48*b.x+.21*edge;
  if(uCoarse<.5){
    vec2 c=texture2D(uNoise,uv*2.37+.18*b+t*.54).xy;
    fog+=.31*(c.x-.56)-.28*(c.y-.44);
  }
  float thick=smoothstep(.43,1.42,fog)*edge*edge;
  float opacity=1.-exp(-thick*density);
  gl_FragColor=vec4(hue*(.67+.61*a.y+.37*b.y)*opacity,opacity);
}`

function spray(u:Shared){
  const r=rng(8403)
  const centres:number[]=[],wind:number[]=[]
  for(let i=0;i<vapourCount;i++){
    const side=i%2?-1:1,s=r(-318,2499)
    const draw=Math.floor(i/9)
    if(i%4===0){
      const f=floes[draw]
      centres.push(f.base.x+f.radius*side*.74,f.base.y+r(-54,21),f.base.z-r(54,149),r(59,153))
      wind.push(r(-.57,.67),r(.21,.56),r(.15,.37),r(0,tau))
    }else if(i%3===0){
      centres.push(axis(s)+side*width(s)*r(.71,1.13),altitude(s)+r(-54,82),-s,r(71,189))
      wind.push(r(-.41,.35),r(.19,.43),r(.27,.56),r(0,tau))
    }else{
      const steam=1-smooth(0,231,Math.abs(s-836))
      centres.push(axis(s)+side*width(s)*r(.01,.94),bed(s)+r(-16,53)+steam*r(0,71),-s,r(46,127))
      wind.push(r(-.28,.27),r(.18,.47),r(.29,.71),r(0,tau))
    }
  }
  const g=new T.InstancedBufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
  g.setIndex([0,1,2,2,3,0])
  g.setAttribute('cradle',new T.InstancedBufferAttribute(new Float32Array(centres),4))
  g.setAttribute('wind',new T.InstancedBufferAttribute(new Float32Array(wind),4))
  const mesh=new T.Mesh(g,new T.ShaderMaterial({
    vertexShader:sprayVS,fragmentShader:sprayFS,uniforms:{...u,uPulsar:{value:PULSAR}},
    transparent:true,depthWrite:false,premultipliedAlpha:true
  }))
  mesh.frustumCulled=false;mesh.renderOrder=-3;mesh.name='Sublimation'
  return mesh
}

// The large chips are solid, spinning pieces of blue ice. Project the
// incident light through each wedge and keep its cut faces darker.
const chipVS=`
attribute vec4 origin;
attribute vec4 inertia;
varying vec3 point;
varying vec3 key;
uniform vec3 uEye,uPulsar;
uniform float uTime;
void main(){
  float t=uTime;
  vec3 axis=normalize(inertia.xyz);
  vec3 a=position*vec3(1.+inertia.z*.34,.46-.34*inertia.y,1.);
  float angle=t*inertia.w+origin.x*.11;
  vec3 offset=a*cos(angle)+cross(axis,a)*sin(angle)+axis*(dot(axis,a)*(1.-cos(angle)));
  vec3 centre=origin.xyz+inertia.xyz*14.*sin(t*.26+origin.y*.02);
  float fade=1.-smoothstep(633.,1190.,length(centre-uEye));
  float close=smoothstep(1.,5.,length(centre-uEye));
  point=centre+offset*origin.w*fade*close;
  gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
  key=normalize(uPulsar-uEye);
}`
const chipFS=`
varying vec3 point;
varying vec3 key;
uniform vec3 uEye;
void main(){
  vec3 N=normalize(cross(dFdx(point),dFdy(point)));
  vec3 ray=normalize(point-uEye);
  float side=max(0.,dot(key,N));
  float shine=max(0.,dot(reflect(ray,N),key));
  vec3 rgb=vec3(.019,.038,.054)+vec3(.12,.27,.39)*side;
  rgb+=vec3(.47,.81,1.)*pow(shine,37.)*.68;
  rgb+=vec3(.047,.188,.24)*pow(1.-max(0.,dot(-ray,N)),3.);
  gl_FragColor=vec4(rgb,1.);
}`

const chipCount=1216
function fragments(u:Shared){
  const r=rng(93745),origin:number[]=[],spin:number[]=[]
  for(let j=0;j<chipCount;j++){
    const f=floes[j%floes.length],a=r(0,tau)
    const rad=f.radius*r(.72,2.83)
    const p=V(rad*Math.cos(a),r(-61,74)+rad*.34*Math.sin(a),rad*.81*Math.sin(a))
    p.add(f.base)
    p.z-=r(0,142)
    const near=Math.abs(p.x-axis(-p.z))<119&&Math.abs(p.y-altitude(-p.z)-29)<125
    origin.push(p.x,p.y,p.z,(near?.21:1)*(.58+r()**3*6.72))
    spin.push(r(-1,1),r(-1,1),r(-1,1),r(-.55,.62))
  }
  const g=new T.InstancedBufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([
    -.46,1.33,.17, .73,.09,.53, -.12,-.63,.44, -.49,-.04,.53, .17,.26,-1.22
  ],3))
  g.setIndex([0,3,1,3,2,1,4,3,0,4,0,1,4,1,2,4,2,3])
  g.setAttribute('origin',new T.InstancedBufferAttribute(new Float32Array(origin),4))
  g.setAttribute('inertia',new T.InstancedBufferAttribute(new Float32Array(spin),4))
  const mesh=new T.Mesh(g,new T.ShaderMaterial({
    vertexShader:chipVS,fragmentShader:chipFS,side:T.DoubleSide,uniforms:{...u,uPulsar:{value:PULSAR}}
  }))
  mesh.frustumCulled=false;mesh.name='Tidal debris'
  return mesh
}

export class Air {
  readonly root=new T.Group()
  private readonly motes
  private readonly belt
  private readonly spray
  private readonly chips
  constructor(u:Shared){
    this.motes=flakes(u,false)
    this.belt=flakes(u,true)
    this.spray=spray(u)
    this.chips=fragments(u)
    this.root.add(this.motes,this.belt,this.spray,this.chips)
  }
  update(g:Game,fx:Effects,coarse:boolean){
    const scale=fx.points.material.uniforms.uScale.value
    this.motes.material.uniforms.uScale.value=scale
    this.belt.material.uniforms.uScale.value=scale
    this.motes.geometry.setDrawRange(0,coarse?1584:localCount)
    this.belt.geometry.setDrawRange(0,coarse?6144:beltCount)
    this.spray.geometry.instanceCount=coarse?119:vapourCount
    this.chips.geometry.instanceCount=coarse?512:chipCount
    this.belt.visible=g.pos.z< -687
    this.chips.visible=g.pos.z< -1265
  }
}
