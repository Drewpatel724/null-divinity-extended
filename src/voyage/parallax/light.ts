import * as T from 'three'
import type {Game} from '../../game'
import {smooth,V} from '../../math'
import type {FrameContext} from '../types'
import {GOLD,ICE,IVORY,Palimpsest,erosion} from './sim'
import {damascene} from './atlas'
import common from './palace.glsl'
import vertexShader from './vault.vert'
import sun from './sun.glsl'
import skyShader from './syzygy.frag'
import metalShader from './metal.frag'

const plane=`varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,1.,1.);}`
const rot=(a:number,b:number,theta:number)=>{
  const m=new T.Matrix4(),cos=Math.cos(theta),sin=Math.sin(theta)
  m.elements[a*5]=m.elements[b*5]=cos
  m.elements[4*a+b]=sin
  m.elements[4*b+a]=-sin
  return m
}
export class Light{
  uniforms
  materials:T.ShaderMaterial[]=[]
  ivory;blue;gold;projected;sky;body
  cast=new T.Scene()
  private light=new T.OrthographicCamera(-670,670,646,-646,260,3380)
  private depth=new T.MeshBasicMaterial({colorWrite:false,side:T.DoubleSide})
  private shadow=new T.WebGLRenderTarget(1080,1080,{
    depthTexture:new T.DepthTexture(1080,1080),depthBuffer:true,generateMipmaps:false
  })
  constructor(private ctx:FrameContext){
    const {u}=ctx
    this.uniforms={
      ...u,uEtch:{value:damascene()},uFold:{value:new T.Matrix4()},
      uWeights:{value:[V(),V()]},uOpen:{value:0},uLift:{value:0},uShine:{value:0},uFinal:{value:0},
      uLightVP:{value:new T.Matrix4()},uDepth:{value:u.uNoise.value as T.Texture},
      uSyzygy:{value:V(120,252,-2510)},uMirror:{value:V()},uAsh:{value:0}
    }
    const mat=(color:T.Vector3,projected=false,body=false)=>{
      const m=new T.ShaderMaterial({vertexShader,fragmentShader:common+metalShader,
        uniforms:{...this.uniforms,uProjected:{value:projected?1:0},uBody:{value:body?1:0},uAccent:{value:color}}})
      this.materials.push(m)
      return m
    }
    this.ivory=mat(IVORY)
    this.gold=mat(GOLD)
    this.blue=mat(ICE)
    this.projected=mat(IVORY,true)
    this.body=[mat(GOLD,false,true),mat(ICE,false,true)]
    this.sky=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
      depthTest:true,depthWrite:false,uniforms:this.uniforms,
      vertexShader:plane,fragmentShader:common+sun+skyShader
    }))
    this.sky.renderOrder=9000;this.sky.frustumCulled=false
    const center=V(0,0,-116),key=V(-.43535,.79273,-.42612)
    this.light.position.copy(center).addScaledVector(key,1680)
    this.light.lookAt(center)
    this.light.updateMatrixWorld()
    this.uniforms.uLightVP.value.multiplyMatrices(this.light.projectionMatrix,this.light.matrixWorldInverse)
  }
  update(g:Game,m:Palimpsest,coarse:boolean){
    const u=this.uniforms,t=g.world,open=m.opening
    u.uWeights.value.forEach((w,k)=>w.copy(m.stone[k]))
    u.uOpen.value=open;u.uLift.value=m.shutter
    u.uShine.value=smooth(1.28,2.96,g.now-m.joined)*smooth(6.29,3.06,g.now-m.joined)
    u.uFinal.value=smooth(.16,2.82,g.now-m.touched)
    u.uMirror.value.copy(m.reflection)
    u.uAsh.value=erosion(g,m)
    u.uSyzygy.value.set(17-72*open,157-116*open,-2510)
    const theta=(g.age-1)*.34+Math.sin(.084*t)*.08
    u.uFold.value.copy(rot(0,3,-.1+theta-.31*open))
      .multiply(rot(1,3,.17+theta*.86+.21*open))
      .multiply(rot(2,3,.11+Math.cos(.064*t)*.071-.17*open))
      .multiply(rot(0,1,-.16+.26*theta+.11*open))
    if(coarse){u.uDepth.value=this.ctx.u.uNoise.value;return}
    const renderer=this.ctx.renderer
    const prior=renderer.getRenderTarget()
    this.cast.overrideMaterial=this.depth
    renderer.setRenderTarget(this.shadow)
    renderer.clear()
    renderer.render(this.cast,this.light)
    this.cast.overrideMaterial=null
    renderer.setRenderTarget(prior)
    u.uDepth.value=this.shadow.depthTexture!
  }
  dispose(){
    this.uniforms.uEtch.value.dispose()
    this.shadow.dispose()
    this.depth.dispose()
    for(const m of this.materials)m.dispose()
  }
}
