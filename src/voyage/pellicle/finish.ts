import * as T from 'three'
import {shapes} from '../../forge'
import {V,smooth} from '../../math'
import type {Game} from '../../game'
import type {FrameContext} from '../types'
import {sun,source} from './frame'
import type {Pellicle} from './sim'
import common from './common.frag'
import forged from './metal.frag'

export const surfaceVertex=`
varying vec3 vWorld,vNormal;
varying vec2 vUv;
void main(){
  vUv=uv;
  vNormal=mat3(modelMatrix)*normal;
  vec4 w=modelMatrix*vec4(position,1.);
  vWorld=w.xyz;
  gl_Position=projectionMatrix*viewMatrix*w;
}`

export class Finish {
  uniforms
  metal:T.ShaderMaterial
  constructor(ctx:FrameContext){
    const {u,steel}=ctx
    this.uniforms={...u,sun:{value:sun},uAtlas:steel.uniforms.uAtlas,uAlloy:steel.uniforms.uAlloy,
      entry:{value:0},gaze:{value:0},awake:{value:0},phase:{value:0},progress:{value:0},power:{value:0},
      glow:{value:0},tremor:{value:0},signalFront:{value:new T.Vector4()},reply:{value:new T.Vector4()},
      feed:{value:new T.Vector4()},knot:{value:V()}
    }
    this.metal=this.material(forged,steel.vertexShader)
  }
  material(fragment:string,vertexShader=surfaceVertex,settings:T.ShaderMaterialParameters={}){
    return new T.ShaderMaterial({uniforms:this.uniforms,fragmentShader:common+'\n'+fragment,vertexShader,...settings})
  }
  update(g:Game,m:Pellicle){
    const s=this.uniforms,t=g.world
    s.awake.value=m.awake
    s.phase.value=m.phase
    s.progress.value=m.progress??0
    s.gaze.value=m.phase===7?1:g.age===2?m.awake:0
    s.power.value=m.tuned?1:m.strained?-1:0
    s.entry.value=1-smooth(1440,1720,g.pos.length())
    const strike=Math.max(0,Math.sin(1.72*t+.67*Math.sin(3.17*t)))
    s.tremor.value=Math.pow(strike,39)*(.76+.24*Math.cos(t*26))
    s.glow.value=m.phase>=3?smooth(0,1,t-m.caughtAt):0
    const o=m.callFrom
    s.signalFront.value.set(o.x,o.y,o.z,m.pulse)
    s.reply.value.set(source.x,source.y,source.z,m.echo)
    if(m.phase===3){
      const dt=Math.max(0,t-m.caughtAt)
      s.signalFront.value.w+=121*dt
      s.reply.value.w+=121*dt
    }
    const f=m.flare
    s.feed.value.set(f.x,f.y,f.z,(1-smooth(.16,3.76,t-m.flareAt))*(t>=m.flareAt?1:0))
    s.knot.value.copy(m.knot)
  }
  dispose(root:T.Group){
    const borrowed=new Set<T.BufferGeometry>(Object.values(shapes))
    const materials=new Set<T.Material>()
    const own=new Set<T.BufferGeometry>()
    root.traverse(obj=>{
      if(obj instanceof T.Mesh||obj instanceof T.Points||obj instanceof T.Line){
        if(Array.isArray(obj.material))obj.material.forEach(m=>materials.add(m))
        else materials.add(obj.material)
        if(!borrowed.has(obj.geometry))own.add(obj.geometry)
      }
      if(obj instanceof T.InstancedMesh)obj.dispose()
    })
    own.forEach(x=>x.dispose())
    materials.forEach(x=>x.dispose())
  }
}
