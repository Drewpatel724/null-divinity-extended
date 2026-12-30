import test from 'node:test'
import assert from 'node:assert/strict'
import {Data3DTexture,DataArrayTexture,DataUtils,LinearFilter} from 'three'
import {inclination,makePaths,PATHS,trace} from '../src/voyage/umbra/rays'

function sample(data:Uint16Array,i:number){
  return DataUtils.fromHalfFloat(data[2*i])+DataUtils.fromHalfFloat(data[2*i+1])
}

test('The minimum WebGL2 volume limit keeps every ray and exit angle in Photon Sea',()=>{
  const {phi,angle,radii,inverseMin,inverseMax}=PATHS
  const volume=makePaths(384),layers=makePaths(256)
  assert.ok(volume.path instanceof Data3DTexture)
  assert.ok(layers.path instanceof DataArrayTexture)
  assert.equal(layers.path.image.width,phi)
  assert.equal(layers.path.image.height,angle)
  assert.equal(layers.path.image.depth,radii)
  assert.ok(phi<=2048&&angle<=2048&&radii<=256)
  assert.equal(layers.path.magFilter,LinearFilter)
  assert.equal(layers.path.minFilter,LinearFilter)
  const data=layers.path.image.data as Uint16Array
  const exit=layers.stars.image.data as Uint16Array
  assert.deepEqual(data,volume.path.image.data)
  assert.deepEqual(exit,volume.stars.image.data)

  // Trace the same light rays with sixteen times as many integration
  // steps. Include both sides of the photon ring and observers between
  // texture layers. The sky stores inverse radius and azimuth separately.
  const reference=new Float64Array((phi-1)*16+1)
  for(const z of [0,3,9,18,24,26])for(const blend of [0,.353]){
    if(z+blend>radii-1)continue
    const u=inverseMin+(z+blend)/(radii-1)*(inverseMax-inverseMin)
    for(const y of [32,99,169,186,190,191,192,193,197,210,243,319,373]){
      const theta=trace(u,inclination(u,y/(angle-1)),reference)
      const i=y+angle*z
      const azimuth=(sample(exit,i)*(1-blend)+(blend?blend*sample(exit,i+angle):0))/64
      assert.equal(azimuth>0,theta>0)
      assert.ok(Math.abs(azimuth-theta)<(blend?.0021:.00015))
      for(let x=0;x<phi;x++){
        const exact=reference[16*x]
        if(exact<.05||exact>.516)continue
        const j=i*phi+x
        const ray=(sample(data,j)*(1-blend)+(blend?blend*sample(data,j+phi*angle):0))/1024
        assert.ok(Math.abs(ray-exact)<(blend?.0012:.000003))
      }
    }
  }
  volume.path.dispose();volume.stars.dispose()
  layers.path.dispose();layers.stars.dispose()
})

