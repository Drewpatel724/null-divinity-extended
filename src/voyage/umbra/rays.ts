import * as T from 'three'
import {clamp} from '../../math'

// The observer moves to within three gravitational radii. At this range a
// lens map computed for a distant observer has the wrong apparent size and
// even the wrong number of intersections with the disk. Each slice here is
// the solution for a different observer radius. Rows cluster on the unstable
// photon orbit where the secondary image needs most of the angular samples.
export const PATHS={phi:288,angle:384,radii:27,inverseMin:.078,inverseMax:.37}
const end=Math.PI*3
export function critical(u:number){return Math.acos(clamp((1-3*u)*Math.sqrt(1+6*u),-1,1))}
export function inclination(u:number,row:number){
  const edge=critical(u),offset=row*2-1
  return edge+offset*Math.abs(offset)*(offset>0?Math.PI-edge:edge)
}

// Integrate the radial Schwarzschild null orbit in the ray plane, u=M/r.
// Spin displacement and differential rotation are applied in the sky.
// Integrator is fourth order. Record the exit azimuth separately so stars
// on the far side do not smear over the higher order images of the gas.
export function trace(u:number,a:number,samples:Float64Array){
  const sine=Math.sin(a),h=end/(samples.length-1)
  let v=u*Math.sqrt(1-2*u)*Math.cos(a)/Math.max(1.e-6,sine)
  // A nearly radial outgoing ray reaches infinity before the first
  // angular sample. Stepping a full cell through u=0 in that case lets
  // the quadratic acceleration turn the ray back from a negative radius.
  if(v<0&&u< -h*v){
    samples[0]=u
    samples.fill(0,1)
    return -u/v
  }
  const acceleration=(x:number)=>x*(3*x-1)
  for(let i=0;i<2*samples.length;i++){
    if(i<samples.length)samples[i]=u
    const k1=acceleration(u)
    const q2=v+k1*h*.5,k2=acceleration(u+v*h*.5)
    const q3=v+k2*h*.5,k3=acceleration(u+q2*h*.5)
    const q4=v+k3*h,k4=acceleration(u+q3*h)
    const next=u+h/6*(v+2*q2+2*q3+q4)
    if(next<=0||next>.54){
      samples.fill(next<=0?0:.54,i+1)
      return next<=0?h*(i+u/(u-next)):0
    }
    v+=h/6*(k1+2*k2+2*k3+k4)
    u=next
  }
  return 0
}

function signedPair(data:Uint16Array,index:number,value:number){
  const hi=Math.floor(value)
  data[2*index]=T.DataUtils.toHalfFloat(hi)
  data[2*index+1]=T.DataUtils.toHalfFloat(value-hi)
}
export function makePaths(max3D=Infinity){
  const {phi,angle,radii,inverseMin,inverseMax}=PATHS
  const table=new Uint16Array(phi*angle*radii*2),exit=new Uint16Array(angle*radii*2)
  const line=new Float64Array(phi)
  for(let z=0;z<radii;z++){
    const u=inverseMin+z/(radii-1)*(inverseMax-inverseMin)
    for(let y=0;y<angle;y++){
      const index=y+angle*z,a=inclination(u,y/(angle-1))
      const theta=trace(u,a,line)
      signedPair(exit,index,theta*64)
      for(let x=0;x<phi;x++)signedPair(table,index*phi+x,line[x]*1024)
    }
  }
  // WebGL2 only guarantees a 256³ volume. Array layers use the larger
  // 2D limit, so even the smallest devices keep every near-critical ray.
  const path=max3D>=Math.max(phi,angle,radii)?new T.Data3DTexture(table,phi,angle,radii):
    new T.DataArrayTexture(table,phi,angle,radii)
  const stars=new T.DataTexture(exit,angle,radii)
  for(const map of [path,stars]){
    map.type=T.HalfFloatType
    map.format=T.RGFormat
    map.minFilter=map.magFilter=T.LinearFilter
    map.generateMipmaps=false;map.needsUpdate=true
  }
  return {path,stars}
}
