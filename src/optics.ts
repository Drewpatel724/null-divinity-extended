import * as T from 'three'
import {quadVS,Shared} from './sky'
import composite from './shaders/composite.frag'
import meter from './shaders/iris.frag'
import fracture from './shaders/fracture.frag'
const downsample=`varying vec2 vUV;
uniform sampler2D image;
uniform vec2 delta;
uniform float threshold;
void main(){
  vec3 v=texture2D(image,vUV).rgb*4.;
  v+=texture2D(image,vUV+delta).rgb+texture2D(image,vUV-delta).rgb;
  v+=texture2D(image,vUV+delta*vec2(1.,-1.)).rgb+texture2D(image,vUV+delta*vec2(-1.,1.)).rgb;
  v*=.125;
  float k=max(v.r,max(v.g,v.b));
  v*=mix(1.,smoothstep(.19,.87,k),threshold);
  gl_FragColor=vec4(min(v,vec3(4.8)),1.);
}`

export class Optics{
  camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
  quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial())
  samples=0
  frame:T.WebGLRenderTarget
  halo:T.WebGLRenderTarget[]=[]
  params={uWarp:{value:0},uFade:{value:0},uAspect:{value:1},uVelocity:{value:0},uKick:{value:0},uPixel:{value:new T.Vector2()}}
  blur=new T.ShaderMaterial({
    uniforms:{image:{value:null},delta:{value:new T.Vector2()},threshold:{value:0}},
    vertexShader:quadVS,fragmentShader:downsample,depthWrite:false,depthTest:false
  })
  readonly sensor=[0,1].map(()=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false}))
  private lastReading=-20
  private index=0
  private meter=new T.ShaderMaterial({
    uniforms:{image:{value:null},prior:{value:null},delta:{value:-1}},
    vertexShader:quadVS,fragmentShader:meter,depthWrite:false,depthTest:false
  })
  resetSensor(){this.lastReading=-20}
  final:T.ShaderMaterial
  earlier:T.WebGLRenderTarget
  seam:T.ShaderMaterial
  constructor(public renderer:T.WebGLRenderer,shared:Shared){
    const type=renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType
    const gl=renderer.getContext() as WebGL2RenderingContext
    const supported=gl.getInternalformatParameter(gl.RENDERBUFFER,type===T.HalfFloatType?gl.RGBA16F:gl.RGBA8,gl.SAMPLES) as Int32Array|null
    this.samples=Array.from(supported||[]).find(n=>n===4||n===2)??0
    this.frame=new T.WebGLRenderTarget(1,1,{type,depthBuffer:true,resolveDepthBuffer:false})
    this.earlier=new T.WebGLRenderTarget(1,1,{type,depthBuffer:true})
    this.seam=new T.ShaderMaterial({
      vertexShader:quadVS,fragmentShader:fracture,transparent:true,depthTest:false,depthWrite:false,
      uniforms:{...this.params,...shared,uEarlier:{value:this.earlier.texture}}
    })
    const uniforms:Record<string,T.IUniform>={...this.params,...shared,uRaw:{value:this.frame.texture},uSensor:{value:this.frame.texture},uIris:{value:0}}
    for(let i=1;i<=5;i++){
      const target=new T.WebGLRenderTarget(1,1,{type,depthBuffer:false})
      this.halo.push(target)
      uniforms['uHalo'+i]={value:target.texture}
    }
    this.final=new T.ShaderMaterial({uniforms,vertexShader:quadVS,fragmentShader:composite,depthTest:false,depthWrite:false})
    this.quad.frustumCulled=false
    renderer.autoClear=false
  }
  resize(w:number,h:number,msaa=false,screen=true){
    if(screen)this.renderer.setSize(w,h,false)
    const n=msaa?this.samples:0
    if(n!==this.frame.samples){this.frame.dispose();this.frame.samples=n}
    this.frame.setSize(w,h)
    this.params.uAspect.value=w/h
    this.params.uPixel.value.set(1/w,1/h)
    for(const t of this.halo){w=Math.max(1,w>>1);h=Math.max(1,h>>1);t.setSize(w,h)}
  }
  before(){
    this.earlier.setSize(Math.max(1,Math.round(this.frame.width*.81)),Math.max(1,Math.round(this.frame.height*.81)))
    this.renderer.setRenderTarget(this.earlier)
    this.renderer.clear()
  }
  fracture(){
    this.quad.material=this.seam
    this.renderer.render(this.quad,this.camera)
  }
  begin(){
    this.renderer.setRenderTarget(this.frame)
    this.renderer.clear()
  }
  // Three r180 resolves an MSAA colour buffer after each render() call.
  // Nothing samples this texture between the world, the old-age seam
  // and the hands. Bind the multisample FBO first, then defer only the
  // intermediate resolves. Leave target configuration intact even after
  // an exception. A single resolve also avoids invalidating the colour
  // buffer underneath the hands on browsers which discard on resolve.
  private multisampling=0
  deferResolve(){
    this.multisampling=this.frame.samples
    this.frame.samples=0
  }
  resumeResolve(){
    this.frame.samples=this.multisampling
  }
  finish(output:T.WebGLRenderTarget|null=null,adapt=false){
    const f=this.final.uniforms
    f.uIris.value=0
    f.uSensor.value=this.frame.texture
    if(adapt&&this.frame.texture.type===T.HalfFloatType){
      const u=this.meter.uniforms,t=f.uNow.value,dt=t-this.lastReading
      u.delta.value=dt<0||dt>.5?-1:dt
      u.image.value=this.frame.texture
      u.prior.value=this.sensor[this.index].texture
      this.index=1-this.index
      this.renderer.setRenderTarget(this.sensor[this.index])
      this.quad.material=this.meter
      this.renderer.render(this.quad,this.camera)
      f.uSensor.value=this.sensor[this.index].texture
      f.uIris.value=1
      this.lastReading=t
    }else this.resetSensor()
    this.quad.material=this.blur
    const uniforms=this.blur.uniforms
    let source=this.frame
    const quick=this.final.uniforms.uCoarse.value>.5
    // The low path integrates at half, one eighth and one thirty-second.
    // Use a slightly wider footprint where two levels are combined.
    for(let i=0;i<this.halo.length;i+=quick?2:1){
      const target=this.halo[i]
      uniforms.image.value=source.texture
      const stride=quick&&i?1.54:1
      uniforms.delta.value.set(stride/source.width,stride/source.height)
      uniforms.threshold.value=source===this.frame?1:0
      this.renderer.setRenderTarget(target)
      this.renderer.render(this.quad,this.camera)
      source=target
    }
    this.renderer.setRenderTarget(output)
    this.quad.material=this.final
    this.renderer.render(this.quad,this.camera)
  }
}
