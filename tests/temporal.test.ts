import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {PerspectiveCamera,Matrix4,Vector3} from 'three'
// GLSL assets require bundling for the browser. Pure projection invariants
// are tested without a graphics driver via the same math helpers.
import {sampleOffset,clipTransfer,validFrame,blurExposure} from '../src/reproject'

test('Reprojection carries a translated, rolled and re-lensed point back to its prior texel',()=>{
  const a=new PerspectiveCamera(66,1.76,.103,11000)
  const b=new PerspectiveCamera(74,1.51,.103,11000)
  a.position.set(12,-.74,0);b.position.set(16,-2.01,4)
  a.rotation.set(-.156,.015,.098,'YXZ');b.rotation.set(-.067,.31,-.119,'YXZ')
  a.updateMatrixWorld();b.updateMatrixWorld()
  b.projectionMatrix.elements[8]+=.0013
  b.projectionMatrix.elements[9]-=.0011
  b.projectionMatrixInverse.copy(b.projectionMatrix).invert()
  const previous=new Matrix4().multiplyMatrices(a.projectionMatrix,a.matrixWorldInverse)
  const transfer=clipTransfer(b,previous,new Matrix4())
  for(const range of [2,13,121,738,9500]){
    const raw=new Vector3(-.002,0,-range).applyMatrix4(b.matrixWorld)
    const old=raw.clone().project(a),now=raw.clone().project(b)
    assert.ok(old.distanceTo(now.applyMatrix4(transfer))<1e-7)
  }
})

test('Eight distinct subpixel offsets, bounded shutter, cut invalidation and reduced motion',()=>{
  const pts=Array.from({length:8},(_,i)=>sampleOffset(i))
  assert.deepEqual(sampleOffset(8),pts[0])
  assert.equal(new Set(pts.map(p=>p.join())).size,8)
  assert.ok(pts.flat().every(n=>Math.abs(n)<.5))
  assert.equal(blurExposure(.014,0),0)
  assert.equal(blurExposure(.0,1),0)
  assert.ok(blurExposure(.017,1)>.3)
  assert.ok(blurExposure(.003,1)<.62)
  assert.ok(validFrame(1/60,.998,2.31))
  for(const d of [0,-.1,.1,NaN])assert.ok(!validFrame(d,1,0))
  assert.ok(!validFrame(1/60,.67,0))
  assert.ok(!validFrame(1/60,1,19))
})
