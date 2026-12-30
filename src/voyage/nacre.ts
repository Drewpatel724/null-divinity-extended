import * as T from 'three'
import mesh from '../../assets/nautilus.mesh'
import type {FrameContext} from './types'
import {decodeNautilus} from './nacre-codec'
import fragmentShader from './nacre.frag'

const vertexShader=`
attribute vec4 nacre;
varying vec3 vN,vP,vPosition;
varying vec2 vFinish;
void main(){
  vec2 xy=nacre.xy/127.-1.;
  vec3 local=vec3(xy,1.-abs(xy.x)-abs(xy.y));
  local.xy-=sign(local.xy)*max(0.,-local.z);
  vN=normalize(mat3(modelMatrix)*normalize(local));
  vP=position;
  vFinish=vec2(nacre.z,nacre.w/255.);
  vec4 p=modelMatrix*vec4(position,1.);
  vPosition=p.xyz;
  gl_Position=projectionMatrix*viewMatrix*p;
}`

export function nautilus(ctx:FrameContext){
  const {near,far}=decodeNautilus(mesh)
  const clock={value:0}
  const power={value:0}
  const shader=new T.ShaderMaterial({
    vertexShader,fragmentShader,uniforms:{...ctx.steel.uniforms,uBorrowed:clock,uCurrent:power}
  })
  const shell=new T.Mesh(near,shader)
  shell.name='Nautilus • fifty-six chambers'
  function update(t:number,k:number,low:boolean,dist:number){
    clock.value=t
    power.value=k
    const normalized=dist/Math.max(.01,shell.scale.x)
    // Angular-size hysteresis avoids swapping at every step of a hover.
    const limit=low?5.6:17
    shell.geometry=normalized<(shell.geometry===near?limit*1.16:limit)?near:far
    shell.visible=normalized<301
  }
  return {shell,update,dispose(){near.dispose();far.dispose();shader.dispose()}}
}
