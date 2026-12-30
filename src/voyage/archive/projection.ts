import * as T from 'three'
import {V,tau} from '../../math'
import type {Portal} from './fold'

const plane=new T.Plane()
const clip=new T.Vector4(),q=new T.Vector4()
const rim=Array.from({length:24},(_,k)=>{
  const a=tau*k/24,r=1/Math.cos(tau/48)
  return V(r*Math.cos(a),r*Math.sin(a))
})
const p=V()

/** A circumscribed polygon bounds the projected ellipse. Pad in screen
 * space for the edge refraction, but keep the lens still on the way in.
 * out.xy is the crop centre in NDC, out.zw its inverse half-extents. */
export function apertureCrop(camera:T.PerspectiveCamera,gate:Portal,out:T.Vector4){
  let l=1,r=-1,t=-1,b=1
  for(const pt of rim){
    p.copy(pt).multiplyScalar(gate.radius+.23).applyQuaternion(gate.rotation).add(gate.position)
    p.applyMatrix4(camera.matrixWorldInverse)
    if(p.z> -camera.near)return out.set(0,0,1,1)
    p.applyMatrix4(camera.projectionMatrix)
    l=Math.min(l,p.x);r=Math.max(r,p.x);b=Math.min(b,p.y);t=Math.max(t,p.y)
  }
  const border=.043
  l=Math.max(-1,l-border);r=Math.min(1,r+border)
  b=Math.max(-1,b-border);t=Math.min(1,t+border)
  if(l>=r||b>=t)return null
  return out.set((l+r)*.5,(b+t)*.5,2/(r-l),2/(t-b))
}

/** Off-axis views retain the principal point of each eye. The near
 * plane becomes the cut in destination coordinates. A physical headset
 * travels through a translated seam with no imposed rotation. */
export function virtualEye(camera:T.PerspectiveCamera,gate:Portal,out:T.PerspectiveCamera,crop:T.Vector4,tracked=false){
  out.copy(camera,false)
  out.position.sub(gate.position)
  if(!tracked){
    out.position.applyQuaternion(gate.inverse)
    out.quaternion.premultiply(gate.inverse)
  }
  out.updateMatrix()
  out.updateMatrixWorld(true)
  const projection=out.projectionMatrix
  const e=projection.elements
  e[0]*=crop.z;e[5]*=crop.w
  e[8]=(e[8]+crop.x)*crop.z;e[9]=(e[9]+crop.y)*crop.w
  const n=plane.normal
  if(tracked)n.copy(gate.normal)
  else n.set(0,0,1)
  const side=out.position.dot(n)
  if(Math.abs(side)>.77){
    n.multiplyScalar(-Math.sign(side))
    plane.constant=-.06
    plane.applyMatrix4(out.matrixWorldInverse)
    clip.set(n.x,n.y,n.z,plane.constant)
    q.set((Math.sign(n.x)+e[8])/e[0],(Math.sign(n.y)+e[9])/e[5],-1,(1+e[10])/e[14])
    const dot=clip.dot(q)
    if(dot>.0001){
      clip.multiplyScalar(2/dot)
      e[2]=clip.x;e[6]=clip.y;e[10]=clip.z+1;e[14]=clip.w
    }
  }
  out.projectionMatrixInverse.copy(projection).invert()
  return out
}
