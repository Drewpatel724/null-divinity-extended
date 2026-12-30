import test from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../src/game'
import {actions} from '../src/flight'
import {V,angleDiff,clamp,rng} from '../src/math'
import {createMission} from '../src/voyage/vespers/sim'
import {GROUND,IONE,place,station} from '../src/voyage/vespers/course'
import {MU,INITIAL,Orbit,HIGH,SAFE,N,BURN} from '../src/voyage/vespers/kepler'
import {createPilot} from '../tools/vespers-pilot'

function arrive(fps=30){
  const g=new Game(),m=createMission()
  g.start();g.advance(9);g.stage=5;g.unlocked=true
  const origin=g.pos.clone()
  g.journey.enter(g,m,true)
  const dt=1/fps,start=g.now,pilot=createPilot(m)
  const advance=()=>{
    g.advance(dt);g.cues.length=0
    assert.ok(Number.isFinite(g.pos.lengthSq()+m.orbit.p.lengthSq()+m.objective.lengthSq()))
    assert.ok(m.progress===null||m.progress>=0&&m.progress<=1)
    assert.ok(Math.abs(N.dot(m.orbit.p))<1e-5)
  }
  const drive=()=>{pilot.tick(g,dt);advance()}
  const until=(condition:()=>boolean,timeout=40,tick=drive)=>{
    const end=g.now+timeout
    while(!condition()&&g.now<end&&g.mission)tick()
    assert.ok(condition(),'stalled at '+m.phase+' after '+(g.now-start)+' s · '+m.hint)
  }
  return {g,m,origin,start,dt,pilot,advance,drive,until}
}

test('Velocity Verlet conserves a circular orbit and measures a Hohmann transfer',()=>{
  const orbit=new Orbit()
  const {energy,momentum}=orbit
  const period=2*Math.PI*Math.sqrt(INITIAL**3/MU)
  for(let i=0;i<18000;i++)orbit.advance(5*period/18000)
  assert.ok(Math.abs(orbit.energy-energy)<1e-5)
  assert.ok(Math.abs(orbit.momentum-momentum)<1e-6)
  assert.ok(Math.abs(orbit.radius-INITIAL)<.001)
  orbit.reset()
  const v=Math.sqrt(MU/INITIAL)
  orbit.impulse(v*(Math.sqrt(2*HIGH/(INITIAL+HIGH))-1))
  assert.ok(Math.abs(orbit.high-HIGH)<1e-8)
  assert.ok(Math.abs(orbit.low-INITIAL)<1e-8)
  const half=Math.PI*Math.sqrt(((INITIAL+HIGH)/2)**3/MU)
  assert.ok(Math.abs(half-orbit.eta)<1e-8)
  const n=Math.ceil(half/.008)
  for(let i=0;i<n;i++)orbit.advance(half/n)
  assert.ok(Math.abs(orbit.radius-HIGH)<.004)
  assert.ok(Math.abs(orbit.v.dot(orbit.radial))<.001)
  orbit.impulse(Math.sqrt(MU/HIGH)-orbit.v.dot(orbit.tangent))
  assert.ok(orbit.eccentricity<1e-4)
  assert.ok(orbit.low>HIGH-.06)
})

test('A reverse pass through a real gravity assist restores the Cartesian state',()=>{
  const o=new Orbit()
  const hand=V()
  for(let j=0;j<210;j++)o.advance(.01)
  const p=o.p.clone(),v=o.v.clone(),t=o.time
  for(let i=0;i<310;i++){
    hand.copy(o.p).addScaledVector(o.tangent,99).addScaledVector(N,145)
    o.advance(.01,hand)
  }
  assert.ok(o.high>INITIAL+91)
  for(let i=0;i<155;i++)o.advance(-.02)
  assert.ok(Math.abs(t-o.time)<1e-7)
  assert.ok(o.p.distanceTo(p)<1e-6)
  assert.ok(o.v.distanceTo(v)<1e-6)
  for(let i=0;i<52;i++)o.advance(.009)
  o.advance(-.468)
  assert.ok(o.p.distanceTo(p)<1e-6)
  assert.ok(o.v.distanceTo(v)<1e-6)
})

test('Surface coordinates belong to one world at every crossing',()=>{
  for(let s=-1200;s<=2200;s+=100){
    const p=place(s,241,37)
    assert.ok(Math.abs(station(p)-s)<1e-6)
    assert.ok(Math.abs(p.distanceTo(IONE)-GROUND-37)<1e-6)
  }
})

test('A World in a Drop flies through three scales and all four transmissions on live inputs',()=>{
  for(const fps of [60,12]){
    const {g,m,start,origin,drive}=arrive(fps)
    if(fps===12){
      g.motion=0;g.aimAssist=true
      g.spatial={front:g.forward,right:g.right,fire:V(.23,.14,-.32),grip:V(-.19,-.07,-.41)}
    }
    const phases=new Set<number>(),transmissions:number[]=[],scales:number[]=[]
    let payoff=0
    while(g.mission&&g.now<start+155){
      if(transmissions[m.transmission]===undefined)transmissions[m.transmission]=g.now-start
      if(scales.at(-1)!==m.domain)scales.push(m.domain)
      if(m.complete&&!payoff)payoff=g.now-start
      phases.add(m.phase)
      if(!m.complete&&m.domain===1)assert.ok(g.pos.distanceTo(m.globe)>=GROUND+26.99)
      assert.equal(m.fault,'none')
      drive()
    }
    assert.deepEqual([...phases],[0,1,2,3,4,5,6,7,8,9,10,11])
    assert.deepEqual(scales,[0,1,2,1])
    assert.equal(transmissions.length,4)
    for(let j=1;j<4;j++)assert.ok(transmissions[j]-transmissions[j-1]>7)
    assert.ok(payoff-transmissions[3]>2&&payoff>=100&&payoff<=155)
    assert.ok(m.complete&&m.orbit.low>=SAFE&&m.orbit.eccentricity<.19)
    assert.equal(g.mission,null)
    assert.equal(g.stage,5)
    assert.equal(g.age,1)
    assert.ok(g.pos.distanceTo(origin)<3)
    assert.ok(g.journey.done.has('vespers'))
  }
})

test('A boosted approach never interrupts the previous transmission',()=>{
  const {g,m,dt,start,pilot,advance}=arrive(20)
  const calls:number[]=[]
  while(g.mission&&!m.complete&&g.now<start+130){
    if(calls[m.transmission]===undefined)calls[m.transmission]=g.now-start
    pilot.tick(g,dt);g.input.boost=true
    advance()
  }
  assert.equal(calls.length,4)
  assert.ok(calls[1]>8.2)
  for(let i=1;i<4;i++)assert.ok(calls[i]-calls[i-1]>7)
  assert.ok(m.complete&&g.now-start-calls[3]>2)
})

test('Following only displayed prompts works on first tap, delayed touch, and manual sticks',()=>{
  const cases=[
    {fps:60,delay:0,assisted:false,alwaysG:true,manual:false},
    {fps:12,delay:.93,assisted:true,alwaysG:false,manual:false},
    {fps:20,delay:.86,assisted:false,alwaysG:false,manual:true}
  ]
  for(const {fps,delay,assisted,alwaysG,manual} of cases){
    const {g,m,start,advance}=arrive(fps)
    g.motion=assisted?0:1;g.aimAssist=assisted
    const random=rng(151),keys=actions(),p=V()
    let seen='',reactAt=0,burns=0
    while(g.mission&&!m.complete&&g.now<start+183){
      if(seen!==m.hint){seen=m.hint;reactAt=g.now+delay}
      if(g.now>=reactAt){
        reactAt=Infinity
        Object.assign(keys,actions())
        const buttons=Array.from(seen.matchAll(/\[(\w+)\]/g),x=>x[1])
        assert.ok(buttons.length<=2)
        for(const key of buttons){
          const hold=!seen.includes('Release ['+key+']')
          if(key==='G')keys.focus=true
          if(key==='Grip')keys.grab=hold
          if(key==='R')keys.rewind=hold
          if(key==='Boost')keys.boost=hold
          if(key==='T')keys.fast=hold
          if(key==='E')g.press('KeyE')
          if(key==='F')g.press('KeyF')
          if(key==='Fire'&&hold){
            if(m.phase===8)burns++
            if(assisted)keys.fire=true
            else g.press('Mouse0')
          }
        }
        if(alwaysG)keys.focus=true
      }
      Object.assign(g.input,keys)
      if(manual&&keys.focus){
        p.subVectors(m.objective,g.pos)
        const d=p.length()
        p.normalize()
        const yaw=angleDiff(g.yaw,Math.atan2(p.x,-p.z))
        const pitch=angleDiff(g.pitch,Math.asin(p.y))
        g.input.focus=false
        g.input.turn=clamp(yaw*6+random(-.04,.04),-1,1)
        g.input.pitch=clamp(pitch*6+random(-.04,.04),-1,1)
        g.input.forward=d>m.targetRadius&&p.dot(g.forward)>.6?1:0
      }
      advance()
    }
    assert.ok(m.complete,'stalled at '+seen)
    assert.equal(burns,1)
    assert.ok(m.orbit.low>SAFE)
  }
})

test('A closed mirror blocks a pulse, stasis preserves the opening and sail deployment',()=>{
  const {g,m,until,advance}=arrive()
  until(()=>m.phase===3&&m.open<.3)
  Object.assign(g.input,actions(),{focus:true})
  g.press('Mouse0')
  assert.equal(m.phase,3);assert.ok(!m.shotHit)
  until(()=>m.open>.79,6,advance)
  g.press('KeyF')
  advance()
  const aperture=m.open
  for(let i=0;i<21;i++)advance()
  assert.equal(m.open,aperture)
  g.press('Mouse0')
  assert.equal(m.phase,4)
  g.press('KeyF')
  until(()=>m.phase===5,8)
})

test('An excessive pull is recoverable after releasing Grip, even with no boost',()=>{
  const {g,m,until,advance,dt,pilot}=arrive(18)
  until(()=>m.phase===6&&m.inBand,62)
  g.input.grab=true
  until(()=>m.fault==='escaped',14,advance)
  const high=m.orbit.high
  g.input.grab=false
  for(let i=0;i<114;i++)advance()
  assert.equal(m.orbit.high,high)
  g.input.rewind=true
  until(()=>m.fault==='none'&&m.inBand,4,advance)
  assert.ok(m.orbit.high<high)
  g.input.rewind=false
  advance()
  assert.equal(m.phase,7)
  until(()=>m.complete,115,()=>{
    pilot.tick(g,dt);g.input.boost=false;advance()
  })
  assert.ok(m.orbit.low>SAFE)
})

test('A missed high point can be rewound and fired at the trailing edge of the window',()=>{
  const {g,m,until,advance}=arrive(12)
  until(()=>m.phase===8,93)
  Object.assign(g.input,actions(),{focus:true,fast:true})
  until(()=>m.fault==='late',23,advance)
  const previous=m.orbit.p.clone()
  g.input.fast=false;g.input.rewind=true
  until(()=>m.inWindow,5,advance)
  assert.ok(m.orbit.p.distanceTo(previous)>36)
  g.input.rewind=false
  until(()=>m.course.eta<.19-BURN,6,advance)
  g.press('Mouse0')
  assert.equal(m.phase,9)
  assert.ok(m.orbit.low>SAFE&&m.orbit.eccentricity<.19)
  until(()=>m.complete,49)
})
