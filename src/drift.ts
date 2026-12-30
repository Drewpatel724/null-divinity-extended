import * as T from 'three'
import { V,rng} from './math'
import { Shared } from './sky'
import { Swarm,Mat as M,Shape} from './forge'
import type {Body} from './matter'
import { drawLaminae, moduleBounds } from './salvage'

const dustVS=`
attribute vec4 particle;
attribute vec3 radiance;
uniform float uTime,uScale,uAge,uIntro,uSurge;
uniform vec3 uEye;
varying vec3 light;
varying float glint;
void main(){
  float mode=particle.w;
  float id=particle.x;
  float t=uTime;
  vec3 p=position;
  float fade=1.;
  if(mode<.5){
    vec3 d=vec3(.03+sin(id)*.12,.15+.16*cos(id),sin(id*.63)*.24);
    p=mod(p+uTime*d-uEye+28.,56.)-28.;
    fade=1.-smoothstep(12.,32.,length(p));
    p+=uEye;
  }else if(mode<1.5){
    float a=id+t*particle.z;
    p=vec3(cos(a)*position.x,position.y+18.*sin(a*4.+id),sin(a)*position.z)+vec3(340.,120.,-942.);
  }else if(mode<2.5){
    p.x=mod(p.x+t*particle.z+640.,1280.)-640.;
    fade=uAge<.5?1.3:(uAge<1.5?.066:.45);
    p.y+=8.*sin(p.x*.008+id);
  }else if(mode<3.5){
    p+=vec3(t*.06,2.6*cos(p.x*.5+t*.07),0.);
    p.y=mod(p.y+124.,248.)-124.;
  }else{
    p.y=mod(p.y+uIntro*(9.3+particle.z*6.)+12.,36.)-12.;
    fade=(1.-smoothstep(17.,24.,p.y))*smoothstep(-12.,-7.,p.y);
  }
  vec4 vp=viewMatrix*vec4(p,1.);
  float z=-vp.z;
  fade*=smoothstep(.44,2.5,z);
  float twinkle=.73+.27*cos(t*2.3+id);
  float size=particle.y*uScale/max(1.,z);
  glint=particle.z;
  gl_Position=projectionMatrix*vp;
  gl_PointSize=clamp(size*4.,1.25,37.);
  light=radiance*fade*twinkle*min(1.,size*1.38);
}
`
const dustFS=`varying vec3 light;
varying float glint;
void main(){
  vec2 p=gl_PointCoord*2.-1.;
  float d=dot(p,p);
  float v=exp(-d*20.)+.17*exp(-d*4.);
  gl_FragColor=vec4(light*v,1.);
}`
export function dust(shared:Shared){
  const ran=rng(90247),particles:number[]=[],pos:number[]=[],colors:number[]=[]
  function star(p:T.Vector3,s:number,v:number,k:number,col:T.Vector3,intensity:number){
    particles.push(ran(-102,104),s,v,k);pos.push(...p.toArray())
    colors.push(col.x*intensity,col.y*intensity,col.z*intensity)
  }
  const amber=V(2.1,.79,.2),ice=V(.19,.71,1.53),ember=V(2.4,.23,.03),white=V(.69,.82,1.07)
  for(let i=0;i<2300;i++)star(V(ran(-28,28),ran(-28,28),ran(-28,28)),ran(.005,.037),ran(.18,1),0,i%4?white:amber,ran(.13,1.42))
  for(let i=0;i<1210;i++){
    const r=ran(298,770)
    star(V(r,ran(-180,140),r),ran(.21,.94),ran(.002,.01),1,i%2?amber:ice,ran(.06,.5))
  }
  for(let i=0;i<14;i++) {
    const y=ran(152,259),z=ran(-625,-327),speed=ran(16,46)*(i%2?1:-1)
    for(let j=0;j<55;j++)star(V(ran(-644,646),y+ran(-2,2),z+ran(-3,3)),ran(.66,1.8),speed,2,i%3?ice:amber,ran(.55,1.65))
  }
  for(let i=0;i<2350;i++)star(V(ran(-222,284),ran(-129,67),ran(-431,59)),ran(.08,.47),ran(0,1),3,i%3?amber:ice,ran(.24,1.51))
  for(let i=0;i<412;i++)star(V(ran(-18,18),ran(-12,24),ran(60,94)),ran(.015,.052),ran(),4,i%3?amber:ember,ran(.18,1.52))
  const g=new T.BufferGeometry()
  // Every prefix must sample all five layers. Preserve the largest
  // particle class and shift the stride per group to avoid color bias.
  const order=[]
  for(let j=0;j<3;j++)for(let i=0;i<pos.length/3;i++)if((i+Math.floor(i/41))%3===j)order.push(i)
  g.setIndex(order)
  g.setAttribute('particle',new T.Float32BufferAttribute(particles,4))
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('radiance',new T.Float32BufferAttribute(colors,3))
  const mat=new T.ShaderMaterial({vertexShader:dustVS,fragmentShader:dustFS,transparent:true,
    blending:T.AdditiveBlending,depthWrite:false,uniforms:{...shared,uScale:{value:500},uIntro:{value:0},uSurge:{value:0}}})
  const points=new T.Points(g,mat);points.frustumCulled=false
  points.renderOrder=2
  return points
}
export class Flotsam{
  bits=new Map<Shape,Swarm>()
  root=new T.Group()
  private draw=(shape:Shape,m:M,pos:T.Vector3,size:T.Vector3,rot:T.Quaternion,variation:number,energy:number)=>{
    this.bits.get(shape)!.draw(m,pos,size,rot,variation,energy)
  }
  constructor(metal:T.ShaderMaterial){
    const capacities={block:2060,flute:720,wedge:720,rubble:360,rock:360,jewel:900,spire:16,shaft:18}
    for(const shape of Object.keys(capacities) as (keyof typeof capacities)[]){
      const batch=new Swarm(shape,metal,capacities[shape])
      this.bits.set(shape,batch)
      batch.name='Salvage • '+shape
      this.root.add(batch)
    }
  }
  private projection=new T.Matrix4()
  private volume=new T.Frustum()
  private hull=new T.Sphere()
  render(bodies:Body[],eye:T.Vector3,held=-1,rescued=false,camera?:T.PerspectiveCamera){
    // When there is a penumbra pass, retain off-camera parts as casters.
    if(camera)this.volume.setFromProjectionMatrix(this.projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    for(const m of this.bits.values())m.reset()
    for(let i=0;i<bodies.length;i++){
      const b=bodies[i]
      if(b.life<=0)continue
      const d=b.p.distanceTo(eye)
      if(d>452)continue
      if(camera&&!this.volume.intersectsSphere(this.hull.set(b.p,moduleBounds(b))))continue
      drawLaminae(b,d,i===held||b.thrown>0||b.flash>.36,rescued,this.draw)
    }
    for(const m of this.bits.values())m.push()
  }
}
