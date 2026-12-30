import * as T from 'three'
import type {FrameContext} from '../types'
import {apertureCrop,virtualEye} from './projection'
import {AMBER,BLUE} from './sim'
import {BRANCH,SPINE,type Portal} from './fold'
import glsl from './light.glsl'
import vertexShader from './gate.vert'
import fragment from './gate.frag'

const mirror=new T.PerspectiveCamera()
const mVP=new T.Matrix4()
const visible=new T.Frustum()
const viewport=new T.Vector2()

// The secondary aperture owns a smaller image. Both views draw the same
// destination meshes and seed as arrival. The aperture inside that view
// terminates in a procedural logarithmic fold instead of a render cycle.
export class Aperture{
  target:T.WebGLRenderTarget
  face
  bounds
  private crop=new T.Vector4()
  private extent=new T.Vector2()
  constructor(private ctx:FrameContext,shared:Record<string,T.IUniform>,readonly gate:Portal){
    const {renderer,u}=ctx
    const type=renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType
    this.target=new T.WebGLRenderTarget(1,1,{type,generateMipmaps:false})
    const material=new T.ShaderMaterial({vertexShader,fragmentShader:glsl+fragment,side:T.DoubleSide,
      uniforms:{...shared,uThread:{value:gate===SPINE?AMBER:BLUE},uUnseal:{value:1},
        uCrop:{value:this.crop},uExtent:{value:this.extent},uNested:{value:1},uWindow:{value:u.uNoise.value as T.Texture}}})
    this.face=new T.Mesh(new T.CircleGeometry(1,136),material)
    this.face.name=gate===SPINE?'Gold / live aperture':'Blue / live aperture'
    this.face.scale.setScalar(gate.radius+.18)
    this.face.position.copy(gate.position)
    this.face.quaternion.copy(gate.rotation)
    this.face.renderOrder=-3
    this.bounds=new T.Sphere(gate.position,gate.radius+1)
  }
  close(){
    const u=this.face.material.uniforms
    u.uWindow.value=this.ctx.u.uNoise.value
    u.uNested.value=1
  }
  presentation(amount:number){
    const u=this.face.material.uniforms
    u.uNested.value=this.target.width>1?0:1
    u.uUnseal.value=amount
    u.uWindow.value=this.target.texture
  }
  draw(camera:T.PerspectiveCamera,coarse:boolean,tracked:boolean,draw:(eye:T.PerspectiveCamera)=>void){
    const {renderer}=this.ctx
    visible.setFromProjectionMatrix(mVP.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    if(!visible.intersectsSphere(this.bounds))return
    if(!apertureCrop(camera,this.gate,this.crop))return
    virtualEye(camera,this.gate,mirror,this.crop,tracked)
    renderer.getDrawingBufferSize(viewport)
    // Allocate once per quality or output size change. A far portal
    // occupies just its screen pixels in that allocation, with no full
    // frame downsampling of the city or watch seen through the cut.
    const budget=(coarse?88704:331776)*(this.gate===BRANCH?.31:1)
    const scale=Math.min(1,Math.sqrt(budget/(viewport.x*viewport.y)))
    const w=Math.max(16,Math.round(viewport.x*scale)),h=Math.max(16,Math.round(viewport.y*scale))
    const x=Math.min(w,Math.max(16,Math.ceil(viewport.x/this.crop.z)))
    const y=Math.min(h,Math.max(16,Math.ceil(viewport.y/this.crop.w)))
    this.target.setSize(w,h)
    this.target.viewport.set(0,0,x,y)
    this.target.scissor.set(0,0,x,y)
    this.target.scissorTest=true
    this.extent.set(x/w,y/h)
    const prior=renderer.getRenderTarget()
    try{
      renderer.setRenderTarget(this.target)
      renderer.clear()
      draw(mirror)
    }finally{renderer.setRenderTarget(prior)}
  }
}
