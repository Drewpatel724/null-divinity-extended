import * as T from 'three'
import {smooth} from '../../math'
import type {Game} from '../../game'
import type {Effects} from '../../fx'
import type {FrameContext,Scenery} from '../types'
import type {Eater} from './sim'
import {sun,moonRadius} from './assist'
import {plane,lips,heart,root,bypass,egg,thorn,bulb} from './anatomy'
import {tongue,mantle,valve,vascular,threads} from './body'
import {stone,vitals,gossamer,organ,type Species} from './organ'
import {follicles,young} from './ecology'
import {detail,stone as basalt} from './fabric'
import {feeding,tension,viscera} from './flux'
const local=(value:number)=>({value})

export class Mouth implements Scenery {
  readonly root=new T.Group()
  readonly outer=new T.Group()
  readonly inner=new T.Group()
  readonly u
  private readonly adaptive:T.BufferGeometry[]=[]
  readonly capillaries
  readonly grass
  readonly fans
  readonly embryos
  readonly cradle
  readonly satellite
  readonly filter
  readonly bud
  readonly atrium
  readonly valve
  readonly nerve
  readonly tether
  readonly left
  readonly right
  readonly blossom
  readonly marrow
  constructor(ctx:FrameContext,m:Eater,source:Record<'biology'|'bones'|'nurseryVS'|'nurseryFS'|'sky'|'quadVS',string>){
    const {biology,bones,nurseryVS,nurseryFS,sky,quadVS}=source
    this.u={
      ...ctx.u,throat:{value:lips},sun:{value:sun},moon:{value:m.orbit.moon},
      opening:local(0),eruption:local(0),releaseAt:local(0),
      wells:{value:new T.Vector2(1,1)},wellA:{value:thorn},wellB:{value:bulb},valveLoad:local(0),
      flare:{value:m.flare},heartTime:local(0),clutchTime:local(0),heartLift:local(0),
      nursery:local(0),flashHeat:local(0),emerged:local(0),escort:local(0),committed:local(0)
    }
    const skin=(group:T.Group,name:string,geometry:T.BufferGeometry,defines:Record<string,number>={})=>{
      if(geometry.userData.full)this.adaptive.push(geometry)
      const film=!!defines.SAIL
      const mat=new T.ShaderMaterial({uniforms:this.u,vertexShader:bones,fragmentShader:biology,
        transparent:film,depthWrite:!film,side:T.DoubleSide,defines})
      mat.forceSinglePass=true
      const item=new T.Mesh(geometry,mat)
      group.add(item)
      item.name=name
      if(geometry instanceof T.InstancedBufferGeometry||defines.GILL)item.frustumCulled=false
      return item
    }
    const skyMesh=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({vertexShader:quadVS,fragmentShader:sky,
      uniforms:this.u,depthTest:true,depthWrite:false}))
    skyMesh.name='The swallowed sun'
    skyMesh.frustumCulled=false;skyMesh.renderOrder=9000
    const corona=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
      vertexShader:quadVS,fragmentShader:sky,uniforms:this.u,defines:{PHOTOSPHERE:1},
      depthWrite:false,depthTest:true,transparent:true,premultipliedAlpha:true}))
    corona.name='Granulation and solar wind'
    corona.frustumCulled=false;corona.renderOrder=-8
    this.outer.add(corona)
    this.root.add(this.outer,this.inner,skyMesh)

    const [arches,sail]=mantle()
    skin(this.outer,'The fluted palate',tongue())
    this.grass=follicles(false)
    this.capillaries=follicles(true)
    skin(this.outer,'Ciliary combs',this.grass,{FOLLICLES:1})
    const cloak=skin(this.outer,'Thirty-one billowing fans',arches,{MANTLE:1})
    cloak.frustumCulled=false
    this.fans=skin(this.outer,'Nacreous film',sail,{SAIL:1,MANTLE:1})
    this.fans.frustumCulled=false;this.fans.renderOrder=-9
    this.filter=skin(this.root,'Throat valves',valve(),{GILL:1})
    this.cradle=skin(this.outer,'Trapped meteoroid',stone(basalt,4,.22),{ORBIT:1})
    this.satellite=skin(this.outer,'Captive moon',stone(basalt,9,.051),{ORBIT:1})
    this.satellite.scale.setScalar(moonRadius)
    const [walls,reef]=vascular()
    this.marrow=skin(this.inner,'The iliac trench',walls,{TUNNEL:1})
    this.blossom=skin(this.inner,'Respiring corals',reef,{TUNNEL:1})
    skin(this.inner,'Foraging polyps',this.capillaries,{FOLLICLES:1,TUNNEL:1})
    skin(this.inner,'Anastomosis',vitals(),{RING:1})
    this.tether=skin(this.inner,'The feeding cable',gossamer(),{RING:1})
    this.nerve=skin(this.inner,'Stellar tether',threads(),{VALVE:1})
    const gravity=organ('well')
    const living=(name:string,pos:T.Vector3,size:number,kind:Species)=>{
      const body=skin(this.inner,name,kind==='well'?gravity:organ(kind),{ORGAN:1})
      body.position.copy(pos)
      body.scale.setScalar(size)
      return body
    }
    this.left=living('Leading mass',thorn,37,'well')
    this.right=living('Trailing mass',bulb,37,'well')
    this.bud=living('Brood sac',egg,24,'brood')
    this.atrium=living('Bypass heart',heart,27,'heart')
    this.valve=living('Return valve',bypass,23,'valve')
    this.nerve.frustumCulled=false
    living('Root of the tether',root,26,'root')
    this.embryos=young()
    const colony=new T.Mesh(this.embryos,new T.ShaderMaterial({
      vertexShader:nurseryVS,fragmentShader:nurseryFS,uniforms:this.u,side:T.DoubleSide}))
    colony.name='The brood and shoals'
    colony.frustumCulled=false
    this.inner.add(colony)
  }
  update(g:Game,fx:Effects,coarse:boolean,camera:T.PerspectiveCamera){
    const m=g.mission as Eater
    const u=this.u
    const z=camera.position.z
    u.heartTime.value=g.loan.clock('heart');u.clutchTime.value=g.loan.clock('brood')
    u.heartLift.value=m.systole;u.nursery.value=m.offspring
    u.releaseAt.value=m.release;u.opening.value=m.open
    u.eruption.value=m.ignition;u.flashHeat.value=m.exposed?1:m.pulling?m.speed/234:0
    u.emerged.value=m.emerged;u.escort.value=m.wake
    u.committed.value=+(m.phase===12)
    for(const geometry of this.adaptive)detail(geometry,coarse)
    this.grass.instanceCount=coarse?2240:7168
    this.capillaries.instanceCount=coarse?2048:4864
    this.embryos.instanceCount=coarse?78:139
    const backward=-camera.matrixWorld.elements[10]
    this.outer.visible=z>plane-117||backward>.04
    this.inner.visible=z<plane+200||m.open>.01
    this.cradle.visible=m.phase<=2
    this.cradle.position.copy(m.orbit.cursor)
    this.cradle.scale.setScalar(m.phase===2?6:13)
    this.cradle.rotation.set(g.world*.47,g.world*.17,g.world*.021)
    this.satellite.position.copy(m.orbit.moon)
    this.satellite.rotation.y=g.world*.099
    this.bud.visible=m.phase<=7||m.brood
    this.tether.visible=m.phase<12
    u.wells.value.set(1-smooth(.0,.42,m.disabled[0]-g.world),1-smooth(.0,.42,m.disabled[1]-g.world))
    u.valveLoad.value=m.flux
    this.left.scale.setScalar(16+21*u.wells.value.x)
    this.right.scale.setScalar(16+21*u.wells.value.y)
    if(this.outer.visible){feeding(g,m,fx,coarse);tension(g,m,fx,camera,coarse)}
    if(this.inner.visible)viscera(g,m,fx,coarse)
  }
  dispose(){
    const material=new Set<T.Material>(),geometry=new Set<T.BufferGeometry>()
    this.root.traverse(o=>{
      if(o instanceof T.Mesh){
        geometry.add(o.geometry)
        material.add(o.material)
      }
    })
    geometry.forEach(g=>g.dispose())
    material.forEach(m=>m.dispose())
  }
}
