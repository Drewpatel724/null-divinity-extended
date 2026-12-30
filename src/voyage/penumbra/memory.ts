import * as T from 'three'

// One exposure on the pilot's clock. Keep the time of each real draw so a
// missed frame changes the interpolation interval, never the length of a trip.
const seconds=3,hz=25,frames=seconds*hz+1

// Four samples per axis span the source pixels covered by one atlas texel.
// The input is resolved linear light, including the hands but before bloom,
// output conversion or the visor. Pack 0…64 into filterable RGBA8. The square
// root keeps dark suit detail while the shoulder preserves hot highlights.
const record=`
  varying vec2 imageUV;
  uniform sampler2D image;
  uniform vec2 strideUV,fit;
  void main(){
    vec2 uv=(imageUV-.5)*fit+.5;
    if(any(greaterThan(abs(uv-.5),vec2(.5)))){
      gl_FragColor=vec4(0.,0.,0.,1.);
      return;
    }
    vec3 light=vec3(0.);
    for(int j=0;j<4;j++)for(int i=0;i<4;i++){
      vec2 at=uv+(vec2(float(i),float(j))-1.5)*strideUV;
      light+=clamp(texture2D(image,at).rgb,0.,64.);
    }
    vec3 x=sqrt(light*(1./16.));
    gl_FragColor=vec4(1.125*x/(1.+x),1.);
  }`

// UV runs from the bottom left to the top right of the original camera.
// Each beam has an independent time, even on the same curved surface.
export const orbitMemoryGLSL=`
  uniform sampler2D uMemory;
  uniform vec4 uMemoryA,uMemoryB,uMemoryMix;
  uniform vec2 uMemoryScale;
  uniform float uMemoryAspect;
  float orbitValid(float beam){
    return beam<.5?uMemoryMix.z:uMemoryMix.w;
  }
  vec3 orbitLight(vec2 coord){
    vec3 p=texture2D(uMemory,coord).rgb;
    vec3 x=p/(1.125-p);
    return x*x;
  }
  vec3 orbitMemory(vec2 uv,float beam){
    if(orbitValid(beam)<.5)return vec3(0.);
    vec4 pair=beam<.5?uMemoryA:uMemoryB;
    vec2 d=clamp(uv,0.,1.)*uMemoryScale;
    float t=beam<.5?uMemoryMix.x:uMemoryMix.y;
    return mix(orbitLight(pair.xy+d),orbitLight(pair.zw+d),t);
  }
`

function recorder(){
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
  const material=new T.ShaderMaterial({
    uniforms:{image:{value:null},strideUV:{value:new T.Vector2()},fit:{value:new T.Vector2()}},
    vertexShader:`varying vec2 imageUV;
      void main(){imageUV=position.xy*.5+.5;gl_Position=vec4(position,1.);}`,
    fragmentShader:record,depthTest:false,depthWrite:false,toneMapped:false,blending:T.NoBlending
  })
  const mesh=new T.Mesh(geo,material)
  mesh.frustumCulled=false
  const atlas=new T.WebGLRenderTarget(1,1,{type:T.UnsignedByteType,depthBuffer:false,
    minFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:false})
  atlas.texture.name='Penumbra · three seconds'
  atlas.scissorTest=true
  return {atlas,mesh,camera:new T.OrthographicCamera(-1,1,1,-1,0,1)}
}

export class OrbitMemory{
  readonly uniforms={
    uMemory:{value:null as T.Texture|null},
    uMemoryA:{value:new T.Vector4()},uMemoryB:{value:new T.Vector4()},
    uMemoryScale:{value:new T.Vector2()},uMemoryMix:{value:new T.Vector4(0,0,0,0)},
    uMemoryAspect:{value:1}
  }
  private pass?:ReturnType<typeof recorder>
  private readonly times=new Float64Array(frames)
  private count=0
  private slot=-1
  private columns=8
  private width=0
  private height=0
  private disposed=false
  constructor(private readonly renderer:T.WebGLRenderer){}

  private prepare(w:number,h:number,coarse:boolean){
    const limit=this.renderer.capabilities.maxTextureSize
    // Pack 76 tiles into 8×10, transposed for portrait displays. Select a
    // fixed budget for this exposure, unaffected by later adaptive resizing.
    const area=coarse?192*108:w*h>=1280*720?320*180:256*144
    this.columns=w>=h?8:10
    const rows=Math.ceil(frames/this.columns)
    const s=Math.min(1,Math.sqrt(area/(w*h)),limit/(w*this.columns),limit/(h*rows))
    this.width=Math.floor(w*s)
    this.height=Math.floor(h*s)
    if(!(this.width>=2&&this.height>=2))return false
    const {atlas}=this.pass??=recorder()
    atlas.setSize(this.width*this.columns,this.height*rows)
    this.uniforms.uMemoryAspect.value=w/h
    // Keep both ends of each axis at texel centres. Bilinear filtering can
    // never enter an adjacent time, including on a UV exactly at the rim.
    this.uniforms.uMemoryScale.value.set((this.width-1)/atlas.width,(this.height-1)/atlas.height)
    return true
  }

  // Call once after the hands pass, for the left eye only in XR. A duplicate
  // callback at the same time (including an eye pair) cannot advance the film.
  capture(source:T.WebGLRenderTarget,elapsed:number,coarse=false){
    if(this.disposed||this.slot>=frames-1||!Number.isFinite(elapsed)||elapsed<0)return false
    // A long frame or lost context may skip the end of the exposure. Keep
    // the last in-window image. Never record a later orbit on a resumed draw.
    if(elapsed>seconds+1e-7){
      this.slot=frames-1
      return false
    }
    const slot=elapsed>=seconds-.01?frames-1:Math.floor(elapsed*hz+1e-7)
    if(slot<=this.slot||source.width<1||source.height<1)return false
    const r=this.renderer
    try{
      if(!this.count&&!this.prepare(source.width,source.height,coarse)){
        this.slot=frames-1
        return false
      }
      const {atlas,mesh,camera}=this.pass!
      if(source.texture===atlas.texture)return false
      const x=this.count%this.columns*this.width,y=Math.floor(this.count/this.columns)*this.height
      atlas.viewport.set(x,y,this.width,this.height)
      atlas.scissor.copy(atlas.viewport)
      const u=mesh.material.uniforms
      const aspect=this.uniforms.uMemoryAspect.value*source.height/source.width
      // If the screen rotates mid-exposure, preserve both hands with a matte.
      const fit=u.fit.value.set(Math.max(1,aspect),Math.max(1,1/aspect))
      u.strideUV.value.set(Math.max(0,fit.x/this.width-1/source.width)/3,
        Math.max(0,fit.y/this.height-1/source.height)/3)
      const previous=r.getRenderTarget(),face=r.getActiveCubeFace(),level=r.getActiveMipmapLevel()
      const clear=r.autoClear,xr=r.xr.enabled
      u.image.value=source.texture
      try{
        r.autoClear=false
        r.xr.enabled=false
        r.setRenderTarget(atlas)
        r.render(mesh,camera)
      }finally{
        u.image.value=null
        r.xr.enabled=xr
        r.autoClear=clear
        r.setRenderTarget(previous,face,level)
      }
      this.times[this.count++]=Math.min(seconds,elapsed)
      this.slot=slot
      this.uniforms.uMemory.value=atlas.texture
      return true
    }catch{
      // An optional image must not interrupt a rescue or the headset session.
      this.release()
      this.slot=frames-1
      return false
    }
  }

  private position(out:T.Vector4,time:number){
    if(!this.count||!(time>=0&&time<=seconds))return -1
    let lo=0,hi=this.count-1
    const times=this.times
    if(time<=times[lo])hi=lo
    else if(time>=times[hi])lo=hi
    else while(hi-lo>1){
      const mid=(lo+hi)>>1
      if(times[mid]<=time)lo=mid
      else hi=mid
    }
    const atlas=this.pass!.atlas
    out.set((lo%this.columns*this.width+.5)/atlas.width,(Math.floor(lo/this.columns)*this.height+.5)/atlas.height,
      (hi%this.columns*this.width+.5)/atlas.width,(Math.floor(hi/this.columns)*this.height+.5)/atlas.height)
    return lo===hi?0:(time-times[lo])/(times[hi]-times[lo])
  }

  // Sampling never touches the renderer. Playback may stop, reverse or jump.
  sample(first:number,second=NaN){
    const u=this.uniforms
    const a=this.position(u.uMemoryA.value,first),b=this.position(u.uMemoryB.value,second)
    u.uMemoryMix.value.set(Math.max(a,0),Math.max(b,0),Number(a>=0),Number(b>=0))
  }
  reset(){
    this.count=0;this.slot=-1
    this.uniforms.uMemory.value=null
    this.uniforms.uMemoryMix.value.set(0,0,0,0)
  }
  private release(){
    this.reset()
    if(!this.pass)return
    const {atlas,mesh}=this.pass
    this.pass=undefined
    atlas.dispose()
    mesh.geometry.dispose()
    mesh.material.dispose()
  }
  dispose(){
    this.disposed=true
    this.release()
  }
}
