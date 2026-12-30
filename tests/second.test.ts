import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Game} from '../src/game'
import {FlightLog,chaptersFor,preview,previewID} from '../src/chapters'
import {itinerary,type Manifest} from '../src/voyage/route'
import {continuation,type Realm,type Mission} from '../src/voyage/types'
import {createMission,Second,Winder,length} from '../src/voyage/second/sim'
import {HarbourPilot} from '../tools/second-pilot'
import {harbourFlight} from '../tools/berth'
import {V} from '../src/math'
import {LaunchPose,launchPath} from '../src/launch-route'
import {instrument} from '../src/dial'
import {witnessLift} from '../src/witness-contact'

function store(){
  const rows=new Map<string,string>()
  return {rows,getItem:(id:string)=>rows.get(id)??null,setItem:(id:string,data:string)=>rows.set(id,data)}
}
function enter(){
  const g=new Game({second:createMission})
  assert.ok(preview(g,'second'))
  const m=g.mission as Second
  return {g,m}
}

test('Aster moves through a stopped harbour. Watch, launch hitbox and wave agree before 30 seconds',()=>{
  const {g,m}=enter()
  g.advance(.7)
  g.press('KeyF');g.advance(.6)
  const first=instrument(g),bank=g.world,time=g.harbourTime,lift=witnessLift(g)
  const ship=m.launch.position.clone(),initial=m.greeting
  assert.equal(first.near,null)
  g.advance(3.2)
  assert.equal(g.world,bank)
  assert.equal(g.harbourTime,time)
  assert.equal(witnessLift(g),lift)
  assert.ok(m.launch.position.distanceTo(ship)>.21)
  assert.ok(m.greeting>initial+.94)
  const after=instrument(g)
  assert.ok(after.local<first.local-1.8)
  assert.equal(after.near,g.asterTime)
  assert.equal(g.loan.clock('aster'),g.asterTime)
  assert.ok(after.gift)
  assert.ok(g.raiseWrist>.9&&g.cues.some(c=>c.kind==='unwind'))
  assert.deepEqual(launchPath(g).current.position,m.launch.position)
  g.pause();const frozen=m.asterTime;g.advance(3)
  assert.equal(m.asterTime,frozen)
  g.resume();g.advance(1.86);assert.equal(m.phase,2)
})

test('An unsealed live Interval keeps the pilot, the family ledger and the launch pose',()=>{
  const g=new Game({second:createMission})
  g.recall(8)
  g.journey.rescued=1842;g.journey.paperBird=false
  g.input.focus=true
  for(let i=0;i<60*50&&!g.away;i++)g.advance(1/60)
  assert.equal(g.stage,9)
  assert.equal(g.mission?.id,'second')
  assert.ok(g.harbourTime>17)
  assert.equal(g.journey.rescued,1842);assert.equal(g.journey.paperBird,false)
  assert.ok(g.pos.distanceTo(g.prev)<1.2)
  const m=g.mission as Second
  assert.ok(m.from.position.distanceTo(m.launch.position)<.05)
  assert.ok(m.launch.visible)
})

test('Post-ending use, grip and fire keep both bodies and the harbour clock continuous',()=>{
  for(const key of ['KeyE','KeyX','KeyZ','Mouse0','Mouse2']){
    const g=new Game({second:createMission})
    g.recall(8);g.journey.rescued=1831;g.journey.paperBird=true
    g.input.focus=true
    for(let i=0;g.stage===8&&i<60*40;i++)g.advance(1/60)
    assert.equal(g.stage,9)
    g.input.focus=false;g.input.strafe=1
    for(let i=0;i<120;i++)g.advance(1/60)
    g.input.strafe=0;g.press(key)
    const pose=new LaunchPose()
    for(let i=0;!g.mission&&i<60*20;i++){
      const clock=g.harbourTime,eye=g.pos.clone(),world=g.world
      launchPath(g).sample(clock,g.motion,pose)
      g.advance(1/60)
      if(g.away){
        const m=g.mission as Second|null
        assert.ok(m)
        assert.ok(Math.abs(g.harbourTime-clock-1/60)<1e-6,key)
        assert.ok(Math.abs(g.world-world-1/60)<1e-6,key)
        assert.ok(g.pos.distanceTo(eye)<.05,key)
        assert.ok(m.launch.position.distanceTo(pose.position)<.06,key)
      }
    }
    assert.equal(g.mission?.id,'second')
    assert.equal(g.journey.rescued,1831)
    assert.ok(g.journey.paperBird)
  }
})

test('Arriving from the Interval presents the child through the clear pane for the whole reply',()=>{
  for(const follow of [false,true]){
    const g=new Game({second:createMission})
    g.recall(8);g.journey.rescued=2048;g.journey.paperBird=true
    g.input.focus=true
    const pilot=new HarbourPilot(),dt=1/60
    for(let t=0;t<42*60&&!g.mission;t++){
      if(g.stage===9&&!follow)harbourFlight(g,dt)
      g.advance(dt)
    }
    assert.equal(g.mission?.id,'second')
    const m=g.mission as Second
    let visible=0
    for(let i=0;i<12*60&&m.phase<=1;i++){
      pilot.tick(g,dt)
      g.advance(dt)
      if(m.waveAge<1.25||m.waveAge>2.8)continue
      const eye=V(.105,.209,.249).applyQuaternion(m.launch.quaternion).add(m.launch.position)
      const normal=V(0,0,1).applyQuaternion(m.launch.quaternion)
      const gaze=eye.sub(g.pos).normalize()
      assert.ok(-normal.dot(gaze)>.94,'The opaque side of the cabin crossed the sightline')
      assert.ok(gaze.dot(g.forward)>.97,'The child moved out of view')
      assert.equal(g.mode,1)
      assert.ok(g.distance>1.16&&g.distance<4.5)
      assert.ok(launchPath(g).current.position.equals(m.launch.position))
      visible++
    }
    assert.ok(visible>=90)
    assert.ok(m.answered&&g.journey.legacy.waved)
    assert.equal(m.phase,2)
  }
})

test('Rendezvous assist never steers the pilot with Follow released',()=>{
  const g=new Game({second:createMission})
  g.recall(8);g.journey.rescued=1800;g.input.focus=true
  for(let i=0;i<42*60&&!g.mission;i++)g.advance(1/60)
  assert.equal(g.mission?.id,'second')
  g.input.focus=false
  g.advance(1.2)
  const at=g.pos.clone(),face=g.forward.clone(),ship=(g.mission as Second).launch.position.clone()
  g.advance(1.7)
  assert.ok(g.pos.distanceTo(at)<.02)
  assert.ok(g.forward.dot(face)>.99999)
  assert.ok((g.mission as Second).launch.position.distanceTo(ship)>.5)
  assert.equal(g.mission.phase,0)
})

test('Lending has one owner and preserves the offset across a handoff, thaw and a reversal',()=>{
  const {g}=enter(),p=V(2,3,-55)
  const loan=g.loan
  assert.equal(loan.lend(g,'a',p),false)
  loan.register('a',7);loan.register('b',18)
  g.press('KeyF');g.advance(.1)
  assert.equal(loan.lend(g,'unknown'),false)
  assert.ok(loan.lend(g,'a',p))
  g.advance(.51)
  assert.ok(Math.abs(loan.clock('a')-7.51)<1e-7)
  assert.equal(loan.clock('b'),18)
  assert.ok(loan.lend(g,'b'))
  assert.ok(!loan.has('a')&&loan.has('b'))
  g.advance(.42)
  assert.ok(Math.abs(loan.clock('a')-7.51)<1e-7)
  assert.ok(Math.abs(loan.clock('b')-18.42)<1e-7)
  g.press('KeyF');g.advance(.72)
  assert.equal(loan.owner,'')
  assert.equal(loan.delta('a'),loan.delta('b'))
  g.input.rewind=true
  g.advance(.45)
  assert.ok(Math.abs(loan.clock('a')-7.51)<1e-7)
  g.advance(9)
  assert.equal(loan.delta('a'),0)
  loan.clear()
  assert.equal(loan.count,0)
})

test('Contact impulse conserves angular momentum and can never create kinetic energy',()=>{
  const r=new Winder()
  r.drive(.01,0,0);r.armed=true;r.release(1)
  assert.equal(r.fired,false)
  for(let i=0;i<191;i++)r.drive(.01,.01,0)
  const omega=r.angularSpeed
  r.release(4.7);assert.ok(r.fired)
  assert.ok(Math.abs(1225*(omega-r.angularSpeed)-14.4*r.launchSpeed*4.2)<1e-7)
  assert.ok(1225*omega*omega>1225*r.angularSpeed**2+14.4*r.launchSpeed**2)
  r.step(5.7,.01);const at=r.position
  r.step(5.7,0);assert.equal(r.position,at)
  r.step(4.8,-.2);assert.ok(r.position<at)
  r.step(12,.1);assert.equal(r.position,length)
  r.release(30);assert.equal(r.releasedAt,4.7)
})

test('Control-only rescue, deliberate loss and a recovered impact at different cadences',()=>{
  for(const mode of ['rescue','loss','retry'] as const)for(const fps of [15,60,117]){
    const {g,m}=enter()
    const pilot=new HarbourPilot(mode)
    let impact=false
    for(let i=0;i<58*fps&&!m.complete;i++){
      pilot.tick(g,1/fps)
      g.advance(1/fps)
      if(m.committed)impact=true
      assert.ok(Number.isFinite(g.distance+g.speed+m.rotor.angle+m.asterTime))
    }
    assert.equal(m.complete,true,mode+' at '+fps+' Hz in '+m.phase+' '+m.hint)
    assert.equal(g.journey.legacy.aster,mode!=='loss')
    assert.equal(impact,mode!=='rescue')
  }
})

test('The original 15 entrances remain readable and a preview never writes the campaign',()=>{
  const s=store(),before=new FlightLog(itinerary,s)
  const route:Manifest={...itinerary,second:createMission}
  const original=chaptersFor(itinerary)
  const key='null-divinity.chapters.v1.'+original.map(x=>x.away?.slice(0,3)).join('')
  s.setItem(key,JSON.stringify({last:'home-8',entries:original.map(c=>({at:c.id,families:c.stage>=4?1834:0,bird:c.stage>=4}))}))
  assert.equal(before.route.length,15)
  const data=s.getItem(key)
  const log=new FlightLog(route,s)
  assert.equal(log.unlocked.length,15)
  const restored=new Game(route)
  assert.ok(log.restore(restored,'home-8'))
  assert.equal(restored.journey.rescued,1834)
  assert.equal(restored.journey.paperBird,true)
  const demo=new Game(route)
  assert.ok(preview(demo,'second'))
  log.visit(demo)
  assert.equal(log.unlocked.length,15)
  assert.equal(s.rows.size,1)
  restored.input.focus=true
  for(let i=0;i<46*30&&!restored.away;i++){restored.advance(1/30);log.visit(restored)}
  assert.equal(log.unlocked.length,16)
  assert.equal(s.getItem(key),data)
  const read=new FlightLog(route,s),fresh=new Game(route)
  assert.ok(read.restore(fresh,'second'))
  assert.equal(fresh.journey.rescued,1834)
  assert.equal(fresh.journey.paperBird,true)
  assert.equal(fresh.journey.preview,false)
  assert.equal(fresh.mission?.phase,0)
  assert.ok(fresh.harbourTime>0)
  assert.equal(previewID('?preview'),'second')
  assert.equal(previewID('?chapter=19'),'eater')
  assert.equal(previewID('?preview=morning'),'morning')
  assert.equal(previewID('?preview=bogus'),undefined)
  assert.equal(previewID('?chapter=15'),undefined)
})
