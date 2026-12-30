import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Quaternion,ShaderMaterial,Vector4} from 'three'
import {V,tau} from '../src/math'
import {axes,toothModule} from '../src/escapement'
import {Nave} from '../src/voyage/archive/nave'
import {Movement,gearShape} from '../src/voyage/archive/clockwork'
import {apertureCrop,virtualEye} from '../src/voyage/archive/projection'
import {createMission} from '../src/voyage/archive/sim'
import {ASTER,BRANCH,COUNT,INDEX,LOCK,PORTALS,SPINE,VESPER,fragment,
  crosses,faceHit,migrate,nextCell,through,ward,MOVEMENT,WINDING} from '../src/voyage/archive/fold'

const approx=(a:number,b:number,epsilon=1e-6)=>assert.ok(Math.abs(a-b)<epsilon,a+' ≠ '+b)

test('Archive · every serial occurs exactly once in the blue circuit with a stable, distinct world',()=>{
  const seen=new Set<number>()
  const shapes=new Set<string>()
  let serial=INDEX
  for(let i=0;i<COUNT;i++){
    const f=fragment(serial)
    assert.deepEqual(f,fragment(serial))
    assert.ok(serial>=1&&serial<=COUNT)
    assert.ok(f.planet.length()>f.radius*2)
    approx(f.sun.length(),1)
    seen.add(serial)
    shapes.add([f.planet.toArray(),f.radius,f.seed,f.offset,f.roll,f.tint].join())
    serial=nextCell(serial)
  }
  assert.equal(serial,INDEX)
  assert.equal(shapes.size,7429)
  assert.equal(seen.size,7429)
})

test('Archive · a swept portal crossing is bidirectional, respects the rim and preserves substep motion',()=>{
  for(const gate of PORTALS)for(const tracked of [false,true]){
    const previous=V(-7,2,42).applyQuaternion(gate.rotation).add(gate.position)
    const p=V(8,-2,-51).applyQuaternion(gate.rotation).add(gate.position)
    assert.ok(crosses(previous,p,gate)&&crosses(p,previous,gate))
    assert.ok(!crosses(p,p.clone().addScaledVector(gate.normal,-5),gate))
    const outside=V(gate.radius-.2,0,5).applyQuaternion(gate.rotation).add(gate.position)
    assert.ok(!crosses(outside,outside.clone().addScaledVector(gate.normal,-16),gate))
    const vel=p.clone().sub(previous),speed=vel.length()
    const body={pos:p.clone(),prev:previous.clone(),vel,yaw:.74}
    migrate(body,gate,tracked)
    approx(body.vel.length(),speed)
    approx(body.prev.clone().add(body.vel).distanceTo(body.pos),0)
    approx(body.yaw,.74+(tracked?0:gate.angle))
    const local=tracked?p.clone().sub(gate.position):through(V(),p,gate)
    approx(body.pos.distanceTo(local),0)
  }
})

test('Archive · asymmetric eyes and cropped windows match the actual gate, including the destination clip plane',()=>{
  const out=new PerspectiveCamera()
  for(const tracked of [true,false])for(const gate of PORTALS)for(const side of [-1,1])for(const eye of [-.032,.032]){
    const camera=new PerspectiveCamera(81,1.37,.032,11000)
    camera.position.copy(gate.position).addScaledVector(gate.normal,side*246).add(V(17+eye,-31,11))
    camera.lookAt(gate.position.clone().add(V(51,8,-9)))
    camera.rotateZ(.15)
    camera.projectionMatrix.elements[8]=eye*2
    camera.projectionMatrix.elements[9]=-.071
    camera.updateMatrixWorld()
    const crop=apertureCrop(camera,gate,new Vector4())
    assert.ok(crop&&crop.z>1&&crop.w>1)
    virtualEye(camera,gate,out,crop,tracked)
    for(let i=0;i<17;i++){
      const phi=tau*i/17
      const point=V(Math.sin(phi)*gate.radius,Math.cos(phi)*gate.radius,-side*2.5).applyQuaternion(gate.rotation).add(gate.position)
      const world=point.clone().project(camera)
      const entry=tracked?point.clone().sub(gate.position):through(V(),point,gate)
      const screen=entry.project(out)
      approx(screen.x,(world.x-crop.x)*crop.z)
      approx(screen.y,(world.y-crop.y)*crop.w)
      assert.ok(Math.max(Math.abs(screen.x),Math.abs(screen.y))<=1)
      assert.ok(screen.z>-1&&screen.z<1)
    }
    const before=(tracked?gate.normal.clone():V(0,0,1)).multiplyScalar(4*side)
    assert.ok(before.project(out).z< -1)
    const inv=out.projectionMatrix.clone().multiply(out.projectionMatrixInverse)
    inv.elements.forEach((x,i)=>approx(x,i%5?0:1))
  }
  const near=new PerspectiveCamera(75,1.7,.1,11000)
  near.position.copy(BRANCH.position)
  near.updateMatrixWorld()
  const crop=apertureCrop(near,BRANCH,new Vector4())!
  assert.deepEqual(crop.toArray(),[0,0,1,1])
  virtualEye(near,BRANCH,out,crop,true)
  assert.ok(out.projectionMatrix.elements.every(Number.isFinite))
})

test('Archive · a fully mended Aster joins both hulls at the shared position in every clock direction',()=>{
  for(const t of [-10,0,11,115]){
    const l=V(),r=V(),ql=new Quaternion(),qr=new Quaternion()
    ward(-1,0,t,l,ql);ward(1,0,t,r,qr)
    assert.ok(l.distanceTo(r)>38)
    assert.ok(ql.angleTo(qr)>.3)
    ward(-1,1,t,l,ql);ward(1,1,t,r,qr)
    approx(l.distanceTo(ASTER),0)
    approx(l.distanceTo(r),0)
    approx(ql.angleTo(qr),0)
  }
})

test('Archive · geometric involutes use the five wrist axes and the external hand keeps independent time',()=>{
  const mat=new ShaderMaterial(),m=createMission()
  const drive=new Movement(mat,mat)
  m.rewind=1
  m.watchTime=11
  drive.update(m,11,false,false)
  const initial=drive.wheels.map(w=>w.rotation.z),sweep=drive.sweep.rotation.z
  m.watchTime+=1.2
  m.awake=3
  drive.update(m,11,true,false)
  approx(drive.sweep.rotation.z,sweep)
  drive.wheels.forEach((wheel,i)=>{
    const [x,y,r]=axes[i]
    approx(wheel.position.distanceTo(V(x,y-axes[0][1],1.01)),0)
    assert.ok(wheel.children[0].visible)
    const turn=wheel.rotation.z-initial[i]
    approx(turn,(i===0?1:i<3?-2:2)*-tau*.1)
    const contour=gearShape(i).getPoints()
    const tips=contour.filter(p=>Math.abs(p.length()-r-toothModule)<1e-5)
    assert.equal(tips.length,i?32:64)
  })
  assert.equal(drive.lamps.filter(l=>l.visible).length,3)
  drive.update(m,11,true,true)
  assert.equal(drive.lamps.filter(l=>l.visible).length,3)
})

test('Archive · coarse, portal and full-detail geometry retain the gate transforms and closing poses',()=>{
  const mat=new ShaderMaterial()
  const nave=new Nave(mat,mat,mat,mat,mat)
  nave.place(fragment(VESPER),80,false,false,0,true)
  const high=nave.streets[0].count,full=nave.ash.count
  assert.ok(high>58&&full>700)
  assert.ok(nave.dial.geometry.userData.coarse<nave.dial.geometry.index!.count)
  assert.equal(nave.dial.geometry,nave.blue.geometry)
  nave.place(fragment(VESPER),80,true,false,0,true)
  assert.ok(nave.streets[0].count<high&&nave.ash.count<full)
  const low=nave.streets[0].count
  nave.place(fragment(VESPER),80,true,true,0,true)
  assert.ok(nave.streets[0].count<low)
  assert.deepEqual(nave.blue.position,BRANCH.position)
  assert.deepEqual(nave.dial.position,SPINE.position)
  nave.place(fragment(LOCK),80,true,false,0,true)
  const far=nave.fingers[0].position.length()
  nave.place(fragment(LOCK),80,true,false,1,false)
  assert.ok(nave.fingers.every(f=>f.visible))
  assert.ok(!nave.blue.visible&&!nave.palms.visible)
  assert.ok(nave.fingers[0].position.length()<far)
  const close=nave.fingers.map(f=>f.position.clone())
  nave.place(fragment(LOCK),80,false,false,1,false)
  assert.deepEqual(nave.fingers.map(f=>f.position),close)
})

test('Archive · the tilted glass registers an actual impact and rejects parallel, backward and rim misses',()=>{
  const origin=V(0,0,35).applyQuaternion(WINDING).add(MOVEMENT)
  const p=V(),out=V(),dir=V()
  for(const x of [0,18,20,40]){
    p.set(x,0,1.48).applyQuaternion(WINDING).add(MOVEMENT)
    dir.subVectors(p,origin).normalize()
    assert.equal(faceHit(origin,dir,out,true),x<19.3)
    approx(p.distanceTo(out),0)
    assert.ok(!faceHit(origin,dir.negate(),out,true))
  }
  assert.ok(!faceHit(origin,dir.set(0,1,0),out,true))
  assert.ok(faceHit(V(),V(0,0,-1),out,false))
  approx(out.distanceTo(SPINE.position),0)
})
