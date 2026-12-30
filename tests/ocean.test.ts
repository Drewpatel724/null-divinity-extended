import assert from 'node:assert/strict'
import test from 'node:test'
import {Game} from '../src/game'
import {actions} from '../src/flight'
import {V} from '../src/math'
import {createMission} from '../src/voyage/ocean/sim'
import {Tide,STEP,Jet} from '../src/voyage/ocean/tide'
import {BUDS,PORTS,CENTRE,INNER,OUTER,PLANET,SOUND,altitude,depth,SAFE,STOP} from '../src/voyage/ocean/course'
import {createPilot} from '../tools/ocean-pilot'

function fly(hz=60,save=true){
  const g=new Game({ocean:createMission})
  const m=createMission(),pilot=createPilot(m,save),dt=1/hz
  g.recall(8);g.stage=9;g.journey.enter(g,m,true)
  const start=g.now
  const advance=()=>{
    g.advance(dt)
    assert.ok(Number.isFinite(m.tide.time+m.jet.p.lengthSq()+g.pos.lengthSq()+g.vel.lengthSq()+m.objective.lengthSq()))
    assert.ok(m.progress===null||m.progress>=0&&m.progress<=1)
    g.cues.length=0
  }
  const drive=()=>{pilot.tick(g,dt);advance()}
  const until=(goal:()=>boolean,limit=130,tick=drive)=>{
    const deadline=g.now+limit
    while(!goal()&&g.now<deadline)tick()
    assert.ok(goal(),`Ocean stalled in phase ${m.phase} at ${(g.now-start).toFixed(2)} s. ${m.hint}`)
  }
  return {g,m,start,pilot,advance,drive,until,dt}
}

test('Hanging sea conserves water under the gravity hand, in both sluices and around the rewind ring',()=>{
  const tide=new Tide(),mass=tide.mass,p=V()
  const pristine=tide.q.slice()
  tide.advance(2.9)
  assert.notDeepEqual(tide.q,pristine)
  tide.advance(-2.9)
  assert.deepEqual(tide.q,pristine)
  for(let i=0;i<25;i++){
    tide.pull=i<12?BUDS[i%2]:null
    tide.lift=1
    tide.split=Math.min(1,i/4)
    tide.drained=i<10?0:i<18?1:2
    tide.advance(.91)
    for(let k=0;k<tide.q.length;k+=3){
      const h=tide.q[k]
      assert.ok(h>0&&h<590)
      assert.ok(Math.abs(tide.q[k+1]/h)<73&&Math.abs(tide.q[k+2]/h)<73)
    }
    assert.ok(tide.available<=6+STEP)
    assert.ok(Math.abs(tide.mass-mass)/mass<.000002)
    assert.ok(Number.isFinite(tide.sample(i*73-631,-2311,p).lengthSq()))
  }
  const old=tide.q.slice(),t=tide.time
  tide.advance(5.8);tide.advance(0)
  assert.notDeepEqual(tide.q,old)
  tide.advance(-5.8)
  assert.deepEqual(tide.q,old)
  assert.ok(Math.abs(t-tide.time)<1e-7)
})
test('The split jet keeps launch velocity, hangs at zero time and replays reverse state',()=>{
  const jet=new Jet(),flow=V(13,7,-17)
  jet.reset(BUDS[0])
  for(let i=0;i<55;i++)jet.steer(.01,PORTS[0],flow)
  const p=jet.p.clone(),v=jet.v.clone()
  for(let i=0;i<500;i++)jet.steer(0,null,flow)
  assert.deepEqual(jet.v,v);assert.deepEqual(jet.p,p)
  for(let i=0;i<85;i++)jet.steer(.01,null,flow)
  assert.ok(jet.p.x<p.x-37&&jet.p.y<p.y-19)
  for(let i=0;i<85;i++)jet.steer(-.01,null,flow)
  assert.deepEqual(jet.v,v);assert.deepEqual(jet.p,p)
})
test('Continuous dive, bell, broken tide and nursery finish on standard and assisted controls',()=>{
  for(const hz of [60,12]){
    const {g,m,start,until,drive}=fly(hz)
    if(hz===12){
      g.aimAssist=true;g.motion=0
      g.spatial={front:g.forward,right:g.right,grip:V(-.21,-.14,-.31),fire:V(.21,-.07,-.42)}
    }
    const phases=new Set<number>(),loans=new Set<string>(),crossings:boolean[]=[]
    let maxStep=0
    const last=g.pos.clone()
    until(()=>m.complete,133,()=>{
      phases.add(m.phase)
      if(g.loan.owner)loans.add(g.loan.owner)
      const wet=depth(g.pos)>0
      if(crossings.at(-1)!==wet)crossings.push(wet)
      drive()
      maxStep=Math.max(maxStep,g.pos.distanceTo(last));last.copy(g.pos)
    })
    assert.deepEqual([...phases],Array.from({length:14},(_,i)=>i))
    assert.deepEqual([...loans],['pump','nursery'])
    assert.deepEqual(crossings.slice(0,3),[false,true,false])
    assert.ok(maxStep<122/hz)
    assert.ok(g.now-start>82&&g.now-start<119)
    assert.equal(m.failures,0)
    assert.ok(g.journey.legacy.nursery&&m.nurserySaved)
    assert.ok(m.filled[0]>0&&m.filled[1]>m.filled[0])
    assert.ok(g.journey.done.has('ocean'))
  }
})
test('A missed stop freezes the flood crest until reverse, then both halves are still recoverable',()=>{
  const {m,g,advance,until}=fly(20,false)
  until(()=>m.phase===3)
  Object.assign(g.input,actions(),{focus:true})
  until(()=>m.fault==='flood',14,advance)
  const sea=m.tide.q.slice()
  assert.equal(m.fall,STOP)
  for(let i=0;i<180;i++)advance()
  assert.deepEqual(sea,m.tide.q)
  g.input.rewind=true
  until(()=>!m.fault,4,advance)
  assert.ok(m.fall>=SAFE&&m.fall<SAFE+.49)
  assert.notDeepEqual(sea,m.tide.q)
  until(()=>m.complete)
  assert.equal(m.failures,1)
  assert.equal(g.journey.legacy.nursery,false)
})
test('Early stasis cannot spuriously activate the pump. Its own clock alone winds inside the breaker',()=>{
  const {m,g,until,advance}=fly(30)
  g.press('KeyF');g.press('KeyE');advance()
  assert.equal(g.loan.owner,'')
  g.press('KeyF')
  until(()=>m.phase===4)
  g.press('KeyE');advance()
  assert.equal(g.loan.owner,'')
  until(()=>m.phase===5)
  const terrain=m.tide.q.slice(),t=g.world,local=g.loan.clock('pump'),nursery=g.loan.clock('nursery')
  for(let i=0;i<21;i++)advance()
  assert.ok(g.loan.clock('pump')>local+.68&&m.wind>.68)
  assert.equal(g.world,t)
  assert.equal(g.loan.clock('nursery'),nursery)
  assert.deepEqual(m.tide.q,terrain)
  g.press('KeyF');advance()
  assert.equal(g.loan.owner,'')
  assert.equal(m.phase,3)
  until(()=>m.complete,95)
  assert.ok(m.nurserySaved)
})
test('A premature release falls into the city, can be rewound, and the second siphon requires its Past',()=>{
  const {m,g,until,advance}=fly(24)
  until(()=>m.phase===7)
  Object.assign(g.input,actions(),{focus:true})
  until(()=>m.fault==='miss',5,advance)
  assert.ok(m.jet.p.y< -294)
  g.input.rewind=true
  until(()=>!m.fault,5,advance)
  assert.equal(m.phase,6)
  assert.ok(m.jet.p.distanceTo(BUDS[0])<.01)
  until(()=>m.phase===8)
  Object.assign(g.input,actions(),{focus:true,grab:true})
  for(let i=0;i<250;i++)advance()
  assert.equal(m.requiredAge,0);assert.equal(m.phase,8)
  g.press('Digit3')
  for(let i=0;i<25;i++)advance()
  assert.equal(m.phase,8)
  g.press('Digit1')
  until(()=>m.phase===9,3,advance)
  until(()=>m.complete,52)
  assert.equal(m.failures,1)
})

test('A player acting on hints, with a response delay and no boost, can keep a stopped wave',()=>{
  const {m,g,advance,until}=fly(30)
  let shown='',changed=g.now
  let held=false
  const seen=new Set<string>()
  until(()=>m.complete,175,()=>{
    Object.assign(g.input,actions(),{focus:true})
    if(shown!==m.hint){changed=g.now;shown=m.hint}
    if(g.now-changed>.66){
      if(shown.startsWith('[F]')){g.press('KeyF');seen.add('stop')}
      if(shown.startsWith('[E]')){g.press('KeyE');seen.add('lend')}
      if(shown.startsWith('[1]')){g.press('Digit1');seen.add('past')}
      if(shown.startsWith('[Fire]')){g.press('KeyZ');seen.add('shot')}
      if(shown.startsWith('[Grip]')){held=true;seen.add('pull')}
      if(shown.startsWith('Release [Grip]')){held=false;seen.add('let go')}
      if(shown.startsWith('Hold [R]'))g.input.rewind=true
    }
    g.input.grab=held
    advance()
  })
  assert.equal(m.failures,0)
  assert.equal(seen.size,6)
  assert.ok(m.nurserySaved)
})

test('Clock exhaustion, the committed nursery and the returning tide survive time reversal',()=>{
  const {m,g,until,advance}=fly(30)
  until(()=>m.phase===4)
  Object.assign(g.input,actions())
  const original=m.waterTime
  for(let i=0;i<240;i++)advance()
  assert.equal(m.waterTime,original)
  until(()=>m.phase===3,4,advance)
  until(()=>m.fault==='flood',4,advance)
  const fixed=m.waterTime
  for(let i=0;i<60;i++)advance()
  assert.equal(m.waterTime,fixed)
  until(()=>m.phase===10)
  Object.assign(g.input,actions(),{fire:true})
  // A stray trigger while still near the east port cannot skip a rescue.
  for(let i=0;i<11;i++)advance()
  assert.equal(m.phase,10)
  until(()=>m.phase===11&&m.launched>.61)
  g.press('KeyF')
  Object.assign(g.input,actions(),{focus:true})
  advance()
  assert.equal(m.phase,10)
  assert.equal(m.nurserySaved,false)
  until(()=>m.nurserySaved)
  Object.assign(g.input,actions(),{focus:true,rewind:true})
  for(let i=0;i<64;i++)advance()
  assert.equal(m.phase,11)
  assert.equal(g.journey.legacy.nursery,true)
  assert.ok(m.launched>=2.32)
  until(()=>m.phase===13&&m.approach>3.15)
  const clutch=m.nursery.clone(),progress=m.approach
  Object.assign(g.input,actions(),{rewind:true})
  for(let i=0;i<26;i++)advance()
  assert.ok(m.approach<progress-.87&&m.nursery.distanceTo(clutch)>9)
  until(()=>m.complete)
  assert.equal(m.failures,1)
  assert.equal(g.journey.legacy.nursery,true)
})

test('A stasis grip cannot drain the wrong age, and a tap alone cannot throw a stream',()=>{
  const {g,m,advance,until}=fly(24)
  until(()=>m.phase===6&&m.hint.startsWith('[Grip]'))
  Object.assign(g.input,actions(),{focus:true})
  g.press('KeyX')
  advance()
  assert.equal(m.phase,6)
  until(()=>m.phase===9&&m.lock)
  g.press('KeyF')
  g.input.grab=false
  for(let i=0;i<21;i++)advance()
  assert.equal(m.phase,9)
  assert.equal(m.filled[1],-100)
  g.press('Digit2')
  g.press('KeyF')
  advance()
  assert.equal(m.filled[1],-100)
  assert.ok(m.released)
  until(()=>m.complete,89)
  assert.ok(m.filled[1]>0&&m.failures===1)
})

test('Folded altitude is monotonic through contact and the suit crosses the actual displaced ceiling',()=>{
  const m=createMission()
  assert.equal(altitude(0),0)
  assert.equal(altitude(157),157)
  assert.equal(altitude(OUTER),PLANET)
  for(let i=1;i<=1950;i++)assert.ok(altitude(i)>altitude(i-1))
  const p=CENTRE.clone()
  assert.equal(m.depthAt(p),-INNER)
  p.y+=OUTER
  assert.equal(m.depthAt(p),0)
  p.y=CENTRE.y+INNER
  const rise=m.depthAt(p)
  assert.ok(rise>5)
  p.y-=rise
  assert.ok(Math.abs(m.depthAt(p))<1e-5)
  const mass=m.tide.mass
  m.tide.advance(4.17)
  assert.ok(Math.abs(m.depthAt(p))>1)
  assert.ok(Math.abs(m.tide.mass/mass-1)<2e-6)
  m.tide.advance(-4.17)
  assert.ok(Math.abs(m.depthAt(p))<1e-5)
})

test('The intact diving bell arrests a full-thrust manual approach and the ship can still leave',()=>{
  const {m,g,advance,until}=fly(30)
  until(()=>m.phase===1&&g.distance<86)
  Object.assign(g.input,actions(),{forward:1,boost:true})
  let closest=Infinity
  for(let i=0;i<31;i++){
    advance()
    closest=Math.min(closest,g.pos.distanceTo(SOUND))
  }
  assert.ok(closest>=14.98&&closest<19.5)
  assert.ok(g.vel.length()<100)
  until(()=>m.complete,124)
  assert.equal(m.failures,0)
})
