import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera} from 'three'
import {Game} from '../src/game'
import {V} from '../src/math'
import {actions} from '../src/flight'
import {createMission} from '../src/voyage/shoal/sim'
import {JET,CLEFT,FOUNT,RIM,escape,floe,floes,scar,shockPosition} from '../src/voyage/shoal/course'
import {COUNT,STRIDE} from '../src/voyage/shoal/fleet'
import {SkiffVisibility} from '../src/voyage/shoal/visibility'
import {createPilot} from '../tools/shoal-pilot'

function arrive(){
  const g=new Game(),m=createMission()
  g.start();g.advance(9);g.stage=4;g.unlocked=true
  const origin=g.pos.clone()
  g.journey.enter(g,m,true)
  function until(ok:()=>boolean,timeout=12){
    const start=g.now
    while(!ok()&&g.now-start<timeout){
      g.advance(1/30)
      g.cues.length=0
    }
    assert.ok(ok(),'stalled in '+m.phase+' at '+g.pos.toArray()+' · '+m.hint)
  }
  return {g,m,origin,until}
}

test('Cockpit detail goes to large visible skiffs before serial order and peripheral trails',()=>{
  const camera=new PerspectiveCamera(),selection=new SkiffVisibility()
  const ships=new Float32Array(COUNT*STRIDE),size=new Float32Array(COUNT).fill(1)
  for(let i=0;i<COUNT;i++){
    const k=i*STRIDE
    ships[k+6]=1
    // The first thirty-two hulls lie outside the lens, inside the exhaust margin.
    ships[k]=i<32?8:0
    ships[k+2]=i<32?-3:-18
  }
  const last=COUNT-1
  ships[last*STRIDE+2]=-8.3
  ships[(last-1)*STRIDE+2]=-14
  size[last-1]=1.53
  for(const coarse of [false,true]){
    camera.aspect=coarse?9/16:16/9
    camera.fov=coarse?86:66
    camera.updateProjectionMatrix()
    for(const shift of [0,-.19,.19]){
      camera.projectionMatrix.elements[8]=shift
      const count=selection.select(ships,size,V(),camera,0,coarse)
      assert.equal(count,COUNT)
      assert.equal(new Set(selection.visible).size,COUNT)
      assert.equal(selection.grade[last],3)
      assert.equal(selection.grade[last-1],3)
      const grades=[0,0,0,0]
      for(const g of selection.grade)grades[g]++
      assert.deepEqual(grades.slice(1),coarse?[276,13,3]:[687,38,9])
    }
  }
  ships[last*STRIDE+6]=-5
  assert.equal(selection.select(ships,size,V(),camera,0,true),COUNT-1)
  assert.equal(selection.grade[last],0)
})

test('The Exodus is navigable through inputs alone, through the fold home',()=>{
  for(const fps of [60,12]){
    const {g,m,origin}=arrive()
    if(fps===12){g.aimAssist=true;g.motion=0}
    const pilot=createPilot(m),start=g.now,visited=new Set<number>()
    const dt=1/fps
    let open=false,rupture=false
    while(g.mission&&g.now-start<111){
      visited.add(m.phase)
      pilot.tick(g,dt)
      if(fps===12&&m.phase===1&&g.age!==0)g.press('Digit1')
      g.advance(dt)
      g.cues.length=0
      assert.ok(Number.isFinite(g.pos.lengthSq()))
      assert.ok(m.progress===null||m.progress>=0&&m.progress<=1)
      if(m.phase===7&&-g.pos.z>RIM-420)open||=m.draft>.92
      if(m.phase===3&&m.breach<.42&&g.world-m.rupturedAt<.41)rupture=true
    }
    assert.deepEqual([...visited],[0,1,2,3,4,5,6,7,8])
    assert.ok(m.complete&&open&&rupture)
    assert.ok(m.cutAt.every(t=>t>0))
    assert.ok(g.now-start>60)
    assert.equal(m.afloat,COUNT)
    assert.equal(m.rescued,COUNT)
    assert.ok(m.shielded&&m.repelledAt<0)
    assert.equal(m.cut,1)
    assert.equal(m.breach,0)
    assert.equal(g.mission,null)
    assert.equal(g.age,1)
    assert.equal(g.stage,4)
    assert.ok(g.journey.done.has('shoal'))
    assert.ok(g.pos.distanceTo(origin)<3)
  }
})

test('A new pilot can follow just the displayed buttons with two fingers and a reaction delay',()=>{
  const {g,m}=arrive()
  g.motion=0;g.aimAssist=true
  let seen='',reactAt=0
  const start=g.now
  while(g.mission&&!m.complete&&g.now<start+120){
    if(seen!==m.hint){seen=m.hint;reactAt=g.now+.95}
    if(g.now>=reactAt){
      reactAt=Infinity
      Object.assign(g.input,actions())
      const buttons=Array.from(seen.matchAll(/\[(\w+)\]/g),x=>x[1])
      assert.ok(buttons.length<=2)
      for(const key of buttons){
        const hold=!seen.includes('Release ['+key+']')
        if(key==='G')g.input.focus=true
        if(key==='Grip')g.input.grab=hold
        if(key==='R')g.input.rewind=hold
        if(key==='Boost')g.input.boost=hold
        if(key==='E')g.press('KeyE')
        if(key==='F')g.press('KeyF')
        if(key==='Fire')g.input.fire=hold
      }
    }
    g.advance(1/12)
    g.cues.length=0
  }
  assert.ok(m.complete,'stuck at '+seen)
  assert.equal(m.rescued,COUNT)
})

test('A late split saves a strict subset, and reversing through the wave carries the count home',()=>{
  const {g,m}=arrive(),pilot=createPilot(m)
  let manifest=0,reversed=false
  const dt=1/30
  for(let step=0;g.mission&&step<30*95;step++){
    if(m.phase===7&&!m.shielded&&m.shockDistance<169){
      g.input.focus=g.input.rewind=g.input.boost=true
      reversed=true
    }else pilot.tick(g,dt)
    if(m.phase===1&&-g.pos.z<700)g.input.grab=false
    if(m.phase===3&&!manifest)manifest=m.afloat
    g.advance(dt)
    g.cues.length=0
  }
  assert.ok(reversed&&m.complete&&m.shielded&&m.repelledAt<0)
  assert.ok(manifest>=COUNT*.7&&manifest<COUNT)
  assert.equal(m.rescued,manifest)
  assert.equal(g.journey.rescued,manifest)
})

test('A failed split damages individual hulls, restores their exact histories, then allows a recall',()=>{
  const {g,m,until}=arrive()
  g.press('KeyE');g.advance(.5)
  assert.equal(m.phase,0)
  g.input.focus=g.input.absorb=true
  until(()=>m.phase===1)
  g.input.absorb=false
  until(()=>m.afloat<COUNT,16)
  const snapshot=m.fleet.ships.slice(),live=m.afloat
  assert.ok(live>COUNT/2)
  g.input.focus=false
  g.press('KeyF');g.advance(.46)
  assert.equal(g.mode,1)
  assert.deepEqual(m.fleet.ships,snapshot)
  g.press('KeyF');g.advance(.8)
  assert.ok(m.afloat<live)
  g.input.rewind=true;g.advance(.5)
  assert.equal(m.afloat,live)
  assert.deepEqual(m.fleet.ships,snapshot)
  g.input.rewind=false;g.input.focus=true
  until(()=>!!m.regroup)
  assert.ok(m.regroup<JET&&m.afloat<COUNT*.7)
  g.press('KeyE')
  assert.ok(m.regroup)
  g.input.absorb=true
  until(()=>!m.regroup,18)
  assert.equal(m.afloat,COUNT)
  for(let i=0;i<COUNT;i++)assert.equal(m.fleet.ships[i*STRIDE+6],1)
  g.input.absorb=false;g.input.grab=true
  until(()=>m.phase===2)
  assert.ok(m.fleet.port>935&&m.fleet.starboard>935)
  // Holding the same gesture into the next hazard must fail.
  until(()=>!!m.regroup)
  assert.ok(m.regroup>JET&&m.regroup<CLEFT)
  g.input.grab=false;g.input.absorb=true
  until(()=>!m.regroup,18)
  until(()=>m.phase===3)
  assert.ok(m.fleet.merged>COUNT*.9)
})

test('Rewind through a recall keeps the new fleet and can retrace a different split',()=>{
  const {g,m,until}=arrive()
  g.input.focus=g.input.absorb=true
  until(()=>m.phase===1)
  g.input.absorb=false
  until(()=>!!m.regroup,22)
  assert.ok(m.afloat<COUNT*.7)
  g.input.absorb=true
  until(()=>!m.regroup,18)
  assert.equal(m.afloat,COUNT)

  // The storm can still run backwards into the time before the recall.
  // None of the dead ships from that attempt should replace the fresh fleet.
  const recalled=g.world
  Object.assign(g.input,actions())
  g.input.rewind=true;g.advance(1.75)
  assert.ok(g.world<recalled-2.7)
  assert.equal(m.afloat,COUNT)
  const start=g.world,branch=m.fleet.ships.slice()
  g.input.rewind=false;g.input.grab=true
  g.advance(.8)
  const split=m.fleet.ships.slice()
  assert.ok(m.fleet.field>.9)
  g.input.grab=false;g.advance(.48)
  assert.ok(m.fleet.field<.12)

  g.input.rewind=true;g.advance(.3)
  assert.ok(Math.abs(g.world-start-.8)<1e-6)
  assert.ok(split.every((v,i)=>Object.is(v,m.fleet.ships[i])))
  g.advance(.5)
  assert.ok(Math.abs(g.world-start)<1e-6)
  assert.ok(branch.every((v,i)=>Object.is(v,m.fleet.ships[i])))
})

test('The pressure seal, physical tow, failed throw and launch are independent actions',()=>{
  const {g,m,until}=arrive()
  m.phase=3
  g.pos.copy(m.ark).add(V(0,0,84));g.prev.copy(g.pos)
  g.input.focus=true;g.input.grab=true
  g.advance(3.88)
  assert.equal(m.phase,3)
  assert.equal(m.breach,1)
  g.input.grab=false;g.input.rewind=true
  until(()=>m.phase===4)
  g.input.rewind=false
  g.input.grab=true
  until(()=>m.attached)
  g.input.grab=false
  g.advance(.24)
  assert.ok(!m.attached&&!m.launched)
  assert.equal(m.phase,4)
  g.input.grab=true
  until(()=>m.attached)
  g.press('KeyF')
  const distance=m.ark.distanceTo(FOUNT),world=g.world
  until(()=>m.tension>.64)
  assert.equal(g.world,world)
  assert.ok(m.ark.distanceTo(FOUNT)<distance-37)
  g.input.grab=false;g.advance(.06)
  assert.ok(m.launched)
  const frozen=m.ark.clone()
  g.advance(.21)
  assert.ok(m.ark.equals(frozen))
  g.press('KeyF')
  until(()=>m.phase===6)
  assert.ok(m.lift<.15)
  assert.equal(m.breach,0)
})

test('The rear ranks follow the route flown during stasis or rewind without snapping to full thrust',()=>{
  for(const reverse of [false,true]){
    const {g,m,until}=arrive()
    m.phase=7
    escape(2170,g.pos);g.prev.copy(g.pos)
    shockPosition(g.world,m.shock)
    m.fleet.reset(g,m)
    g.input.focus=g.input.boost=true
    if(reverse)g.input.strafe=.62
    until(()=>m.shockDistance<147)
    g.input.strafe=0
    const start=m.fleet.ships.slice(),eye=g.pos.clone()
    if(reverse)g.input.rewind=true
    else g.press('KeyF')
    g.advance(2.4)
    assert.ok(m.shielded&&g.pos.distanceTo(eye)>200)
    const held=m.fleet.ships.slice()
    assert.equal(start.every((v,i)=>Object.is(v,held[i])),!reverse)
    if(reverse)g.input.rewind=false
    else g.press('KeyF')
    g.advance(1/30)
    let peak=0
    // The rear third is sheltered in the wake. The front ranks are free
    // to accelerate immediately into the opening.
    for(let i=0;i<COUNT/3;i++){
      const k=i*STRIDE+3,a=m.fleet.ships
      peak=Math.max(peak,Math.hypot(a[k]-held[k],a[k+1]-held[k+1],a[k+2]-held[k+2]))
    }
    assert.ok(peak>0&&peak<29,'Peak change on release was '+peak+' m/s')
    if(reverse){
      // The return flight passes ice hundreds of metres behind the camera.
      // No skiff can enter deeper than its maximum travel in a guidance tick.
      const p=V(),a=m.fleet.ships
      let closest=Infinity
      for(let frame=0;frame<32;frame++){
        g.advance(.1)
        for(let j=0;j<floes.length;j++){
          const r=floes[j].radius*.94
          floe(j,g.world,p)
          if(p.z-g.pos.z<400)continue
          for(let k=0;k<COUNT*STRIDE;k+=STRIDE){
            const dz=a[k+2]-p.z
            if(Math.abs(dz)>r+19)continue
            const d=Math.sqrt((a[k]-p.x)**2+(a[k+1]-p.y)**2+dz*dz)
            closest=Math.min(closest,d-r)
          }
        }
      }
      assert.ok(closest>=-6&&closest<19,'Nearest distant ice clearance was '+closest+' m')
    }
    until(()=>m.complete)
    assert.equal(m.rescued,COUNT)
  }
})

test('A stationary lance cuts one point. A real sweep and a fast wake clear the front',()=>{
  const {g,m,until}=arrive()
  m.phase=6
  g.pos.copy(scar(0,V())).add(V(0,0,214));g.prev.copy(g.pos)
  g.input.fire=true
  g.advance(1.43)
  const mark=m.cut
  assert.ok(mark>0&&mark<.11)
  g.advance(.91)
  assert.equal(m.cut,mark)
  g.input.focus=true
  until(()=>m.phase===7)
  assert.equal(m.cut,1)
  Object.assign(g.input,actions())
  g.input.focus=true
  until(()=>m.repelled,26)
  assert.equal(m.rescued,0)
  until(()=>!m.repelled&&m.hint.startsWith('[F]'))
  // A mobile player can maintain follow, read the cue and tap freeze
  // with a second finger, even with no boost input.
  g.press('KeyF')
  until(()=>m.shielded,4.2)
  assert.equal(g.mode,1)
  until(()=>-g.pos.z>RIM-115,19)
  until(()=>g.vel.z>0)
  assert.ok(!m.complete)
  g.input.boost=true
  until(()=>m.complete,15)
  assert.ok(-g.pos.z>=RIM&&m.draft>=.71)
})
