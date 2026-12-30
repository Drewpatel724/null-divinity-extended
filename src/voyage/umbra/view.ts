import * as T from 'three'
import type {Game} from '../../game'
import type {Effects} from '../../fx'
import {smooth,V} from '../../math'
import {quadVS} from '../../sky'
import type {FrameContext,Mission,Scenery} from '../types'
import type {PhotonSea} from './sim'
import {makePaths,PATHS} from './rays'
import {metric,pole,shadowAngle} from './gravity'
import river from './river.frag'
import {Machines} from './machines'
import {Wind} from './wind'
import {Signal} from './signal'

class PhotonLayer implements Scenery{
  root=new T.Group()
  paths
  sky;uniforms;machines;wind;signal
  constructor(ctx:FrameContext,private m:PhotonSea){
    const gl=ctx.renderer.getContext() as WebGL2RenderingContext
    this.paths=makePaths(gl.getParameter(gl.MAX_3D_TEXTURE_SIZE))
    this.uniforms={
      ...ctx.u,
      uPole:{value:V()},uVelocity:{value:V()},uGravity:{value:1},uHorizon:{value:1},
      uFinal:{value:0},uBlue:{value:0},uOrbits:{value:this.paths.path},uInfinity:{value:this.paths.stars},
      uRadialRange:{value:new T.Vector2(PATHS.inverseMin,PATHS.inverseMax)}
    }
    this.sky=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
      vertexShader:quadVS,fragmentShader:river,uniforms:this.uniforms,
      defines:this.paths.path instanceof T.DataArrayTexture?{ORBIT_LAYERS:1}:{},
      depthWrite:false,depthTest:true
    }))
    this.sky.frustumCulled=false;this.sky.renderOrder=9000
    this.machines=new Machines(this.uniforms,ctx.steel.uniforms.uAlloy.value,ctx.renderer)
    this.wind=new Wind(this.uniforms,ctx.renderer)
    this.signal=new Signal(this.uniforms)
    this.root.add(this.sky,this.machines.root,this.wind.root,this.signal.crystal)
  }
  update(g:Game,fx:Effects,coarse:boolean,camera:T.PerspectiveCamera){
    const {uniforms:u,m}=this,eye=camera.position
    pole(u.uPole.value,eye)
    u.uVelocity.value.copy(g.vel)
    u.uGravity.value=metric(eye.length()).lapse
    u.uHorizon.value=shadowAngle(eye)
    u.uFinal.value=smooth(.02,1.3,g.now-m.heard)
    u.uBlue.value=smooth(1.01,1.42,m.frequency)*smooth(0,1.52,g.now-m.released)*(1-smooth(.12,1.34,g.now-m.focused))
    this.machines.update(g,m,fx,coarse)
    this.wind.update(g,m,coarse)
    this.signal.update(g,m,fx,coarse,this.machines)
  }
  dispose(){
    this.machines.dispose();this.wind.dispose();this.signal.dispose()
    this.sky.geometry.dispose()
    this.sky.material.dispose()
    this.paths.path.dispose();this.paths.stars.dispose()
  }
}
export function createScenery(ctx:FrameContext,mission:Mission){return new PhotonLayer(ctx,mission as PhotonSea)}
