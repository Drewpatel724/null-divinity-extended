import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {V,X,Z,SEAL,IRIS,GATE_DIR,CHOIR,HOLE} from '../src/math'
import {Game} from '../src/game'
import {FLYING} from '../src/flight'
import {collide,mass,DriftSolver} from '../src/kinetics'
import {Forge,Mat,q} from '../src/forge'
import {StructureField} from '../src/contact'
import {Cosmos} from '../src/cosmos'
import {irisRotation,ringRate} from '../src/architecture'
import {lockOrientation,lockCenter,lockRotation} from '../src/lock'
import {hulls} from '../src/hulls'

const shader=new T.ShaderMaterial()
const close=(a:number,b:number,delta=1e-5)=>assert.ok(Math.abs(a-b)<delta,a+' expected '+b)
function flight(){
  const g=new Game()
  g.status=FLYING;g.now=g.elapsed=12;g.world=5;g.freezeHappened=true;g.unlocked=true
  for(const b of g.bodies)b.life=0
  return g
}
function plate(point:T.Vector3,span:T.Vector3,rotation=new T.Quaternion(),era=-1){
  const field=new StructureField()
  const panel=new Forge(shader).box(Mat.Alloy,point,span,rotation).bake('Armor')
  field.add(panel,era)
  return field
}
test('oblique collisions conserve linear momentum, shed heat and transfer spin',()=>{
  const [a,b]=flight().bodies
  a.mass=3;b.mass=.75
  a.radius=b.radius=1
  a.axis.copy(Z);b.axis.copy(Z);a.spin=b.spin=0
  a.p.set(0,0,0);b.p.set(1.81,0,0)
  a.v.set(7,3,0);b.v.set(-7,1,0)
  const momentum=()=>a.v.clone().multiplyScalar(mass(a)).addScaledVector(b.v,mass(b))
  const kinetic=()=>mass(a)*a.v.lengthSq()+mass(b)*b.v.lengthSq()
  const before=momentum(),heat=kinetic()
  close(collide(a,b),14)
  assert.ok(before.distanceTo(momentum())<1e-9)
  assert.ok(kinetic()<heat)
  assert.ok(b.v.x>a.v.x&&a.p.distanceTo(b.p)>1.9)
  assert.ok(Math.abs(a.spin)>0&&Math.abs(b.spin)>Math.abs(a.spin))
  assert.equal(collide(a,b),0)
})
test('tidal impulse increases towards the lens and vanishes at distance',()=>{
  const [a,b,c]=flight().bodies,s=new DriftSolver()
  for(const [k,e] of [a,b,c].entries()){
    e.p.copy(HOLE).addScaledVector(X,[220,456,650][k])
    e.v.setScalar(0)
    s.gravity(e,.1)
  }
  assert.ok(a.v.x<b.v.x&&b.v.x<0&&a.v.z>0)
  assert.equal(c.v.length(),0)
})
test('cross-cell slant ray strikes the actual scaled face only in its era',()=>{
  const rotation=q(.29,-.83,.34)
  const p=V(16,-20,-219)
  const field=plate(p,V(4,8,1.3),rotation,2)
  const n=Z.clone().applyQuaternion(rotation)
  const from=p.clone().addScaledVector(n,189),direction=n.clone().negate()
  assert.equal(field.shoot(from,direction,1,300),null)
  assert.equal(field.shoot(from,V(),2,320),null)
  assert.equal(field.shoot(from,direction,2,188),null)
  const hit=field.shoot(from,direction,2,189)!
  assert.ok(hit)
  close(hit.n.dot(n),1)
  close(hit.d,188.35)
  assert.equal(hit.material,Mat.Alloy)
  const opposite=field.shoot(p.clone().addScaledVector(n,-22),n,2,39)!
  close(opposite.d,21.35)
  close(opposite.n.dot(n),-1)
})
test('a swept foil blocks boost and keeps tangential speed',()=>{
  const g=flight()
  const f=plate(V(0,0,-48),V(10,10,.024))
  g.prev.set(0,0,-47.37);g.pos.set(0,.05,-48.45);g.vel.set(10,5,-110)
  f.slide(g)
  assert.ok(g.pos.z>-47.35)
  assert.ok(g.vel.z>0)
  close(g.vel.x,10);close(g.vel.y,5)
  assert.equal(g.cues.filter(c=>c.kind==='impact').length,1)
})
test('a fracture inside a rectangular solid finds the nearest exterior face',()=>{
  const g=flight()
  const f=plate(V(22,0,0),V(51,36,13),new T.Quaternion(),0)
  g.pos.set(23,0,-2);g.prev.copy(g.pos);g.vel.set(2,0,-5)
  f.slide(g)
  close(g.pos.z,-2)
  g.age=0;f.slide(g)
  close(g.pos.z,-7.19)
  close(g.vel.length(),Math.hypot(2,5))
})
test('stasis stores an immediate click, caps at nine and releases from all nine origins',()=>{
  const g=flight()
  g.press('KeyF');g.press('Mouse0')
  assert.equal(g.readyShots,1)
  g.input.fire=true;g.advance(2)
  g.input.fire=false
  assert.equal(g.volleyBank.length,9)
  assert.equal(g.launchCount,9)
  assert.equal(g.cues.filter(c=>c.kind==='fire').length,0)
  const origins=g.volleyBank.map(s=>s.origin.clone())
  assert.equal(new Set(origins.map(v=>v.toArray().join(','))).size,9)
  const heat=g.gunHeat
  g.look(160,200)
  g.press('KeyF');g.advance(.68)
  const shots=g.cues.filter(c=>c.kind==='fire')
  assert.equal(shots.length,9)
  shots.forEach((s,i)=>{
    assert.ok(s.at!.distanceTo(origins[i])<1e-5)
    if(i)assert.ok(s.time!-shots[i-1].time!>.043)
  })
  assert.equal(g.volleyBank.length,0)
  assert.ok(g.gunHeat<heat)
  assert.ok(Math.abs(g.recoil)<.001)
})
test('a banked crossfire waits behind each age and cannot double-pay after reversing',()=>{
  const g=flight()
  g.advance(.8)
  g.press('KeyF');g.press('Mouse0');g.advance(.22)
  g.press('Digit1');g.press('Mouse0');g.advance(.22)
  g.press('Digit3');g.press('Mouse0');g.advance(.22)
  g.press('KeyF');g.advance(.77)
  const list=()=>g.cues.filter(c=>c.kind==='fire').map(c=>c.age)
  assert.deepEqual(list(),[2])
  assert.equal(g.volleyBank.length,2)
  g.input.rewind=true;g.press('Digit2');g.advance(.38)
  assert.equal(g.volleyBank.length,2)
  g.input.rewind=false;g.advance(.56)
  g.press('Digit1');g.advance(.56);g.press('Digit3');g.advance(.39)
  assert.deepEqual(list(),[2,1,0])
  assert.equal(g.volleyBank.length,0)
})
test('metal stops a primary shot, a thrown panel and an enemy round',()=>{
  const g=flight()
  g.pos.set(0,0,51);g.prev.copy(g.pos)
  g.field=plate(V(0,0,40),V(80,80,.12))
  g.press('Mouse0')
  const cue=g.cues.find(c=>c.kind==='plate')!
  assert.ok(cue.footprint)
  close(cue.at!.z,40.06)
  const pulse=g.cues.find(c=>c.kind==='fire')!
  assert.ok(pulse.at!.x>.7&&pulse.at!.y<-.4)
  close(pulse.to!.distanceTo(V(0,0,40.06)),0)
  close(cue.incoming!.distanceTo(pulse.to!.clone().sub(pulse.at!).normalize()),0)
  const b=g.bodies[0]
  b.life=1;b.thrown=2.5;b.p.set(0,0,46);b.v.set(0,0,-219)
  g.advance(.055)
  assert.equal(b.life,0)
  assert.equal(g.cues.filter(c=>c.kind==='plate').length,2)
  g.stage=4
  const s=g.shots[0]
  s.p.set(0,0,20);s.v.set(0,0,105)
  s.life=1;s.age=1;g.advance(.33)
  assert.ok(s.life<=0)
  assert.equal(g.hp,100)
  assert.equal(g.cues.filter(c=>c.kind==='plate').length,3)
})
const cosmos=new Cosmos(shader)
test('a moving iris impact follows the actual spinning rim and retraces it',()=>{
  const g=flight()
  g.stage=3;g.age=2;g.world=0
  // Zero azimuth is the .7% expansion gap between two rim segments.
  const at=IRIS.clone().add(V(.54,26.99,0).applyQuaternion(irisRotation))
  const from=at.clone().addScaledVector(GATE_DIR,-31)
  const hit=cosmos.field.intercept(g,from,GATE_DIR,49)!
  assert.ok(hit?.anchor)
  assert.equal(hit.material,Mat.Dark)
  const spindle=cosmos.field.intercept(g,IRIS.clone().add(V(0,27,0).applyQuaternion(irisRotation)).addScaledVector(GATE_DIR,-31),GATE_DIR,49)!
  assert.equal(spindle.material,Mat.Black)
  assert.ok(spindle.d>hit.d)
  const local=hit.p.clone().applyMatrix4(hit.anchor.inverse)
  const matrix=new T.Matrix4()
  for(const t of [1.4,2.3,.3,0]){
    g.world=t
    assert.equal(hit.anchor.pose(g,matrix),true)
    const point=local.clone().applyMatrix4(matrix)
    const expected=hit.p.clone().sub(IRIS).applyAxisAngle(GATE_DIR,-t*ringRate.frame).add(IRIS)
    assert.ok(point.distanceTo(expected)<.001)
  }
  assert.equal(cosmos.field.intercept(g,IRIS.clone().addScaledVector(GATE_DIR,-16),GATE_DIR,32),null)
})
test('the same severed crescent carries its scorch mark through a full opening',()=>{
  const g=flight()
  g.stage=2
  const a=lockCenter(lockRotation(g,0),0)
  const at=V(-19*Math.sin(a),19*Math.cos(a),0).applyQuaternion(lockOrientation).add(SEAL)
  const dir=V(0,0,-1).applyQuaternion(lockOrientation)
  const hit=cosmos.field.intercept(g,at.clone().addScaledVector(dir,-21),dir,35)!
  assert.ok(hit?.anchor)
  const local=hit.p.clone().applyMatrix4(hit.anchor.inverse)
  const matrix=new T.Matrix4()
  g.stage=3;g.shattered=0
  hit.anchor.pose(g,matrix)
  const moved=local.applyMatrix4(matrix)
  assert.ok(moved.distanceTo(SEAL)>36)
  assert.ok(moved.distanceTo(hit.p)>21)
})
test('radial rescue from within a pressure hull still reaches the orrery by thrust',()=>{
  const g=flight();g.stage=5;g.field=cosmos.field
  const [origin,l,orientation]=hulls[4]
  g.pos.copy(V(.034,.016,-.314).multiplyScalar(l).applyQuaternion(orientation).add(origin))
  g.prev.copy(g.pos);g.input.focus=true
  g.advance(8.5)
  assert.ok(g.pos.distanceTo(CHOIR)<26)
})
