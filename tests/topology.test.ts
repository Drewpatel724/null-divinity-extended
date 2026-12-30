import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../src/game'
import {SEED,SOURCE,SEAL,V} from '../src/math'
import {cisterns,refuge,cisternAge} from '../src/cisterns'
import {lockCenter,lockOrientation,lockRotation,lockOpening} from '../src/lock'

function unlocked(){
  const g=new Game()
  g.start()
  g.advance(8.9)
  g.pos.copy(SEED);g.press('KeyE')
  g.advance(.57)
  return g
}
test('a fallen reservoir can be crossed until its water returns',()=>{
  const g=unlocked(),c=cisterns[0]
  const place=c.p.clone().add(V(0,-2,.71))
  g.pos.copy(place)
  g.advance(.03)
  assert.ok(g.pos.distanceTo(place)<.005)
  assert.equal(cisternAge(g,0),1)
  g.press('Digit1')
  assert.equal(cisternAge(g,0),0)
  assert.ok(g.pos.distanceTo(c.p)>c.r)
  g.pos.copy(place)
  g.press('Digit3')
  assert.equal(cisternAge(g,0),2)
  assert.ok(g.pos.distanceTo(c.p)>c.r)
  g.press('Digit2')
  g.pos.copy(place);g.advance(.03)
  assert.ok(g.pos.distanceTo(place)<.005)
})
test('diversion preserves the inhabited refuge across later ages and rewind',()=>{
  const g=unlocked(),c=cisterns[refuge]
  const place=c.p.clone().add(V(0,-2,.71))
  g.pos.copy(SOURCE)
  g.press('Digit1');g.press('KeyE')
  assert.equal(g.stage,2)
  for(const k of ['Digit2','Digit3']){
    g.pos.copy(place)
    g.press(k)
    assert.equal(cisternAge(g,refuge),0)
    assert.notEqual(cisternAge(g,0),0)
    assert.ok(g.pos.distanceTo(c.p)>c.r)
  }
  g.input.rewind=true;g.advance(1.5)
  assert.equal(cisternAge(g,refuge),0)
  assert.equal(g.stage,2)
})
test('the broken lock has solid halves and an open flight line',()=>{
  const g=unlocked()
  g.pos.copy(SOURCE)
  g.press('Digit1');g.press('KeyE');g.press('Digit2')
  g.pos.copy(SEAL).add(V(0,0,40));g.yaw=g.pitch=0;g.aim()
  g.input.fire=true;g.advance(2.86);g.input.fire=false
  assert.equal(g.stage,3)
  assert.equal(lockOpening(g),1)
  for(let i=0;i<2;i++){
    const a=lockCenter(lockRotation(g,1),i)
    const center=V(-Math.sin(a)*38.5,Math.cos(a)*38.5,0).applyQuaternion(lockOrientation).add(SEAL)
    g.pos.copy(center);g.advance(.01)
    assert.ok(g.pos.distanceTo(center)>4.5)
  }
  g.press('Digit3')
  g.pos.copy(SEAL);g.vel.set(0,0,0)
  g.advance(.1)
  assert.ok(g.pos.distanceTo(SEAL)<.005)
  g.press('Digit1')
  assert.equal(lockOpening(g),0)
  assert.ok(g.pos.distanceTo(SEAL)>14)
})
