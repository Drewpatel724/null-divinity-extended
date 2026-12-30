import * as T from 'three'
import type {Game} from '../../game'
import type {Effects} from '../../fx'
import type {FrameContext} from '../types'
import type {Penumbra} from './sim'
import {front,right,up,station} from './course'
import {detail} from '../../harbour-form'
import {sharedAlloy} from '../../metal'
import {V,tau,smooth,basis} from '../../math'
import vertex from './alcyone.vert'
import orbitalLight from '../../shaders/orbital-light.glsl'
import surface from './alcyone.frag'
import heartbeat from '../../shaders/aster.glsl'
import {Part,blades,pivot,stop,castings,shutter,glove,glazing,plume,distantReceiver,distantVessel} from './alcyone-form'
import cavities from '../../../assets/alcyone.mesh'

const legend=Object.entries(Part).filter(([,v])=>typeof v==='number')
  .map(([name,id])=>'const float M_'+name+'='+id+'.;').join('\n')+
  '\nconst float pivot='+pivot+',stopAngle='+stop+';'
const vertexShader=vertex.replace('// PARTS',legend)
const fragmentShader=orbitalLight+'\n'+surface.replace('// PARTS',legend).replace('// TRACE',heartbeat)

const zero=V(),vapour=V(.32,.881,1.42),fire=V(1.6,.681,.188),wake=V(.74,.976,1.52)

export class Alcyone{
  readonly root=new T.Group()
  private readonly harbour=new T.Group()
  private readonly boat=new T.Group()
  private readonly receiver=new T.Group()
  private readonly hull=new T.Group()
  private readonly remoteBase:T.Mesh
  private readonly remoteBoat:T.Mesh
  private readonly vessel:T.Mesh
  private readonly shutter:T.InstancedMesh
  private readonly gear:T.Mesh
  private readonly hand:T.Mesh
  private readonly plume:T.Mesh
  private readonly geometries:T.BufferGeometry[]=[]
  private readonly materials:T.ShaderMaterial[]=[]
  private readonly mechanical=new T.Vector4()
  private readonly signal=new T.Vector4()
  private readonly matrix=new T.Matrix4()
  private readonly p=V()
  private readonly end=V()
  private readonly axis=V()
  private readonly trail=V()
  constructor(ctx:FrameContext){
    const uniforms={...ctx.u,uAlloy:{value:sharedAlloy()},uStation:{value:station},uFront:{value:front},uSeal:{value:this.mechanical},uCall:{value:this.signal}}
    const mat=(options:T.ShaderMaterialParameters={})=>{
      const material=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,side:T.DoubleSide,...options})
      this.materials.push(material)
      return material
    }
    const metal=mat()
    const body=(parent:T.Group,geometry:T.BufferGeometry,material=metal)=>{
      const object=new T.Mesh(geometry,material)
      parent.add(object)
      this.geometries.push(geometry)
      return object
    }
    this.root.name='Alcyone'
    this.root.add(this.harbour,this.boat)
    this.harbour.position.copy(station)
    this.harbour.quaternion.copy(basis(front,up))
    this.harbour.add(this.receiver)
    this.boat.add(this.hull)
    this.remoteBase=body(this.harbour,distantReceiver())
    this.remoteBoat=body(this.boat,distantVessel())
    const parts=castings()
    if(cavities.length===parts.reduce((n,g)=>n+g.attributes.position.count,0)){
      let k=0
      for(const {attributes:{section}} of parts){
        for(let i=0;i<section.count;i++,k++){
          const ao=cavities[k]/255
          section.setY(i,1-(1-section.getY(i))*(1-.89*ao))
        }
      }
    }
    body(this.receiver,parts[0])
    body(this.receiver,parts[1])
    this.gear=body(this.receiver,parts[2])
    this.shutter=new T.InstancedMesh(shutter(),metal,blades)
    for(let i=0;i<blades;i++)this.shutter.setMatrixAt(i,this.matrix.makeRotationZ(tau*i/blades))
    this.shutter.boundingSphere=new T.Sphere(zero,56)
    this.receiver.add(this.shutter)
    this.geometries.push(this.shutter.geometry)
    this.vessel=body(this.hull,parts[3])
    this.hand=body(this.hull,glove())
    body(this.hull,glazing(),mat({transparent:true,side:T.FrontSide,depthWrite:false,defines:{GLAZING:1}}))
    this.plume=body(this.boat,plume(),mat({transparent:true,depthWrite:false,blending:T.AdditiveBlending,defines:{FLAME:1}}))
  }

  update(g:Game,m:Penumbra,fx:Effects,coarse:boolean){
    const depth=this.p.subVectors(m.boat,station).dot(front)
    const risen=smooth(-18,15,depth),iris=m.iris,call=m.call,answer=m.answer,reply=m.response
    this.mechanical.set(iris,m.sail,m.charge,m.lift)
    this.signal.set(call,answer,reply,risen)
    const distance=g.pos.distanceToSquared(station)
    const close=distance<(coarse?233:495)**2
    this.receiver.visible=distance<(coarse?412:992)**2
    this.remoteBase.visible=!this.receiver.visible
    for(const geo of this.geometries)detail(geo,close)
    this.shutter.visible=iris<.999
    this.gear.rotation.z=-.426*iris
    this.boat.visible=iris>.001
    if(!this.boat.visible)return
    const proximity=g.pos.distanceToSquared(m.boat)
    this.hull.visible=proximity<(coarse?212:443)**2
    this.remoteBoat.visible=!this.hull.visible
    detail(this.vessel.geometry,proximity<(coarse?135:266)**2)
    this.boat.position.copy(m.boat)
    this.boat.quaternion.setFromRotationMatrix(this.matrix.lookAt(m.nose,zero,up))
    this.hand.position.set(.18,-4.26+2.06*risen+.36*reply,13.62+1.703*risen+.086*reply)
    this.hand.rotation.z=-.155+.183*risen+.121*(answer-call)+.243*reply*Math.sin(m.reply*tau*1.53)
    this.hand.visible=proximity<251**2
    this.plume.visible=m.lift>0&&m.lift<.586
    if(close&&iris<1&&!coarse){
      for(let i=0;i<52;i++){
        const a=i*2.39996,t=(i*.33171+2.3*iris)%1
        this.p.copy(station).addScaledVector(front,-2.19+10*t)
          .addScaledVector(right,Math.cos(a)*(31.6-6.37*t)).addScaledVector(up,Math.sin(a)*(31.6-6.37*t))
        fx.point(this.p,vapour,1.6+3*t,Math.sin(t*Math.PI)*Math.sin(iris*Math.PI)*.121)
      }
    }
    if(call||answer||reply){
      this.p.copy(m.boat).addScaledVector(m.nose,17.84)
      fx.point(this.p,fire,16.8,.056*(call+answer)+.032*reply)
    }
    if(this.plume.visible)this.streaks(m,fx,coarse)
  }

  // Reconstruct the last part of the exhaust path from the same signed
  // stroke parameter as the boat, including the turn onto its tangent.
  private streaks(m:Penumbra,fx:Effects,coarse:boolean){
    const burn=smooth(0,.046,m.lift)*(1-smooth(.49,.586,m.lift))
    this.end.copy(m.boat).addScaledVector(m.nose,-18)
    fx.point(this.end,fire,22,2.71*burn)
    fx.point(this.end,wake,13,5.22*burn)
    const n=coarse?8:25
    for(let i=1;i<=n;i++){
      const h=i/n,stroke=Math.max(0,m.lift-.11*h),t=Math.min(.5,stroke),coast=stroke-t
      this.axis.copy(front).addScaledVector(right,-1.225*smooth(0,.23,t)).addScaledVector(up,2.15*t).normalize()
      this.trail.copy(station).addScaledVector(front,17+600*(t*t+coast))
        .addScaledVector(right,-735*(t*t+coast)).addScaledVector(up,860*t*t*t+645*coast).addScaledVector(this.axis,-18)
      fx.line(this.end,this.trail,wake,.73*burn*(1-h))
      fx.point(this.trail,vapour,(1+h)*11,burn*.43*(1-h))
      this.end.copy(this.trail)
      if(stroke<=0)break
    }
  }
  dispose(){
    for(const g of this.geometries)g.dispose()
    for(const m of this.materials)m.dispose()
    this.shutter.dispose()
    this.root.clear()
  }
}
