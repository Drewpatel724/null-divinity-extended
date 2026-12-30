import test from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../src/game'
import {AIM_RATE,actions} from '../src/flight'
import {V,angleDiff,clamp} from '../src/math'
import {createMission} from '../src/voyage/shoal/sim'
import {COUNT} from '../src/voyage/shoal/fleet'
import {opening} from '../src/voyage/shoal/ward'
import {birdFlight} from '../tools/bird-flight'
import {createPilot} from '../tools/shoal-pilot'

function enter(fps:number,near=false){
  const g=new Game(),m=createMission(),dt=1/fps
  g.start();g.advance(9);g.stage=4;g.unlocked=true
  g.journey.enter(g,m,true)
  if(near){
    // A flight checkpoint just as Aster comes apart. Keep all the normal
    // movement, hull contact, fleet and time mechanics running afterwards.
    g.world=29.125;g.journey.rewind=5.8
    g.pos.set(72.41,12.28,-1261.11)
    g.vel.set(13.57,4.32,-45.84)
    g.prev.copy(g.pos)
    g.yaw=.288;g.pitch=.089;g.aim()
    m.phase=3;m.rupturedAt=g.world;m.breach=.056
    m.start(g)
  }
  const b=m.bird,fly=birdFlight(m),pilot=createPilot(m)
  const tick=()=>{
    if(!fly(g,dt))pilot.tick(g,dt)
  }
  const point=(target:typeof g.pos)=>{
    const d=V().subVectors(target,g.pos).normalize()
    g.look(angleDiff(g.yaw,Math.atan2(d.x,-d.z))/AIM_RATE,
      (g.pitch-Math.asin(clamp(d.y,-1,1)))/AIM_RATE)
  }
  const until=(done:()=>boolean,before?:()=>void,seconds=12)=>{
    const start=g.now
    while(!done()&&g.now-start<seconds){
      before?.()
      g.advance(dt)
    }
    assert.ok(done(),'timed out in '+m.task+' · '+m.hint)
  }
  return {g,m,b,dt,fly,pilot,point,until,tick}
}

test('The paper bird can be returned by ordinary flight and survives the fold with all 2,048 skiffs',()=>{
  const {g,m,b,tick,until}=enter(24)
  const start=g.now
  until(()=>m.phase===3,tick,42)
  g.cues.length=0
  until(()=>b.held,tick)
  assert.equal(m.paperBird,false)
  assert.match(m.task,/paper bird/i)
  until(()=>b.flying,tick)
  assert.equal(b.ready,true)
  const forecast=b.landing.clone()
  assert.ok(Math.abs(forecast.x)<opening.x&&Math.abs(forecast.y)<opening.y)
  assert.equal(b.returned,false)
  until(()=>b.returned,tick)
  // The release can land partway through a frame, after which the door
  // draws it deeper along Z. The impact in the plane must be exact.
  assert.ok(Math.hypot(b.local.x-forecast.x,b.local.y-forecast.y)<.002)
  assert.equal(b.available,false)
  assert.equal(m.phase,3)
  assert.equal(g.journey.paperBird,false)
  until(()=>g.now-b.reachedAt>1.24,tick)
  const tones=g.cues.filter(c=>['grip','watch','heal'].includes(c.kind))
  assert.deepEqual(tones.map(c=>c.kind==='watch'?c.value:c.kind),['grip',4,'heal',16,15,15])
  for(const [index,at] of [[3,.533],[4,.88],[5,.992]]){
    assert.ok(Math.abs(tones[index].time!-b.reachedAt-at)<.015)
    assert.ok(tones[index].at)
  }
  assert.ok(m.paperBird)
  until(()=>!g.mission,tick,88)
  assert.ok(g.now-start<95)
  assert.equal(m.rescued,COUNT)
  assert.equal(g.journey.rescued,COUNT)
  assert.ok(g.journey.paperBird)
})

test('A slower two-finger catch can wait for the blue cue in stasis and fly through the slot in fast time',()=>{
  const {g,m,b,until}=enter(12,true)
  g.aimAssist=true
  g.input.focus=true
  until(()=>b.available)
  g.advance(.37)
  g.input.grab=true
  until(()=>b.held)
  until(()=>b.ready&&g.speed<.3)
  g.advance(.44)
  assert.match(m.hint,/Release \[Grip\]/)
  g.press('KeyF')
  Object.assign(g.input,actions())
  g.advance(.11)
  assert.ok(b.flying)
  const where=b.position.clone(),world=g.world
  g.advance(.57)
  assert.equal(g.mode,1)
  assert.ok(b.position.equals(where))
  assert.equal(g.world,world)
  assert.equal(m.paperBird,false)
  g.input.fast=true
  until(()=>m.paperBird,undefined,1)
  assert.equal(g.mode,2)
  assert.equal(m.phase,3)
})

test('A throw with too much closing speed rebounds, stays within reach and can be retried',()=>{
  const {g,m,b,tick,point,until}=enter(60,true)
  until(()=>b.held&&b.tooFast&&g.pos.distanceTo(b.slot)<8.75,tick)
  const live=m.afloat
  g.input.grab=false
  g.advance(.054)
  assert.ok(b.flying&&!b.ready)
  until(()=>!b.flying)
  assert.equal(m.paperBird,false)
  assert.ok(b.velocity.z>0&&g.now-b.struckAt<.042)
  assert.ok(g.cues.some(c=>c.kind==='graze'))
  assert.match(m.hint,/Too fast/)
  g.input.focus=false
  g.advance(.604)
  assert.ok(b.position.distanceTo(g.pos)<12)
  g.input.grab=true
  until(()=>b.held,()=>point(b.position))
  g.input.focus=true
  until(()=>g.speed<.12)
  g.input.focus=false
  const p=V()
  const aim=()=>point(b.toWorld(p.set(1.27,0,0),p))
  until(()=>b.ready,aim)
  g.input.grab=false
  until(()=>m.paperBird,aim)
  assert.equal(m.afloat,live)
})

test('The jet bends a slow centred throw left. Follow can catch the miss for another attempt',()=>{
  const {g,m,b,until}=enter(30,true)
  g.input.focus=true
  until(()=>b.available)
  g.input.grab=true
  until(()=>b.held&&g.pos.distanceTo(b.slot)<7&&g.speed<.052)
  g.advance(.41)
  assert.equal(b.tooFast,false)
  assert.equal(b.ready,false)
  assert.ok(b.landing.x<-.91)
  g.input.grab=false
  until(()=>b.flying)
  until(()=>!b.flying)
  assert.equal(m.paperBird,false)
  assert.match(m.hint,/Catch it again/)
  assert.ok(m.objective.distanceTo(b.position)<.001)
  g.advance(.49)
  g.aimAssist=true
  g.input.grab=true
  until(()=>b.held)
  until(()=>b.ready&&g.speed<.32)
  g.advance(.28)
  g.input.grab=false
  until(()=>m.paperBird)
  assert.equal(m.phase,3)
})

test('An XR catch follows a real wrist, and reverse leaves the ordinary repair and tow available',()=>{
  const {g,m,b,tick,until}=enter(30,true)
  const hand=V(-.29,-.18,-.36)
  g.spatial={front:g.forward,right:g.right,grip:hand,fire:V(.29,-.17,-.44)}
  until(()=>b.held&&g.pos.distanceTo(b.slot)<7&&g.speed<.27,tick)
  g.input.focus=false
  g.press('KeyF')
  g.advance(.28)
  const start=b.position.clone()
  hand.x+=.167
  g.advance(.46)
  assert.ok(Math.abs(b.position.x-start.x-.167)<.022)
  g.input.rewind=true
  g.advance(.1)
  assert.equal(b.held||b.flying||b.available,false)
  assert.equal(m.paperBird,false)
  assert.match(m.task,/Mend/)
  g.input.focus=true
  g.input.grab=false
  until(()=>m.phase===4)
  assert.equal(m.breach,0)
  assert.equal(g.journey.paperBird,false)
  assert.match(m.task,/tow/)
})

