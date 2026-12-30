import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {V} from '../src/math'
import {Game} from '../src/game'
import {actions} from '../src/flight'
import {lensParams,manualMatrix,TrackedPilot,TrackingSpace} from '../src/rig'

function close(a:number,b:number,t=1e-6){assert.ok(Math.abs(a-b)<t,a+' vs '+b)}
const live=()=>{const g=new Game();g.start();g.now=g.elapsed=23;g.freezeHappened=true;return g}
const shift=(x=0,y=1.57,z=0)=>new T.Matrix4().makeTranslation(x,y,z)
const pad=(buttons:number[]=[],x=0,y=0)=>({
  axes:[0,0,x,y],buttons:Array.from({length:6},(_,i)=>({pressed:buttons.includes(i),value:Number(buttons.includes(i))}))
} as unknown as Gamepad)
test('off-axis projection reconstructs a tracked ray independent of view cant',()=>{
  const p=new T.Matrix4().makePerspective(-.039,.034,.033,-.028,.035,11000)
  const eye=new T.PerspectiveCamera()
  const pose=new T.Matrix4().makeRotationY(.34).multiply(shift(.032))
  const center=new T.Vector2(),focal=new T.Vector2()
  manualMatrix(eye,pose,p.elements)
  lensParams(eye,focal,center)
  for(const x of [-1,-.5,0,.4,1])for(const y of [-1,-.21,.75,1]){
    const ray=V(x,y,.5).unproject(eye).sub(eye.position).normalize()
    const glsl=V(x*focal.x+center.x,y*focal.y+center.y,-1).transformDirection(eye.matrixWorld)
    close(ray.dot(glsl),1)
  }
})
test('two eyes see the same palm at one physical point, launcher follows tracked aim',()=>{
  const rig=new TrackingSpace(),g=live()
  const head=shift()
  const wrist=shift(.185,1.39,-.41)
  const ray=shift(.07,1.32,-.44).multiply(new T.Matrix4().makeRotationY(-Math.PI/6))
  rig.update(g,head,[null,{wrist,ray}])
  const p=new T.Matrix4().makePerspective(-.031,.031,.033,-.033,.035,11000)
  close(rig.spatial.fire.x,.185+.143*.5)
  close(rig.spatial.fire.z,-.41-.143*Math.cos(Math.PI/6))
  let last:T.Vector3|undefined
  for(const sign of [-1,1]){
    const eye=rig.view(g,shift(.032*sign),p.elements)
    close(eye.position.x,g.pos.x+.032*sign)
    assert.equal(rig.output[0],null)
    const ref=V().setFromMatrixPosition(rig.output[1]!).multiplyScalar(.001).applyMatrix4(eye.matrixWorld)
    if(last)close(ref.distanceTo(last),0)
    last=ref
  }
  assert.ok(g.forward.x>.48&&g.forward.x<.53)
  close(rig.front.x,0)
})
test('room reset never teleports the suit, subsequent movements are in metres',()=>{
  const rig=new TrackingSpace(),g=live()
  const center=g.pos.clone()
  rig.update(g,shift(),[null,null])
  rig.update(g,shift(.082,1.61),[null,null])
  close(g.pos.x,center.x+.082)
  close(g.pos.y,center.y+.04)
  const before=g.pos.clone()
  rig.reset()
  rig.update(g,shift(-.45,.81,-.66),[null,null])
  close(g.pos.distanceTo(before),0)
  g.pause()
  rig.update(g,shift(-.4,.84,-.6),[null,null],Math.PI*.5)
  close(g.pos.distanceTo(before),0)
  close(rig.yaw,0)
})
test('snap turns require passing through neutral and release on disconnect',()=>{
  const pilot=new TrackedPilot()
  pilot.update(pad(),pad([],.99))
  close(pilot.step,Math.PI/6)
  pilot.update(pad(),pad([],.96))
  close(pilot.step,0)
  pilot.update(pad(),pad([],.49))
  pilot.update(pad(),pad([],-.9))
  close(pilot.step,0)
  pilot.update(pad(),pad())
  pilot.update(pad(),pad([],-.84))
  close(pilot.step,-Math.PI/6)
  pilot.update()
  assert.equal(pilot.active,false)
  assert.deepEqual(pilot.update(pad([0]),pad([4],.9)),[])
  close(pilot.step,0)
  pilot.update(pad(),pad())
  assert.deepEqual(pilot.update(pad([0]),pad([4])),['Mouse2','KeyE'])
})
test('button edges and held flight controls agree, pause consumes a held trigger',()=>{
  const pilot=new TrackedPilot()
  const l=pad([0,1],.57,-.8),r=pad([0,1,5],.12,-.81)
  assert.deepEqual(pilot.update(l,r),['Mouse2','ShiftLeft','Mouse0','KeyG','KeyQ'])
  assert.deepEqual(pilot.update(l,r),[])
  const a=actions()
  pilot.merge(a)
  assert.ok(a.boost&&a.grab&&a.focus&&a.fire&&a.lift>.64&&a.forward>.6&&a.strafe>.41)
  pilot.clear()
  assert.deepEqual(pilot.update(l,r),[])
  const b=actions()
  pilot.merge(b)
  assert.deepEqual(b,actions())
})
test('changing the navigation heading never steers the tracked camera',()=>{
  const rig=new TrackingSpace(),g=live()
  const pose=shift()
  rig.update(g,pose,[null,null])
  g.input.focus=true
  for(let i=0;i<23;i++){
    rig.update(g,pose.clone().multiply(new T.Matrix4().makeRotationY(-1.43)),[null,null])
    g.advance(.01)
    rig.center(g)
  }
  assert.ok(rig.front.x>.97)
  assert.ok(Math.abs(g.forward.x)<.25)
  close(rig.head.getWorldDirection(V()).dot(rig.front),1)
})
test('reacquiring one controller never latches the other or fires until released',()=>{
  const pilot=new TrackedPilot()
  const left=pad([0],0,-.77),right=pad([0,5],.94)
  pilot.update(left,pad())
  pilot.update(left,undefined)
  assert.deepEqual(pilot.update(left,right),[])
  const a=actions()
  pilot.merge(a)
  assert.ok(a.grab&&a.forward>.54)
  assert.ok(!a.fire)
  close(pilot.step,0)
  pilot.update(left,pad())
  assert.deepEqual(pilot.update(left,right),['Mouse0','KeyQ'])
  close(pilot.step,Math.PI/6)
  pilot.update(undefined,right)
  assert.deepEqual(pilot.update(left,right),[])
  const b=actions()
  pilot.merge(b)
  assert.ok(b.fire&&!b.grab&&b.forward===0)
})

test('the wrist clock becomes audible only in sight and facing the eyes',()=>{
  const space=new TrackingSpace(),g=live()
  const grip=(x:number,y:number,z:number,face=true)=>{
    const wrist=shift(x,y,z)
    if(face)wrist.multiply(new T.Matrix4().makeRotationZ(-1.18)).multiply(new T.Matrix4().makeRotationX(1.153))
    space.update(g,shift(),[{wrist,ray:wrist},null])
    return space.spatial.reading
  }
  assert.equal(grip(.06847,1.5931,-.32131),true)
  g.advance(1.35)
  assert.ok(g.cues.some(c=>c.kind==='watch'&&c.value===5))
  const projection=new T.Matrix4().makePerspective(-.031,.031,.033,-.033,.035,11000)
  for(const sign of [-1,1]){
    space.view(g,shift(sign*.032),projection.elements)
    const pivot=V(0,-84,47).applyMatrix4(space.output[0]!)
    assert.ok(Math.abs(pivot.x+41+32*sign)<.1&&Math.abs(pivot.y+22)<.1&&Math.abs(pivot.z+247)<.1)
  }
  g.input.fire=true
  assert.equal(grip(.06847,1.5931,-.32131),false)
  g.input.fire=false
  assert.equal(grip(.06847,1.5931,-.32131,false),false)
  assert.equal(grip(.06847,1.5931,-.73),false)
  assert.equal(grip(-.41,1.28,-.436),false)
  assert.equal(grip(.06847,1.5931,-.32131),true)
  space.update(g,shift(),[null,null])
  assert.equal(space.spatial.reading,false)
  g.cues.length=0
  g.advance(1.2)
  assert.ok(!g.cues.some(c=>c.kind==='watch'))
})

