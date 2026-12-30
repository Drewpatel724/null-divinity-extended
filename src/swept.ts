import { Triangle, type Vector3 } from 'three'
import { V, clamp } from './math'
import { sweepHit } from './trajectory'

// All times are fractions of one step. This keeps a moving wreck, the face
// of a static deck and a plasma aperture in the same comparison. A rotating
// assembly uses its affine pose at the time of the simulation substep.
const axis=V(),radial=V(),motion=V(),flat=V(),unit=V(),edge=V()
export function capsuleTime(from:Vector3,to:Vector3,a:Vector3,b:Vector3,r:number){
  axis.subVectors(b,a)
  const span=axis.length()
  if(span<1e-9)return sweepHit(from,to,a,a,r)
  axis.divideScalar(span)
  radial.subVectors(from,a)
  const start=radial.dot(axis)
  motion.subVectors(to,from)
  const slope=motion.dot(axis)
  radial.addScaledVector(axis,-start)
  motion.addScaledVector(axis,-slope)
  const c=radial.lengthSq()-r*r
  if(c<=0&&start>=0&&start<=span)return 0
  const h=radial.dot(motion)
  if(c>0&&h<0){
    const speed2=motion.lengthSq()
    const D=h*h-speed2*c
    if(D>=-8*Number.EPSILON*(h*h+speed2*(c+r*r))){
      const t=c/(Math.sqrt(Math.max(0,D))-h)
      const s=start+slope*t
      if(t<=1+8*Number.EPSILON&&s>=0&&s<=span)return Math.min(1,t)
    }
  }
  return Math.min(sweepHit(from,to,a,a,r),sweepHit(from,to,b,b,r))
}
const face=new Triangle(),point=V(),projected=V()
// An offset triangle is three cylinders with spherical ends around a slab.
// Check an existing contact, then the approaching plane, then each edge.
// Return a point on the actual metal, even for the corner of a thin sheet.
export function triangleTime(from:Vector3,to:Vector3,a:Vector3,b:Vector3,c:Vector3,r:number,touch:Vector3,normal:Vector3){
  const rr=r*r
  face.set(a,b,c)
  Triangle.getNormal(a,b,c,unit)
  if(unit.lengthSq()<.5)return Infinity
  const side=flat.subVectors(from,a).dot(unit)
  const last=flat.subVectors(to,a).dot(unit)
  if(side>r&&last>r||side< -r&&last< -r)return Infinity
  if(Math.abs(side)<=r&&face.closestPointToPoint(from,point).distanceToSquared(from)<=rr){
    touch.copy(point)
    normal.subVectors(from,point)
    if(normal.lengthSq()<1.e-11)normal.copy(unit).multiplyScalar(last>side?-1:1)
    else normal.normalize()
    return 0
  }
  const sign=side<0?-1:1
  if(side*sign>r&&last*sign<=r){
    const t=(side-r*sign)/(side-last)
    projected.lerpVectors(from,to,t).addScaledVector(unit,-r*sign)
    if(face.containsPoint(projected)){
      touch.copy(projected)
      normal.copy(unit).multiplyScalar(sign)
      return t
    }
  }
  const t=Math.min(capsuleTime(from,to,a,b,r),capsuleTime(from,to,b,c,r),capsuleTime(from,to,c,a,r))
  if(t>1)return Infinity
  edge.lerpVectors(from,to,t)
  face.closestPointToPoint(edge,touch)
  normal.subVectors(edge,touch).normalize()
  return t
}

// Closest squared distance used by the broad phase, including zero-length
// paths. The radius of a long beam is deliberately a conservative bound.
const segment=V(),offset=V()
export function approach(from:Vector3,to:Vector3,c:Vector3){
  segment.subVectors(to,from)
  const u=clamp(offset.subVectors(c,from).dot(segment)/Math.max(1e-14,segment.lengthSq()))
  return offset.addScaledVector(segment,-u).lengthSq()
}

