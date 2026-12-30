import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../src/game'
import {V,SEED,SEAL,SOURCE,IRIS,GATE_DIR} from '../src/math'

function runTo(g:Game,stage:number,dt=1/60,boost=false){
  let last=g.stage
  let t=g.elapsed
  const start=t
  while(g.stage<stage&&g.elapsed-start<165){
    const combat=g.inBattle,d=g.distance
    if(g.wrong)g.press('Digit'+(g.desiredAge!+1))
    g.input.focus=true;g.input.boost=boost&&d>81
    g.input.fire=combat||g.stage===2&&d<119
    if([0,1,5].includes(g.stage)&&d<24)g.press('KeyE')
    g.advance(dt)
    if(g.stage!==last){
      last=g.stage;t=g.elapsed
    }
    if(g.elapsed-t>36)break
  }
  g.input.fire=false;g.input.focus=false;g.input.boost=false
  assert.equal(g.stage,stage,JSON.stringify({stage:g.stage,age:g.age,time:g.elapsed,dist:g.distance,position:g.pos.toArray(),hp:g.hp,deaths:g.deaths,armor:g.armor,rem:g.activeWing.map(e=>e.hp),dialog:g.line,wait:g.patience}))
}
function start(){
  let g=new Game()
  g.start();g.advance(8.6);return g
}
test('a complete flight using only controls, at three frame cadences',()=>{
  for(const [fps,boost] of [[12,true],[45,false],[120,true]] as const){
    const g=start()
    runTo(g,9,1/fps,boost)
    assert.equal(g.stage,9)
    assert.equal(g.armor,3)
    assert.equal(g.sealHP,0)
    assert.ok(g.ended>g.entered)
    assert.ok(g.elapsed<110)
  }
})
test('a cause cannot be bypassed or repeated by changing ages',()=>{
  const g=start()
  g.press('Digit1')
  assert.equal(g.age,1)
  g.pos.copy(IRIS);g.advance(.03)
  assert.equal(g.stage,0)
  g.pos.copy(SEED);g.press('KeyE');g.advance(.61)
  for(let i=0;i<30;i++)g.press('KeyQ')
  assert.equal(g.age,1);assert.ok(g.pos.equals(SEED))
  g.pos.copy(SOURCE);g.press('KeyE')
  assert.equal(g.stage,1)
  g.press('Digit1');g.press('KeyE');g.advance(.6)
  assert.equal(g.stage,2)
  g.pos.copy(SEAL).add(V(0,0,40));g.yaw=g.pitch=0;g.aim()
  g.input.fire=true;g.advance(1.8)
  assert.equal(g.sealHP,85)
  g.press('Digit2');g.advance(1.8)
  assert.equal(g.stage,3)
  g.input.fire=false
  g.pos.copy(IRIS);g.advance(.1)
  assert.equal(g.stage,3)
  g.press('Digit3');g.pos.copy(IRIS).addScaledVector(GATE_DIR,-6)
  g.vel.copy(GATE_DIR).multiplyScalar(113);g.input.focus=g.input.boost=true
  g.advance(.16)
  assert.equal(g.stage,4)
})
test('stasis preserves attack timers and active projectiles, reversal restores them',()=>{
  const g=start();runTo(g,4)
  g.advance(3.09)
  const projectile=g.shots.find(s=>s.life>0)
  assert.ok(projectile)
  const p=projectile.p.clone()
  const t=g.actors[1].clock
  g.press('KeyF');g.advance(.73)
  assert.equal(g.actors[1].clock,t)
  assert.ok(projectile.p.equals(p))
  g.press('KeyF');g.advance(.21)
  g.input.rewind=true;g.advance(.13)
  assert.ok(projectile.p.distanceTo(p)<1.3)
})
test('wrong-age attacks fail, death preserves progression, a new body can finish the fight',()=>{
  const g=start();runTo(g,6)
  g.input.focus=true
  g.press('Digit2')
  g.advance(3)
  g.input.fire=true;g.advance(1.2)
  assert.equal(g.boss.hp,g.boss.max)
  g.press('Digit1');g.advance(.62)
  assert.ok(g.boss.hp<g.boss.max)
  const health=g.boss.hp
  g.invuln=0;g.damage(150)
  assert.equal(g.stage,6);assert.equal(g.deaths,1);assert.equal(g.hp,100)
  assert.equal(g.boss.hp,health);assert.equal(g.sealHP,0)
  runTo(g,9)
})
test('the Interval waits for restraint and restarts the count when the player attacks',()=>{
  const g=start();runTo(g,8)
  g.input.focus=true;g.advance(10)
  assert.ok(g.patience>3)
  g.input.fire=true;g.advance(3);assert.equal(g.patience,0)
  g.input.fire=false;g.advance(7);assert.equal(g.stage,9)
})

test('a locked target can be orbited in stasis without breaking aim',()=>{
  const g=start();runTo(g,4)
  g.input.focus=true;g.advance(1.34)
  g.press('KeyF');g.advance(.12)
  const previous=g.pos.clone(),t=g.world,enemy=g.nextFoe!
  g.input.strafe=1
  g.advance(.48)
  assert.ok(g.pos.distanceTo(previous)>8.6)
  assert.ok(g.forward.dot(enemy.p.clone().sub(g.pos).normalize())>.92)
  assert.equal(g.world,t)
})

test('a returned bolt is frozen, reversible and dangerous to its sender',()=>{
  const g=start();runTo(g,4)
  const a=g.nextFoe!
  const bullet=g.shots[47]
  g.yaw=0;g.pitch=0;g.aim()
  g.pos.copy(a.p).add(V(0,0,35));g.vel.set(0,0,0)
  bullet.age=g.age;bullet.life=3.2
  bullet.p.copy(g.pos).add(V(0,0,-13))
  bullet.v.set(0,0,32)
  g.advance(.04)
  g.press('KeyF');g.advance(.13)
  const at=bullet.p.clone()
  g.input.grab=true;g.press('KeyX');g.advance(.2)
  assert.ok(bullet.returned&&bullet.v.z<0&&bullet.p.equals(at))
  assert.equal(g.held,-1)
  g.input.grab=false
  g.press('KeyF');g.advance(.032)
  g.input.rewind=true;g.advance(.023)
  assert.ok(!bullet.returned&&bullet.v.z>0)
  g.input.rewind=false
  g.press('Mouse2');g.advance(.19)
  assert.equal(bullet.life,0)
  assert.equal(a.hp,0)
  assert.equal(g.hp,100)
})

test('the moving blades stay closed under stasis until time is released',()=>{
  const g=start();runTo(g,3)
  g.press('Digit3')
  g.input.focus=false;g.vel.set(0,0,0)
  while(g.gateWidth>1)g.advance(.01)
  g.pos.copy(IRIS).addScaledVector(GATE_DIR,-6)
  g.press('KeyF');g.input.focus=true;g.advance(.77)
  assert.equal(g.stage,3)
  assert.ok(g.pos.distanceTo(IRIS)>4.5)
  g.press('KeyF');g.advance(2)
  assert.equal(g.stage,4)
})

test('a thrown piece breaks the exposed heart without firing the lance',()=>{
  const g=start();runTo(g,2)
  g.press('Digit2')
  g.input.focus=true;g.advance(3.62)
  const b=g.bodies[0]
  b.p.copy(g.pos).addScaledVector(g.forward,10);b.life=1;b.mass=2
  g.input.grab=true;g.advance(.62)
  assert.ok(g.held>=0)
  g.input.grab=false;g.advance(.85)
  assert.equal(g.stage,3)
  assert.ok(!g.cues.some(c=>c.kind==='fire'))
})
