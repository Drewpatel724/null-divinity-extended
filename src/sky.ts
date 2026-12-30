import * as T from 'three'
import {prepareSwell} from './voyage/ocean/swell'
import coastURL from '../assets/shore.webp'
import workshopURL from '../assets/shore-lights.webp'
import gasURL from '../assets/plasma.webp'
import sprayURL from '../assets/drops.webp'
import airURL from '../assets/air.webp'
import causticURL from '../assets/tide.webp'
import skyURL from '../assets/firmament.webp'
import skyShader from './shaders/sky.frag'
import corona from './shaders/corona.glsl'
import {solarVertex} from './solar'
import { V, SUN, HOLE, HORIZON, rng, mix, clamp } from './math'

import {makeLens} from './light-paths'

// Periodic turbulence channels used for plasma, lens streaks and gas.
export function makeNoise(){
  const random=rng(12447),n=512
  const vals=new Float32Array(n*n)
  for(let i=0;i<vals.length;i++)vals[i]=random()
  const array=new Uint8Array(n*n*4)
  function sample(x:number,y:number,count:number){
    const ix=Math.floor(x),iy=Math.floor(y),m=count-1
    const a=ix&m,b=ix+1&m,c=(iy&m)*n,d=(iy+1&m)*n
    const u=x-ix,v=y-iy
    return mix(mix(vals[a+c],vals[b+c],u*u*(3-2*u)),mix(vals[a+d],vals[b+d],u*u*(3-2*u)),v*v*(3-2*v))
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    let f=0,r=0,height=1,s=0
    for(let k=4;k<=512;k*=2){
      const q=sample(x*k/n,y*k/n,k)
      f+=q*height;r+=Math.abs(q-.5)*height;s+=height;height*=.61
    }
    const p=(y*n+x)*4
    array[p]=clamp((f/s-.5)*1.9+.5)*255
    array[p+1]=clamp(r/s*2.9)*255;array[p+2]=vals[p/4]*255
    array[p+3]=255
  }
  const noise=new T.DataTexture(array,n,n)
  noise.wrapS=noise.wrapT=T.RepeatWrapping
  noise.generateMipmaps=true;noise.minFilter=T.LinearMipMapLinearFilter
  noise.magFilter=T.LinearFilter;noise.needsUpdate=true
  return noise
}

export const quadVS=`varying vec2 vUV;
void main(){vUV=position.xy*0.5+0.5;gl_Position=vec4(position.xy,1.,1.);}`

import {penumbraUniforms} from './penumbra'

export function sharedUniforms(noise:T.Texture,stars:T.Texture) {
  return {
    ...penumbraUniforms(noise),
    uOrbitalLight:{value:noise as T.Texture},uOrbitalLevels:{value:0},
    uScreen:{value:noise},uRange:{value:noise},uTrace:{value:0},uClip:{value:new T.Vector2(.103,11000)},uTexel:{value:new T.Vector2(1,1)},
    uVisitor:{value:Array.from({length:12},()=>V())},
    uPractical:{value:V()},uPracticalRGB:{value:V()},
    uLocalSun:{value:V(0,0,-1)},uLocalKey:{value:V(1.,.6,.3)},uLocalRim:{value:V(.1,.4,.8)},uWater:{value:0},
    uLife:{value:0},uMorning:{value:0},uEast:{value:V(-.11,0,-1)},
    uShore:{value:noise},uRelays:{value:noise},uFlow:{value:noise},uGeodesic:{value:noise},uAir:{value:noise},uSpray:{value:noise},uCaustic:{value:noise},uRegion:{value:0},uStars:{value:stars},uNoise:{value:noise},
    uTime:{value:0},uNow:{value:0},uAge:{value:1},uInterval:{value:0},uDawn:{value:0},uDescent:{value:0},
    uSun:{value:SUN},uHole:{value:HOLE},uRadius:{value:HORIZON},
    uWave:{value:-1},uPower:{value:0},uMode:{value:0},uMotion:{value:1},
    uStorm:{value:V()},uThunder:{value:0},uWake:{value:1},uCoarse:{value:0},uDeep:{value:0},
    uPulseCenter:{value:V()},uPulseColor:{value:V(0,.8,1)},
    uPulse:{value:0},uFlash:{value:0},uHurt:{value:0},
    uEye:{value:V()},uLook:{value:new T.Matrix3()},uFocal:{value:new T.Vector2()},uCenter:{value:new T.Vector2()},
    uTint:{value:V(.09,.72,1)},uHeat:{value:0},uBank:{value:0},uGun:{value:0},uShot:{value:0},uGrip:{value:0}
  }
}
export type Shared=ReturnType<typeof sharedUniforms>
export async function textures(report?:(done:number)=>void,oceanFirst=true){
  let done=0
  const read=<A>(item:Promise<A>)=>item.then(value=>{report?.(++done);return value})
  const load=new T.TextureLoader()
  const request=new URLSearchParams(location.search).has('webgpu')
  const [shore,relays,flow,stars,tide,air,spray,lens]=await Promise.all([
    read(load.loadAsync(coastURL)),read(load.loadAsync(workshopURL)),read(load.loadAsync(gasURL)),
    read(load.loadAsync(skyURL)),read(load.loadAsync(causticURL)),read(load.loadAsync(airURL)),
    read(load.loadAsync(sprayURL)),read(makeLens(request,request?navigator.gpu:undefined)),
    oceanFirst?read(prepareSwell()):undefined
  ])
  stars.wrapS=T.RepeatWrapping
  tide.wrapS=tide.wrapT=T.RepeatWrapping
  tide.magFilter=T.LinearFilter
  tide.minFilter=T.LinearMipmapLinearFilter
  const uniforms=sharedUniforms(makeNoise(),stars)
  spray.flipY=false;spray.generateMipmaps=false
  spray.minFilter=spray.magFilter=T.LinearFilter
  // Scalar fields, not a colour photograph. Coordinates share periodic
  // boundaries in the solver and the fragment shader.
  flow.wrapS=flow.wrapT=T.RepeatWrapping
  flow.flipY=false;flow.minFilter=T.LinearMipmapLinearFilter
  uniforms.uFlow.value=flow
  // Premultiply at upload before generating filtered mip levels to keep
  // lattice work and railings from picking up hidden edge colours.
  for(const t of [shore,relays]){t.wrapS=T.RepeatWrapping;t.anisotropy=4}
  shore.premultiplyAlpha=true
  uniforms.uShore.value=shore
  uniforms.uRelays.value=relays
  uniforms.uSpray.value=spray
  air.flipY=false;air.generateMipmaps=false
  air.minFilter=air.magFilter=T.LinearFilter
  uniforms.uGeodesic.value=lens
  uniforms.uAir.value=air
  uniforms.uCaustic.value=tide
  return uniforms
}
export function createSky(uniforms:Shared) {
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    depthTest:true,depthWrite:false,vertexShader:solarVertex,fragmentShader:skyShader.replace('// SOLAR_TRANSPORT',corona),
    uniforms
  }))
  // Draw at the far plane once opaque structures have filled depth.
  // Fragments behind the skyline skip gravitational transport entirely.
  mesh.name='Celestial field'
  mesh.frustumCulled=false;mesh.renderOrder=9000
  return mesh
}
