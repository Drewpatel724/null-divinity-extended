import * as T from 'three'
import type {Occlusion} from './culling'

// Keep the receiver shader valid when no shadow target has been created.
// A zero radius bypasses every depth lookup.
export function penumbraUniforms(fallback:T.Texture){
  return {
    uContactDepth:{value:fallback},
    uContactMatrix:{value:new T.Matrix4()},
    uContactPlane:{value:new T.Matrix4()},
    uContactInfo:{value:new T.Vector4(0,0,0,0)}
  }
}
type Bindings=ReturnType<typeof penumbraUniforms>&{
  uEye:{value:T.Vector3},uSun:{value:T.Vector3},uNoise:{value:T.Texture}
}
type Chunk=Occlusion['chunks'][number]

const field=.045,resolution=1536,pitch=2*field/resolution

// Crop a tiny window of a much larger projection from the actual sun.
// Moving the player slides that window by whole texels. Even in a long
// tracking shot the directions of the individual light rays never change.
export class SunProjection{
  camera=new T.PerspectiveCamera()
  matrix=new T.Matrix4()
  plane=new T.Matrix4()
  info=new T.Vector4(0,0,0,0)
  private bias=new T.Matrix4().set(.5,0,0,.5, 0,.5,0,.5, 0,0,.5,.5, 0,0,0,1)
  private basis=new T.Matrix4()
  private x=new T.Vector3()
  private y=new T.Vector3()
  private z=new T.Vector3()
  align(eye:T.Vector3,sun:T.Vector3){
    const {camera,x,y,z}=this
    z.copy(sun).normalize()
    const distance=sun.dot(z)-eye.dot(z)
    // Core flight bounds keep the sun at least 590 metres away.
    this.info.w=0
    if(distance<320)return
    if(Math.abs(z.y)>.98)y.set(0,0,1)
    else y.set(0,1,0)
    x.crossVectors(y,z).normalize()
    y.crossVectors(z,x)
    const step=distance*pitch
    const dx=Math.round(eye.dot(x)/step)*pitch,dy=Math.round(eye.dot(y)/step)*pitch
    const near=camera.near=distance-310,far=camera.far=distance+122
    camera.position.copy(sun)
    camera.quaternion.setFromRotationMatrix(this.basis.makeBasis(x,y,z))
    camera.updateMatrixWorld()
    camera.projectionMatrix.makePerspective(
      (dx-field)*near,(dx+field)*near,(dy+field)*near,(dy-field)*near,near,far)
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    this.matrix.multiplyMatrices(this.bias,camera.projectionMatrix).multiply(camera.matrixWorldInverse)
    this.plane.copy(this.matrix).invert().transpose()
    // Every point within radius projects inside the crop, even at its
    // most oblique edge and with room for the complete filter footprint.
    const offset=Math.max(Math.abs(dx),Math.abs(dy))+field
    const radius=(field-3*pitch)*distance/Math.sqrt(1+offset*offset)
    this.info.set(pitch,1/near-1/far,distance/sun.distanceTo(eye),Math.min(109,radius))
  }
}

// Batch selected casters by their original geometry. All buildings cast
// their panels together in one draw, even if they are separate assemblies
// on screen. Only the instance matrices belong to this pass.
class Casters{
  readonly scene=new T.Scene()
  private depth=new T.ShaderMaterial({
    colorWrite:false,toneMapped:false,
    vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader:'void main(){gl_FragColor=vec4(0.);}'
  })
  private groups=new Map<T.BufferGeometry,T.InstancedMesh>()
  private sources=new Map<T.InstancedMesh,Chunk>()
  private frustum=new T.Frustum()
  private combined=new T.Matrix4()
  private toLight=new T.Matrix4()
  private centre=new T.Vector3()
  private instance=new T.Matrix4()

  private batch(shape:T.BufferGeometry,current?:T.InstancedMesh){
    const capacity=current?current.instanceMatrix.count*2:128
    const next=new T.InstancedMesh(shape,this.depth,capacity)
    next.instanceMatrix.setUsage(T.DynamicDrawUsage)
    next.frustumCulled=false
    next.count=current?.count??0
    if(current){
      next.instanceMatrix.array.set(current.instanceMatrix.array)
      this.scene.remove(current)
      current.dispose()
    }
    this.groups.set(shape,next)
    this.scene.add(next)
    return next
  }
  private collect(mesh:T.InstancedMesh,view:T.Matrix4){
    const chunk=this.sources.get(mesh)
    // The main camera has already culled its own instance stream. Read
    // original matrices for these chunks so an off-camera tower can still
    // throw a shadow as the player turns. Dynamic actors use their live pose.
    const transforms=chunk?.mat??mesh.instanceMatrix.array
    const colors=chunk?.color??mesh.instanceColor?.array
    const count=chunk?.count??mesh.count
    const bounds=chunk?.bounds
    if(!count||!colors)return
    mesh.updateWorldMatrix(true,false)
    const world=mesh.matrixWorld
    const scale=world.getMaxScaleOnAxis()
    const planes=this.frustum.setFromProjectionMatrix(this.combined.multiplyMatrices(view,world)).planes
    let batch=this.groups.get(mesh.geometry)
    outer:for(let i=0;i<count;i++){
      const id=colors[i*3]
      // Light strips, lamps and energy fields receive their own radiance.
      if((id>=5&&id<=10)||id===16||id===17||id===21)continue
      const m=i*16,h=i*4
      const r=bounds?bounds[h+3]:.53*Math.sqrt(
        transforms[m]**2+transforms[m+1]**2+transforms[m+2]**2+
        transforms[m+4]**2+transforms[m+5]**2+transforms[m+6]**2+
        transforms[m+8]**2+transforms[m+9]**2+transforms[m+10]**2)
      if(r*scale<.061)continue
      this.centre.set(transforms[m+12],transforms[m+13],transforms[m+14])
      for(let j=0;j<6;j++)if(planes[j].distanceToPoint(this.centre)<-r)continue outer
      if(!batch||batch.count===batch.instanceMatrix.count)batch=this.batch(mesh.geometry,batch)
      this.instance.fromArray(transforms,m).premultiply(world)
      batch.setMatrixAt(batch.count++,this.instance)
    }
  }
  gather(source:T.Scene,steel:T.ShaderMaterial,cull:Occlusion,camera:T.Camera){
    for(const mesh of this.groups.values())mesh.count=0
    this.sources.clear()
    for(const chunk of cull.chunks)this.sources.set(chunk.mesh,chunk)
    this.toLight.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    source.traverseVisible(node=>{
      if(node instanceof T.InstancedMesh&&node.material===steel)this.collect(node,this.toLight)
    })
    let total=0
    for(const mesh of this.groups.values()){
      mesh.visible=mesh.count>0
      if(!mesh.visible)continue
      total+=mesh.count
      mesh.instanceMatrix.clearUpdateRanges()
      mesh.instanceMatrix.addUpdateRange(0,mesh.count*16)
      mesh.instanceMatrix.needsUpdate=true
    }
    return total
  }
  dispose(){
    for(const mesh of this.groups.values())mesh.dispose()
    this.depth.dispose()
  }
}

class LocalPass{
  sun=new SunProjection()
  casters=new Casters()
  target=new T.WebGLRenderTarget(resolution,resolution,{
    format:T.RedFormat,depthTexture:new T.DepthTexture(resolution,resolution),
    depthBuffer:true,stencilBuffer:false,generateMipmaps:false
  })
  constructor(){
    this.casters.scene.name='Local sunlight'
    this.target.depthTexture!.minFilter=this.target.depthTexture!.magFilter=T.NearestFilter
  }
  draw(renderer:T.WebGLRenderer){
    const previous=renderer.getRenderTarget(),clear=renderer.autoClear
    const face=renderer.getActiveCubeFace(),level=renderer.getActiveMipmapLevel()
    try{
      renderer.setRenderTarget(this.target)
      renderer.autoClear=false
      renderer.clearDepth()
      renderer.render(this.casters.scene,this.sun.camera)
    }finally{
      renderer.autoClear=clear
      renderer.setRenderTarget(previous,face,level)
    }
  }
  dispose(){
    this.target.dispose()
    this.casters.dispose()
  }
}

export class Penumbra{
  private pass?:LocalPass
  disable(u:Bindings){
    u.uContactInfo.value.w=0
    u.uContactDepth.value=u.uNoise.value
  }
  update(renderer:T.WebGLRenderer,scene:T.Scene,steel:T.ShaderMaterial,cull:Occlusion,u:Bindings,enabled:boolean){
    if(!enabled||renderer.xr.isPresenting){
      this.disable(u)
      this.dispose()
      return
    }
    const pass=this.pass??=new LocalPass()
    pass.sun.align(u.uEye.value,u.uSun.value)
    if(!pass.sun.info.w||!pass.casters.gather(scene,steel,cull,pass.sun.camera)){
      this.disable(u)
      return
    }
    pass.draw(renderer)
    u.uContactMatrix.value.copy(pass.sun.matrix)
    u.uContactPlane.value.copy(pass.sun.plane)
    u.uContactInfo.value.copy(pass.sun.info)
    u.uContactDepth.value=pass.target.depthTexture!
  }
  dispose(){
    this.pass?.dispose()
    this.pass=undefined
  }
}
