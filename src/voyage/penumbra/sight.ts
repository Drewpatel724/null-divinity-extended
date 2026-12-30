import * as T from 'three'
import {V,tau} from '../../math'
import {divisions} from './sextant'
import type {FrameContext} from '../types'
import type {Effects} from '../../fx'
import type {Game} from '../../game'
import type {Penumbra} from './sim'

// The etched sight floats in the local sky, in the pilot's rendering
// basis. It follows the *forward* cone, never a circle laid over the
// black hole. Its asymmetric offset from the shadow is physically real.
const vertexShader=`
attribute vec3 normalTo;
attribute vec2 blade;
varying vec3 line;
varying vec2 polar;
uniform vec3 mark;
uniform vec2 power;
void main(){
  vec3 ray=normalize(position);
  float along=blade.x;
  float angle=length(ray-mark);
  float d=1.-smoothstep(0.,.25,angle);
  float dotSize=.0041+.003*d;
  float bevel=blade.y*dotSize;
  vec3 n=normalize(ray+normalTo*bevel);
  vec3 direction=mat3(viewMatrix)*n;
  gl_Position=projectionMatrix*vec4(direction*2316.,1.);
  polar=blade;
  line=vec3(power.x,power.y,d);
}`
const fragmentShader=`
varying vec3 line;
varying vec2 polar;
void main(){
  vec2 d=vec2(fract(polar.x+.5)-.5,polar.y);
  float tick=1.-smoothstep(.05,.05+.71*fwidth(polar.x),abs(d.x));
  float longMark=1.-step(.5,abs(fract(polar.x*.125+.5)-.5)*8.);
  float gap=1.-smoothstep(.28,.45,abs(d.x));
  float side=polar.y;
  float stroke=exp(-side*side*9.61);
  float graduation=(1.-smoothstep(1.01,1.36+longMark,abs(side)))*tick;
  vec3 gold=vec3(2.41,.76,.078),blue=vec3(.053,1.54,3.43);
  vec3 light=mix(gold,blue,smoothstep(-.26,.26,side));
  light=mix(light,vec3(.37,2.,1.23),line.y*line.z);
  float a=(.46+.7*line.z)*(stroke*(.16+.84*gap)+graduation+.082*exp(-side*side));
  if(a<.002)discard;
  gl_FragColor=vec4(light*a*line.x,1.);
}`
const normal=V(),delta=V(),aim=V(),horizontal=V(),vertical=V(),tangent=V(),leg=V(),rim=V()
const amber=V(3.21,.87,.14),ice=V(.12,1.44,2.69),mint=V(.18,1.52,.87)

export class Sight{
  private readonly path=new T.BufferGeometry()
  private readonly p=new T.BufferAttribute(new Float32Array(6*(divisions+1)),3).setUsage(T.DynamicDrawUsage)
  private readonly n=new T.BufferAttribute(new Float32Array(6*(divisions+1)),3).setUsage(T.DynamicDrawUsage)
  private readonly mark=V()
  private readonly power=new T.Vector2()
  private readonly material=new T.ShaderMaterial({vertexShader,fragmentShader,
    uniforms:{mark:{value:this.mark},power:{value:this.power}},depthWrite:false,
    transparent:true,side:T.DoubleSide,blending:T.AdditiveBlending})
  readonly root=new T.Mesh(this.path,this.material)
  constructor(_ctx:FrameContext){
    const blade=[],indices=[]
    for(let i=0;i<=divisions;i++){
      blade.push(i,-2.7,i,2.7)
      if(i){
        const j=i*2;indices.push(j-2,j-1,j,j-1,j+1,j)
      }
    }
    this.path.setAttribute('position',this.p)
    this.path.setAttribute('normalTo',this.n)
    this.path.setAttribute('blade',new T.Float32BufferAttribute(blade,2))
    this.path.setIndex(indices)
    this.material.forceSinglePass=true
    this.root.name='Sextant · future capture cone'
    this.root.renderOrder=159;this.root.frustumCulled=false
    this.root.visible=false
  }
  update(g:Game,m:Penumbra,fx:Effects,coarse:boolean){
    const scope=m.sextant,loop=scope.loop
    this.root.visible=scope.light>.003
    if(!this.root.visible)return
    this.mark.copy(scope.bearing)
    this.power.set(scope.light,Number(scope.aligned))
    for(let i=0;i<=divisions;i++){
      const k=i%divisions,v=loop[k]
      delta.subVectors(loop[(k+1)%divisions],loop[(k+divisions-1)%divisions])
      normal.crossVectors(delta,v).normalize()
      if(normal.dot(m.aperture)<0)normal.negate()
      this.p.setXYZ(2*i,v.x,v.y,v.z);this.p.setXYZ(2*i+1,v.x,v.y,v.z)
      this.n.setXYZ(2*i,normal.x,normal.y,normal.z);this.n.setXYZ(2*i+1,normal.x,normal.y,normal.z)
    }
    this.p.needsUpdate=this.n.needsUpdate=true
    const h=scope.light
    aim.copy(this.mark).multiplyScalar(271).add(g.pos)
    horizontal.subVectors(scope.escaping,scope.falling).normalize()
    vertical.crossVectors(this.mark,horizontal)
    const z=coarse?12:24
    for(let i=0;i<2;i++){
      const color=scope.aligned?mint:(i?ice:amber)
      const radius=scope.aligned?5.19:7.09
      for(let j=0;j<z;j++){
        const angle=((i?0:1)+j/z)*tau*.5-.25*tau+.23
        const a=angle+.52*tau/z-.46/z
        leg.copy(aim).addScaledVector(horizontal,radius*Math.cos(angle)).addScaledVector(vertical,radius*Math.sin(angle))
        rim.copy(aim).addScaledVector(horizontal,radius*Math.cos(a)).addScaledVector(vertical,radius*Math.sin(a))
        fx.line(leg,rim,color,h*.918)
      }
      tangent.copy(aim).addScaledVector(horizontal,(i?1:-1)*(radius+2.4))
      fx.point(tangent,color,2.3,h)
      leg.copy(tangent).addScaledVector(horizontal,(i?1:-1)*6.86)
      fx.line(leg,tangent,color,.24*h,h)
    }
    fx.point(aim,scope.aligned?mint:amber,2.42,h*.98)
  }
  dispose(){this.path.dispose();this.material.dispose()}
}
