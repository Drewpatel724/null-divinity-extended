// Reuse the game's CPU / CUDA visibility baker. From the repository root:
//   mkdir -p /tmp/aster
//   g++ -std=c++17 -O3 -fopenmp tools/voyager/cavity.cpp -o /tmp/aster/cavity
//   node --import tsx tools/bake-aster.ts export /tmp/aster
//   /tmp/aster/cavity /tmp/aster /tmp/aster/transfer.mesh 512
//   node --import tsx tools/bake-aster.ts pack /tmp/aster
// Repeat the three last commands in another scratch directory for the
// passengers. Append "crew" to both node commands for that second pass.
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {airframe} from '../src/aster-hull'
import {family} from '../src/aster-crew'
import {Form} from '../src/harbour-form'

const [mode,folder,part]=process.argv.slice(2)
assert.ok(part===undefined||part==='crew','Expected optional crew selector')
assert.ok((mode==='export'||mode==='pack')&&folder,'Expected export|pack directory')
const f=new Form()
if(part)family(f,new Form())
else airframe(f,new Form())
const g=f.geometry(),{position,normal}=g.attributes
const first=g.userData.nearStart,count=position.count,triangles=g.userData.nearCount/3
assert.ok(count<=65535)
const raw=Buffer.alloc(8+28*count+12*triangles)
raw.writeUInt32LE(count)
raw.writeUInt32LE(triangles,4)
for(let i=0;i<triangles*3;i++)raw.writeUInt32LE(g.index!.getX(first+i),8+28*count+4*i)

// The solver's two meshes trace the positive and negative hemispheres
// of the same two-sided airframe. Never bake the moving crew into a seat.
// Coordinates are scaled to its native range, preserving the trace bias.
for(const sign of [1,-1]){
  const file=resolve(folder,sign===1?'master.raw':'far.raw')
  for(let i=0;i<count;i++){
    const a=8+i*28
    raw.writeFloatLE(position.getX(i)*.84,a)
    raw.writeFloatLE(position.getY(i)*.84,a+4)
    raw.writeFloatLE(position.getZ(i)*.84,a+8)
    raw.writeFloatLE(normal.getX(i)*sign,a+12)
    raw.writeFloatLE(normal.getY(i)*sign,a+16)
    raw.writeFloatLE(normal.getZ(i)*sign,a+20)
  }
  if(mode==='export')writeFileSync(file,raw)
  else assert.ok(raw.equals(readFileSync(file)),'Airframe changed after visibility export')
}
if(mode==='pack'){
  const input=readFileSync(resolve(folder,'transfer.mesh'))
  const stride=8+count*10+triangles*6
  assert.equal(input.toString('ascii',0,4),'ND01')
  assert.equal(input.length,4+2*stride)
  for(const a of [4,4+stride]){
    assert.equal(input.readUInt32LE(a),count)
    assert.equal(input.readUInt32LE(a+4),triangles)
    for(let i=0;i<triangles*3;i++){
      assert.equal(input.readUInt16LE(a+8+10*count+2*i),g.index!.getX(first+i))
    }
  }
  const data=Buffer.alloc(count)
  for(let i=0;i<count;i++){
    const j=4+8+i*10+9
    // Both sides may be visible on a cooling vane. Prefer the more
    // exposed face to avoid black undersides on the mirrored engine.
    data[i]=255-Math.max(input[j],input[j+stride])
  }
  writeFileSync(part?'assets/aster-crew.mesh':'assets/aster.mesh',data)
}
console.log({mode,part:part??'hull',count,triangles})
