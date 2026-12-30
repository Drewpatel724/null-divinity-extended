import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {V,Y,rng} from '../src/math'
import {Game} from '../src/game'
import {FLYING} from '../src/flight'
import {type Body, SPALL} from '../src/matter'
import {Mat} from '../src/forge'
import {cutWreck,eachPart} from '../src/salvage'
import {Flotsam} from '../src/drift'
import {Forge} from '../src/forge'
import {StructureField} from '../src/contact'
function make(t=11){
 const g=new Game()
 g.status=FLYING;g.freezeHappened=true;g.unlocked=true;g.now=g.elapsed=10;g.world=2
 g.pos.set(0,0,10)
 g.prev.copy(g.pos)
 g.aim()
 for(const b of g.bodies)b.life=0
 const body=g.bodies.find(b=>b.type===t)!
 body.life=1;body.p.setScalar(0);body.v.setScalar(0)
 body.rot=body.spin=0;body.axis.copy(Y)
 return {g,body}
}
const down=V(0,0,-1)
function aimAt(body:Body,x:number,y:number){return cutWreck([body],V(x,y,10),down,40,V(0,0,10))}
test('the open triangle in a girder admits a beam while a crossbar stops it',()=>{
 const {body}=make()
 assert.equal(aimAt(body,.32,2.44),null)
 const beam=aimAt(body,.65,2.44)
 assert.ok(beam)
 assert.ok(beam.normal.z>.98)
 assert.ok(Math.abs(beam.point.z-.3855)<.001)
 assert.ok(aimAt(body,.31,2.296))
})
test('camera and muzzle agree on a plate in front of close cover',()=>{
 const {body,g}=make()
 g.pos.copy(g.prev.set(0,-.14,6))
 const field=g.field=new StructureField()
 field.add(new Forge(new T.ShaderMaterial()).box(Mat.Steel,V(0,0,-2),V(4,8,.26)).bake('Back wall'))
 g.press('Mouse0')
 assert.ok(g.cues.some(c=>c.kind==='burst'))
 assert.ok(!g.cues.some(c=>c.kind==='plate'))
 assert.ok(body.torn)
 assert.ok(body.life)
 assert.ok(body.v.length()>.5)
 assert.equal(g.bodies.slice(-SPALL).filter(b=>b.life).length,3)
 assert.ok(g.cues.find(c=>c.kind==='fire')!.to!.z>-1)
})
test('a missing reflector changes both the collision silhouette and visible instance list',()=>{
 const {body}=make()
 const start=V(.05,.19,3)
 const hit=()=>cutWreck([body],start,down,30,start)
 const glass=hit()
 assert.ok(glass&&glass.material===Mat.Mirror&&glass.bay)
 const count=()=>{let s=0;eachPart(body,3,false,p=>{if(p.mat===Mat.Mirror)s++});return s}
 assert.equal(count(),4)
 body.torn=glass.bay
 assert.equal(count(),3)
 assert.equal(hit(),null)
})
test('time reversal reconstructs a torn bay and puts all chips back into it',()=>{
 const {body,g}=make()
 g.pos.copy(g.prev.set(.05,.19,6))
 g.advance(.34);g.press('Mouse0');g.advance(.16)
 assert.ok(body.torn>0&&body.damage>0)
 g.input.rewind=true;g.advance(.227)
 assert.equal(body.damage,0)
 assert.equal(body.torn,0)
 assert.ok(g.bodies.slice(-SPALL).every(b=>b.life===0))
 assert.equal(aimAt(body,.05,.19)?.material,Mat.Mirror)
})
test('velocity sweep catches a sideways frame between steps',()=>{
 const {body}=make()
 body.p.x=1;body.v.x=100
 const start=V(.65,2.44,1)
 assert.equal(cutWreck([body],start,down,2,start),null)
 const hit=cutWreck([body],start,down,2,start,-1,false,.02)
 assert.ok(hit)
 assert.ok(hit.t>0&&hit.t<2)
})
test('high fidelity cut tests match independent instanced geometry ray casts',()=>{
 const random=rng(4912),world=new Flotsam(new T.ShaderMaterial({side:T.DoubleSide}))
 const caster=new T.Raycaster()
 const o=V(),d=V()
 for(let i=0;i<=12;i++){
   const {body}=make(i)
   body.axis.set(random(),random(),random()).normalize()
   body.p.set(random(-1,1),random(-1,1),random(-1,1))
   body.rot=random(-2,2)
   if(i===9||i===11)body.torn=0x214
   world.render([body],V(),-1,true)
   world.root.updateMatrixWorld()
   world.root.traverse(n=>{if(n instanceof T.InstancedMesh)n.computeBoundingSphere()})
   for(let j=0;j<60;j++){
     o.set(random(-12,12),random(-12,12),random(-12,12)).normalize().multiplyScalar(11).add(body.p)
     const spread=body.radius*(j%3===0?1.2:.42)
     d.set(random(-1,1),random(-1,1),random(-1,1)).multiplyScalar(spread).add(body.p).sub(o).normalize()
     caster.set(o,d)
     const hit=caster.intersectObject(world.root,true)[0]
     const shot=cutWreck([body],o,d,32,o,-1,true)
     assert.equal(!!shot,!!hit,'contact mismatch at '+i+' / '+j)
     if(shot){
       assert.ok(Math.abs(shot.t-hit.distance)<.0002,'range mismatch '+i+' / '+j)
       assert.ok(shot.normal.dot(d)<=0)
     }
   }
 }
})
