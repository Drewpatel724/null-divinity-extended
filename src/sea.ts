import * as T from 'three'
import {V} from './math'
import {Shared} from './sky'
import fragmentShader from './shaders/sea.frag'
const y=-19.6
const dest=V(),up=V(0,1),forward=V()
const vertexShader=`varying vec3 vPos;
varying vec4 vMirror;
uniform mat4 uMirror;
void main(){
 vec4 w=modelMatrix*vec4(position,1.);
 vMirror=uMirror*w;vPos=w.xyz;
 gl_Position=projectionMatrix*viewMatrix*w;
}`
// Project the mirrored camera through a moving normal field on the sea.
// Only the two coastal chapters pay for this extra scene pass.
export class Sea{
  virtual=new T.PerspectiveCamera()
  image:T.WebGLRenderTarget
  surface
  matrix=new T.Matrix4()
  constructor(public u:Shared,renderer:T.WebGLRenderer){
    const type=renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType
    this.image=new T.WebGLRenderTarget(1,1,{type})
    this.surface=new T.Mesh(new T.PlaneGeometry(6400,6400),new T.ShaderMaterial({
      vertexShader,fragmentShader,uniforms:{...u,uMirror:{value:this.matrix},uReflection:{value:this.image.texture}}
    }))
    this.surface.rotation.x=-Math.PI/2
    this.surface.position.y=y
    this.surface.renderOrder=2
    this.surface.visible=false
  }
  reflect(renderer:T.WebGLRenderer,camera:T.PerspectiveCamera,scene:T.Scene,w:number,h:number){
    this.surface.visible=false
    if(camera.getWorldDirection(forward).y>.93&&camera.aspect<2.25)return
    const mirror=this.virtual
    mirror.position.copy(camera.position)
    mirror.position.y=2*y-camera.position.y
    const view=forward.reflect(up)
    dest.copy(mirror.position).add(view)
    mirror.up.set(0,1,0).applyQuaternion(camera.quaternion).reflect(up)
    mirror.lookAt(dest)
    mirror.projectionMatrix.copy(camera.projectionMatrix)
    mirror.projectionMatrixInverse.copy(camera.projectionMatrixInverse)
    mirror.updateMatrixWorld()
    this.matrix.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
    const scale=Math.min(.59,Math.sqrt(320000/(w*h)))
    this.image.setSize(Math.max(1,Math.round(w*scale)),Math.max(1,Math.round(h*scale)))
    renderer.setRenderTarget(this.image)
    renderer.clear()
    this.u.uEye.value.copy(mirror.position)
    this.u.uLook.value.setFromMatrix4(mirror.matrixWorld)
    renderer.render(scene,mirror)
    this.u.uEye.value.copy(camera.position)
    this.u.uLook.value.setFromMatrix4(camera.matrixWorld)
    this.surface.visible=true
  }
}
