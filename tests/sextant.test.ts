import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Game} from '../src/game'
import {Controls} from '../src/input'
import {AIM_RATE} from '../src/flight'
import {preview} from '../src/chapters'
import {instrument,turnRate} from '../src/dial'
import {V,angleDiff,tau} from '../src/math'
import {edition} from '../src/voyage/route'
import type {Penumbra} from '../src/voyage/penumbra/sim'
import {divisions} from '../src/voyage/penumbra/sextant'
import {capacity} from '../src/voyage/penumbra/tracers'
import {photonCapture,photonLifetime,photonShore} from '../src/voyage/penumbra/photon'
import {createPilot} from '../tools/eclipse/transit'

function near(a:number,b:number){
  assert.ok(Math.abs(a-b)<1e-8,a+' differs from '+b)
}

// Exercise the same button edges and held actions as keyboard and mouse.
// Aim by looking at a displayed tick, without moving the pilot or the rays.
function flight(warmup=1){
  const g=new Game(edition)
  assert.ok(preview(g,'penumbra'))
  const m=g.mission as Penumbra,s=m.sextant
  const c:Controls=Object.assign(Object.create(Controls.prototype),
    {game:g,held:new Set<string>(),stick:{x:0,y:0},twist:0})
  function tap(key:string){c.down(key);c.release(key)}
  function sight(index=0){
    c.down('KeyX');g.advance(.05)
    assert.ok(s.active&&m.hideBearing)
    const d=s.loop[index],k=g.sensitivity*AIM_RATE
    g.look(angleDiff(g.yaw,Math.atan2(d.x,-d.z))/k,(g.pitch-Math.asin(d.y))/k)
    g.advance(.05)
    assert.ok(s.aligned)
  }
  g.advance(warmup)
  return {g,m,s,c,tap,sight}
}

test('One trigger edge in stasis emits two rays from the same aperture and one flash',()=>{
  const {g,m,s,c,tap,sight}=flight()
  sight()
  tap('KeyF');g.advance(.25)
  const aperture=g.pos.clone().addScaledVector(g.forward,1.57).addScaledVector(g.up,-.42).addScaledVector(g.right,.64)
  const before=instrument(g)
  c.down('KeyZ');g.advance(.7)
  assert.ok(s.busy&&s.observed)
  assert.equal(s.count,1)
  assert.equal(m.traces.active,2)
  assert.equal(g.cues.filter(c=>c.kind==='fire').length,1)
  const blue=s.pair!,amber=s.companion!
  assert.deepEqual([blue.pair,amber.pair],[1,-1])
  assert.equal(blue.launch,amber.launch)
  for(const beam of [blue,amber]){
    near(beam.head.p.distanceTo(aperture),0)
    near(beam.time,0)
  }
  assert.equal(instrument(g).local,before.local)
  near(instrument(g).suit-before.suit,.7)
  c.release('KeyZ');g.advance(.05)
  assert.ok(!s.busy)
  tap('KeyF');c.down('KeyT');g.advance(.8)
  near(blue.time,2.2)
  near(blue.time,amber.time)
  assert.ok(blue.head.p.distanceTo(amber.head.p)>.5)
  near(m.progress!,blue.time/blue.path.duration)
  assert.match(m.task,/Separation/)
})

test('The wrist counts each winding of the blue ray through escape while amber falls in',()=>{
  const {g,m,s,c,tap,sight}=flight()
  sight()
  tap('Mouse0');c.down('KeyI');g.advance(.6)
  assert.equal(g.raiseWrist,0)
  c.release('KeyX');c.down('KeyT');g.advance(.6)
  assert.equal(g.raiseWrist,1)
  assert.ok(!s.active&&s.observed&&!m.hideBearing)
  const blue=s.pair!,amber=s.companion!
  assert.ok(blue.path.duration>photonLifetime)
  assert.deepEqual([blue.path.outcome,amber.path.outcome],['escaped','captured'])
  for(let frame=0;frame<60*75&&blue.time<blue.path.duration;frame++){
    g.advance(1/60)
    const read=instrument(g)
    assert.ok(read.gift)
    near(read.probeRadius!,blue.head.r)
    near(read.probeTurns,blue.head.turns)
    near(read.near!*turnRate,tau*blue.head.turns)
  }
  near(amber.head.r,photonCapture)
  near(blue.head.r,photonShore)
  near(blue.head.turns,blue.path.turns)
  const rings=g.cues.filter(c=>c.kind==='watch'&&c.value===1)
  assert.ok(rings.length>1)
  assert.equal(rings.length,Math.trunc(blue.path.turns))
  c.down('KeyX');g.advance(.1)
  assert.equal(m.task,'Blue reached the Far Shore')
  g.advance(.75)
  assert.equal(m.task,'Find the edge of escape')
  assert.equal(m.progress,null)
  assert.ok(!s.observed&&!instrument(g).gift)
  assert.equal(instrument(g).probeRadius,null)
  assert.equal(instrument(g).near,null)
  assert.equal(m.traces.active,0)
})

test('Rewinding through emission hides both rays and restores their signed dial reading on replay',()=>{
  const {g,m,s,c,tap,sight}=flight()
  sight(divisions/2)
  tap('KeyZ');g.advance(.5)
  const blue=s.pair!,amber=s.companion!
  const a=blue.head.p.clone(),b=amber.head.p.clone(),read=instrument(g)
  assert.ok(read.probeTurns<0&&read.near!<0)
  c.down('KeyR');g.advance(.5)
  tap('KeyZ');g.advance(.125)
  assert.ok(g.world<blue.launch&&!s.observed)
  assert.equal(m.traces.active,0)
  assert.equal(instrument(g).probeRadius,null)
  assert.equal(m.traces.bank.length,2)
  c.release('KeyR');g.advance(1)
  assert.equal(s.count,1)
  assert.ok(s.pair===blue&&s.companion===amber)
  near(blue.head.p.distanceTo(a),0)
  near(amber.head.p.distanceTo(b),0)
  near(instrument(g).near!,read.near!)
})

test('Free fall and the receiver loan take priority over an in-flight pair',()=>{
  const {g,m,s,c,tap,sight}=flight()
  sight()
  tap('KeyZ');c.release('KeyX');c.down('KeyB');g.advance(.8)
  assert.ok(s.observed&&instrument(g).rateRatio!>0)
  assert.equal(instrument(g).probeRadius,null)
  near(instrument(g).near!,m.pilotClock!)
  c.release('KeyB');g.advance(.2)
  near(instrument(g).probeRadius!,s.pair!.head.r)
  c.down('KeyG');c.down('ShiftLeft')
  for(let i=0;i<60*45&&g.distance>90;i++)g.advance(1/60)
  assert.ok(g.distance<=90)
  c.release('KeyG');c.release('ShiftLeft')
  tap('Digit1');tap('KeyF');tap('KeyE');c.down('KeyX');g.advance(.4)
  assert.ok(g.loan.owner==='alcyone'&&m.iris>0&&s.observed&&!s.active)
  assert.equal(instrument(g).probeRadius,null)
  near(instrument(g).near!,g.loan.clock('alcyone'))
  g.advance(2)
  assert.equal(m.phase,1)
  assert.ok(s.observed&&!s.active)
  assert.equal(instrument(g).probeRadius,null)
})

test('Missed aim fires a single ray and reusing either slot clears the pair without a stale dial',()=>{
  const {g,m,s,c,tap,sight}=flight()
  c.down('Mouse2');g.advance(.1)
  assert.ok(s.active&&!s.aligned)
  tap('Mouse0');g.advance(.3)
  assert.equal(m.traces.latest!.pair,0)
  assert.equal(s.count,0)
  c.release('Mouse2');sight()
  tap('KeyZ');c.release('KeyX');g.advance(.6)
  assert.ok(s.observed)
  for(let i=0;i<capacity-2;i++){
    tap('KeyZ');g.advance(.3)
    assert.ok(s.observed)
  }
  tap('KeyZ');g.advance(.3)
  assert.equal(m.traces.bank.length,capacity)
  assert.equal(s.pair,undefined)
  assert.equal(s.companion,undefined)
  assert.equal(instrument(g).probeRadius,null)
  assert.equal(instrument(g).near,null)
})

test('Tracked fire uses the controller aperture and aim even when the pilot looks elsewhere',()=>{
  const {g,s,c,tap,sight}=flight()
  sight()
  const fire=V(.28,-.45,-.66),front=s.bearing.clone()
  g.look(1/(AIM_RATE*g.sensitivity),0)
  assert.ok(front.angleTo(g.forward)>.5)
  g.spatial={front,fire,grip:V(-.32,-.2,-.5),right:V(1)}
  g.advance(.1)
  assert.ok(s.aligned)
  const aperture=g.pos.clone().add(fire)
  tap('Mouse0');c.release('KeyX');g.advance(.1)
  assert.ok(s.observed)
  near(s.pair!.path.points[0].p.distanceTo(aperture),0)
  near(s.companion!.path.points[0].p.distanceTo(aperture),0)
})

test('After rescue a fresh pair is readable until the pilot arms the mirror recorder',()=>{
  const {g,m,s,c,tap,sight}=flight(0),pilot=createPilot(m)
  for(let i=0;i<8460&&!m.complete;i++){
    pilot.tick(g,1/60)
    g.advance(1/60);g.cues.length=0
  }
  assert.ok(m.complete&&!m.last.active)
  sight()
  tap('KeyZ');c.release('KeyX');c.down('KeyI');g.advance(.6)
  assert.ok(s.observed&&g.raiseWrist===1)
  near(instrument(g).probeRadius!,s.pair!.head.r)
  near(instrument(g).near!,s.pair!.head.turns*12)
  tap('KeyE');c.down('KeyX');g.advance(.2)
  assert.ok(m.last.active&&!s.active&&s.observed)
  assert.equal(instrument(g).probeRadius,null)
  near(instrument(g).near!,m.last.wrist)
})
