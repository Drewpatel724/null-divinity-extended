import * as T from 'three'
import { shapes } from '../../forge'
import { smooth } from '../../math'
import type { FrameContext } from '../types'
import type { Game } from '../../game'
import { frame,sun } from './frame'
import type { Pelagos } from './sim'
import fragmentShader from './hull.frag'

// A two-channel stencil plate. The red channel is midnight paint and the
// green channel is the orange fireproof finish used on the mooring gear.
function markings(){
  const c=document.createElement('canvas')
  c.width=2048;c.height=1024
  const ctx=c.getContext('2d',{alpha:false})!
  ctx.fillStyle='#000'
  ctx.fillRect(0,0,c.width,c.height)
  const labels=['01','02','03','04','05','06','07','08','PELAGOS','DAWN','TUG  04','LIFT','SOLAR','LOCK','11','12']
  for(const [i,text] of labels.entries()){
    ctx.save()
    ctx.translate(i%4*512,Math.floor(i/4)*256)
    ctx.fillStyle='#f00'
    ctx.font='bold '+(text.length<=2?186:91)+'px Ox, sans-serif'
    ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.fillText(text,256,136,389)
    ctx.fillRect(21,21,194,8)
    ctx.fillRect(294,222,194,8)
    ctx.fillStyle='#0f0'
    ctx.fillRect(21,21,13,145)
    ctx.fillRect(474,85,13,145)
    ctx.fillRect(226,21,263,8)
    ctx.fillRect(21,222,262,8)
    for(let j=0;j<5;j++)ctx.fillRect(41,43+j*24,11,12)
    ctx.restore()
  }
  const map=new T.CanvasTexture(c)
  map.anisotropy=4
  return map
}

// All materials in the level share one rotating reference frame. Nothing
// mutates the campaign's uniforms, steel, or shared instancing geometry.
export class Finish {
  surfaces:T.Texture[]=[]
  uniforms
  steel:T.ShaderMaterial
  private wheel=new T.Matrix4()
  private turn=new T.Matrix4()
  constructor(ctx:FrameContext){
    const {u,steel}=ctx
    this.surfaces.push(markings())
    this.uniforms={...u,
      sun:{value:sun},toWheel:{value:new T.Matrix3()},drive:{value:0},birth:{value:0},
      landed:{value:0},seated:{value:0},uMarks:{value:this.surfaces[0]},
      carriage:{value:new T.Vector4()},
      uAtlas:steel.uniforms.uAtlas,uAlloy:steel.uniforms.uAlloy
    }
    this.steel=new T.ShaderMaterial({
      uniforms:this.uniforms,vertexShader:steel.vertexShader,fragmentShader
    })
  }
  update(g:Game,m:Pelagos){
    const s=this.uniforms
    this.wheel.makeRotationFromQuaternion(frame).multiply(this.turn.makeRotationZ(m.angle))
    s.toWheel.value.setFromMatrix4(this.wheel).transpose()
    s.drive.value=m.spin
    s.birth.value=smooth(.12,1.93,g.now-m.dawnAt)
    s.landed.value=m.phase>=3?1:0
    s.seated.value=m.ready||m.phase>=3?1:0
    const p=m.attachment
    s.carriage.value.set(p.x,p.y,p.z,m.coupled?.87+.13*Math.cos(g.now*15.7):0)
  }
  dispose(root:T.Group){
    const shapesInUse=new Set<T.BufferGeometry>(Object.values(shapes))
    const materials=new Set<T.Material>()
    const geometry=new Set<T.BufferGeometry>()
    root.traverse(obj=>{
      if(obj instanceof T.Mesh||obj instanceof T.Points||obj instanceof T.Line){
        geometry.add(obj.geometry)
        if(Array.isArray(obj.material))obj.material.forEach(m=>materials.add(m))
        else materials.add(obj.material)
      }
      if(obj instanceof T.InstancedMesh)obj.dispose()
    })
    geometry.forEach(x=>{if(!shapesInUse.has(x))x.dispose()})
    materials.forEach(x=>x.dispose())
    this.surfaces.forEach(x=>x.dispose())
  }
}
