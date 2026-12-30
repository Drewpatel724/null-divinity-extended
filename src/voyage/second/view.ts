import {nautilus} from '../nacre'
import * as T from 'three'
import {V,tau,clamp,smooth,rng,Z} from '../../math'
import {Forge,Mat as M,spin,q,shapes} from '../../forge'
import {starCore,glow} from '../../energy'
import type {Game} from '../../game'
import type {Effects} from '../../fx'
import type {FrameContext,Mission,Scenery} from '../types'
import {mill,lock,length,axis,type Second} from './sim'
import lens from './aperture.frag'

const ice=V(.22,1.33,1.94),brass=V(2.1,1.17,.38),bone=V(.89,1.75,2.1)
const dot=V(),end=V()
const polar=(a:number,d:number,z=0)=>V(-Math.sin(a)*d,Math.cos(a)*d,z)
const brassFace=q(Math.PI/2)
const along=new T.Quaternion().setFromUnitVectors(Z,axis.clone().negate())

// The bronze annulus is hinged to the two rails that constrain the weight.
// Every third spoke carries an articulated comb and a ceramic isolator.
function rotor(m:T.ShaderMaterial){
  const rim=new Forge(m,5549)
  rim.band(V(),4.62,.36,.47,M.Steel,q(),96)
  rim.band(V(0,0,.27),4.64,.18,.17,M.Brass,q(),96,.97)
  rim.band(V(0,0,.41),4.64,.033,.157,M.White,q(),96,.86)
  rim.band(V(),4.118,.097,.43,M.Gold,q(),108,.93)
  rim.band(V(0,0,.53),4.786,.072,.11,M.Gold,q(),96)
  for(let i=0;i<60;i++){
    const a=tau*i/60,turn=spin(Z,a)
    rim.box(i%5===0?M.Porcelain:M.Black,polar(a,4.93),V(.186,i%5===0?.92:.52,.46),turn)
    rim.box(i%5===0?M.Cyan:M.Amber,polar(a,4.93,.231),V(.053,i%5===0?.85:.316,.015),turn,.75)
    if(i%5!==0)continue
    rim.put('nail',M.Brass,polar(a,3.21),V(.395,2.49,.36),turn)
    rim.put('nail',M.Steel,polar(a,3.25,.13),V(.21,2.28,.29),turn)
    for(const side of [-1,1]){
      rim.beam(polar(a,2.03),polar(a+side*.212,4.21,-.11),.067,M.Gold,'bar')
      rim.beam(polar(a,2.03),polar(a+side*.073,2.34,.31),.128,M.Steel,'sleeve')
      rim.beam(polar(a+.073*side,2.26,.31),polar(a+.073*side,3.67,.43),.052,M.Cyan,'shaft',.052,.5)
    }
    rim.box(M.Black,polar(a,4.04,.28),V(.41,.33,.38),turn)
    rim.put('bar',M.Gold,polar(a,4.04,.495),V(.253,.107,.253),turn.clone().multiply(brassFace))
    rim.put('bar',M.Cyan,polar(a,4.04,.56),V(.12,.04,.12),turn.clone().multiply(brassFace))
    for(let j=0;j<7;j++)rim.box(M.Alloy,polar(a,2.46+.162*j,.35),V(.48,.049,.13),turn)
  }
  for(const r of [1.56,1.84,2.061])rim.band(V(),r,.13,.68,M.Brass,q(),64,.974)
  return rim.bake('Tide engine • twelve winding combs')
}

function hold(m:T.ShaderMaterial){
  const f=new Forge(m,7427)
  for(const k of [-1,1]){
    for(const a of [0,Math.PI]){
      const y=1.884*Math.cos(a)
      const p=V(.35*k,y,0)
      f.beam(p,p.clone().add(V(0,0,-length)),.058,M.Gold,'shaft')
      for(let i=0;i<23;i++){
        const u=.31+i*(length-.31)/23
        f.put('bar',M.Steel,V(.35*k,y,-u),V(.18,.34,.18),brassFace)
        f.put('bar',i%3===0?M.Cyan:M.Amber,V(.35*k,y,-u),V(.19,.087,.19),brassFace,.64)
      }
    }
    const side=1.42*k
    f.put('wire',M.Gold,V(0,0,side*.56),V(11.2,11.2,3))
    f.put('wire',M.Amber,V(0,0,side*.64),V(11.44,11.44,3),q(),.56)
  }
  for(let i=0;i<8;i++){
    const a=tau*i/8,turn=spin(Z,a)
    f.put('shell',M.Steel,polar(a,5.96),V(.93,1.86,2.52),turn)
    f.put('nail',M.White,polar(a,6.1,.74),V(.61,2,1.26),turn)
    f.put('nail',M.Gold,polar(a,6.14,1.019),V(.25,2,.96),turn)
    f.beam(polar(a,5.49,-.78),polar(a,5,-3),.18,M.Brass,'bar')
    f.beam(polar(a,5,-3),polar(a,3.83,-5.15),.11,M.Steel,'bar')
    f.put('bar',M.Cyan,polar(a,5.98,1.516),V(.17,.06,.17),brassFace)
  }
  return f.bake('Tide engine • stator and counterweight lines')
}
function gate(m:T.ShaderMaterial){
  const f=new Forge(m,7429)
  for(let i=0;i<24;i++){
    const a=tau*i/24,turn=spin(Z,a)
    for(const k of [-1,1]){
      f.put('shell',M.Steel,polar(a,7.57,k*.77),V(1.43,4.14,1.41),turn.clone().multiply(q(k*.26,.003,.31)))
      f.put('jewel',M.Brass,polar(a,7.94,k*1.14),V(.97,5.5,1.46),turn)
      f.put('jewel',M.Amber,polar(a,7.76,k*1.57),V(.29,3.94,1.03),turn)
    }
    f.beam(polar(a,5.92,1.77),polar(a+.069,9.41,1.036),.112,M.Steel,'bar')
    for(let j=0;j<4;j++)f.box(M.Gold,polar(a+.055*j,6.214,1.76),V(.066,.71,.285),turn)
  }
  for(const r of [5.78,6.067,6.74,9.49]){
    f.band(V(),r,.24,3.16,M.Steel,q(),96,.98)
    f.band(V(0,0,1.64),r,.13,.107,M.Gold,q(),96)
    f.band(V(0,0,1.706),r,.053,.093,M.Cyan,q(),96,.91,.0,tau*.84)
  }
  return f.bake('Horizon valve • open ocean')
}

function wisps(ctx:FrameContext){
  // Flecks of gold leaf and vitreous salt rotate in volume. Depth tested
  // against the flight window, with no particle stepping on the CPU.
  const n=9830,samples=new Float32Array(n*3),jitter=new Float32Array(n*2),r=rng(415)
  for(let j=0;j<n;j++){
    const a=r(0,tau),wide=r()<.13
    const d=wide?r(1.73,10):r(8,151),h=wide?r(-3.8,5.7):r(-22,67)
    samples.set([Math.cos(a)*d-5,h+4,Math.sin(a)*d-58],3*j)
    jitter.set([r(),r()],2*j)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(samples,3))
  g.setAttribute('silt',new T.BufferAttribute(jitter,2))
  const m=new T.ShaderMaterial({uniforms:{...ctx.u,uWindow:{value:0}},vertexShader:`
    attribute vec2 silt;uniform float uTime,uWindow,uCoarse;
    varying vec3 c;varying float a;
    void main(){
      float w=uTime*(.26+.63*silt.x)+17.8*silt.y;
      vec3 p=position+vec3(.72*sin(w),1.31*cos(w*.77),.41*cos(w*1.6));
      vec4 pos=modelViewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*pos;
      float radius=(.013+.04*silt.y*silt.y)*uWindow/max(.115,-pos.z);
      gl_PointSize=clamp(radius,1.35,12.);
      float light=pow(.5+.5*cos(silt.x*61.+3.72*w),12.);
      float alpha=(.42+.63*light)*smoothstep(.58,3.2,-pos.z);
      a=alpha*clamp(radius,.18,1.);
      c=mix(vec3(.26,1.36,1.82),vec3(2.,1.24,.42),step(.37,silt.y));
    }`,
    fragmentShader:`varying vec3 c;varying float a;
    void main(){
      vec2 p=(gl_PointCoord-.5)*2.;
      float k=clamp(1.-length(p),0.,1.);
      gl_FragColor=vec4(c*a*k*k,1.);
    }`,
    transparent:true,depthWrite:false,blending:T.AdditiveBlending})
  const dust=new T.Points(g,m);dust.frustumCulled=false;dust.renderOrder=5
  return dust
}

class HarbourLayer implements Scenery{
  readonly root=new T.Group()
  private readonly mount=new T.Group()
  private readonly wheel
  private readonly case
  private readonly weight
  private readonly gate
  private readonly lens
  private readonly dust
  private readonly sphere
  private readonly shimmer
  private readonly shock
  private readonly chip
  private readonly u={value:0}
  private height=new T.Vector2()
  constructor(private ctx:FrameContext,private m:Second){
    this.root.name='The Second Hand • harbour lock'
    this.mount.position.copy(mill);this.mount.quaternion.copy(along)
    this.wheel=rotor(ctx.steel)
    this.mount.add(this.wheel,hold(ctx.steel))
    this.gate=gate(ctx.steel)
    this.gate.position.copy(lock);this.gate.quaternion.copy(along)
    this.case=nautilus(ctx)
    this.weight=new T.Group()
    this.weight.add(this.case.shell)
    this.sphere=starCore(ctx.u,V(.053,.61,.94),1,true)
    this.shimmer=glow(brass,4,.34)
    this.weight.add(this.sphere,this.shimmer)
    this.lens=new T.Mesh(new T.CircleGeometry(5.86,96),new T.ShaderMaterial({
      vertexShader:`varying vec2 coord;varying vec3 p;
        void main(){coord=uv*2.-1.;vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;
        gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader:lens,side:T.DoubleSide,uniforms:{...ctx.u,uOpen:this.u}}))
    this.lens.position.copy(lock)
    this.lens.quaternion.copy(along)
    this.shock=new T.Mesh(new T.RingGeometry(.12,11,128,6),new T.ShaderMaterial({
      uniforms:{...ctx.u,uAdvance:{value:0},uFall:{value:0}},
      vertexShader:`varying vec2 q;uniform float uAdvance;
        void main(){vec3 p=position; q=p.xy;p.z+=.0051*dot(q,q)+.064*cos(q.y*3.46-q.x+uAdvance*.68);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
      fragmentShader:`varying vec2 q;uniform float uAdvance,uFall;uniform sampler2D uNoise;
        void main(){float r=length(q);vec2 uv=vec2(q.x*.053,q.y*.34);
        float a=texture2D(uNoise,uv+uAdvance*.034).g;
        float b=abs(r+.181*a-7.7);float v=abs(q.y+.28*sin(q.x*.91+uAdvance)-.71*a);
        vec3 c=vec3(2.46,.35,.076)*(.034+a*a*.61+.88*exp(-3.1*b));
        c+=vec3(1.33,.73,.16)*.4*exp(-abs(fract(v*1.47)-.5)*15.)+.051;
        gl_FragColor=vec4(c*(1.-smoothstep(8.1,10.9,r))*uFall,1.);}`,
      transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}))
    this.chip=new T.InstancedMesh(shapes.nail,ctx.steel,88)
    const matrix=new T.Matrix4(),paint=new T.Color(),rand=rng(24)
    for(let j=0;j<88;j++){
      const a=tau*rand(),radius=rand(.48,9.32)
      this.chip.setMatrixAt(j,matrix.compose(polar(a,radius,rand(-.6,1)),q(rand(0,3),rand(0,3),rand(0,3)),
        V(rand(.031,.27),rand(.16,.72),rand(.04,.175))))
      this.chip.setColorAt(j,paint.setRGB(j%4?M.Brass:M.Fire,rand(),.72))
    }
    this.dust=wisps(ctx)
    this.root.add(this.mount,this.gate,this.weight,this.lens,this.shock,this.chip,this.dust)
  }
  update(g:Game,fx:Effects,coarse:boolean,camera:T.PerspectiveCamera){
    const m=this.m,r=m.rotor
    this.dust.material.uniforms.uWindow.value=this.ctx.renderer.getDrawingBufferSize(this.height).y
    this.dust.geometry.setDrawRange(0,coarse?4100:9830)
    this.wheel.rotation.z=-r.angle
    this.weight.position.copy(m.weight)
    this.case.update(g.loan.clock('winder'),.68+r.phase*.34,coarse,g.pos.distanceTo(m.weight))
    this.weight.rotation.set(r.angle*.87,-r.angle*.271,r.angle)
    this.weight.scale.setScalar(1-m.shutter)
    this.weight.visible=m.shutter<.994
    this.sphere.material.uniforms.uStrength.value=.86+r.phase*.54
    this.shimmer.material.uniforms.uIntensity.value=.26+r.phase*.31
    this.u.value=m.shutter
    this.shock.visible=this.chip.visible=m.phase===5&&!m.committed
    if(this.shock.visible){
      this.shock.position.set(-6.17,4.6,-57.63+(4-m.sweep)*5.1)
      this.shock.material.uniforms.uAdvance.value=m.sweep
      this.shock.material.uniforms.uFall.value=.7-.42*smooth(0,.9,m.offset)
      this.chip.position.copy(this.shock.position);this.chip.rotation.z=m.sweep*1.3
    }
    const heat=.35+r.phase*.64
    for(let i=0;i<28;i++){
      const a=i*tau/28-r.angle+.102
      dot.set(4.346*Math.cos(a),4.346*Math.sin(a),.53).applyQuaternion(along).add(mill)
      fx.point(dot,i%2?ice:brass,.22,heat)
      for(let j=1;j<8;j++){
        const u=a+j*.0081
        end.set(4.346*Math.cos(u),4.346*Math.sin(u),.53).applyQuaternion(along).add(mill)
        fx.line(dot,end,i%2?ice:brass,.21*heat)
        dot.copy(end)
      }
    }
    for(let i=0;i<116;i++){
      const u=i*tau/116
      const a=u+Math.sin(u*12+g.world)*.024
      const r=5.48+.12*Math.cos(a*6+g.world*3)
      dot.set(r*Math.cos(a),r*Math.sin(a),1.44).applyQuaternion(along).add(lock)
      fx.point(dot,i%3?ice:brass,.47,.41+this.u.value*.59)
    }
    // In stasis a small fringe of the loaned clock alone is in motion.
    if(m.phase>=1&&!m.committed&&m.offset<1){
      const k=m.phase===5?clamp(m.offset*2):m.phase===1?.48:0
      for(let j=0;j<39&&k>0;j++){
        const a=j*2.39996-1.25*m.asterTime
        const d=1.11+.3*Math.cos(4.7*a)
        dot.set(-.27+d*Math.cos(a),.1+d*.69*Math.sin(a),-.29+.12*Math.sin(a*6)).add(m.launch.position)
        fx.point(dot,ice,.064,k)
      }
    }
  }
  dispose(){
    this.root.traverse(o=>{if(o instanceof T.InstancedMesh)o.dispose()})
    for(const o of [this.lens,this.shock,this.sphere,this.dust]){o.geometry.dispose();o.material.dispose()}
    this.case.dispose()
    this.shimmer.material.dispose()
  }
}
export function createScenery(ctx:FrameContext,m:Mission):Scenery{return new HarbourLayer(ctx,m as Second)}
