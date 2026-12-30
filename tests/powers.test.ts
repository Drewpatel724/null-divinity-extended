import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../src/game'
import { V,SEED } from '../src/math'
import {segmentHit} from '../src/gravity'

function active(){
  const game=new Game()
  game.start();game.advance(10)
  return game
}
test('rewind restores the positions on a five-second history and can branch',()=>{
  const g=active()
  const x=g.bodies[26].p.clone(),t=g.world
  g.advance(1.6)
  g.input.rewind=true;g.advance(1)
  assert.equal(g.mode,-1)
  assert.ok(Math.abs(g.world-t)<.02)
  assert.ok(g.bodies[26].p.distanceTo(x)<.025)
  g.input.rewind=false;g.input.fast=true
  g.advance(1)
  assert.ok(g.world-t>2.65)
  g.input.fast=false;g.input.rewind=true
  g.advance(5)
  const oldest=g.world
  g.advance(.44)
  assert.equal(g.world,oldest)
  g.input.rewind=false
  g.advance(.21);assert.ok(g.world>oldest)
})
test('a stellar seed pays once even if time is rewound',()=>{
  const g=active()
  g.press('KeyE');assert.equal(g.stage,0)
  g.pos.copy(SEED);g.press('KeyE')
  assert.equal(g.stage,1);assert.ok(g.unlocked)
  g.input.rewind=true;g.advance(.36)
  g.press('KeyE')
  assert.equal(g.cues.filter(e=>e.kind==='drain').length,1)
})
test('grip follows aim, thrown mass shatters on impact and displaces a neighbour',()=>{
  const g=active()
  for(const b of g.bodies)b.life=0
  const [a,b,c]=g.bodies
  a.life=b.life=c.life=1
  a.p.copy(g.pos).add(V(1,0,-21))
  b.p.copy(g.pos).add(V(0,0,-58))
  c.p.copy(g.pos).add(V(6,1,-58))
  for(const x of [a,b,c])x.v.set(0,0,0)
  g.input.grab=true;g.advance(.7)
  assert.equal(g.held,0)
  assert.ok(a.p.distanceTo(g.pos)<16)
  const old=a.p.clone();g.look(160,0);g.advance(.62)
  assert.ok(old.distanceTo(a.p)>2)
  g.look(-160,0);g.advance(.6)
  b.p.x=a.p.x*.72+g.pos.x*.28
  g.input.grab=false;g.advance(.08)
  assert.equal(g.held,-1)
  assert.ok(a.v.length()>150)
  g.advance(.36)
  assert.ok(!b.life&&!a.life)
  assert.ok(c.v.length()>5)
  assert.ok(g.cues.some(c=>c.kind==='burst'))
})
test('a fast shot cannot tunnel through the center of a target',()=>{
  assert.ok(segmentHit(V(-82),V(58),V(),.01))
  assert.ok(!segmentHit(V(-82),V(58),V(0,1,0),.1))
})
test('stasis halts loose objects but the hand can still lift one',()=>{
  const g=active();g.press('KeyF');g.advance(.2)
  const old=g.bodies.map(b=>b.p.clone())
  g.input.grab=true;g.advance(.44)
  assert.ok(g.held>=0)
  for(const [i,b] of g.bodies.entries()){
    if(i===g.held)assert.ok(old[i].distanceTo(b.p)>1)
    else assert.ok(old[i].equals(b.p))
  }
})
test('single fast clicks produce a shot even between physics frames',()=>{
  const g=active()
  g.press('Mouse0');g.press('Mouse0')
  assert.equal(g.cues.filter(c=>c.kind==='fire').length,1)
  g.advance(.23);g.press('Mouse0')
  assert.equal(g.cues.filter(c=>c.kind==='fire').length,2)
})

test('rewind restores spin and interpolates even between history samples',()=>{
  const g=active()
  const b=g.bodies[12]
  b.p.set(300,240,101);b.v.set(1,0,0)
  b.rot=0;b.spin=.4
  g.advance(.5)
  const known=g.world
  b.spin=4
  g.advance(.84)
  g.input.rewind=true
  g.advance(.95/1.6)
  assert.ok(Math.abs(g.world-(known-.11))<.0001)
  const p=b.p.x
  assert.ok(Math.abs(b.spin-.4)<.0001)
  g.advance(.003)
  assert.ok(Math.abs(b.p.x-p+.0048)<.0001)
  g.input.rewind=false
  const rot=b.rot
  g.advance(.32)
  assert.ok(Math.abs(b.rot-rot-.128)<.0001)
})
