import assert from 'node:assert/strict'
import test from 'node:test'
import {Game} from '../src/game'
import {caps} from '../src/flight'
import {SEED,V} from '../src/math'

function awake(){
  let g=new Game();g.start();g.advance(9);return g
}
test('the player can steer on the first frame and catch debris within five seconds',()=>{
  const g=new Game();g.start()
  g.look(15,4);g.input.strafe=1
  g.advance(1/60)
  assert.ok(g.yaw>0 && g.pitch<0 && g.vel.x>0)
  g.advance(4)
  assert.equal(g.mode,1)
  let positions=g.bodies.map(b=>b.p.clone()),t=g.world,pos=g.pos.clone()
  g.advance(1.15)
  assert.equal(g.world,t)
  assert.ok(g.pos.distanceTo(pos)>10)
  g.bodies.forEach((b,i)=>assert.ok(positions[i].equals(b.p)))
  g.advance(4);assert.equal(g.mode,0)
})
test('free flight, braking and boost are stable at several step sizes',()=>{
  for(const fps of [12,30,60,144])for(const [key,axis] of [['forward',V(0,0,-1)],['lift',V(0,1,0)],['strafe',V(1)]] as const)for(const sign of [-1,1]){
    const g=awake()
    g.input[key]=sign
    const start=g.pos.clone()
    for(let i=0;i<fps;i++)g.advance(1/fps)
    const distance=g.pos.clone().sub(start).dot(axis)*sign
    assert.ok(distance>27.7&&distance<29.6)
    const v=g.speed
    g.input[key]=0;g.advance(1)
    assert.ok(g.speed<.05*v)
    g.input[key]=sign;g.input.boost=true;g.advance(.55)
    assert.ok(g.speed>88)
  }
})
test('stasis and pause preserve time and camera with no drift on resume',()=>{
  let g=awake()
  g.press('KeyF');g.advance(.7);assert.equal(g.mode,1)
  let t=g.world;g.advance(.86);assert.equal(g.world,t)
  g.press('KeyF');g.advance(.1);assert.ok(g.world>t)
  g.pause();t=g.world
  const x=g.pos.clone()
  g.advance(6);g.look(200,22)
  assert.equal(g.world,t);assert.ok(x.equals(g.pos));assert.equal(g.yaw,0)
  g.resume();g.advance(.05);assert.ok(g.world>t)
})
test('focus guides the player even when the objective begins behind them',()=>{
  let g=awake();g.look(1294,-122)
  g.input.focus=true;g.advance(4)
  assert.ok(g.pos.distanceTo(SEED)<20)
})
test('capital ships deflect a boosting approach',()=>{
  const g=awake(),h=caps[0]
  const middle=h.a.clone().addScaledVector(h.axis,h.len*.5)
  const n=V().crossVectors(h.axis,V(0,1,0)).normalize()
  g.pos.copy(middle).addScaledVector(n,35)
  g.vel.copy(n).multiplyScalar(-113)
  g.yaw=Math.atan2(-n.x,n.z)
  g.input.forward=1;g.input.boost=true
  g.advance(.55)
  assert.ok(g.pos.distanceTo(middle)>=h.radius*.8)
  assert.ok(g.cues.some(c=>c.kind==='impact'))
})

test('four courier modules break in flight and their separation reverses',()=>{
  const g=new Game()
  const parts=g.bodies.filter(b=>b.type>=7&&b.type<=10)
  assert.equal(parts.length,4)
  const distance=()=>parts[0].p.distanceTo(parts[3].p)
  const initial=distance()
  g.advance(15.2);g.start();g.advance(3.13)
  assert.ok(Math.abs(distance()-initial)<1e-6)
  g.advance(.8)
  assert.ok(distance()>initial+.5)
  assert.equal(g.mode,1)
  const x=distance()
  g.advance(.86)
  assert.equal(distance(),x)
  g.input.rewind=true;g.advance(.62)
  assert.ok(Math.abs(distance()-initial)<1e-4)
})

import {itinerary} from '../src/voyage/route'
test('exhausted rewind holds a steady instant in every chapter until released',()=>{
  for(const factory of Object.values(itinerary)){
    const g=awake()
    g.unlocked=true
    g.journey.enter(g,factory(),true)
    g.advance(1.24)
    g.cues.length=0
    g.input.rewind=true
    g.advance(1.8)
    assert.equal(g.mode,-1)
    assert.equal(g.journey.rewind,0)
    const t=g.world
    g.advance(1.12)
    assert.equal(g.world,t)
    assert.equal(g.cues.filter(c=>c.kind==='reverse').length,1)
    assert.equal(g.cues.filter(c=>c.kind==='normal').length,0)
    g.input.rewind=false
    g.advance(.64)
    assert.ok(g.world>t+.6)
    assert.equal(g.cues.filter(c=>c.kind==='normal').length,1)
  }
})
