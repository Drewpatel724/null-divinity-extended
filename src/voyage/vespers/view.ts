import * as T from 'three'
import type {Game} from '../../game'
import type {Effects} from '../../fx'
import {V} from '../../math'
import {shapes} from '../../forge'
import {quadVS} from '../../sky'
import type {FrameContext,Mission,Scenery} from '../types'
import type {Vespers} from './sim'
import {ACROSS,ALONG,NORTH,DUSK,DAWN,place} from './course'
import {N,EX} from './kepler'
import {estuary} from './estuary'
import {Mirror} from './mirror'
import {Cathedral} from './cathedral'
import {Armillary} from './armillary'
import {Prominences} from './prominences'
import {City} from './city'
import armature from './armature.frag'
import sky from './sky.frag'
import sphere from './planet.vert'
import planet from './planet.frag'

const LIGHT=V(-.73,.31,-.64).normalize()
const sharedGeometry=new Set<T.BufferGeometry>(Object.values(shapes))

class Orrery implements Scenery {
  root=new T.Group()
  coast=estuary()
  direction=V()
  fine=new T.SphereGeometry(1,112,72)
  economical=new T.SphereGeometry(1,84,55)
  cloudShell=new T.SphereGeometry(1,72,40)
  surface
  veil
  shade
  frame
  city
  mirror
  cathedral
  armillary
  prominences
  constructor(public ctx:FrameContext,public m:Vespers){
    const uniforms=this.frame={
      ...ctx.u,vPole:{value:N},vEquator:{value:EX},vBody:{value:m.globe},vSun:{value:m.sun},vDirection:{value:this.direction},
      vDomain:{value:m.domain},vRadius:{value:m.planetRadius},vFlare:{value:m.solarRadius},
      vMorning:{value:0},vOpen:{value:m.open},vTide:{value:0},vPlume:{value:place(812,371,174)},uShadow:{value:null as T.Texture|null},
      vNorth:{value:NORTH},vAcross:{value:ACROSS},vAlong:{value:ALONG},uEstuary:{value:this.coast.texture}
    }
    const dome=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
      vertexShader:quadVS,fragmentShader:sky,uniforms,depthTest:false,depthWrite:false
    }))
    dome.name='A sun of your making'
    dome.frustumCulled=false;dome.renderOrder=-10000
    const globe=this.fine
    this.surface=new T.Mesh(globe,new T.ShaderMaterial({uniforms,vertexShader:sphere,fragmentShader:planet}))
    this.surface.name='Ione • City of the tidal sea'
    this.veil=new T.Mesh(this.cloudShell,new T.ShaderMaterial({uniforms,vertexShader:sphere,fragmentShader:planet,
      defines:{CLOUD:1},transparent:true,depthWrite:false}))
    this.veil.name='Storm system'
    this.veil.renderOrder=-3
    this.shade=new T.Mesh(new T.SphereGeometry(1,72,48),new T.MeshBasicMaterial({colorWrite:false}))
    this.shade.name='Solar occultation';this.shade.renderOrder=-200
    const plating=new T.ShaderMaterial({uniforms:{...ctx.steel.uniforms,...uniforms},vertexShader:ctx.steel.vertexShader,fragmentShader:armature})
    const stage={...ctx,steel:plating}
    this.city=new City(stage,this.coast.towns,m,this.direction,uniforms.vTide)
    uniforms.uShadow.value=this.city.shade.texture
    this.mirror=new Mirror(stage,m,this.direction)
    this.cathedral=new Cathedral(stage,m,this.direction,this.coast.texture)
    this.armillary=new Armillary(stage,m)
    this.prominences=new Prominences(ctx,m)
    this.root.add(this.prominences.root,this.armillary.root,this.cathedral.root,this.mirror.root,this.city.root,dome,this.shade,this.surface,this.veil)
  }
  update(g:Game,fx:Effects,coarse:boolean,camera:T.PerspectiveCamera){
    const {m,frame}=this
    frame.vDomain.value=m.domain
    frame.vRadius.value=m.planetRadius
    frame.vFlare.value=m.solarRadius
    frame.vOpen.value=m.open
    frame.vMorning.value=+(m.phase>=10)
    frame.vTide.value=m.complete?g.now-m.since:0
    if(!m.domain)this.direction.copy(LIGHT)
    else if(m.domain===1)this.direction.copy(m.phase>=10?DAWN:DUSK).applyQuaternion(m.frame)
    else this.direction.subVectors(m.sun,m.globe).normalize()
    this.surface.visible=this.veil.visible=m.domain>0
    this.shade.visible=m.domain===2
    this.city.update(g,fx,coarse)
    this.mirror.update(g,fx)
    this.cathedral.update(g,fx,coarse)
    this.armillary.update(g,fx,this.mirror.root.position,coarse,camera)
    this.prominences.update(g,fx,coarse)
    if(m.domain){
      this.surface.geometry=coarse?this.economical:this.fine
      this.surface.position.copy(m.globe)
      this.surface.quaternion.copy(m.frame)
      this.surface.scale.setScalar(m.planetRadius)
      this.veil.position.copy(m.globe)
      this.veil.quaternion.copy(m.frame)
      this.veil.scale.setScalar(m.planetRadius*1.009)
      this.shade.position.copy(m.sun)
      this.shade.scale.setScalar(m.solarRadius*.994)
    }
  }
  dispose(){
    const materials=new Set<T.Material>()
    const geometries=new Set<T.BufferGeometry>([this.fine,this.economical,this.cloudShell])
    this.root.traverse(o=>{
      if(o instanceof T.Mesh||o instanceof T.Points||o instanceof T.Line){
        if(o instanceof T.InstancedMesh)o.dispose()
        if(!sharedGeometry.has(o.geometry))geometries.add(o.geometry)
        if(o.material!==this.ctx.steel)materials.add(o.material)
      }
    })
    for(const material of materials)material.dispose()
    for(const geometry of geometries)geometry.dispose()
    this.coast.texture.dispose()
    this.city.shade.texture.dispose()
  }
}
export function createScenery(ctx:FrameContext,m:Mission){return new Orrery(ctx,m as Vespers)}
