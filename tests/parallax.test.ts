import test from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../src/game'
import {actions} from '../src/flight'
import {V} from '../src/math'
import {createMission,handPoint,LENS,REST,SEAT,GATE} from '../src/voyage/parallax/sim'
import {pose,Trace} from '../src/voyage/parallax/track'
import {createPilot} from '../tools/parallax-pilot'

function arrive(){
  const g=new Game(),m=createMission()
  g.start();g.advance(9)
  g.unlocked=true
  g.stage=6
  const origin=g.pos.clone()
  g.journey.enter(g,m,true)
  function until(condition:()=>boolean,timeout=25){
    const t=g.now
    while(!condition()&&g.now-t<timeout){g.advance(1/40);g.cues.length=0}
    assert.ok(condition(),'stalled in '+m.phase+' at '+g.pos.toArray()+' · '+m.hint)
  }
  return {g,m,origin,until}
}

test('Both grips, two age changes, replay, confluence and reflection work through inputs alone',()=>{
  for(const [fps,touch] of [[60,false],[12,true],[30,false]] as const){
    const {g,m,origin}=arrive(),pilot=createPilot(m)
    g.aimAssist=touch
    if(touch)g.motion=0
    const visited=new Set<number>()
    const t=g.now
    while(g.mission&&g.now-t<115){
      visited.add(m.phase)
      pilot.tick(g,1/fps)
      g.advance(1/fps)
      assert.ok(Number.isFinite(g.pos.lengthSq()))
      assert.ok(g.pos.z>=GATE.z+37||m.phase>=8)
      g.cues.length=0
    }
    assert.deepEqual([...visited],[0,1,2,3,4,5,6,7,8,9,10])
    assert.ok(m.complete&&g.now-t>60&&g.now-t<115)
    assert.equal(g.mission,null)
    assert.equal(g.journey.done.has('parallax'),true)
    assert.ok(g.pos.distanceTo(origin)<2)
    assert.equal(g.stage,6)
    assert.equal(g.age,1)
  }
})

test('Gravity has inertia, recorded paths preserve actual deviations and an early shift is recoverable',()=>{
  const {g,m,until}=arrive()
  g.input.focus=true
  until(()=>g.distance<30)
  g.press('KeyX')
  assert.equal(m.carrying,-1)
  g.press('Digit1');g.press('Mouse2')
  assert.equal(m.carrying,0)
  assert.ok(m.stone[0].equals(REST[0]))
  g.advance(.11)
  assert.ok(m.stone[0].distanceTo(REST[0])>.1)
  assert.ok(m.stone[0].distanceTo(REST[0])<15)
  g.input.strafe=1;g.input.fire=true
  g.advance(.61)
  const tape=m.tracks[0],sample=tape.frames[tape.frames.length-1]
  g.input.fire=false;g.input.strafe=0
  g.press('Digit3')
  until(()=>g.distance<22)
  assert.equal(m.phase,1)
  assert.equal(m.carrying,0)
  g.press('Digit1')
  until(()=>m.seated)
  assert.equal(m.phase,2)
  assert.ok(m.stone[0].equals(SEAT[0]))
  assert.ok(tape.frames.some(a=>a.fire>.5))
  const out=pose()
  const k=tape.frames[tape.knot].time
  tape.at((sample.time-k)/(k-tape.frames[0].time),out)
  assert.ok(out.p.distanceTo(sample.p)<1e-5)
  assert.ok(out.weight.distanceTo(sample.weight)<1e-5)
  assert.ok(Math.abs(out.turn.dot(sample.turn))>.99999)
  tape.at(0,out)
  assert.ok(out.weight.distanceTo(LENS)<13)
  tape.at(1,out)
  assert.ok(out.weight.equals(SEAT[0]))
  g.press('KeyQ')
  assert.equal(m.phase,3)
  assert.ok(m.echoes[0].p.distanceTo(out.p)<1e-7)
})

test('The blue lock follows displacement of the recorded weight, including stasis and reversal',()=>{
  const {g,m,until}=arrive()
  g.input.focus=true;g.input.boost=true
  g.press('Digit1')
  until(()=>g.distance<31)
  g.press('Mouse2')
  until(()=>m.seated)
  g.press('KeyQ')
  until(()=>g.distance<32)
  g.press('Mouse2')
  assert.equal(m.carrying,-1)
  assert.equal(m.shutter,0)
  const old=m.echoes[0].p.clone()
  g.input.rewind=true
  until(()=>m.shutter>.96,4)
  assert.ok(m.echoes[0].p.distanceTo(old)>58)
  const stop=m.echoes[0].p.clone(),load=m.stone[0].clone()
  g.input.rewind=false;g.press('KeyF')
  g.advance(.47)
  assert.ok(stop.distanceTo(m.echoes[0].p)<1e-7)
  assert.ok(load.distanceTo(m.stone[0])<1e-7)
  g.press('KeyF')
  until(()=>m.shutter===0,5)
  assert.equal(m.phase,3)
  g.input.rewind=true
  until(()=>m.shutter>.92)
  g.input.rewind=false
  // A thumb must be able to leave the rewind button and cross to grip.
  g.advance(.62)
  assert.ok(m.shutter>=.83)
  g.press('KeyX')
  assert.equal(m.phase,4)
  assert.equal(m.carrying,1)
  until(()=>m.seated)
  assert.equal(m.shutter,1)
})

test('A missed crossing recurs, only a double catch can merge, and a solved fold survives rewind',()=>{
  const {g,m,until}=arrive()
  const pilot=createPilot(m)
  while(m.phase<7&&g.now<100){pilot.tick(g,1/60);g.advance(1/60)}
  assert.equal(m.phase,7)
  Object.assign(g.input,actions());g.input.focus=true
  until(()=>g.distance<45)
  g.press('KeyF');g.press('KeyE')
  assert.equal(m.phase,7)
  g.press('KeyF')
  until(()=>m.aligned)
  g.press('KeyE')
  assert.equal(m.phase,7)
  until(()=>!m.aligned)
  g.input.rewind=true
  until(()=>m.aligned)
  g.input.rewind=false
  g.press('KeyF');g.advance(.17)
  const before=m.echoes.map(e=>e.p.clone())
  const wake=m.wake.slice()
  g.advance(.36)
  assert.ok(m.echoes.every((e,k)=>e.p.distanceTo(before[k])<1e-6))
  assert.deepEqual(m.wake,wake)
  g.press('KeyE')
  assert.equal(m.phase,8)
  g.input.rewind=true;g.advance(1.26)
  assert.equal(m.phase,8)
  assert.ok(m.opening>0)
  g.input.rewind=false
  until(()=>m.phase===9)
  g.press('KeyE')
  assert.equal(m.complete,false)
  // Travel back through the open seam. Following our own reflection
  // from outside the aperture should still lead through the opening.
  g.input.forward=-1
  until(()=>g.pos.z>GATE.z+68)
  g.input.forward=0
  g.input.focus=false;g.input.strafe=1
  until(()=>Math.abs(g.pos.x)>133)
  g.input.strafe=0;g.input.focus=true
  assert.ok(m.objective.z>GATE.z-81&&m.objective.z<GATE.z)
  until(()=>g.distance<39)
  const p=m.reflection.clone(),view=g.pos.clone()
  g.input.strafe=.5;g.advance(.18)
  assert.ok(Math.abs(m.reflection.x-p.x-(g.pos.x-view.x))<1e-6)
  assert.ok(Math.abs(m.reflection.z-p.z+(g.pos.z-view.z))<1e-6)
  g.press('KeyE')
  assert.equal(m.complete,true)
})

test('The sealed seam and both metal shafts have contact even on a boosted approach',()=>{
  const {g,m}=arrive()
  g.input.forward=1
  g.input.boost=true
  g.pos.set(0,0,GATE.z+52)
  g.advance(.71)
  assert.ok(g.pos.z>=GATE.z+37)
  assert.equal(m.phase,0)
  g.input.forward=0
  for(const seat of SEAT){
    const shaft=seat.clone().sub(LENS).normalize()
    const mid=seat.clone().addScaledVector(shaft,66)
    g.pos.copy(mid);g.pos.y+=.37
    g.vel.setScalar(0);g.advance(.02)
    assert.ok(g.pos.distanceTo(mid)>12)
  }
})

test('Long flights retain both causal samples in bounded storage',()=>{
  const tape=new Trace(),{g}=arrive()
  for(let i=0;i<40000;i++){
    g.now+=.1
    g.pos.set(i,0,0)
    tape.record(g,V(0,i,0),i===1777,i===39999)
  }
  assert.ok(tape.frames.length<=8192)
  const out=pose()
  tape.at(0,out);assert.equal(out.p.x,1777)
  tape.at(-1,out);assert.equal(out.p.x,0)
  tape.at(1,out);assert.equal(out.p.x,39999)
})

test('Two tracked palms anchor independently of camera yaw and preserve flat-screen offsets',()=>{
  const {g}=arrive()
  g.look(418,-166)
  const out=V(),base=g.pos.clone()
  handPoint(out,g,'grip',1.24,-.58,-.36)
  const expected=base.clone().addScaledVector(g.forward,1.24)
    .addScaledVector(g.right,-.58).addScaledVector(g.up,-.36)
  assert.ok(out.distanceTo(expected)<1e-8)
  g.spatial={front:g.forward.clone(),right:g.right.clone(),grip:V(-.31,-.22,-.38),fire:V(.24,-.05,-.49)}
  const old=g.spatial.grip.clone()
  for(const side of ['grip','fire'] as const){
    handPoint(out,g,side,1.39,.68,-.47)
    assert.ok(out.distanceTo(base.clone().add(g.spatial[side]))<1e-8)
    g.look(312,172)
    handPoint(out,g,side,1.39,.68,-.47)
    assert.ok(out.distanceTo(base.clone().add(g.spatial[side]))<1e-8)
  }
  assert.ok(g.pos.equals(base)&&g.spatial.grip.equals(old))
})
