import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Game} from '../src/game'
import {preview} from '../src/chapters'
import {createMission,Morning} from '../src/voyage/morning/sim'
import {MorningPilot} from '../tools/morning-pilot'
import {actions} from '../src/flight'
import {coastContact,jetty,sea,radius,shore,lightHeight,lamp,sites,heightOnMesh} from '../src/voyage/morning/coast'

function coast(all=true,keep=false){
  const g=new Game({morning:createMission})
  if(all)assert.equal(preview(g,'morning'),true)
  else{
    g.recall(8);g.journey.rescued=1476;g.journey.legacy.aster=false
    g.journey.enter(g,createMission(),true)
  }
  const m=g.mission as Morning,p=new MorningPilot(keep)
  function until(test:()=>boolean,fps=60,seconds=70){
    for(let j=0;j<seconds*fps;j++){
      if(test())return
      p.tick(g,1/fps);g.advance(1/fps)
      assert.ok(Number.isFinite(g.pos.lengthSq()+g.vel.lengthSq()+g.world))
    }
    assert.fail('Cannot reach '+test.toString()+' at '+fps+' Hz, '+m.phase+' / '+m.hint)
  }
  return {g,m,p,until}
}

test('The beacon moves alone. Stasis keeps the passengers, waves, light and wings still',()=>{
  const {g,m,until}=coast()
  until(()=>g.loan.has('beacon'))
  const world=g.world,age=m.asterTime,t=m.activation,ship=m.nearWindow.clone()
  g.advance(.75)
  assert.equal(g.world,world)
  assert.equal(m.asterTime,age)
  assert.deepEqual(m.nearWindow,ship)
  assert.ok(m.activation>t+.2)
  assert.equal(m.lights,0)
  until(()=>m.phase===1)
  g.advance(.73)
  assert.equal(m.lights,0)
  g.press('KeyF');g.advance(1.29)
  assert.ok(m.lights>0&&m.lights<1)
  g.advance(1.45);assert.equal(m.lights,1)
})

test('A hold can be cancelled, paused or opposed. A stray E or an overlapping grip never decides a life',()=>{
  const {g,m,until}=coast()
  until(()=>m.phase===6)
  Object.assign(g.input,actions())
  g.advance(.78)
  g.press('KeyE');g.advance(.16)
  assert.equal(m.choice,null)
  g.input.absorb=true;g.advance(.94)
  const t=m.winding
  assert.ok(t>.01&&t<.76)
  g.pause();g.advance(5)
  assert.equal(t,m.winding)
  g.resume();g.input.absorb=g.input.grab=true;g.advance(3.6)
  assert.equal(m.choice,null)
  assert.equal(Math.abs(m.winding),0)
  g.input.grab=false;g.press('KeyF');g.advance(2.82)
  assert.equal(m.choice,null)
  g.press('KeyF');g.input.absorb=false;g.input.grab=true;g.advance(2.42)
  assert.equal(m.choice,'keep')
})

test('Placing the bird with Use held requires both controls up before either choice',()=>{
  for(const keep of [true,false]){
    const {g,m,until}=coast()
    until(()=>m.phase===4&&g.distance<6)
    Object.assign(g.input,actions(),{absorb:true,focus:true})
    g.press('KeyE')
    g.advance(6)
    assert.equal(m.phase,6)
    assert.equal(m.choice,null)
    assert.equal(m.hint,'Release [E] to choose')
    g.input.grab=true;g.advance(.3)
    assert.equal(m.hint,'Release [E] and [Grip] to choose')
    g.input.absorb=false;g.advance(3.1)
    assert.equal(m.hint,'Release [Grip] to choose')
    assert.equal(m.choice,null)
    g.input.grab=false;g.advance(.1)
    assert.match(m.hint,/Give up immortality.*Keep time/)
    g.input.absorb=!keep;g.input.grab=keep
    g.advance(3)
    assert.equal(m.choice,keep?'keep':'give')
  }
})

test('The mortal sunrise runs in real time through every time input and keeps free flight',()=>{
  for(const fps of [15,60,144]){
    const {g,m,until}=coast()
    until(()=>m.choice==='give',fps)
    assert.equal(g.mortal,true);assert.equal(g.mode,0)
    const t=g.world
    for(const key of ['KeyF','KeyQ','Digit1','Digit3']){
      g.press(key)
      g.input.rewind=key==='KeyF';g.input.fast=!g.input.rewind
      g.advance(3.37)
    }
    assert.ok(Math.abs(g.world-t-13.48)<1e-6)
    assert.equal(g.age,1);assert.equal(g.mode,0);assert.equal(g.stopped,0)
    assert.equal(m.watchTime,null);assert.equal(g.loan.owner,'')
    until(()=>m.complete,fps)
    assert.ok(m.silence&&m.sun.y>.134&&m.delivery>.93)
    assert.ok(g.journey.done.has('morning')&&g.active)
    const a=g.pos.clone()
    Object.assign(g.input,actions(),{forward:1})
    g.advance(1)
    assert.ok(a.distanceTo(g.pos)>1.5)
  }
})

test('Keeping the spring allows the sun, Aster, coast, bird and sky to stop and reverse',()=>{
  const {g,m,until}=coast(true,true)
  until(()=>m.rise>16.2)
  assert.equal(m.choice,'keep')
  assert.equal(g.mortal,false)
  g.press('KeyF');g.advance(.13)
  const t=m.rise,sun=m.sun.clone(),bird=m.bird.clone(),a=m.nearWindow.clone()
  g.advance(1.67)
  assert.equal(m.rise,t);assert.deepEqual(m.sun,sun)
  assert.deepEqual(m.bird,bird);assert.deepEqual(m.nearWindow,a)
  g.input.rewind=true;g.advance(1.2)
  assert.ok(m.rise<t-1&&m.sun.y<sun.y&&m.bird.distanceTo(bird)>.54)
  g.input.rewind=false;g.input.fast=true;g.advance(.88)
  assert.ok(m.rise>t)
  until(()=>m.complete)
  assert.equal(m.choice,'keep')
})

test('The shore records the actual family and launch manifest. Both versions have a playable gift',()=>{
  for(const full of [false,true]){
    const {g,m,until}=coast(full)
    assert.equal(m.rescued,full?2048:1476)
    assert.equal(m.vessel,full);assert.equal(m.nursery,full)
    assert.equal(m.echo,full);assert.equal(m.brood,full)
    assert.equal(m.hasBird,full);assert.equal(m.replied,full)
    assert.ok(full?m.beacon===1:m.beacon<.52)
    until(()=>m.phase===2)
    assert.equal(m.asterPose.visible,full)
    if(!full)assert.deepEqual(m.nearWindow,m.missing)
    until(()=>m.caught)
    assert.ok(m.hasBird?m.greeted:!m.greeted)
    until(()=>m.complete)
    assert.equal(m.choice,'give')
    assert.equal(g.journey.rescued,m.rescued)
  }
})

test('Shoreline clamps terrain, sea, pier, ceiling and lateral escape without tunnelling',()=>{
  const {g}=coast()
  g.pos.copy(jetty);g.pos.y=sea-4;g.vel.y=-22
  coastContact(g)
  assert.ok(g.pos.y>=jetty.y+1.78);assert.equal(g.vel.y,0)
  for(let i=0;i<170;i++){
    g.pos.set(1697*Math.sin(.25*i),-197,1697*Math.cos(.25*i)-147)
    g.vel.copy(g.pos)
    coastContact(g)
    assert.ok(Math.hypot(g.pos.x,g.pos.z+147)<=radius+1e-5)
    assert.ok(g.pos.y>=Math.max(sea+1.85,shore(g.pos.x,g.pos.z)+2.9))
  }
  g.pos.y=1025;g.vel.y=20;coastContact(g)
  assert.equal(g.pos.y,509);assert.equal(g.vel.y,0)
  for(let i=1;i<95;i++)assert.ok(lightHeight(i)>lightHeight(i-1))
})

test('The taper of every spire, the tripod, and the raised jetty are solid on either terrain LOD',()=>{
  const {g}=coast()
  assert.ok(sites.length>80)
  for(const {x,y,z,h,w} of sites){
    if(Math.hypot(x,z+147)>radius-12)continue
    g.pos.set(x,y+.5*h,z)
    coastContact(g)
    assert.ok(Math.hypot(g.pos.x-x,g.pos.z-z)>.46*w)
    for(const n of [1,2])assert.ok(g.pos.y>heightOnMesh(g.pos.x,g.pos.z,n)+1.31)
  }
  for(const dy of [-24.5,-18,-11,-4,0,1.19]){
    g.pos.copy(lamp);g.pos.y+=dy;coastContact(g)
    assert.ok(Math.hypot(g.pos.x-lamp.x,g.pos.z-lamp.z)>1.5)
  }
  g.pos.copy(jetty);g.pos.x-=.36;g.pos.z-=2.29;g.pos.y+=1.93
  coastContact(g)
  assert.ok(g.pos.x-jetty.x>.83)
})
