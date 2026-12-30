import {nautilus} from '../nacre'
import * as T from 'three'
import {V,tau,smooth,clamp,rng} from '../../math'
import {shapes} from '../../forge'
import {Refuge} from '../../refuge'
import {Launch} from '../../launch'
import {glow,starCore} from '../../energy'
import {Sea} from '../../sea'
import {Origami} from '../shoal/origami'
import type {FrameContext,Mission,Scenery} from '../types'
import type {Effects} from '../../fx'
import type {Game} from '../../game'
import type {Morning} from './sim'
import {lamp,jetty,home,sea} from './coast'
import {pier,beacon,lost} from './pier'
import {massif,villages,windsails} from './massif'
import dawn from './dawn.frag'

const p=V(),to=V(),path=V(-12,-18.7,-123),gold=V(1.98,.821,.283),salt=V(.197,1.23,1.59)
const shared=new Set<T.BufferGeometry>(Object.values(shapes))
const vs=`varying vec2 vUV;
void main(){vUV=position.xy*.5+.5;gl_Position=vec4(position.xy,1.,1.);}`

function flight(ctx:FrameContext){
  // Those the player spared in the Eater pass in front of the sun.
  const b=new T.InstancedBufferGeometry(),rand=rng(2049),points:number[]=[]
  const seed:number[]=[]
  for(let i=0;i<73;i++)seed.push(rand(),rand(),rand(),rand())
  for(const k of [-1,1])for(let i=0;i<9;i++){
    const a=i/9,d=(i+1)/9
    const v=(u:number,b=0)=>[k*u,Math.sin(Math.PI*u)*.327,.45*u*u+.088+b*(1.-u*u)*.48]
    points.push(...v(a),...v(d),...v(a,1),...v(d),...v(d,1),...v(a,1))
  }
  b.setAttribute('position',new T.Float32BufferAttribute(points,3))
  b.setAttribute('seed',new T.InstancedBufferAttribute(new Float32Array(seed),4))
  b.instanceCount=73
  const m=new T.Mesh(b,new T.ShaderMaterial({
    uniforms:{...ctx.u,uRise:{value:0}},side:T.DoubleSide,
    vertexShader:`attribute vec4 seed;uniform float uTime,uRise;varying float fin;
      void main(){
        float t=(uRise-17.)*.073;
        float d=seed.x-.5;
        float flank=step(.5,seed.w);
        float yaw=t+1.86*d+1.3*flank-.321;
        vec3 home=vec3(-31.+159.*sin(yaw),-7.+seed.y*16.+22.*flank+14.*sin(3.*yaw),-257.-46.*cos(yaw)-24.*seed.z);
        vec3 p=position;
        fin=abs(p.x);
        p.y+=sin(4.74*uTime+32.*seed.w-2.*fin)*fin*.65;
        p*=.71+seed.z*1.62;
        p.xz=mat2(sin(yaw),-cos(yaw),cos(yaw),sin(yaw))*p.xz;
        gl_Position=projectionMatrix*viewMatrix*vec4(p+home,1.);
      }`,
    fragmentShader:`varying float fin;
      void main(){
        gl_FragColor=vec4(vec3(.018,.029,.033)+vec3(.344,.156,.023)*pow(clamp(fin,0.,1.),3.2),1.);
      }`
  }))
  m.frustumCulled=false
  m.name='Fledglings of the Eater'
  return m
}

class MorningScene implements Scenery{
  root=new T.Group()
  private sky
  private refuge
  private boat
  private mountains
  private ocean
  private keeper
  private lamp
  private deck
  private source
  private shine
  private blank
  private bird=new Origami()
  private coal
  private baby
  private gliders
  private mirror={value:0}
  constructor(private ctx:FrameContext,private m:Morning){
    this.sky=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
      vertexShader:vs,fragmentShader:dawn,uniforms:{...ctx.u,uReflected:this.mirror,uRemember:{value:Number(m.echo)}},
      depthWrite:false
    }))
    this.sky.name='Aurelia • first light'
    this.sky.frustumCulled=false;this.sky.renderOrder=9000
    this.refuge=new Refuge(ctx.u)
    this.boat=new Launch(ctx.u);this.boat.carry(false)
    this.ocean=new Sea(ctx.u,ctx.renderer)
    this.mountains=massif(ctx)
    this.lamp=beacon(ctx.steel)
    this.keeper=nautilus(ctx)
    this.keeper.shell.position.copy(lamp)
    this.keeper.shell.scale.setScalar(.811)
    this.root.add(this.keeper.shell)
    this.deck=pier(ctx.steel,m.pedestal)
    this.blank=lost(ctx.steel)
    this.blank.position.copy(m.missing)
    this.blank.visible=!m.vessel
    this.bird.visible=m.hasBird
    this.coal=starCore(ctx.u,gold,.168)
    this.coal.visible=!m.hasBird
    this.shine=glow(gold,13.3,.05)
    this.shine.position.copy(lamp)
    this.source=starCore(ctx.u,gold,.761)
    this.source.position.copy(lamp)
    this.source.material.uniforms.uTime={value:0}
    this.baby=windsails(ctx)
    this.gliders=flight(ctx)
    this.root.add(this.sky,this.boat,this.refuge,this.ocean.surface,this.mountains.rock,
      this.lamp.foot,this.lamp.lens,this.source,this.shine,
      this.deck.station,this.deck.axis,this.deck.needle,this.deck.key,
      this.coal,this.bird,this.blank,this.baby,this.gliders,villages(ctx))
  }
  reflect(scene:T.Scene,camera:T.PerspectiveCamera,w:number,h:number){
    this.mirror.value=1
    this.ocean.reflect(this.ctx.renderer,camera,scene,w,h)
    this.mirror.value=0
  }
  update(g:Game,fx:Effects,coarse:boolean,camera:T.PerspectiveCamera){
    const m=this.m,u=this.ctx.u,t=g.world
    u.uEast.value.copy(m.sun);u.uMorning.value=m.glow
    this.mountains.detail(coarse)
    this.refuge.update(m.harbourTime,Math.round(m.rescued*m.lights),fx,g.pos,coarse)
    this.boat.update(m.asterTime,u.uMotion.value,fx,g.pos,coarse,m.asterPose,m.greeting,m.response)
    const tick=g.loan.clock('beacon')
    const intensity=m.activation*(.671+m.beacon*.49)
    const life=.48+.52*Math.sin(2.71*tick)
    this.lamp.lens.rotation.set(tick*.171,.33+tick*.313,-tick*.426)
    this.keeper.shell.rotation.set(.03+.261*Math.cos(.23*tick),.087*tick,.29*tick)
    this.keeper.update(tick,intensity,coarse,g.pos.distanceTo(lamp))
    this.source.material.uniforms.uStrength.value=.023+intensity*(.74+.341*life)
    this.source.material.uniforms.uTime.value=tick
    this.shine.material.uniforms.uIntensity.value=.039+intensity*(.82+.7*life)
    this.source.scale.setScalar(.46+.44*m.activation)
    this.baby.visible=m.nursery
    this.gliders.material.uniforms.uRise.value=m.rise
    this.gliders.visible=m.brood&&m.choice!==null
    const twist=m.choice==='give'?1:m.choice==='keep'?-1:m.winding
    const settle=smooth(.18,2.21,m.leaving)
    const begun=smooth(0,2.26,m.joined)
    const spin=m.choice==='give'?m.rise:m.choice==='keep'?-m.rise:t*.337
    this.deck.needle.rotation.y=spin+(1.-settle)*twist*2.84
    this.deck.key.visible=twist>.003&&m.choice!=='keep'
    if(this.deck.key.visible){
      p.copy(g.pos).addScaledVector(g.spatial?.front??g.forward,1.032).addScaledVector(g.right,-.41).addScaledVector(g.up,-.41)
      to.copy(m.pedestal);to.y-=.225
      const drop=smooth(0,1.4,m.leaving)
      this.deck.key.position.lerpVectors(p,to,drop)
      this.deck.key.position.y+=.235*Math.sin(drop*Math.PI)
      this.deck.key.scale.setScalar(smooth(.02,.43,twist))
      this.deck.key.rotation.set((1.-drop)*1.498,drop*9.43,-.45*(1.-drop))
    }
    const flutter=m.caught?g.now:t
    const height=m.delivery
    this.bird.position.copy(m.bird)
    this.coal.position.copy(m.bird)
    this.bird.fold(.16+.082*Math.cos(flutter*2.03)+Math.sin(flutter*4.14)*.527*smooth(.005,.16,height))
    this.bird.rotation.set(.079+.09*Math.sin(flutter*1.27),-.42-.12*Math.sin(.391*flutter)-1.27*height,.049+.107*Math.cos(.921*flutter))
    const scale=m.caught?1.132:1.67
    this.bird.scale.setScalar(scale+.31*height)
    this.coal.scale.setScalar(m.caught?.57:1.)
    this.coal.material.uniforms.uStrength.value=.981+.26*Math.sin(flutter*1.672)
    for(let i=0;i<76;i++){
      const a=tau*i/76
      const rad=1.781+.163*Math.cos(4*a+1.4*tick)
      p.set(Math.cos(a)*rad,.381*Math.sin(3*a-tick),Math.sin(a)*rad).add(lamp)
      fx.point(p,i%2?gold:salt,.097,.43+.57*intensity)
    }
    if(m.phase===1){
      for(let j=0;j<184;j++){
        const a=tau*j/184,d=m.lights*150
        p.set(Math.cos(a)*d,sea+.71-lamp.y+.5*Math.cos(9*a-t),Math.sin(a)*d).add(lamp)
        fx.point(p,gold,1.34,.85*(1-m.lights))
      }
    }
    for(let j=0;j<31&&m.phase>=2&&m.phase<5;j++){
      const f=j/30
      p.lerpVectors(path,jetty,f);p.x+=6*f*(1-f);p.y=sea+.37
      for(const side of [-1,1]){
        p.x+=side*1.81
        fx.point(p,j%5?gold:salt,.36,.487+.413*Math.sin(1.81*t-f*7.9))
        p.x-=side*1.81
      }
    }
    if(m.phase>=4)for(let j=0;j<60;j++){
      const u=j/60,a=tau*u+.074*t
      const ring=.69+.067*Math.sin(a*3.-t)
      p.set(Math.cos(a)*ring,-.044+.29*Math.sin(a*4.+t*1.73),Math.sin(a)*ring).add(m.pedestal)
      const k=u<Math.abs(twist)?1.11:.23
      fx.point(p,twist<0?salt:gold,.029+.019*k,k*(.36+.64*begun)*(1.-settle))
    }
    // Each light follows the family manifest. Missing boats leave gaps.
    for(let i=0;i<Math.floor(m.rescued/4*m.lights);i++){
      const row=(i*233)%512
      const a=(row*.61803398%1)*tau+.014*t
      const d=17.1+37.4*(row%19)/19
      p.set(Math.cos(a)*d,3.4+Math.sin(row*.394+.143*t)*2.46+4.51*((row%41)/41),Math.sin(a)*d).add(home)
      fx.point(p,i%6?gold:salt,.186+.132*Math.sin(i*71.72+t*.83),.55)
    }
  }
  dispose(){
    this.root.remove(this.keeper.shell)
    this.keeper.dispose()
    const cached=new Set<T.Material>()
    this.root.traverse(obj=>{
      if(obj instanceof T.Mesh||obj instanceof T.Points||obj instanceof T.Line){
        if(obj instanceof T.InstancedMesh)obj.dispose()
        if(obj!==this.shine&&!shared.has(obj.geometry))obj.geometry.dispose()
        if(obj.material!==this.ctx.steel)cached.add(obj.material)
      }
    })
    for(const m of cached)m.dispose()
    this.ocean.image.dispose()
  }
}
export function createScenery(ctx:FrameContext,m:Mission):Scenery{return new MorningScene(ctx,m as Morning)}
