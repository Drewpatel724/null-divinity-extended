import test from 'node:test'
import assert from 'node:assert/strict'
import {Plane,Triangle,type Vector3 as Vec} from 'three'
import {Game,RELIC} from '../src/game'
import {V} from '../src/math'
import {resolveHarbour} from '../src/harbour-contact'
import {windowClearance} from '../src/launch-contact'
import {canopy,launchPath,LaunchPose,LaunchPath} from '../src/launch-route'

const local=(p:Vec,pose:LaunchPose)=>p.clone().sub(pose.position)
  .applyQuaternion(pose.quaternion.clone().invert()).divideScalar(pose.scale)
const world=(p:Vec,pose:LaunchPose)=>p.clone().multiplyScalar(pose.scale)
  .applyQuaternion(pose.quaternion).add(pose.position)

function interval(count=2048){
  const g=new Game()
  g.recall(8);g.stage=9;g.ended=g.now;g.patience=6.6
  g.journey.rescued=count
  g.pos.set(0,4.097,-51.985);g.prev.copy(g.pos)
  g.yaw=g.pitch=0;g.aim()
  g.vel.setScalar(0)
  return g
}

function visit(dawn=9.9,count=2048){
  const g=interval(count)
  resolveHarbour(g)
  const path=launchPath(g)
  const pose=new LaunchPose()
  path.sample(dawn,g.motion,pose)
  g.now=g.ended+dawn
  const sweep=(start:Vec,goal:Vec)=>{
    g.prev.copy(world(start,pose))
    g.pos.copy(world(goal,pose))
    g.vel.subVectors(g.pos,g.prev).setLength(113)
    resolveHarbour(g)
    assert.ok(g.pos.toArray().every(Number.isFinite))
    assert.ok(g.vel.length()<113.00001)
    assert.ok(g.prev.distanceTo(world(start,pose))<1e-10)
    return local(g.pos,pose)
  }
  return {g,path,pose,sweep}
}

test('The actual pane protects the parent, child, wave and hanging bird, with room to look in',()=>{
  const {sweep}=visit()
  for(const side of [-1,1]){
    const {a,b,c,d}=canopy(side)
    const panels=[new Triangle(a,b,d),new Triangle(b,c,d)]
    // The visors and waving hand come right up to the glass. The bird
    // hangs deeper in the cabin, behind the sweep of the arm.
    for(const [x,y,z,range] of [[-.258,.318,.343,.417],[.105,.214,.4425,.417],
      [.411,.238,.346,.417],[.642,.052,.061,.677]]){
      const face=V(x,y,side*z)
      const panel=panels.find(t=>t.containsPoint(new Plane().setFromCoplanarPoints(t.a,t.b,t.c)
        .projectPoint(face,V())))!
      // Look at the bird through the clear part beside the forward strut.
      const pane=panel.closestPointToPoint(face.clone().setX(Math.min(.551,x)),V())
      const n=panel.getNormal(V()).multiplyScalar(side)
      const here=sweep(pane.clone().addScaledVector(n,2),pane.clone().addScaledVector(n,-2))
      assert.ok(Math.abs(here.distanceTo(pane)-windowClearance)<.004)
      assert.ok(here.distanceTo(face)>.264&&here.distanceTo(face)<range)
      const away=here.clone().addScaledVector(n,1.42)
      assert.ok(sweep(here,away).distanceTo(away)<1e-7)
    }
    // Directly over the hook, the lip keeps the pilot slightly farther out.
    const bird=V(.642,.052,.061*side)
    const to=panels[1].closestPointToPoint(bird,V())
    const n=panels[1].getNormal(V()).multiplyScalar(side)
    const strut=sweep(to.clone().addScaledVector(n,.422),to.clone().addScaledVector(n,.253))
    assert.ok(strut.distanceTo(to)>windowClearance+.012&&strut.distanceTo(bird)<.68)
  }
})

test('The keel, prow, engine and aerial deflect a sweep while the air above stays open',()=>{
  const {sweep}=visit(20)
  for(const [x,y] of [[0,-.544],[1.413,-.346],[-1.064,.066],[-.879,1.008],[-1.59,-.261]]){
    const hit=sweep(V(x,y,2),V(x,y,-2))
    assert.ok(hit.z>.196,'missed '+[x,y]+' at '+hit.toArray())
  }
  const top=V(0,1.57,-2)
  assert.ok(sweep(V(0,1.57,2),top).distanceTo(top)<1e-8)
  const noPeople=visit(20,0)
  const end=V(0,0,-2)
  assert.ok(noPeople.sweep(V(0,0,2),end).distanceTo(end)<1e-8)
})

test('Approaches along the berth floor resolve the moving pane and mooring rails in first-contact order',()=>{
  const panes:Triangle[]=[]
  for(const sign of [-1,1]){
    const {a,b,c,d,e,h}=canopy(sign)
    panes.push(new Triangle(a,b,d),new Triangle(b,c,d),new Triangle(b,e,c),new Triangle(e,h,c))
  }
  const at=V()
  for(const time of [24.96,25.4,27.48,29.7]){
    const {g,pose,sweep}=visit(time)
    for(let i=0;i<48;i++){
      const angle=i*Math.PI/24
      const cross=V(Math.sin(angle),0,Math.cos(angle))
      const p=(u:number)=>local(pose.position.clone().addScaledVector(cross,u).setY(-17.75),pose)
      const end=sweep(p(2.61),p(-2.61))
      assert.ok(g.pos.y>=-17.75)
      for(const panel of panes){
        assert.ok(panel.closestPointToPoint(end,at).distanceTo(end)>=windowClearance-.002)
      }
    }
  }
})

test('At the harbour entrance a moving launch sweeps an idle pilot aside even with no rendering',()=>{
  const positions:Vec[]=[]
  for(const rate of [12,24,60,144]){
    const {g,path}=visit(20)
    const encounter=new LaunchPose()
    path.sample(21.9167,g.motion,encounter)
    const point=encounter.position.clone()
    g.pos.copy(point);g.prev.copy(point);g.vel.setScalar(0)
    for(let i=0;i<rate*3;i++){
      g.advance(1/rate)
      const eye=local(g.pos,path.current)
      if(Math.abs(eye.x)<.585&&eye.y>-.281&&eye.y<.441)assert.ok(Math.abs(eye.z)>.674)
      assert.equal(g.vel.lengthSq(),0)
    }
    assert.ok(g.pos.distanceTo(point)>.52)
    assert.equal(g.cues.filter(c=>c.kind==='impact').length,0)
    positions.push(g.pos.clone())
  }
  for(const p of positions)assert.ok(p.distanceTo(positions[1])<.09)
})

test('The captured pose is fixed for both eyes, pause, and repeated visits without a render history',()=>{
  const g=interval(1)
  g.spatial={front:V(.19,.05,-.98).normalize(),right:V(.98,0,.19).normalize(),grip:V(),fire:V()}
  resolveHarbour(g)
  const port=new LaunchPath(g,{x:.492,y:.937}),starboard=new LaunchPath(g,{x:1.249,y:.527})
  const path=launchPath(g)
  const a=new LaunchPose(),b=new LaunchPose()
  for(const dawn of [3.73,8.91,11.217,15.52,20.93,27.91,55.83,122.813]){
    port.sample(dawn,0,a);starboard.sample(dawn,0,b)
    assert.ok(a.position.distanceTo(b.position)<1e-12&&a.quaternion.angleTo(b.quaternion)<1e-6)
    path.sample(dawn,0,a)
    assert.ok(a.position.distanceTo(b.position)<1e-12)
  }
  g.now=g.ended+9.173;g.advance(1/24)
  const hold=path.current.position.clone()
  g.pause();g.advance(.817)
  for(let eye=0;eye<2;eye++)path.sample(g.now-g.ended,0,b)
  assert.ok(b.position.distanceTo(hold)<1e-11)
  path.sample(g.now-g.ended+40.8,0,b)
  assert.ok(b.position.distanceTo(hold)<1e-8)
  assert.ok(path.current.position.equals(hold))
  g.resume();g.advance(.4)
  assert.ok(path.current.position.distanceTo(hold)>.001)
})

test('The first visit clears close hand-flown approaches from the far side of the clock',()=>{
  for(const d of [5.18,7,14.016,26])for(const yaw of [-2.74,.52,2.04]){
    const g=interval(2)
    g.yaw=yaw;g.pitch=.34;g.aim()
    g.pos.copy(RELIC).addScaledVector(g.forward,-d)
    g.prev.copy(g.pos)
    const at=g.pos.clone()
    for(let i=0;i<18*24;i++){
      g.now=g.ended+i/24
      resolveHarbour(g)
      g.prev.copy(g.pos)
    }
    assert.ok(g.pos.distanceTo(at)<1e-8,'unwanted nudge at '+[d,yaw])
  }
})

