import * as T from 'three'
import type {Shared} from './sky'
import {quadVS} from './sky'
import temporal from './shaders/temporal.frag'
import indirect from './shaders/indirect.glsl'
import shutter from './shaders/shutter.frag'
import motion from './shaders/motion.glsl'

import {sampleOffset,validFrame,clipTransfer,blurExposure} from './reproject'

// The world and its depth are captured together, before instruments and
// hands clear depth. History never contains the hands or their reflections.
// Stereo eyes, reduced fill modes, and 8-bit-only browsers bypass the pass.
export class Temporal{
  readonly current=new T.WebGLRenderTarget(1,1,{
    type:T.HalfFloatType,depthBuffer:true,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)
  })
  private readonly history=[0,1].map(()=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false}))
  private readonly last=new T.Matrix4()
  private readonly rotation=new T.Quaternion()
  private readonly position=new T.Vector3()
  private readonly ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
  private readonly resolve
  private readonly expose
  private readonly plane
  private readonly oldProjection=new T.Matrix4()
  private readonly params
  private readonly defaultTexture
  private frameTime=-100
  private source=0
  private samples=0
  private available=false
  active=false
  reuse=false

  constructor(private renderer:T.WebGLRenderer,private u:Shared){
    this.defaultTexture=u.uNoise.value
    this.available=renderer.extensions.has('EXT_color_buffer_float')
    this.params={
      uFocal:u.uFocal,uCenter:u.uCenter,uDeep:u.uDeep,
      source:{value:this.current.texture},previous:{value:this.history[0].texture},
      depth:{value:this.current.depthTexture},clipToHistory:{value:new T.Matrix4()},
      clipRange:{value:new T.Vector2()},pixel:{value:new T.Vector2(1,1)},
      reuse:{value:0},aperture:{value:0},travel:{value:new T.Vector2()}
    }
    const material=(fragment:string)=>new T.ShaderMaterial({
      uniforms:this.params,vertexShader:quadVS,fragmentShader:motion+'\n'+fragment,depthTest:false,depthWrite:false
    })
    this.resolve=material(indirect+'\n'+temporal)
    this.expose=material(shutter)
    this.plane=new T.Mesh(new T.PlaneGeometry(2,2),this.resolve)
    this.plane.frustumCulled=false
  }
  invalidate(){this.samples=0;this.frameTime=-100;this.reuse=false}
  suspend(){
    this.u.uScreen.value=this.u.uRange.value=this.defaultTexture
    this.u.uTrace.value=0
    this.active=false
    this.invalidate()
  }
  dispose(){
    this.suspend()
    for(const target of [this.current,...this.history]){
      target.dispose();target.setSize(1,1)
    }
    this.resolve.dispose();this.expose.dispose();this.plane.geometry.dispose()
  }
  prepare(camera:T.PerspectiveCamera,w:number,h:number,enabled:boolean,now:number,motion:number,cut:boolean,msaa=0){
    if(!enabled||!this.available){
      if(this.active)this.dispose()
      return
    }
    this.active=true
    // Cinematic retains multisampling on the first frame, on disoccluded
    // edges and during cuts. Auto avoids a second multisample allocation.
    if(this.current.samples!==msaa){
      this.invalidate()
      this.current.dispose()
      this.current.samples=msaa
    }
    if(this.current.width!==w||this.current.height!==h){
      this.invalidate()
      for(const target of [this.current,...this.history])target.setSize(w,h)
    }
    const dt=now-this.frameTime
    this.reuse=this.samples>0&&!cut&&validFrame(dt,Math.abs(this.rotation.dot(camera.quaternion)),this.position.distanceTo(camera.position))
    if(!this.reuse)this.samples=0
    const p=this.params
    this.oldProjection.copy(camera.projectionMatrix)
    const e=camera.projectionMatrix.elements
    const [x,y]=sampleOffset(this.samples)
    const dx=this.reuse?x*1.66/w:0,dy=this.reuse?y*1.66/h:0
    p.travel.value.set((dx-this.jitter.x)*.5,(dy-this.jitter.y)*.5)
    this.jitter.set(dx,dy)
    e[8]+=dx;e[9]+=dy
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    p.pixel.value.set(1/w,1/h)
    p.clipRange.value.set(camera.near,camera.far)
    p.reuse.value=this.reuse?Math.min(.86,this.samples/(this.samples+1)):0
    p.aperture.value=this.reuse?blurExposure(dt,motion):0
    clipTransfer(camera,this.last,p.clipToHistory.value)
    this.last.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    this.position.copy(camera.position)
    this.rotation.copy(camera.quaternion)
    this.frameTime=now
    this.samples++
    this.u.uCenter.value.set(e[8]/e[0],e[9]/e[5])
    this.u.uTrace.value=0
  }
  private jitter=new T.Vector2()
  begin(){
    this.renderer.setRenderTarget(this.current)
    this.renderer.clear()
  }
  finish(camera:T.PerspectiveCamera,target:T.WebGLRenderTarget){
    const p=this.params,old=this.history[this.source]
    this.source=1-this.source
    const next=this.history[this.source]
    p.source.value=this.current.texture
    p.previous.value=old.texture
    this.renderer.setRenderTarget(next)
    this.plane.material=this.resolve
    this.renderer.render(this.plane,this.ortho)
    this.renderer.setRenderTarget(target)
    this.renderer.clear()
    const samples=target.samples
    target.samples=0
    try{
      p.source.value=next.texture
      this.plane.material=this.expose
      this.renderer.render(this.plane,this.ortho)
    }finally{target.samples=samples}
    this.u.uScreen.value=next.texture
    this.u.uRange.value=this.current.depthTexture!
    this.u.uTrace.value=1
    this.u.uClip.value.copy(p.clipRange.value)
    this.u.uTexel.value.copy(p.pixel.value)
    camera.projectionMatrix.copy(this.oldProjection)
    camera.projectionMatrixInverse.copy(this.oldProjection).invert()
    this.u.uCenter.value.set(0,0)
  }
}
