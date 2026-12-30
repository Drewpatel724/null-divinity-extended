import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import {decodeNautilus} from '../src/voyage/nacre-codec'
import {Vector3} from 'three'

const binary=readFileSync(new URL('../assets/nautilus.mesh',import.meta.url))
test('The Nautilus has a closed range of finishes, normals and baked shadows on both LODs',()=>{
  const {near,far}=decodeNautilus(binary)
  assert.ok(binary.length<800000)
  assert.ok(near.index!.count>far.index!.count*4)
  for(const g of [near,far]){
    assert.ok(g.boundingSphere!.radius<1.49)
    const z=g.getAttribute('position'),a=g.getAttribute('nacre')
    assert.equal(a.count,z.count)
    const position=new Vector3(),normal=new Vector3(),used=new Set<number>()
    let ao=0,inside=0
    for(let i=0;i<a.count;i++){
      position.fromBufferAttribute(z,i)
      const x=a.getX(i)/127-1,y=a.getY(i)/127-1
      const edge=1-Math.abs(x)-Math.abs(y)
      const fold=Math.max(0,-edge)
      normal.set(x-Math.sign(x)*fold,y-Math.sign(y)*fold,edge).normalize()
      if(normal.dot(position)<0)inside++
      assert.ok(Math.abs(normal.length()-1)<1e-6)
      assert.ok(Math.abs(x)<=1&&Math.abs(y)<=1)
      used.add(a.getZ(i))
      ao+=a.getW(i)/255
    }
    assert.ok(inside>130&&inside<a.count*.62)
    assert.ok(ao/a.count>.37&&ao/a.count<.94)
    for(const code of used)assert.ok(code>=0&&code<8)
    assert.ok(used.size>=6)
    for(const i of g.index!.array)assert.ok(i<a.count)
    g.dispose()
  }
  assert.throws(()=>decodeNautilus(binary.subarray(0,400)))
  assert.throws(()=>decodeNautilus(binary.subarray(8)))
})
