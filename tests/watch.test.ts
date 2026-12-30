import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {Game} from '../src/game'
import {V} from '../src/math'
import {frontage,emitterPivot,wardenNozzle,ECHO_SCALE} from '../src/trajectory'
import {Reliquary,ulna} from '../src/reliquary'
import {itinerary} from '../src/voyage/route'

test('the side lenses of a Warden telegraph the same two flight lanes as its delayed rounds',()=>{
 for(let id=0;id<3;id++){
   const g=new Game(itinerary)
   g.recall(4)
   g.journey.done.add('shoal')
   for(const b of g.bodies)b.life=0
   for(const actor of g.activeWing)if(actor.id!==id)actor.hp=0
   const a=g.actors[id]
   g.pos.copy(a.p).add(V(11,13,55))
   g.prev.copy(g.pos)
   a.lock.copy(g.pos)
   a.facing.subVectors(a.lock,a.p).normalize()
   a.clock=a.period-.001
   g.advance(.006)
   const rounds=g.shots.filter(s=>s.life>0)
   assert.equal(rounds.length,id===0?1:3)
   const frame=frontage(a.facing,g.world,false,a.id,new T.Quaternion())
   for(const [j,bullet] of rounds.entries()){
     const k=[0,-1,1][j]
     const from=wardenNozzle(id,k,1,V()).applyQuaternion(frame).add(a.p)
     if(j===0)from.addScaledVector(bullet.v,.006)
     assert.ok(bullet.p.distanceTo(from)<1e-6)
     const target=V(id===1?k*8:0,id===2?k*8:0,0).applyQuaternion(frame).add(a.lock)
     const expected=target.sub(bullet.p).normalize()
     assert.ok(expected.dot(bullet.v.clone().normalize())>.999999)
   }
 }
})
test('Custodian pistons stay registered with both forearms all the way through the firing cycle',()=>{
 const rig=new Reliquary(new T.ShaderMaterial()),pivot=new T.Group(),wrist=new T.Object3D()
 const ij=new T.Matrix4(),vec=V()
 const marker=V(0,-156,-3)
 for(let i=0;i<256;i++){
   const t=i*.73,reach=-.37+1.37*(i%16)/15
   rig.reset()
   rig.focus(Math.max(0,reach),.81,t)
   for(const k of [-1,1]){
     emitterPivot(k,t,reach,pivot.position,pivot.quaternion)
     const elbow=ulna(k,reach,pivot.position,pivot.quaternion,V())
     wrist.rotation.set(-.13+reach*.52,-.13,.4-.28*reach,'YXZ')
     wrist.position.set(0,-5,0)
     wrist.scale.setScalar(ECHO_SCALE)
     wrist.updateMatrix()
     const expected=marker.clone().applyMatrix4(wrist.matrix)
     expected.x*=k
     expected.applyQuaternion(pivot.quaternion).add(pivot.position)
     assert.ok(expected.distanceTo(elbow)<1e-7)
     const index=rig.pistons.count
     rig.link(k,reach,Math.max(0,-reach),pivot,i%2===1)
     rig.pistons.getMatrixAt(index,ij)
     assert.ok(vec.set(0,.5,0).applyMatrix4(ij).distanceTo(elbow)<.0001)
     assert.ok(vec.set(0,-.5,0).applyMatrix4(ij).distanceTo(V(k*15,4,-3))<.0001)
   }
   for(const mesh of [rig.pistons,rig.lenses]){
     assert.ok(mesh.count>0&&mesh.count<mesh.instanceMatrix.count)
     for(let j=0;j<mesh.count;j++){
       mesh.getMatrixAt(j,ij)
       assert.ok(ij.elements.every(Number.isFinite))
       assert.ok(ij.determinant()>0)
     }
   }
 }
})
