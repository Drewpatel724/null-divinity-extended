import * as T from 'three'
import {V,rng,basis,clamp,smooth,tau} from '../../math'
import type {FrameContext} from '../types'
import type {Game} from '../../game'
import type {Effects} from '../../fx'
import type {Penumbra} from './sim'
import {right,up,front} from './course'
import {projection} from './circuit'
import {pattern} from '../shoal/origami'
import {OrbitMemory,orbitMemoryGLSL} from './memory'
import orbital from '../../shaders/orbital-light.glsl'

// Cut on the very same creases as the gift in The Shoal. Each vertex
// carries *both* its folded coordinates and the location from which
// the glass harvested it. The two halves travel in opposite directions.
const vertexShader=`
attribute vec3 corner;
attribute vec4 origin;
uniform vec4 uDeparture;
varying vec3 vOrig,vP,vRay,vCorner;
varying vec2 vFold,vMemory;
void main(){
  vec3 p=position;
  float t=uDeparture.x;
  float close=smoothstep(.21+origin.w*.51,1.94+.61*origin.w,t);
  float wing=uv.y*smoothstep(.0,.16,abs(p.z));
  float angle=(.13-.21*cos(2.81*t-.5)-.32*smoothstep(4.,5.64,t))*wing;
  p.yz=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*p.yz;
  vec3 grown=p*174.;
  float theta=-.64-.19*sin(.67*t);
  grown.xz=mat2(cos(theta),-sin(theta),sin(theta),cos(theta))*grown.xz;
  grown.y-=6.;
  // The crease is a hinge. Leading edges leave the glass before the
  // stubborn central folds. Each free leaf twists to catch the light.
  vec3 cur=mix(origin.xyz,grown,close);
  float billow=sin(3.141593*close);
  cur.y+=billow*(5.+12.*origin.w);
  cur.z+=billow*(14.+16.*origin.w);
  vec4 wp=modelMatrix*vec4(cur,1.);
  vOrig=position;
  vP=wp.xyz;
  vRay=cameraPosition-vP;
  vCorner=corner;
  vFold=uv;
  vMemory=vec2((abs(origin.x)-31.)/56.+.5,origin.y/31.5+.5);
  gl_Position=projectionMatrix*viewMatrix*wp;
}`
const fragmentShader=`
uniform vec4 uDeparture;
varying vec3 vOrig,vP,vRay,vCorner;
varying vec2 vFold,vMemory;
float star(vec2 p){
  vec2 w=abs(p);
  return min(w.x*2.5+w.y,w.y*3.5+w.x*1.25);
}
void main(){
  float t=uDeparture.x;
  vec3 n=normalize(cross(dFdx(vP),dFdy(vP)));
  vec3 ray=reflect(-normalize(vRay),n);
  float rim=pow(1.-abs(dot(normalize(vRay),n)),2.);
  vec3 glint=orbitalLight(ray,.173,.26+vec3(.38,.594,.974)*(.5+.5*ray.y));
  float fold=vFold.x;
  vec3 edge=vCorner/max(fwidth(vCorner),vec3(.00005));
  float seam=exp(-1.46*min(edge.x,min(edge.y,edge.z)));
  float beam=step(0.,vOrig.z);
  vec2 uv=mix(vMemory,vec2(.49+vOrig.x*2.57,(vOrig.y+.05)*4.64),smoothstep(.0,.71,t));
  if(abs(vFold.y)>.5)uv=mix(uv,vec2(.52+vOrig.z*2.57,(vOrig.y+.048)*4.88),.96*smoothstep(.26,1.9,t));
  vec3 past=orbitMemory(uv,beam);
  past=past/(1.+.226*past);
  float speed=smoothstep(0.,1.6,t);
  vec3 foil=mix(vec3(.639,.783,1.),vec3(1.12,.738,.235),speed);
  float band=sin(dot(vOrig.xyz,vec3(61.,92.,693.)));
  vec3 paper=foil*(.281*fold+.395*glint+.087*band+.331*rim);
  vec3 c=mix(paper*.33,paper,speed)+past*(1.62-.85*speed);
  c+=foil*seam*(1.677+1.03*exp(-abs(t-2.6)));
  vec2 z=vec2(vOrig.x+.003,abs(vOrig.z)-.106)*73.;
  float ink=min(star(z),min(star(z+vec2(.5,1.46)),star(z-vec2(.624,1.67))));
  c+=vec3(.049,1.18,2.15)*(1.-smoothstep(.23,.45,ink))*abs(vFold.y);
  gl_FragColor=vec4(c,1.);
}`

function cutPaper(){
  const mesh=pattern(),p=mesh.attributes.position
  const theNet=new Float32Array(p.count*4)
  const random=rng(7417)
  for(let k=0;k<p.count;k+=3){
    const side=k<p.count/2?-1:1,t=random()
    for(let j=0;j<3;j++){
      const i=k+j
      const u=p.getX(i)*2.37+.5,v=(p.getY(i)+.047)*4.98-.067
      theNet.set([31*side+(u-.5)*56,(v-.5)*31.5,5.542+2*random(),t],4*i)
    }
  }
  mesh.setAttribute('origin',new T.BufferAttribute(theNet,4))
  return mesh
}

// The escaping cluster deliberately contains 2,048 trajectories, one
// for each arriving cabin. Motion is parametric in the signed event time.
const starsVS=`
attribute vec4 spin;
uniform vec4 uDeparture;
varying vec3 energy;
void main(){
  float t=uDeparture.x;
  float launch=smoothstep(.86+spin.w*1.93,6.45+spin.w*4.89,t);
  float delay=max(0.,t-.91-spin.w*2.);
  float angle=spin.y+delay*spin.z*.315;
  float r=spin.x*(.38+.62*launch)*min(1.,delay);
  vec3 p=mix(position,vec3(r*cos(angle),r*sin(angle)+delay*delay*1.8,11.-delay*23.),launch);
  vec4 mv=modelViewMatrix*vec4(p,1.);
  float hot=smoothstep(0.,.83,delay)*smoothstep(9.4,4.8,delay);
  float radius=clamp((.379+spin.w*.92)*uDeparture.z/max(4.,-mv.z),.55,16.);
  gl_PointSize=radius;
  gl_Position=projectionMatrix*mv;
  energy=(.13+.6*min(1.,radius))*hot*mix(vec3(3.17,1.031,.181),vec3(.139,.914,2.12),step(.68,spin.w));
}`
const starsFS=`
varying vec3 energy;
void main(){
  vec2 p=gl_PointCoord-.5;
  gl_FragColor=vec4(energy*exp(-dot(p,p)*21.),1.);
}`
function dispersal(){
  const geo=new T.BufferGeometry(),rand=rng(2048)
  const pos:number[]=[],spin:number[]=[]
  for(let i=0;i<2048;i++){
    const t=rand(),a=tau*i/2048,r=rand(.22,1.11)
    pos.push(31*(i%2?1:-1)+Math.cos(a)*27*r,16*r*Math.sin(a),6*rand())
    spin.push(4+rand(0,113)*Math.sqrt(t),a+rand(-.01,.01),(i%2?1:-1)*rand(.342,2.723),t)
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('spin',new T.Float32BufferAttribute(spin,4))
  return geo
}
const fire=V(2.61,1.1,.324),point=V()
export class PaperLight{
  readonly root=new T.Group()
  private readonly dawn=new T.Vector4()
  private readonly bird
  private readonly flock
  constructor(private ctx:FrameContext,memory:OrbitMemory){
    const uniforms={...ctx.u,uDeparture:{value:this.dawn},...memory.uniforms}
    this.bird=new T.Mesh(cutPaper(),new T.ShaderMaterial({
      uniforms,vertexShader,fragmentShader:orbital+'\n'+orbitMemoryGLSL+'\n'+fragmentShader,side:T.DoubleSide
    }))
    this.bird.name='The last orbit • your flight'
    this.flock=new T.Points(dispersal(),new T.ShaderMaterial({
      uniforms,vertexShader:starsVS,fragmentShader:starsFS,
      transparent:true,depthWrite:false,blending:T.AdditiveBlending
    }))
    this.bird.frustumCulled=this.flock.frustumCulled=false
    this.root.add(this.bird,this.flock)
  }
  update(g:Game,m:Penumbra,fx:Effects,coarse:boolean){
    const {lensAge:t}=m.last
    this.root.visible=t>=.075&&t<56.
    if(!this.root.visible)return
    const out=clamp((t-6.54)/11)
    const flight=out*out*(1.46-.46*out)
    this.dawn.set(t,m.last.local,this.ctx.renderer.domElement.height*.55,flight)
    this.flock.geometry.setDrawRange(0,coarse?768:2048)
    this.flock.visible=t<12
    this.root.position.copy(projection).addScaledVector(up,16*smooth(1.6,7,t)+979*flight)
      .addScaledVector(front,14*smooth(1,4,t)-42*flight)
      .addScaledVector(right,-863*flight)
    this.root.quaternion.copy(basis(front,up))
    this.bird.scale.setScalar(smooth(.075,.51,t)*smooth(53,24,t))
    this.bird.rotation.set(.096*Math.sin(t*1.27)*g.motion,.113*Math.sin(t*.8)+.61*flight,.069*Math.sin(t*1.62))
    for(const s of [-1,1]){
      point.copy(this.root.position).addScaledVector(up,4.1).addScaledVector(right,27*s)
      fx.point(point,fire,14,(1-flight)*smooth(.119,1,t)*.184)
    }
  }
  dispose(){
    this.bird.geometry.dispose();this.bird.material.dispose()
    this.flock.geometry.dispose();this.flock.material.dispose()
  }
}
