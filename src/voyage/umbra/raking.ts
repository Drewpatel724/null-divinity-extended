import * as T from 'three'
import {smooth,V} from '../../math'

// The local pressure gauge and the train behind its dial fit a small
// orthographic crop. Align the lamp in the moving vessel frame so the
// narrow teeth keep their shadows as the ship accelerates into the dive.
export class RakingLight{
  readonly fields={
    uLampVP:{value:new T.Matrix4()},uLampMap:{value:null as T.Texture|null},
    uKey:{value:V()},uShadow:{value:0}
  }
  private camera=new T.OrthographicCamera(-37,37,37,-37,1,241)
  private bias=new T.Matrix4().set(.5,0,0,.5, 0,.5,0,.5, 0,0,.5,.5, 0,0,0,1)
  private target?:T.WebGLRenderTarget
  private depth=new T.ShaderMaterial({
    vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'void main(){gl_FragColor=vec4(0.);}',side:T.DoubleSide,colorWrite:false
  })
  constructor(private renderer:T.WebGLRenderer,private fallback:T.Texture){}
  update(scene:T.Scene,subject:T.Group,eye:T.Vector3,low:boolean){
    const {camera,fields:u,renderer}=this
    const key=u.uKey.value.set(-.86,-.59,.53).normalize().applyQuaternion(subject.quaternion)
    u.uShadow.value=0
    u.uLampMap.value=this.fallback
    const d=eye.distanceTo(subject.position)
    if(low||d>195||renderer.xr.isPresenting)return
    if(!this.target){
      const n=1024,depth=new T.DepthTexture(n,n)
      depth.minFilter=depth.magFilter=T.NearestFilter
      this.target=new T.WebGLRenderTarget(n,n,{depthTexture:depth,format:T.RedFormat,generateMipmaps:false})
    }
    const target=this.target,prior=renderer.getRenderTarget(),clear=renderer.autoClear
    camera.position.copy(subject.position).addScaledVector(key,121)
    camera.up.set(0,1,0).applyQuaternion(subject.quaternion)
    camera.lookAt(subject.position)
    camera.updateMatrixWorld()
    u.uLampVP.value.multiplyMatrices(this.bias,camera.projectionMatrix).multiply(camera.matrixWorldInverse)
    try{
      scene.overrideMaterial=this.depth
      renderer.autoClear=false
      renderer.setRenderTarget(target)
      renderer.clearDepth()
      renderer.render(scene,camera)
    }finally{
      renderer.setRenderTarget(prior)
      renderer.autoClear=clear
      scene.overrideMaterial=null
    }
    u.uLampMap.value=target.depthTexture!
    u.uShadow.value=1-smooth(123,195,d)
  }
  dispose(){
    this.target?.dispose()
    this.depth.dispose()
  }
}
