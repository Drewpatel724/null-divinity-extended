import * as T from 'three'
import {Forge,Mat as M,q} from '../../forge'
import {V,mix,smooth} from '../../math'
import type {Game} from '../../game'
import type {Effects} from '../../fx'
import type {Finish} from './materials'
import {pane,windowCentre,toCabin,type Signal} from './signal'
import {mount} from './frame'
import {CabinMesh,Joint,Surface} from './cabin-mesh'
import {engineer} from './engineer'
import {workroom} from './workroom'
import {Gesture} from './gesture'
import bayVS from './cabin.vert'
import bayFS from './cabin.frag'
import glassFS from './cabin-glass.frag'

// Name the material and joint numbers in GLSL as well as in the model.
const defines:Record<string,number>={BONES:Joint.Count}
for(const [label,n] of Object.entries(Joint))if(typeof n==='number')defines['JOINT_'+label]=n
for(const [label,n] of Object.entries(Surface))if(typeof n==='number')defines['FINISH_'+label]=n
const white=V(2.4,1.28,.415)
const eye=V(),filament=V(),ray=V()
const world=(p:T.Vector3)=>p.applyQuaternion(mount).add(windowCentre)

// These plates are part of the tug's existing opaque batch. From the tow
// route, only a few pixels of light are visible above the name stencil.
export function viewport(f:Forge){
  const p=(x:number,y:number,z:number)=>V(x,y,z).add(pane)
  f.box(M.Black,p(0,0,-2.88),V(4.28,2.17,.22))
  f.box(M.Amber,p(.11,.29,-2.72),V(2.89,.42,.06),q(),.2)
  for(const k of [-1,1]){
    f.box(M.Rib,p(0,k*1.164,-1.44),V(4.79,.321,3.11))
    f.box(M.Steel,p(k*2.217,0,-1.44),V(.406,2.03,3.11))
    f.box(M.Porcelain,p(k*2.33,0,-1.57),V(.194,1.91,3.14))
    f.box(M.Gold,p(k*2.16,k*.57,.104),V(.174,.63,.067))
    f.box(M.Steel,p(0,1.075*k,.079),V(4.21,.078,.131))
    f.box(M.Porcelain,p(0,1.239*k,-.33),V(4.74,.19,.821))
    f.box(M.Black,p(0,1.23*k,.068),V(2.944,.129,.087))
    f.box(M.Amber,p(k*1.13,1.23*k,.12),V(.367,.044,.034),q(),.39)
    for(const j of [-1,1]){
      f.box(M.Dark,p(k*2.09,j*1.07,-.079),V(.513,.413,.44),q(0,0,-k*j*.76))
      f.box(M.Brass,p(k*2.29,j*.938,.153),V(.105,.105,.066),q(0,0,.785))
    }
  }
}

function* prepare(finish:Finish){
  const b=new CabinMesh()
  yield* engineer(b)
  yield* workroom(b)
  return makeBay(finish,b)
}

function makeBay(finish:Finish,b:CabinMesh){
  const {geometry,counts,skip}=b.bake()
  const rig=new Gesture()
  const {uNoise,uStars,uAlloy,uTime,uAge,uCoarse}=finish.uniforms
  const uniforms={
    uNoise,uStars,uAlloy,uTime,uAge,uCoarse,pose:{value:rig.pose},
    observer:{value:V()},bulb:{value:rig.bulb},lens:{value:rig.lens},core:{value:rig.core},
    reply:{value:0},built:{value:0},visitor:{value:0},
    toOrbit:{value:new T.Matrix3().setFromMatrix4(new T.Matrix4().makeRotationFromQuaternion(mount))}
  }
  const body=new T.Mesh(geometry,new T.ShaderMaterial({
    uniforms,defines,vertexShader:bayVS,fragmentShader:bayFS
  }))
  body.name='Tug 04 • workbench'
  const pane=new T.Mesh(new T.PlaneGeometry(4.107,2.018),new T.ShaderMaterial({
    vertexShader:`varying vec3 panel;
      void main(){ panel=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader:glassFS,uniforms,transparent:true,depthWrite:false
  }))
  pane.name='Tug 04 • pressure glass'
  return {body,pane,counts,skip,uniforms,rig}
}

export class Cabin{
  root=new T.Group()
  private bay?:ReturnType<typeof makeBay>
  private building?:ReturnType<typeof prepare>
  private buildTime=-Infinity
  constructor(private readonly finish:Finish){
    this.root.position.copy(pane)
  }
  update(g:Game,signal:Signal,fx:Effects,coarse:boolean){
    const u=this.finish.uniforms,t=g.world
    eye.subVectors(u.uEye.value,windowCentre).applyQuaternion(toCabin)
    // Parallax and reflections are per eye. Keep the mesh and its detail
    // boundary identical for both eyes and for both sides of an age shift.
    const d=g.pos.distanceTo(windowCentre)
    // Approaching the glass manually gives the crew time to come into
    // focus. No cabin geometry or shaders are built on the tow route.
    if(!this.bay&&d<34&&eye.z>0&&this.buildTime!==g.now){
      this.buildTime=g.now
      const assembly=this.building??=prepare(this.finish)
      const passes=d<16?Infinity:d<23?4:d<29?2:1
      for(let i=0;i<passes;i++){
        const next=assembly.next()
        if(!next.done)continue
        this.bay=next.value
        this.root.add(this.bay.body,this.bay.pane)
        this.building=undefined
        break
      }
    }
    this.root.visible=d<32&&eye.z>0&&!!this.bay
    if(eye.z<=0||d>210)return
    const glow=signal.light(t)
    if(this.root.visible&&this.bay){
      const {body,counts,skip,rig,uniforms}=this.bay
      const built=signal.restored(t)
      rig.update(signal,t,glow,built)
      uniforms.built.value=built
      uniforms.reply.value=glow
      uniforms.visitor.value=signal.suit(g.now)
      uniforms.observer.value.copy(eye)
      const tier=d>13?0:d>(coarse?4.6:6.4)?1:coarse?2:3
      body.geometry.setDrawRange(tier<2?0:skip,counts[tier])
      filament.copy(rig.bulb).addScaledVector(rig.lens,.014)
      if(g.age===2&&built>0)fx.point(world(ray.copy(rig.core)),white,.19,built*.48)
    }else filament.set(-.49,.285,-.13)
    if(glow>0){
      const far=smooth(7,72,d)
      fx.point(world(filament),white,mix(.54,3.71,far),glow*(1.33-.46*far))
    }
  }
}
