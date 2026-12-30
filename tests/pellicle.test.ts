import test from 'node:test'
import assert from 'node:assert/strict'
import {Quaternion,type Vector3} from 'three'
import {Game} from '../src/game'
import {actions} from '../src/flight'
import {V,X,Z} from '../src/math'
import {createMission} from '../src/voyage/pellicle/sim'
import {body,islands,onLeaf,unfold} from '../src/voyage/pellicle/canopy'
import {bore,current,direction,eye,fibre,inner,lid,lumen,nerve,outer,root,sea,shell,source,tangent} from '../src/voyage/pellicle/frame'
import {createPilot} from '../tools/pellicle-pilot'

function begin(){
  const g=new Game()
  g.start()
  g.advance(9)
  g.unlocked=true
  g.stage=3
  const origin=g.pos.clone()
  const m=createMission()
  g.journey.enter(g,m,true)
  function at(p:Vector3){
    g.pos.copy(p)
    g.prev.copy(p)
    g.vel.setScalar(0)
  }
  function face(v:Vector3){
    g.yaw=Math.atan2(v.x,-v.z)
    g.pitch=Math.atan2(v.y,Math.hypot(v.x,v.z))
    g.aim()
  }
  function until(ok:()=>boolean,limit=16){
    const start=g.now
    while(!ok()&&g.now-start<limit){
      g.advance(1/30)
      g.cues.length=0
    }
    assert.ok(ok(),'Pellicle phase '+m.phase+' stalled at '+g.distance.toFixed(2)+' m')
  }
  return {g,m,at,face,until,origin}
}

test('The controls-only pilot crosses all eight phases, hears four transmissions and returns to the Iris',()=>{
  for(const hz of [12,60,90]){
    const {g,m,origin}=begin()
    if(hz===12){g.aimAssist=true;g.motion=0}
    if(hz===90)g.spatial={front:V(0,0,-1),right:X,grip:V(-.31,-.27,-.57),fire:V(.36,-.18,-.62)}
    const p=createPilot(m),phases=new Set<number>(),calls=new Map<number,number>()
    const start=g.now
    let stopped=false
    while(g.mission&&g.now-start<158){
      phases.add(m.phase)
      p.tick(g,1/hz)
      g.advance(1/hz)
      if(m.phase===2&&g.mode===1)stopped=true
      for(const c of g.cues)if(c.kind==='voice')calls.set(c.value!,g.now-start)
      g.cues.length=0
    }
    assert.ok(m.complete&&stopped)
    assert.deepEqual([...phases],[0,1,2,3,4,5,6,7])
    assert.deepEqual([...calls.keys()],[15,16,17,18])
    const timings=[...calls.values()]
    for(let j=1;j<4;j++)assert.ok(timings[j]-timings[j-1]>7)
    assert.ok(g.now-start>99&&g.now-start<156)
    assert.ok(g.journey.done.has('pellicle'))
    assert.equal(g.mission,null)
    assert.equal(g.stage,3)
    assert.ok(g.pos.distanceTo(origin)<2)
    assert.equal(g.age,1)
  }
})

test('Two-button Follow and Grip can finish without stopping time, also at Boost speed',()=>{
  for(const boost of [false,true]){
    const {g,m,until}=begin()
    g.aimAssist=true
    g.motion=0
    until(()=>{
      Object.assign(g.input,actions())
      g.input.focus=true
      g.input.boost=boost
      if(m.phase===1)g.press('KeyE')
      g.input.grab=m.phase===2||m.phase===3||m.phase===4&&!m.tuned
      if(g.wrong)g.press('KeyQ')
      return m.complete
    },145)
    assert.equal(g.mode,0)
    assert.ok(m.passage>.94)
    assert.equal(g.age,2)
  }
})

test('The outer armour, breach walls, water and sealed pupil are solid',()=>{
  const {g,m,at}=begin()
  g.press('KeyE')
  assert.equal(m.phase,0)
  at(shell(1,.71,outer+1))
  g.advance(.02)
  assert.ok(g.pos.length()>=outer+4.9)
  at(shell(1,bore(1)-.001,1590))
  g.advance(.02)
  assert.ok(Math.abs(g.pos.length()-1590)<.01)
  assert.ok(Math.atan2(Math.hypot(g.pos.x,g.pos.y),g.pos.z)<bore(1)-.007)
  at(V(0,0,inner-94))
  g.advance(.02)
  assert.equal(m.phase,1)
  at(V(0,-681,0))
  g.advance(.04)
  assert.ok(g.pos.y>sea(0,0,g.world))
  at(eye.clone().addScaledVector(Z,-1))
  g.advance(.02)
  assert.ok(g.pos.z>eye.z)
  g.press('Digit3')
  g.advance(.02)
  assert.ok(g.pos.z>eye.z)
})

test('A wave is an expanding physical front. Stasis, a miss and a reversed catch all work.',()=>{
  const {g,m,at,until}=begin()
  at(source.clone().addScaledVector(Z,349))
  g.advance(.03)
  g.press('KeyE')
  g.advance(.91)
  g.press('KeyF')
  g.advance(.39)
  const stopped=m.pulse
  g.advance(.24)
  assert.equal(m.pulse,stopped)
  g.press('KeyF')
  until(()=>m.missed,9)
  assert.equal(m.phase,2)
  g.press('KeyX')
  assert.equal(m.phase,2)
  g.input.rewind=true
  until(()=>m.audible)
  g.press('KeyX')
  assert.equal(m.phase,3)
  assert.ok(m.caught.distanceTo(g.pos)<.001)
})

test('The pilot can recall a lost echo and intercept it far from the source',()=>{
  const {g,m,at,until}=begin()
  at(source.clone().addScaledVector(Z,516))
  g.advance(.02)
  g.input.absorb=true
  g.advance(.02)
  g.input.absorb=false
  until(()=>m.missed)
  g.press('KeyE')
  assert.ok(!m.missed)
  g.input.focus=g.input.grab=true
  until(()=>m.phase===3)
  assert.ok(g.pos.distanceTo(source)>204&&g.pos.distanceTo(source)<351)
})

test('Only a transverse stroke in the gold band wakes the Saint',()=>{
  const {g,m,at,face,until}=begin()
  m.phase=3
  at(nerve.clone().addScaledVector(Z,20))
  g.input.grab=true
  g.advance(.07)
  assert.equal(m.phase,4)
  face(tangent)
  g.input.forward=1
  g.advance(1.62)
  assert.ok(m.stretch<.01)
  g.input.grab=g.input.focus=false
  g.input.forward=0
  g.advance(.08)
  assert.equal(m.phase,3)
  at(nerve.clone().addScaledVector(Z,20))
  face(direction)
  g.input.grab=true
  g.input.forward=1
  until(()=>m.strained)
  assert.ok(!m.tuned)
  g.input.forward=0
  g.input.focus=true
  until(()=>m.tuned)
  g.input.grab=false
  g.advance(.01)
  assert.equal(m.phase,5)
  g.advance(.53)
  assert.ok(m.travel>0&&m.travel<.5)
  g.press('KeyF')
  g.advance(.03)
  const held=m.travel
  g.advance(.55)
  assert.equal(m.travel,held)
  g.press('KeyF')
  until(()=>m.phase===6)
  assert.ok(m.travel>=.5)
  assert.ok(g.wrong)
})

test('The strand rejects overlap and a close grip can draw from either side',()=>{
  for(const along of [-1,1]){
    const {g,m,at,until}=begin()
    m.phase=3
    at(nerve.clone().addScaledVector(direction,along*5))
    g.advance(.02)
    assert.ok(g.pos.distanceTo(nerve)>12)
    g.input.focus=g.input.grab=true
    until(()=>m.tuned,11)
    assert.ok(m.displacement.dot(direction)*along>199)
  }
})

test('The canopy turns with the eye. Follow skirts a root pressed against the lid.',()=>{
  const {g,m,at,until}=begin()
  const leaf=islands[0],q=new Quaternion(),nearest=V()
  unfold(0,0,q)
  const p=body(.58,0,leaf.length,leaf.width)
  p.x+=5
  at(p.applyQuaternion(q).add(leaf.origin))
  g.advance(.02)
  const local=g.pos.clone().sub(leaf.origin).applyQuaternion(q.clone().invert())
  const radius=onLeaf(local,0,nearest)
  assert.ok(local.distanceTo(nearest)>=radius-.15)
  const closed=q.clone()
  unfold(0,1,q)
  assert.ok(closed.angleTo(q)>.62)
  at(V(-532,-354,-1137))
  m.phase=6
  m.awake=1
  m.wakeAt=-9
  g.age=2
  g.input.focus=true
  until(()=>m.phase===7,26)
})

test('The propagating wave preserves the initial pluck and has two fixed ends',()=>{
  const offset=direction.clone().multiplyScalar(237)
  assert.ok(fibre(.5,offset,0).distanceTo(nerve.clone().add(offset))<1e-7)
  assert.ok(fibre(.5,offset,.5).distanceTo(nerve)<1e-7)
  for(const travel of [0,.1,.42,.84,1.069,2.55,3.31]){
    assert.ok(fibre(0,offset,travel).distanceTo(root)<1e-7)
    assert.ok(fibre(1,offset,travel).distanceTo(lid)<1e-7)
  }
})

test('The pressure stream bends. Shifting back closes the far end without stranding the pilot.',()=>{
  const {g,m,at,until}=begin()
  m.phase=7
  m.awake=1
  m.wakeAt=-9
  const position=current(.25)
  at(position.clone().addScaledVector(X,181))
  g.advance(.02)
  assert.ok(g.pos.distanceTo(position)<lumen(.25))
  g.input.focus=g.input.boost=true
  until(()=>m.passage>.99,19)
  g.advance(.75)
  assert.equal(m.complete,false)
  g.press('Digit3')
  until(()=>m.complete)
})

test('Follow can find the tear from behind the vessel',()=>{
  const {g,m,at,until}=begin()
  at(V(-55,37,-2437))
  g.input.focus=g.input.boost=true
  until(()=>m.phase===1,95)
  assert.ok(m.inside)
})
