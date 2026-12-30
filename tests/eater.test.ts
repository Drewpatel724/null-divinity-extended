import assert from 'node:assert/strict'
import {test} from 'node:test'
import {actions,AIM_RATE} from '../src/flight'
import {Game} from '../src/game'
import {V,angleDiff} from '../src/math'
import {cradle,sun,sunRadius,moonRadius,Assist} from '../src/voyage/eater/assist'
import {plane,contact,lips,thorn,field,root,heart} from '../src/voyage/eater/anatomy'
import {Wake} from '../src/voyage/eater/wake'
import {createMission} from '../src/voyage/eater/sim'
import {createPilot} from '../tools/eater-pilot'

function approach(hz=60,save=true){
  const g=new Game({eater:createMission})
  const m=createMission(),pilot=createPilot(m,save),dt=1/hz
  g.recall(8);g.stage=9;g.journey.enter(g,m,true)
  const start=g.now
  const advance=()=>{
    g.advance(dt)
    assert.ok(Number.isFinite(g.pos.lengthSq()+g.vel.lengthSq()+m.objective.lengthSq()+m.orbit.cursor.lengthSq()+m.wake))
    assert.ok(m.progress===null||m.progress>=0&&m.progress<=1)
    g.cues.length=0
  }
  const tick=()=>{pilot.tick(g,dt);advance()}
  const until=(goal:()=>boolean,limit=132,step=tick)=>{
    const end=g.now+limit
    while(!goal()&&g.now<end)step()
    assert.ok(goal(),`Stalled in phase ${m.phase}, ${m.hint}, ${hz} Hz, +${(g.now-start).toFixed(2)} s`)
  }
  const face=(point:typeof g.pos)=>{
    Object.assign(g.input,actions())
    const d=point.clone().sub(g.pos).normalize()
    g.look(angleDiff(g.yaw,Math.atan2(d.x,-d.z))/AIM_RATE,(g.pitch-Math.asin(d.y))/AIM_RATE)
  }
  return {g,m,pilot,start,advance,tick,until,dt,face}
}

test('Moving-moon slingshot gains real specific energy and misses without the moon',()=>{
  const o=new Assist()
  const energy=(t:number)=>{
    const v=o.sample(t,V(),true),p=o.sample(t,V()),q=o.orbiter(t,V())
    return .5*v.lengthSq()-310000/p.distanceTo(sun)-245000/Math.sqrt(p.distanceToSquared(q)+25)
  }
  for(const speed of [78,95,125,161,176]){
    o.cast(speed)
    assert.equal(o.strike,'star')
    assert.ok(o.closest>moonRadius)
    assert.ok(o.impact.distanceTo(sun)<=sunRadius)
    assert.ok(o.work>2000)
    assert.ok(Math.abs(energy(o.duration)-energy(0)-o.work)<.06)
    o.seek(1.3294)
    const p=o.cursor.clone(),q=o.moon.clone()
    o.seek(20);assert.equal(o.time,o.duration)
    assert.ok(o.cursor.distanceTo(o.impact)<1e-8)
    o.seek(.31);o.seek(1.3294)
    assert.deepEqual(o.cursor,p);assert.deepEqual(o.moon,q)
  }
  o.cast(125,0)
  assert.equal(o.strike,'lost')
  assert.ok(o.impact.distanceTo(sun)>sunRadius*2)
  assert.equal(o.work,0)
  o.cast(234)
  assert.equal(o.strike,'moon')
  assert.ok(o.closest<=moonRadius)
  o.cast(39)
  assert.equal(o.strike,'lost')
})

test('Thirteen phases complete using standard, assisted and boost inputs with both brood choices',()=>{
  for(const hz of [12,30,60,120])for(const save of [true,false]){
    const {g,m,pilot,advance,until,dt,start}=approach(hz,save)
    if(hz===12){
      g.motion=0;g.aimAssist=true
      g.spatial={front:g.forward,right:g.right,fire:V(.21,-.15,-.35),grip:V(-.21,-.09,-.28)}
    }
    const before={...g.journey.legacy}
    const ages=new Set<number>(),loans=new Set<string>(),phases=new Set<number>()
    let peak=0
    until(()=>m.complete,120,()=>{
      phases.add(m.phase)
      pilot.tick(g,dt)
      if(hz===30||hz===120)g.input.boost=true
      advance()
      peak=Math.max(peak,g.speed)
      ages.add(g.age)
      if(g.loan.owner)loans.add(g.loan.owner)
    })
    assert.equal(phases.size,13)
    assert.deepEqual([...loans],save?['brood','heart']:['heart'])
    assert.deepEqual([...ages],[1,0,2])
    assert.deepEqual(g.journey.legacy,{...before,brood:save})
    assert.equal(m.brood,save)
    assert.ok(m.routed&&m.systole===1&&m.open===1&&m.release>=4.6)
    assert.ok(g.journey.done.has('eater')&&g.loan.owner==='')
    assert.ok(g.now-start>42&&g.now-start<102)
    if(hz===30||hz===120)assert.ok(peak>95)
  }
})

test('Underdraw and overdraw both rewind to a fresh throw without a reload',()=>{
  for(const seconds of [.22,6.1]){
    const {g,m,advance,until}=approach(30)
    g.input.focus=true
    until(()=>m.phase===1&&g.pos.distanceTo(cradle)<178,30,advance)
    for(let i=0;i<9;i++){g.press('KeyZ');g.advance(.34)}
    assert.ok(m.sealed&&m.phase===1&&m.open===0)
    g.input.grab=true;g.press('KeyX');g.advance(seconds)
    assert.ok(m.pulling&&!m.inBand)
    g.input.grab=false
    until(()=>m.fault,5.2,advance)
    assert.equal(m.orbit.strike,seconds>1?'moon':'lost')
    g.advance(8.2)
    assert.equal(m.fault,true)
    g.input.rewind=true
    until(()=>m.phase===1,4,advance)
    assert.equal(m.speed,32)
    assert.ok(!m.pulling&&!m.fault&&m.orbit.time===0)
    assert.deepEqual(m.orbit.cursor,cradle)
    until(()=>m.complete)
  }
})

test('Stasis, fast motion and reversal all sample one physical trajectory',()=>{
  const {g,m,until}=approach()
  until(()=>m.phase===2&&m.orbit.time>1.33)
  const t=m.orbit.time,p=m.orbit.cursor.clone(),moon=m.orbit.moon.clone(),world=g.world
  g.press('KeyF');g.advance(.86)
  assert.ok(g.stopped>0)
  assert.equal(m.orbit.time,t)
  assert.deepEqual(m.orbit.cursor,p)
  assert.deepEqual(m.orbit.moon,moon)
  assert.equal(g.world,world)
  g.input.fast=true;g.advance(.32)
  assert.ok(m.orbit.time>t+.87)
  g.input.fast=false;g.input.rewind=true;g.advance(.55)
  assert.ok(p.distanceTo(m.orbit.cursor)<1e-8&&moon.distanceTo(m.orbit.moon)<1e-8)
  g.input.rewind=false
  until(()=>m.phase===3&&m.open>.4)
  const open=m.open
  g.input.rewind=true;g.advance(.37)
  assert.ok(m.open<open-.2)
  g.input.rewind=false
  until(()=>m.phase===5)
  g.input.rewind=true;g.advance(3.1)
  assert.equal(m.open,1)
})

test('The swept gill blocks the rim from either side while a clear opening preserves velocity',()=>{
  const {g}=approach()
  for(const sign of [1,-1])for(const [x,gap] of [[35,0],[148,1],[112,1],[82,.4]]){
    g.prev.set(x-5,lips.y,plane+sign*43)
    g.pos.set(x+5,lips.y,plane-sign*43)
    g.vel.set(32,0,-sign*70)
    contact(g,gap)
    const clear=gap*145-4>x
    assert.equal(sign*(g.pos.z-plane)<0,clear)
    assert.equal(sign*g.vel.z<0,clear)
    assert.equal(g.vel.x,32)
  }
})

test('Strong but finite tidal pull, suppressible by lance and restored on reverse',()=>{
  const {g,m,until,face}=approach()
  const p=thorn.clone().add(V(50,0,0))
  const force=field(p,0,m.disabled,V())
  assert.ok(force.x< -120&&force.length()<=180.001)
  assert.ok(Number.isFinite(field(thorn,0,m.disabled,V()).length()))
  until(()=>m.phase===5&&g.pos.distanceTo(thorn)<391)
  face(thorn)
  const initial=field(p,g.world,m.disabled,V()).length()
  g.press('Mouse0')
  assert.ok(m.disabled[0]>g.world+6)
  assert.ok(field(p,g.world,m.disabled,V()).length()<initial*.17)
  g.advance(.61);g.input.rewind=true;g.advance(.41)
  assert.ok(m.disabled[0]<g.world)
  assert.ok(field(p,g.world,m.disabled,V()).length()>initial*.84)
  g.input.rewind=false;face(thorn);g.press('Mouse0')
  g.advance(7.2)
  assert.ok(m.disabled[0]<g.world)
  until(()=>m.complete)
})

test('The Past heart needs its own stasis loan and changing age interrupts the borrowed beat',()=>{
  const {g,m,until,face}=approach(60,false)
  until(()=>m.phase===8&&g.pos.distanceTo(heart)<125)
  face(heart);g.press('KeyE');g.advance(.4)
  assert.equal(g.loan.owner,'')
  g.press('KeyF');g.press('KeyE');g.advance(.69)
  assert.equal(m.beat,0)
  assert.equal(g.loan.owner,'')
  const t=g.world,clock=g.loan.clock('heart'),brood=g.loan.clock('brood')
  g.press('Digit1');g.press('KeyE')
  g.advance(1.23)
  assert.ok(m.beat>1&&m.systole<.7)
  assert.equal(g.world,t);assert.equal(g.loan.clock('brood'),brood)
  assert.ok(Math.abs(g.loan.clock('heart')-clock-1.23)<1e-8)
  const beat=m.beat,elapsed=g.loan.clock('heart')
  g.press('Digit2');g.advance(.83)
  assert.equal(g.loan.owner,'')
  assert.equal(m.beat,beat)
  assert.equal(g.loan.clock('heart'),elapsed)
  g.press('Digit1');g.press('KeyE');g.advance(1.8)
  assert.equal(m.phase,9)
  assert.equal(g.loan.owner,'')
  assert.equal(g.world,t)
  assert.equal(m.flux,0)
  until(()=>m.complete)
})

test('A Present reversal cannot route blood. A Future shot cannot free the star',()=>{
  const {g,m,until,face}=approach()
  until(()=>m.phase===10)
  Object.assign(g.input,actions())
  g.press('Digit2');g.input.rewind=true;g.advance(2.15)
  assert.ok(!m.routed&&m.flux<.36&&m.phase===10)
  g.input.rewind=false;g.press('Digit3');g.advance(4.3)
  assert.ok(!m.routed&&m.flux===1)
  g.input.rewind=true;g.advance(1.66)
  assert.ok(m.routed&&m.exposed)
  Object.assign(g.input,actions(),{focus:true})
  until(()=>g.pos.distanceTo(root)<170,19,()=>g.advance(1/60))
  face(root);g.press('Mouse0');g.advance(.4)
  assert.equal(m.release,0)
  assert.ok(m.exposed&&!m.complete)
  g.press('Digit2');g.press('Mouse0');g.advance(.61)
  const r=m.release
  assert.ok(r>.59)
  g.press('KeyF');g.advance(.42)
  assert.equal(m.release,r)
  g.input.rewind=true;g.advance(.32)
  assert.ok(m.release<.14)
  g.input.rewind=false;g.advance(5.4)
  assert.ok(m.complete&&g.journey.legacy.brood)
})

test('The brood follows the suit it saw before reversal, even after the history wraps',()=>{
  for(const hz of [100,200,720]){
    const wake=new Wake()
    for(let j=0;j<24*hz;j++)wake.step(1/hz,310+230*Math.cos(j/hz))
    const home=wake.distance
    for(let j=0;j<5.8*hz;j++)wake.step(1/hz,300+270*Math.sin(j/hz))
    const far=wake.distance
    assert.ok(Math.abs(far-home)>56)
    for(let j=0;j<3*hz;j++)wake.step(0,0)
    assert.equal(wake.distance,far)
    for(let j=0;j<5.8*hz;j++)wake.step(-1/hz,0)
    assert.ok(Math.abs(wake.distance-home)<.01)
    for(let j=0;j<3*hz;j++)wake.step(1/hz,918)
    assert.ok(wake.distance>home+350)
  }
})

test('An interrupted rescue can be declined without creating ghost hatchlings',()=>{
  const {g,m,until,face}=approach()
  until(()=>m.phase===7&&m.offspring>.73)
  face(m.objective)
  assert.equal(g.loan.owner,'brood')
  g.press('KeyZ')
  assert.equal(g.loan.owner,'')
  assert.equal(m.offspring,0)
  assert.equal(m.phase,8)
  until(()=>m.complete)
  assert.equal(m.wake,0)
  assert.equal(m.emerged,0)
  assert.ok(!m.brood&&!g.journey.legacy.brood)
})

test('Manual boost, retreat through the gill and return to the route do not bypass either well',()=>{
  const {g,m,until,advance}=approach(30)
  until(()=>m.phase===5)
  Object.assign(g.input,actions(),{forward:-1,boost:true})
  until(()=>g.pos.z>plane+55,3,advance)
  assert.match(m.hint,/Return through the gill/)
  assert.ok(m.phase===5&&m.open===1)
  Object.assign(g.input,actions(),{strafe:1,boost:true})
  g.advance(4.5)
  assert.ok(Math.abs(g.pos.x)>220)
  until(()=>m.phase===6)
  assert.ok(g.pos.z<thorn.z)
  until(()=>m.complete)
})
