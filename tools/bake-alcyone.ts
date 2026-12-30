// From the repository root:
//   mkdir -p /tmp/alcyone
//   g++ -std=c++17 -O3 -fopenmp tools/voyager/cavity.cpp -o /tmp/alcyone/cavity
//   node --import tsx tools/bake-alcyone.ts export /tmp/alcyone
//   /tmp/alcyone/cavity /tmp/alcyone /tmp/alcyone/transfer.mesh 512
//   node --import tsx tools/bake-alcyone.ts pack /tmp/alcyone
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {castings} from '../src/voyage/penumbra/alcyone-form'

const [mode,folder]=process.argv.slice(2)
assert.ok((mode==='export'||mode==='pack')&&folder,'Expected export|pack directory')
const parts=castings()
const count=parts.reduce((n,g)=>n+g.attributes.position.count,0)
const triangles=parts.reduce((n,g)=>n+g.userData.nearCount/3,0)
assert.ok(count<=65535&&triangles<=200000)
const raw=Buffer.alloc(8+28*count+12*triangles)
raw.writeUInt32LE(count)
raw.writeUInt32LE(triangles,4)
const start=8+28*count

// Keep a gap wider than the visibility solver's ray length between the
// boat and the receiver so their contact shadows never travel with them.
for(const sign of [1,-1]){
  let off=0,idx=start
  for(const g of parts){
    const {position,normal}=g.attributes
    const boat=g===parts[3],scale=boat?.03:.0123,shift=boat?.96:-.04
    for(let i=0;i<position.count;i++){
      const a=8+28*(i+off)
      raw.writeFloatLE(scale*position.getX(i),a)
      raw.writeFloatLE(scale*position.getY(i),a+4)
      raw.writeFloatLE(scale*position.getZ(i)+shift,a+8)
      raw.writeFloatLE(normal.getX(i)*sign,a+12)
      raw.writeFloatLE(normal.getY(i)*sign,a+16)
      raw.writeFloatLE(normal.getZ(i)*sign,a+20)
    }
    const {nearStart,nearCount}=g.userData
    for(let i=0;i<nearCount;i++){
      raw.writeUInt32LE(off+g.index!.getX(nearStart+i),idx)
      idx+=4
    }
    off+=position.count
  }
  const file=resolve(folder,sign===1?'master.raw':'far.raw')
  if(mode==='export')writeFileSync(file,raw)
  else assert.ok(raw.equals(readFileSync(file)),'Alcyone changed after visibility export')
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
      assert.equal(input.readUInt16LE(a+8+10*count+2*i),raw.readUInt32LE(start+4*i))
    }
  }
  const data=Buffer.alloc(count)
  for(let i=0;i<count;i++){
    const j=4+8+i*10+9
    data[i]=255-Math.max(input[j],input[j+stride])
  }
  writeFileSync('assets/alcyone.mesh',data)
}
console.log({mode,count,triangles})
