import test from 'node:test'
import assert from 'node:assert/strict'
import type { Vector3 } from 'three'
import { Game } from '../src/game'
import { actions } from '../src/flight'
import { V, Z, tau } from '../src/math'
import { createMission } from '../src/voyage/pelagos/sim'
import { axis,first,last,orbit,orbitLimit,relay,spindle } from '../src/voyage/pelagos/frame'
import { blocks } from '../src/voyage/pelagos/plots'
import { createPilot } from '../tools/pelagos-pilot'

function begin(touch=false){
  const g=new Game(),m=createMission()
  g.start()
  g.advance(9)
  g.unlocked=true
  g.stage=2
  g.aimAssist=touch
  if(touch)g.motion=0
  const origin=g.pos.clone()
  g.journey.enter(g,m,true)
  function until(ok:()=>boolean,limit=12){
    const start=g.now
    while(!ok()&&g.now-start<limit){
      g.advance(1/30)
      g.cues.length=0
    }
    assert.ok(ok(),'Pelagos phase '+m.phase+' stalled at '+g.distance.toFixed(1)+' m')
  }
  return {g,m,origin,until}
}
function face(g:Game,direction:Vector3){
  const {x,y,z}=direction
  g.yaw=Math.atan2(x,-z)
  g.pitch=Math.atan2(y,Math.hypot(x,z))
  g.aim()
}

test('A controls-only rescue returns to the same point in the campaign',()=>{
  for(const hz of [12,60,90]){
    const {g,m,origin}=begin(hz===12)
    const pilot=createPilot(m)
    const phases=new Set<number>(),ages=new Set<number>()
    const start=g.now
    let locked=false
    while(g.mission&&g.now-start<104){
      phases.add(m.phase)
      ages.add(g.age)
      pilot.tick(g,1/hz)
      g.advance(1/hz)
      if(m.ready&&g.mode===1&&m.relativeSpeed<7.5&&m.separation<5.7)locked=true
      if(m.phase>=3)assert.ok(m.mirror.p.distanceTo(m.dock)<1e-7)
      g.cues.length=0
    }
    assert.ok(locked&&m.complete&&m.aligned)
    assert.deepEqual(Array.from(phases),[0,1,2,3,4])
    assert.deepEqual(Array.from(ages),[1,0,2])
    assert.ok(g.now-start>70&&g.now-start<100)
    assert.equal(g.mission,null)
    assert.ok(g.journey.done.has('pelagos'))
    assert.ok(g.pos.distanceTo(origin)<2)
    assert.equal(g.stage,2)
    assert.equal(g.age,1)
  }
})

test('Follow also works without stasis at normal and boosted speed',()=>{
  for(const boost of [false,true]){
    const {g,m,until}=begin()
    let approach=0
    until(()=>{
      const i=g.input
      Object.assign(i,actions())
      if(g.wrong)g.press('Digit'+(g.desiredAge!+1))
      i.focus=true
      i.boost=boost
      i.fire=m.phase===0
      i.grab=m.phase===1||m.phase===2&&!m.ready||m.phase===3
      i.absorb=m.phase===4
      if(m.phase===2&&m.separation<14){
        // The stowed dish must clear the moving inner rim without clipping.
        const p=m.mirror.p.clone().sub(m.dock).applyQuaternion(m.socket.clone().invert())
        assert.ok(Math.hypot(p.x,p.y)<2.6)
        assert.ok(m.socket.angleTo(m.mirror.q)<.14)
        approach++
      }
      return m.complete
    },90)
    assert.ok(approach>5)
    assert.equal(g.mode,0)
    assert.equal(m.spin,1)
    assert.equal(m.gravity,1)
  }
})

test('Stasis arrests the tracking fork and the inner collar during approach',()=>{
  const {g,m,until}=begin()
  g.input.focus=g.input.fire=g.input.grab=true
  g.press('Digit1')
  until(()=>m.phase===1,19)
  g.input.fire=false
  g.press('Digit2')
  until(()=>m.phase===2&&g.pos.distanceTo(m.dock)<200,31)
  const fork=m.trunnion.clone(),collar=m.socket.clone()
  g.press('KeyF')
  g.advance(.67)
  assert.ok(fork.angleTo(m.trunnion)<1e-6)
  assert.ok(collar.angleTo(m.socket)<1e-6)
  g.press('KeyF')
  g.advance(.67)
  assert.ok(fork.angleTo(m.trunnion)>.001)
  assert.ok(collar.angleTo(m.socket)>.001)
})

test('The folded mirror and the Future tramway have their own solid volumes',()=>{
  const {g,m}=begin()
  g.pos.copy(m.mirror.p).addScaledVector(Z.clone().applyQuaternion(m.mirror.q),-5)
  g.advance(.01)
  assert.ok(g.pos.distanceTo(m.mirror.p)>7)
  const passage=orbit(last+3.5*(first+tau-last)/14,446,28)
  g.pos.copy(passage)
  g.advance(.02)
  assert.ok(g.pos.distanceTo(passage)<.001)
  g.press('Digit3')
  g.advance(.02)
  assert.ok(g.pos.distanceTo(passage)>8)
})

test('Free drift, attitude and the moving dock reverse together. Stasis halts all three.',()=>{
  const {g,m,until}=begin()
  g.press('Digit1')
  g.press('Mouse0')
  assert.equal(m.phase,0)
  g.input.focus=true
  until(()=>g.distance<70)
  g.press('Digit2')
  g.press('KeyZ')
  assert.equal(m.phase,0)
  g.press('Digit1')
  g.advance(.21)
  g.press('KeyZ')
  assert.equal(m.phase,1)
  g.input.focus=false
  g.advance(.7)
  const position=m.mirror.p.clone(),attitude=m.mirror.q.clone(),dock=m.dock.clone()
  g.advance(.8)
  assert.ok(m.mirror.p.distanceTo(position)>2)
  g.input.rewind=true
  g.advance(.5)
  g.input.rewind=false
  g.press('KeyF')
  g.advance(.91)
  assert.ok(m.mirror.p.distanceTo(position)<1e-7)
  assert.ok(m.mirror.q.angleTo(attitude)<1e-6)
  assert.ok(m.dock.distanceTo(dock)<1e-7)
  g.input.grab=true
  g.input.focus=true
  g.advance(.44)
  assert.equal(m.phase,1)
  g.press('Digit2')
  until(()=>m.phase===2)
  g.press('KeyF')
  g.advance(.63)
  g.input.grab=false
  g.advance(.05)
  assert.equal(m.phase,1)
  assert.ok(m.mirror.v.length()>1)
  g.input.grab=true
  until(()=>m.phase===2)
})

test('The rail takes signed angular work, never passive time or a radial dive',()=>{
  const {g,m}=begin()
  m.phase=3
  m.spin=.42
  g.pos.copy(orbit(.7,359,12))
  g.input.grab=true
  g.input.fast=true
  g.advance(1)
  assert.equal(m.spin,.42)
  face(g,orbit(.7,-1,0))
  g.input.forward=1
  g.advance(.69)
  assert.ok(Math.abs(m.spin-.42)<1e-8)
  face(g,orbit(.7+Math.PI*.5,1,0))
  g.advance(.75)
  assert.ok(m.spin>.438)
  g.input.forward=-1
  g.advance(1.3)
  assert.ok(m.spin<.42)
  assert.ok(m.gravity>0&&m.gravity<1)
})

test('The solar focus requires the Future and the optical axis must hit the hub',()=>{
  const {g,m}=begin()
  m.phase=4
  m.spin=1
  g.pos.copy(relay).addScaledVector(axis,-25)
  face(g,V().subVectors(spindle,g.pos))
  g.advance(.06)
  g.press('KeyE')
  assert.equal(m.complete,false)
  g.press('Digit3')
  face(g,V().subVectors(spindle,g.pos).add(orbit(0,91,0)))
  g.advance(.04)
  assert.ok(m.focusing&&Math.abs(m.focusError-91)<1e-7)
  g.press('KeyE')
  assert.equal(m.complete,false)
  face(g,V().subVectors(spindle,g.pos).add(orbit(0,26,0)))
  g.advance(.04)
  assert.ok(m.aligned)
  g.press('KeyE')
  assert.ok(m.complete)
})

test('Follow can retrieve a payload behind the deck and rejoin the rail from outside',()=>{
  const {g,m,until}=begin()
  g.pos.copy(orbit(-.58,236,1000))
  m.phase=1
  m.mirror.p.copy(orbit(-.25,995,-168))
  m.mirror.release(g,false)
  g.input.grab=g.input.focus=true
  until(()=>m.phase===2,54)
  m.phase=3
  g.pos.copy(orbit(.98,784,-239))
  g.vel.setScalar(0)
  until(()=>m.phase===4,57)
})

test('The breach opens in the Present. The pressure shell, towers and orbit bound are solid.',()=>{
  const {g,m}=begin()
  const opening=orbit((first+last+tau)/2,451,0)
  g.pos.copy(opening)
  g.advance(.03)
  assert.ok(g.pos.distanceTo(opening)<.001)
  g.press('Digit1')
  g.advance(.02)
  assert.ok(g.pos.distanceTo(opening)>22)
  const tower=blocks.find(b=>b.height>28)!
  const roof=orbit(tower.angle+m.angle,430-tower.height+3,tower.z)
  g.pos.copy(roof)
  g.advance(.02)
  assert.ok(g.pos.distanceTo(roof)>3)
  g.pos.set(0,0,2121)
  g.advance(.01)
  assert.ok(Math.abs(g.pos.length()-orbitLimit)<1e-6)
})

test('Free cargo stays outside the occupied pressure shell',()=>{
  const {g,m}=begin()
  const centre=orbit(.68,451,15)
  m.phase=1
  m.mirror.p.copy(centre)
  m.mirror.release(g,false)
  g.advance(.05)
  assert.ok(m.mirror.p.distanceTo(centre)>36)
})
