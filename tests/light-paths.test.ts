import {strict as assert} from 'node:assert'
import test from 'node:test'
import {columns,rows,theta,impact,orbit,paths,lensTexture} from '../src/light-paths'
import {DataUtils} from 'three'

test('At the capture threshold a photon winds around the mass before exiting by more than two turns',()=>{
  const a=new Float64Array(columns)
  const critical=Math.sqrt(6.75)
  assert.ok(impact(255)<critical&&impact(256)>critical)
  assert.equal(orbit(impact(255),a),0)
  assert.ok(a.at(-1)!>2/3)
  const first=orbit(impact(256),a)
  assert.ok(first>Math.PI*4)
  assert.ok(Math.abs(a[803]-2/3)<.004)
  assert.ok(a.at(-1)!<2/3)
  assert.ok(Math.abs(theta*(columns-1)-Math.PI*3)<1e-10)
  assert.ok(orbit(impact(271),a)<first)
  assert.equal(a.at(-1),0)
  let prev=Infinity
  for(let n=256;n<rows;n++){
    const deflect=orbit(impact(n),a)
    assert.ok(deflect>0&&deflect<prev)
    prev=deflect
    assert.equal(a[0],0)
  }
  // Leading deflection 4M/b plus the second-order Schwarzschild term.
  const edge=impact(rows-1)
  assert.ok(Math.abs(prev-2/edge-15*Math.PI/(16*edge*edge))<.0004)
})

test('Three crossings are available to the shader at half precision without a WebGPU device',()=>{
  const bytes=paths(),t=lensTexture(bytes)
  assert.equal(bytes.length,2*columns*rows)
  assert.equal(t.image.width,columns);assert.equal(t.image.height,rows)
  for(let j=0;j<rows;j+=5){
    const k=columns*j*2
    assert.equal(bytes[k+1],bytes[k+2*columns-1])
    for(let i=0;i<columns;i+=7){
      const u=DataUtils.fromHalfFloat(bytes[k+2*i])
      assert.ok(u>=0&&u<=1)
    }
  }
  t.dispose()
})
