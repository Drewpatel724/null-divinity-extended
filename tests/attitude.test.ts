import test from 'node:test'
import assert from 'node:assert/strict'
import {Euler,Quaternion} from 'three'
import {AIM_RATE, Flight, actions} from '../src/flight'
import {V,rng,tau} from '../src/math'
import {Game} from '../src/game'
import {GamepadPilot} from '../src/gamepad'
import {freeImpulse,localTurn,rollStep} from '../src/attitude'
import {itinerary} from '../src/voyage/route'

function space(rate=120){
  const g=new Flight()
  g.start()
  g.advance(11)
  g.input.coast=true
  g.advance(1/rate)
  return g
}

test('Free attitude crosses both poles and retains a right handed frame even after 30,000 non-commuting rotations',()=>{
  const g=space()
  const turn=new Quaternion()
  const rand=rng(7429)
  for(let k=0;k<30000;k++){
    const [y,p,r]=k<4?[0,Math.PI/2,0]:[rand(-1.1,1.1),rand(-1.4,1.4),rand(-.4,.4)]
    const len=Math.hypot(y,p,r)
    const axis=V(p,-y,r).normalize()
    turn.multiply(new Quaternion().setFromAxisAngle(axis,len)).normalize()
    localTurn(g,y,p,r)
    g.aim()
    const q=new Quaternion().setFromEuler(new Euler(g.pitch,-g.yaw,g.roll,'YXZ'))
    assert.ok(Math.abs(q.dot(turn))>1-1e-9,'Rotation at step '+k)
    for(const [point,expected] of [[V(0,0,-1),g.forward],[V(1),g.right],[V(0,1),g.up]]){
      assert.ok(point.applyQuaternion(turn).distanceTo(expected)<1e-7,'Unexpected roll at step '+k)
    }
    assert.ok(g.right.clone().cross(g.forward).dot(g.up)>.9999999)
  }
})

test('Gravity-free coast conserves its velocity when the pilot looks back to fire',()=>{
  const g=space()
  g.vel.set(0,0,-43)
  const start=g.pos.clone()
  g.look(Math.PI/AIM_RATE,0)
  assert.ok(g.forward.z>.9999)
  g.advance(1.32)
  assert.equal(g.vel.z,-43)
  assert.ok(Math.abs(g.pos.z-start.z+43*1.32)<1e-7)
  g.input.forward=1
  g.advance(.5)
  assert.ok(Math.abs(g.vel.z+14)<1e-7)
  g.input.forward=0
  g.input.coast=false
  g.advance(.98)
  assert.ok(g.vel.length()<.01)
})

test('Cross-axis impulse adds in the rolled glove basis, and the speed governor never removes inherited motion',()=>{
  const g=space()
  localTurn(g,0,0,Math.PI/2)
  g.aim()
  const v=V(0,0,-45.6)
  freeImpulse(g,v,1,0,0,0,.4)
  assert.ok(v.distanceTo(V(0,23.2,-45.6))<1e-7)
  freeImpulse(g,v,0,1,0,1,.2)
  assert.ok(v.distanceTo(V(-33,23.2,-45.6))<1e-7)
  v.set(0,0,-167)
  freeImpulse(g,v,0,0,1,1,.15)
  assert.equal(v.z,-167)
  freeImpulse(g,v,0,0,-1,1,.2)
  assert.equal(v.z,-134)
  // Thrust can bring a stranded pilot to rest even at the pole.
  g.input.lift=1
  g.advance(.4)
  assert.ok(g.vel.x< -22.9&&Math.abs(g.vel.y)<1e-8)
})

test('Crossing a pole within a single look input and braking while inverted preserves the ray',()=>{
  const g=space()
  g.look(0,-Math.PI*.873/AIM_RATE)
  const sight=g.forward.clone()
  assert.ok(Math.abs(g.roll)>3&&sight.z>.91)
  g.input.coast=false
  let steepest=0
  for(let k=0;k<540;k++){
    const up=g.up.clone()
    g.advance(1/120)
    assert.ok(g.forward.distanceTo(sight)<1e-8)
    steepest=Math.max(steepest,up.angleTo(g.up)*120)
  }
  assert.ok(steepest<2.735)
  assert.equal(g.free,false)
  assert.equal(g.roll,0)
  g.input.coast=true
  g.input.roll=1
  g.advance(.31)
  g.input.focus=true
  g.advance(3)
  assert.equal(g.roll,0)
  assert.equal(g.free,false)
})

test('Roll motor has the same integrated displacement at 24, 60, 90 and 144 Hz',()=>{
  for(const rate of [24,60,90,144]){
    let speed=0,angle=0
    for(let k=0;k<rate*4;k++){
      const [v,d]=rollStep(speed,k<rate?1:0,1/rate)
      speed=v
      angle+=d
    }
    assert.ok(Math.abs(angle-(1.82-1.82*(1-Math.exp(-9.5))*(1/9.5-1/11.6)))<1e-9)
    assert.ok(speed<1e-9)
  }
})

test('Follow, pause, headset entry and chapter launch cannot strand the suit upside down',()=>{
  const g=space()
  g.input.roll=1
  g.advance(1)
  const before=g.roll
  g.pause()
  g.advance(3)
  assert.equal(g.roll,before)
  g.resume()
  g.advance(3.5)
  assert.equal(g.roll,0)
  g.input.roll=1
  g.input.coast=true
  g.advance(1)
  g.spatial={front:V(0,0,-1),right:V(1),grip:V(-1),fire:V(1)}
  g.advance(.05)
  assert.equal(g.roll,0)
  assert.equal(g.drifting,false)
  assert.equal(g.rollRate,0)
  const game=new Game(itinerary)
  game.recall(2)
  game.input.roll=1
  game.input.coast=true
  game.advance(.35)
  assert.ok(game.roll>.25)
  game.input.roll=0
  game.input.coast=false
  game.advance(2.48)
  assert.equal(game.mission?.id,'pelagos')
  assert.equal(game.roll,0)
  assert.equal(game.free,false)
})

test('Shooting during a sideways roll keeps the bore and recoil aligned with the current target',()=>{
  const g=new Game()
  g.start()
  g.advance(12)
  g.input.coast=true
  g.advance(.12)
  localTurn(g,.2,-.33,tau*.4)
  g.aim()
  g.cues.length=0
  g.press('Mouse0')
  const e=g.cues.find(x=>x.kind==='fire')
  assert.ok(e?.at&&e.to)
  const from=e.at.clone().sub(g.pos)
  assert.ok(Math.abs(from.dot(g.right)-.77)<.001)
  assert.ok(Math.abs(from.dot(g.up)+.49)<.001)
  const aim=e.to.clone().sub(g.pos).normalize()
  assert.ok(aim.dot(g.forward)>.9999)
  assert.ok(g.recoil>0||g.barrelVelocity>0)
})

test('Controller coast and roll chords do not trigger Follow, reverse or acceleration',()=>{
  const p=new GamepadPilot()
  const buttons=Array.from({length:16},()=>({pressed:false,value:0}))
  const pad={buttons,index:0,mapping:'standard',connected:true,axes:[0,0,0,0]}
  const poll=(...keys:number[])=>{
    buttons.forEach((b,i)=>{b.pressed=keys.includes(i);b.value=+b.pressed})
    p.poll([pad])
    const a=actions()
    p.merge(a)
    assert.equal(a.focus||a.rewind||a.fast,false)
    return a
  }
  poll()
  assert.equal(poll(8,4).coast,true)
  assert.equal(poll(8,4,14).roll,1)
  assert.equal(poll(8,4,15).roll,-1)
  assert.equal(poll(4,15).roll,-1)
  assert.equal(poll(4).coast,true)
  assert.deepEqual(poll(),actions())
})
