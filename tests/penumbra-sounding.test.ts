import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Game} from '../src/game'
import {instrument} from '../src/dial'
import {V} from '../src/math'
import {preview} from '../src/chapters'
import {createMission,type Penumbra,station} from '../src/voyage/penumbra/sim'
import {second} from '../src/voyage/penumbra/orbit'
import {pastBearing} from '../src/voyage/penumbra/sounding'

const close=(a:number,b:number,tol=1e-7)=>assert.ok(Math.abs(a-b)<tol,a+' / '+b)
function open(){
  const g=new Game({penumbra:createMission})
  assert.ok(preview(g,'penumbra'))
  g.advance(.05)
  const m=g.mission as Penumbra
  const frames=(n:number,hz=60)=>{
    for(let step=0;step<n;step++)g.advance(1/hz)
  }
  return {g,m,ping:m.sounding,frames}
}

test('An incoming Kerr light ray keeps its meridian and reverses its azimuth',()=>{
  const o=V(-7,2,3),d=V(.42,-.7,.1).normalize(),east=V(o.z,0,-o.x).normalize()
  const backward=pastBearing(o,d)
  close(backward.dot(east),-d.dot(east))
  close(backward.dot(o),d.dot(o))
  close(backward.y,d.y)
  close(pastBearing(o,backward).distanceTo(d),0)
  close(pastBearing(V(0,3,0),d).distanceTo(d),0)
})

test('The illuminated sightline rings once, holds, reverses and returns to the same light age',()=>{
  for(const hz of [30,60,90,120,144]){
    const {g,m,ping,frames}=open()
    assert.equal(ping.gate,-1)
    g.press('KeyE')
    close(ping.target,13.47,.03)
    assert.equal(g.cues.filter(c=>c.kind==='sonar').length,1)
    frames(hz*2,hz)
    close(ping.gate*second,8)
    close(instrument(g).lightAge!,8)
    close(instrument(g).near!,8)
    close(instrument(g).arrival,ping.target)
    assert.match(m.task,/Sampled light/)
    g.press('KeyF')
    frames(hz,hz)
    close(ping.delay,8)
    g.press('KeyF')
    frames(hz*2,hz)
    assert.ok(ping.matched)
    const bells=()=>g.cues.filter(c=>c.kind==='watch').length
    assert.equal(bells(),1)
    assert.ok(g.now-g.markAt<.7)
    g.input.rewind=true
    frames(hz,hz)
    assert.ok(!ping.matched)
    const delay=ping.delay
    g.press('KeyE')
    close(delay,ping.delay)
    g.input.rewind=false
    frames(hz,hz)
    assert.ok(ping.matched)
    assert.equal(bells(),2)
    frames(15*hz,hz)
    assert.equal(ping.gate,-1)
    assert.equal(ping.active,false)
    assert.equal(instrument(g).lightAge,null)
    assert.match(m.task,/Alcyone/)
    assert.equal(m.phase,0)
  }
})

test('Reading the disk changes no flight state and gives the iris its interaction key back',()=>{
  const sound=open(),rest=open()
  sound.g.press('KeyE')
  for(const c of [sound,rest])c.frames(342)
  close(sound.g.pos.distanceTo(rest.g.pos),0)
  close(sound.g.vel.distanceTo(rest.g.vel),0)
  close(sound.g.world,rest.g.world)
  assert.ok(sound.ping.strength>0)
  sound.g.pos.copy(station).add(V(0,0,300))
  sound.frames(2)
  assert.equal(sound.ping.active,false)
  sound.g.press('KeyE')
  assert.equal(sound.ping.active,false)
  assert.equal(sound.ping.gate,-1)
  const aimed=open()
  aimed.g.input.focus=true
  aimed.g.press('KeyE')
  assert.equal(aimed.ping.active,false)
})


test('Grazing photons can sound beyond 90 seconds without clipping their return or ringing twice',()=>{
  const {g,ping,m,frames}=open()
  g.pos.set(0,.58,Math.sqrt(1-.58*.58)).multiplyScalar(1.18*300)
  g.vel.setScalar(0)
  g.forward.set(-1,-.49,0).normalize()
  g.pitch=Math.asin(g.forward.y)
  g.yaw=-Math.PI*.5
  g.press('KeyE')
  close(ping.target,95.45,.03)
  frames(1400)
  assert.ok(ping.active&&!ping.matched)
  assert.match(m.task,/Sampled light/)
  assert.equal(ping.strength,1)
  frames(40)
  assert.ok(ping.matched)
  frames(440)
  assert.equal(g.cues.filter(c=>c.kind==='watch').length,1)
  assert.ok(!ping.active)
})


test('A low-rate display presents confirmation even when an entire frame follows the first contact',()=>{
  const {g,ping,frames}=open()
  g.press('KeyE')
  frames(202)
  assert.ok(!ping.matched)
  assert.equal(g.confirmation,0)
  g.advance(.48)
  assert.ok(ping.matched)
  assert.ok(g.confirmation>.99)
  g.advance(.29)
  assert.equal(g.confirmation,0)
})
