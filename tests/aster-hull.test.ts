import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Triangle,type Vector3} from 'three'
import {airframe,Finish} from '../src/aster-hull'
import {Game} from '../src/game'
import {resolveHarbour} from '../src/harbour-contact'
import {detail,Form} from '../src/harbour-form'
import {canopy,launchPath,LaunchPose} from '../src/launch-route'
import {V,tau} from '../src/math'

const f=new Form(),glass=new Form()
airframe(f,glass)
const hull=f.geometry(),panes=glass.geometry()
const {position,normal,section,uv}=hull.attributes

test('Aster · both levels fit the launch path and use the same baked hull',()=>{
  const shade=readFileSync(new URL('../assets/aster.mesh',import.meta.url))
  assert.equal(shade.length,position.count,'Rebake the airframe with tools/bake-aster.ts')
  assert.ok(shade.some(x=>x<10)&&shade.some(x=>x>240))
  const p=V(),n=V()
  for(let i=0;i<position.count;i++){
    assert.ok(p.fromBufferAttribute(position,i).length()<1.841)
    assert.ok(Math.abs(n.fromBufferAttribute(normal,i).length()-1)<1e-5)
    assert.equal(section.getY(i),0)
    assert.ok(Number.isFinite(uv.getX(i)+uv.getY(i)))
  }
  for(const near of [false,true]){
    detail(hull,near)
    const {start,count}=hull.drawRange
    const surfaces=new Map<number,number>()
    for(let i=start;i<start+count;i+=3){
      const key=section.getX(hull.index!.getX(i))
      assert.equal(section.getX(hull.index!.getX(i+1)),key)
      assert.equal(section.getX(hull.index!.getX(i+2)),key)
      surfaces.set(key,(surfaces.get(key)??0)+1)
    }
    assert.equal(surfaces.get(Finish.Pulse),4,'Two working pulse traces')
    assert.equal(surfaces.has(Finish.Fin),near)
    assert.ok(surfaces.has(Finish.Emitter))
  }
})

test('Aster · both laminated window panes match the contact triangles exactly',()=>{
  const p=V()
  let i=0
  for(const sign of [-1,1]){
    const {a,b,c,d}=canopy(sign)
    for(const target of [a,b,d,b,c,d]){
      const index=panes.index!.getX(i++)
      assert.equal(panes.attributes.section.getX(index),Finish.Glass)
      assert.ok(p.fromBufferAttribute(panes.attributes.position,index).distanceTo(target)<1e-6)
    }
  }
  assert.equal(i,panes.index!.count)
})

test('Aster · the visor near plane clears the actual hatch, nozzles and platework after contact',()=>{
  const g=new Game()
  g.recall(8);g.stage=9;g.ended=g.now;g.patience=6.6;g.journey.rescued=2048
  g.pos.set(0,4.097,-51.985);g.prev.copy(g.pos)
  g.yaw=g.pitch=0;g.aim()
  resolveHarbour(g)
  const pose=new LaunchPose()
  launchPath(g).sample(9.9,g.motion,pose)
  g.now=g.ended+9.9
  const inverse=pose.quaternion.clone().invert()
  const eye=V(),closest=V(),surface=new Triangle()
  const vertex=(p:Vector3,i:number)=>p.fromBufferAttribute(position,hull.index!.getX(i))
  const {nearStart,nearCount}=hull.userData
  let distance=Infinity
  for(const y of [-1.52,-.67,0,.67,1.52])for(let j=0;j<12;j++){
    const a=j*tau/12
    g.prev.set(Math.cos(y)*Math.cos(a),Math.sin(y),Math.cos(y)*Math.sin(a))
      .multiplyScalar(3*pose.scale).applyQuaternion(pose.quaternion).add(pose.position)
    g.pos.copy(pose.position)
    g.vel.subVectors(g.pos,g.prev).setLength(113)
    resolveHarbour(g)
    eye.subVectors(g.pos,pose.position).applyQuaternion(inverse).divideScalar(pose.scale)
    for(let i=nearStart;i<nearStart+nearCount;i+=3){
      vertex(surface.a,i);vertex(surface.b,i+1);vertex(surface.c,i+2)
      surface.closestPointToPoint(eye,closest)
      distance=Math.min(distance,closest.distanceTo(eye)*pose.scale)
    }
  }
  assert.ok(distance>.103&&distance<.28,`Closest surface was ${distance} metres from the eye`)
})
