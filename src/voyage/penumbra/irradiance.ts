import * as T from 'three'
import {quadVS,type Shared} from '../../sky'
import kerr from './kerr.frag'

// Ray trace one octahedral map from this frame's observer. The entire
// sphere changes simultaneously, including the retarded response of
// the gas, city, counter-rotating image and second disk crossings.
// No scene readback, recursive scene draw, or storage in save data.
export class Irradiance{
  private readonly plane
  private readonly eye=new T.OrthographicCamera()
  private readonly atlas=new T.WebGLRenderTarget(1,1,{
    type:T.HalfFloatType,depthBuffer:false,generateMipmaps:true,
    minFilter:T.LinearMipMapLinearFilter,magFilter:T.LinearFilter,
  })
  private readonly fallback
  private readonly available:boolean
  constructor(private renderer:T.WebGLRenderer,private u:Shared,uniforms:Record<string,T.IUniform>){
    this.fallback=u.uNoise.value
    this.available=renderer.extensions.has('EXT_color_buffer_float')
    const material=new T.ShaderMaterial({defines:{OCTAHEDRON:1},uniforms,
      vertexShader:quadVS,fragmentShader:kerr,depthWrite:false,depthTest:false,blending:T.NoBlending})
    this.plane=new T.Mesh(new T.PlaneGeometry(2,2),material)
    this.plane.frustumCulled=false
    this.atlas.texture.name='Penumbra · local sky'
  }
  capture(){
    const {renderer:r,u}=this
    u.uOrbitalLevels.value=0
    if(!this.available||u.uCoarse.value>.5||r.xr.isPresenting)return
    const size=u.uDeep.value>.5?256:128
    this.atlas.setSize(size,size)
    const previous=r.getRenderTarget()
    try{
      r.setRenderTarget(this.atlas)
      r.render(this.plane,this.eye)
    }finally{
      r.setRenderTarget(previous)
    }
    u.uOrbitalLight.value=this.atlas.texture
    u.uOrbitalLevels.value=Math.log2(size)
  }
  dispose(){
    this.u.uOrbitalLevels.value=0
    this.u.uOrbitalLight.value=this.fallback
    this.atlas.dispose()
    this.plane.geometry.dispose()
    this.plane.material.dispose()
  }
}
