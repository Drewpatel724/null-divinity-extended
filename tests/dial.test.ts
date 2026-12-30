import test from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../src/game'
import {readPose, instrument, pivot, turnRate} from '../src/dial'
import {itinerary} from '../src/voyage/route'
import type {Exodus} from '../src/voyage/shoal/sim'
import type {PhotonSea} from '../src/voyage/umbra/sim'
import {Group,Vector3,MathUtils} from 'three'
import {V} from '../src/math'
import {caseStrike} from '../src/chime'

test('The pilot reads the live forearm clock, independently of the local clock',()=>{
  const g=new Game()
  g.start();g.advance(2)
  assert.equal(instrument(g).count,7429)
  assert.equal(instrument(g).roster,false)
  g.input.inspect=true
  g.advance(2)
  const a=instrument(g)
  assert.equal(g.raiseWrist,1)
  assert.equal(g.mode,1)
  g.advance(1)
  const b=instrument(g)
  assert.ok(Math.abs(b.suit-a.suit-1)<1e-6)
  assert.equal(b.local,a.local)
  g.input.rewind=true;g.advance(.45)
  const c=instrument(g)
  assert.ok(c.suit>b.suit&&c.local<b.local)
  g.input.rewind=false
  g.input.fast=true
  g.advance(.5)
  const d=instrument(g)
  assert.ok(Math.abs((d.local-c.local)-2.75*.5)<1e-5)
  assert.equal(d.rate,2)
  assert.equal(turnRate*12,Math.PI*2)
  g.pause()
  g.advance(7)
  assert.deepEqual(instrument(g),d)
  g.resume()
  g.advance(.34)
  assert.equal(g.raiseWrist,0)
})

test('Steering is unchanged and combat retracts the instrument without cancelling a shot',()=>{
  const a=new Game(),b=new Game()
  for(const g of [a,b]){g.start();g.input.strafe=-.24}
  b.input.inspect=true
  for(let i=0;i<180;i++){
    a.advance(1/60);b.advance(1/60)
    assert.deepEqual(b.pos,a.pos);assert.deepEqual(b.vel,a.vel)
  }
  assert.equal(b.raiseWrist,1)
  for(const k of ['fire','boost','grab','absorb'] as const){
    b.input[k]=true
    b.advance(.285)
    assert.equal(b.raiseWrist,0,k)
    b.input[k]=false
    b.advance(.501)
    assert.equal(b.raiseWrist,1,k)
  }
  b.spatial={front:V(0,0,-1),right:V(1),grip:V(0,0,-1),fire:V(0,0,-1)}
  b.advance(.36)
  assert.equal(b.raiseWrist,0)
})

test('A glass seat on the wrist stays in the inspection field from portrait through ultrawide',()=>{
  for(const aspect of [.4,.5625,1,1.36,1.79,2.4,4]){
    const arm=new Group()
    arm.position.set(247,-287,-483);arm.scale.setScalar(.7)
    readPose(arm,aspect,1,193.31,1)
    arm.updateMatrixWorld()
    const origin=pivot.clone().applyMatrix4(arm.matrixWorld)
    const height=-origin.z*Math.tan(MathUtils.degToRad(28))
    const radius=40*arm.scale.x
    assert.ok(Math.abs(origin.x)+radius<height*aspect*.92)
    assert.ok(Math.abs(origin.y)+radius<height*.81)
    assert.ok(origin.z< -128)
    const up=new Vector3(0,0,1).applyQuaternion(arm.quaternion)
    assert.ok(up.z>.92)
  }
})

test('The roster switches to live hulls, then reads the saved family count',()=>{
  const g=new Game(itinerary)
  g.recall(4)
  const m=itinerary.shoal!() as Exodus
  g.journey.enter(g,m,true)
  assert.equal(instrument(g).count,m.afloat)
  assert.equal(instrument(g).roster,true)
  const next=new Game(itinerary)
  next.recall(7)
  next.journey.rescued=1593
  assert.equal(instrument(next).count,1593)
  const sea=itinerary.umbra!() as PhotonSea
  next.journey.enter(next,sea,true)
  assert.equal(instrument(next).near,null)
  sea.phase=1
  next.advance(1.63)
  assert.equal(instrument(next).near,sea.near)
  assert.ok(sea.near>0&&sea.near<next.world)
  assert.equal(instrument(next).count,1593)
})


test('the wrist escapements sound on opposite clocks through stasis and rewind',()=>{
  const g=new Game()
  g.start()
  g.advance(10)
  function read(seconds:number){
    g.cues.length=0
    g.advance(seconds)
    return g.cues.filter(c=>c.kind==='watch').map(c=>c.value)
  }
  g.input.inspect=true
  assert.ok(read(1).includes(8))
  g.press('KeyF')
  assert.deepEqual(read(2.08),[5,5])
  g.input.rewind=true
  const rev=read(2.12)
  assert.equal(rev.filter(n=>n===5).length,2)
  assert.ok(rev.filter(n=>n===7).length>=3)
  assert.ok(!rev.includes(6))
  g.input.rewind=false
  g.input.fast=true
  const fast=read(1.83)
  assert.ok(fast.filter(n=>n===6).length>=5)
  assert.ok(!fast.includes(7))
  g.input.inspect=false
  assert.ok(read(.7).includes(9))
  assert.deepEqual(read(1.1),[])
})


test('reading in the Photon Sea leaves the tether coupled to the skiff',()=>{
  const g=new Game(itinerary)
  g.recall(7)
  const sea=itinerary.umbra!() as PhotonSea
  g.journey.enter(g,sea,true)
  g.pos.copy(sea.objective)
  g.press('KeyE')
  assert.equal(sea.phase,1)
  g.pos.copy(sea.skiff)
  g.input.inspect=g.input.grab=true
  g.press('Mouse2')
  g.advance(1.5)
  assert.ok(sea.attached&&g.gripping&&sea.wind>0)
  assert.equal(instrument(g).near,sea.near)
  assert.equal(g.raiseWrist,1)
  const local=g.world,near=sea.near
  g.press('KeyF');g.advance(1)
  assert.equal(instrument(g).near,near)
  assert.equal(g.world,local)
  assert.equal(g.raiseWrist,1)
  assert.ok(sea.attached)
  g.input.grab=false
  g.advance(.2)
  assert.ok(!sea.attached)
})

test('each clock impact has its own damped response with no signal at either endpoint',()=>{
  for(const rate of [22050,44100,48000,96000]){
    let previous=0
    for(const i of [0,1,2,3,4,5,6]){
      const data=caseStrike(i,rate)
      assert.equal(Math.abs(data[0]),0)
      assert.equal(Math.abs(data[data.length-1]),0)
      if(i<3)assert.ok(data.length>previous)
      previous=data.length
      let peak=0
      for(const v of data)peak=Math.max(peak,Math.abs(v))
      assert.ok(peak>.22&&peak<1)
    }
  }
})
