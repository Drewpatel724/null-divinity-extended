import test from 'node:test'
import assert from 'node:assert/strict'
import type {Vector3} from 'three'
import {Game} from '../src/game'
import {actions,AIM_RATE} from '../src/flight'
import {GamepadPilot} from '../src/gamepad'
import {TrackedPilot} from '../src/rig'
import {V,angleDiff,clamp} from '../src/math'
import {createMission} from '../src/voyage/pelagos/sim'
import {mooring,mount} from '../src/voyage/pelagos/frame'
import {windowCentre,windowNormal} from '../src/voyage/pelagos/signal'
import {CabinMesh,Joint as J,Future,Present} from '../src/voyage/pelagos/cabin-mesh'
import {engineer,upper,lower} from '../src/voyage/pelagos/engineer'
import {Gesture} from '../src/voyage/pelagos/gesture'
import {workroom} from '../src/voyage/pelagos/workroom'
import {createPilot} from '../tools/pelagos-pilot'
import {lampFlight} from '../tools/lamp-flight'

function enter(){
  const g=new Game(),m=createMission()
  g.start()
  g.advance(9)
  g.unlocked=true
  g.stage=2
  g.journey.enter(g,m,true)
  return {g,m,s:m.signal}
}
function look(g:Game,at:Vector3){
  const {x,y,z}=at.clone().sub(g.pos)
  g.look(angleDiff(g.yaw,Math.atan2(x,-z))/AIM_RATE,(g.pitch-Math.atan2(y,Math.hypot(x,z)))/AIM_RATE)
}
function atPane(){
  const game=enter(),{g}=game
  g.pos.copy(windowCentre).addScaledVector(windowNormal,3)
  look(g,windowCentre)
  g.advance(.22)
  return game
}
function flashes(light:(t:number)=>number,from:number,len:number){
  const beats:number[]=[]
  let lit=false
  for(let j=0;j<len*1000;j++){
    const on=light(from+j/1000)>.5
    if(on&&!lit)beats.push(j/1000)
    lit=on
  }
  return beats
}

test('Pilot can approach the window, blink the lamp and fly the entire rescue with the same controls',()=>{
  for(const touch of [false,true]){
    const {g,m,s}=enter()
    g.aimAssist=touch
    for(let step=0;step<930;step++){
      look(g,windowCentre)
      g.input.forward=clamp((g.pos.distanceTo(windowCentre)-2.3)/10)
      g.advance(1/30)
      if(g.pos.distanceTo(windowCentre)<2.45)break
    }
    g.input.forward=0
    g.advance(.42)
    assert.ok(g.pos.distanceTo(windowCentre)<3&&g.pos.distanceTo(windowCentre)>1)
    assert.ok(s.looking(g))
    assert.match(m.hint,/\[E\]/)
    assert.ok(m.hideBearing&&!g.wrong)
    const previous=m.objective.clone()
    g.press('KeyE')
    assert.equal(m.hint,'')
    g.advance(.23)
    g.press('KeyE')
    g.advance(3.8)
    assert.equal(s.restored(g.world),1)
    assert.equal(m.phase,0)
    assert.ok(m.hideBearing)
    assert.equal(m.hint,'')
    assert.ok(previous.equals(m.objective))
    assert.ok(m.objective.equals(mooring))
    look(g,mooring)
    g.advance(.04)
    assert.ok(!s.looking(g))
    assert.ok(!m.hideBearing&&g.wrong)
    assert.match(m.hint,/Past/)
    const pilot=createPilot(m)
    for(let i=0;i<60*125&&g.mission;i++){
      pilot.tick(g,1/60)
      g.advance(1/60)
      g.cues.length=0
    }
    assert.equal(m.complete,true)
    assert.ok(g.journey.done.has('pelagos'))
  }
})

test('Off-axis, distant and obstructed taps cannot signal through the hull',()=>{
  const {g,s}=enter()
  look(g,windowCentre)
  assert.equal(s.looking(g),false)
  for(const d of [2.1,3,11,14.9]){
    g.pos.copy(windowCentre).addScaledVector(windowNormal,d)
    look(g,windowCentre)
    assert.ok(s.looking(g))
    look(g,V(0,2,0).applyQuaternion(mount).add(windowCentre))
    assert.ok(!s.looking(g))
    g.press('KeyE')
    g.pos.copy(windowCentre).addScaledVector(windowNormal,-d)
    look(g,windowCentre)
    assert.ok(!s.looking(g))
    g.press('KeyE')
  }
  g.advance(6)
  assert.equal(s.restored(g.world),0)
})

test('One tap each from an irregular phrase returns in exactly the same rhythm across ages',()=>{
  const {g,m,s}=atPane()
  const beat=[.17,.57,.31,.24]
  const start=g.world
  g.press('KeyE')
  g.input.absorb=true
  for(const [j,dt] of beat.entries()){
    g.press('Digit'+(j%3+1))
    g.advance(dt)
    g.press('KeyE')
    g.press('KeyE') // overlapping device edge
  }
  g.advance(.061)
  assert.ok(s.suit(g.now)>.92)
  g.advance(4.1)
  const hits=flashes(t=>s.light(t),start+.15,5)
  assert.equal(hits.length,5)
  for(const [i,dt] of beat.entries())assert.ok(Math.abs(hits[i+1]-hits[i]-dt)<.002)
  assert.equal(s.restored(g.world),1)
  g.press('Digit3')
  g.advance(.5)
  assert.equal(m.signal,s)
  assert.equal(s.restored(g.world),1)
  assert.equal(m.phase,0)
  assert.equal(enter().s.restored(50),0)
})

test('Suits can signal during stasis. The reply, hand and miniature follow the habitat clock',()=>{
  const {g,s}=atPane()
  g.press('KeyF')
  const t=g.world,l=s.light(t),lift=s.raised(t)
  g.press('KeyE')
  g.advance(.43)
  g.press('KeyE')
  g.advance(1.1)
  assert.equal(g.world,t)
  assert.equal(s.light(g.world),l)
  assert.equal(s.raised(g.world),lift)
  assert.equal(s.restored(g.world),0)
  g.press('KeyF')
  g.advance(.53)
  assert.ok(s.light(g.world)>.95)
  g.input.fast=true
  g.advance(.43/2.75)
  assert.ok(s.light(g.world)>.95)
  const at=g.world,light=s.light(at),hand=s.raised(at)
  g.input.fast=false
  g.advance(1.45)
  assert.equal(s.restored(g.world),1)
  g.input.rewind=true
  g.advance(1.45/1.6)
  assert.ok(Math.abs(g.world-at)<1e-7)
  assert.equal(s.light(g.world),light)
  assert.equal(s.raised(g.world),hand)
  assert.equal(s.restored(g.world),0)
  g.input.rewind=false
  g.advance(1.7)
  assert.equal(s.restored(g.world),1)
})

test('Suit and lamp each sound once per flash, including a stasis send and a rewound reply',()=>{
  const {g,s}=atPane()
  const watch=(value:number)=>g.cues.filter(c=>c.kind==='watch'&&c.value===value)
  g.press('KeyF')
  g.advance(.06)
  const at=g.world,now=g.now
  g.press('KeyE')
  g.press('KeyE')
  g.advance(.32)
  g.press('KeyE')
  g.advance(.93)
  assert.equal(watch(13).length,2)
  assert.ok(Math.abs(watch(13)[0].time!-now)<1e-7)
  assert.ok(Math.abs(watch(13)[1].time!-now-.32)<1e-7)
  assert.ok(watch(13).every(c=>!c.at))
  assert.equal(watch(14).length,0)
  g.press('KeyF')
  g.advance(1.1)
  const reply=watch(14)
  assert.equal(reply.length,2)
  for(const [i,cue] of reply.entries()){
    const expected=at+.47+i*.32
    assert.ok(cue.at?.equals(windowCentre))
    assert.ok(Math.abs(cue.world!-expected)<.011)
    assert.ok(s.light(cue.world!+.03)>.95)
  }
  g.input.rewind=true
  g.advance(.68)
  g.input.rewind=false
  g.advance(2.23)
  assert.equal(watch(14).length,2)
})

test('The direct flight never replaces its instructions with a cabin prompt',()=>{
  const {g,m,s}=enter()
  const pilot=createPilot(m)
  let range=Infinity
  for(let i=0;i<3500&&g.mission;i++){
    pilot.tick(g,1/30)
    g.advance(1/30)
    range=Math.min(range,g.pos.distanceTo(windowCentre))
    assert.ok(!s.looking(g))
    assert.equal(m.hideBearing,false)
    assert.doesNotMatch(m.hint,/Answer|rhythm/)
    g.cues.length=0
  }
  assert.ok(m.complete&&range>36)
  assert.equal(s.restored(1000),0)
})

test('A standard controller and a tracked right hand can each send a rhythm without repeating held buttons',()=>{
  for(const tracked of [false,true]){
    const {g,s}=atPane()
    const standard=new GamepadPilot(),visor=new TrackedPilot()
    const pad=(down:boolean)=>{
      const axes=[0,0,0,0]
      const buttons=Array.from({length:17},(_,j)=>({value:Number(down&&j===(tracked?4:2)),pressed:down&&j===(tracked?4:2)}))
      return {axes,buttons,index:0,mapping:tracked?'xr-standard':'standard'}
    }
    const start=g.world
    for(let i=0;i<6*60;i++){
      const down=(i>=4&&i<=16)||(i>=28&&i<=36)||(i>=44&&i<=81)
      const codes=tracked?visor.update(pad(false) as unknown as Gamepad,pad(down) as unknown as Gamepad):standard.poll([pad(down)])
      for(const code of codes)g.press(code)
      Object.assign(g.input,actions())
      if(tracked)visor.merge(g.input)
      else standard.merge(g.input)
      assert.equal(g.input.absorb,down)
      g.advance(1/60)
    }
    const beats=flashes(t=>s.light(t),start+.29,5)
    assert.equal(beats.length,3)
    assert.ok(Math.abs(beats[1]-beats[0]-.4)<.002)
    assert.ok(Math.abs(beats[2]-beats[1]-16/60)<.002)
    assert.equal(s.restored(g.world),1)
  }
})

test('The folded paper and articulated person fit one indexed draw at all four viewing ranges',()=>{
  const mesh=new CabinMesh()
  Array.from(engineer(mesh))
  Array.from(workroom(mesh))
  const {geometry,counts,skip}=mesh.bake()
  const {position,normal,part}=geometry.attributes
  const n=position.count
  assert.ok(n<=32768)
  assert.ok(position.array.every(Number.isFinite))
  assert.ok(normal.array.every(Number.isFinite))
  assert.ok(geometry.index!.array.every(i=>i<n))
  for(const [level,count] of counts.entries()){
    assert.equal(count%3,0)
    const start=level<2?0:skip
    assert.ok(start+count<=geometry.index!.count)
    const joints=new Set<number>()
    for(let i=start;i<start+count;i+=3){
      const k=geometry.index!.getX(i)
      const joint=part.getX(k)
      assert.ok(joint<J.Count)
      joints.add(joint)
      if(joint===J.Leaf)assert.equal(part.getZ(k),Present)
      if(joint===J.Bridge)assert.equal(part.getZ(k),Future)
    }
    for(const j of [J.Head,J.Palm,J.Lamp,J.Model,J.Bridge,J.Leaf])assert.ok(joints.has(j))
    assert.ok(count/3<[5000,8000,22500,26000][level])
  }
  geometry.dispose()
})

test('A wave keeps both hands attached and the moving lamp behind the pressure pane',()=>{
  const {g,s}=atPane(),rig=new Gesture()
  const start=g.world
  g.press('KeyE')
  g.advance(.27)
  g.press('KeyE')
  g.advance(1.3)
  let high=-Infinity
  const last=V()
  for(let i=0;i<720;i++){
    const t=start+i/120
    rig.update(s,t,s.light(t),s.restored(t))
    for(const [a,b,c] of [[J.UpperR,J.LowerR,J.Lamp],[J.UpperL,J.LowerL,J.Palm]]){
      const u=V(0,upper).applyMatrix4(rig.pose[a])
      const l=V(0,lower).applyMatrix4(rig.pose[b])
      assert.ok(u.distanceTo(V().setFromMatrixPosition(rig.pose[b]))<1e-6)
      assert.ok(l.distanceTo(V().setFromMatrixPosition(rig.pose[c]))<1e-6)
    }
    const palm=V().setFromMatrixPosition(rig.pose[J.Palm])
    high=Math.max(high,palm.y)
    if(i)assert.ok(last.distanceTo(palm)<.022)
    last.copy(palm)
    assert.ok(rig.bulb.z<0)
    assert.ok(Math.abs(rig.lens.length()-1)<1e-6)
  }
  assert.ok(high>.15)
})

test('At 24 Hz the optional flight sends three taps, sees the lit wheel and hands back to the unmodified pilot',()=>{
  const {g,m,s}=enter(),detour=lampFlight(m),pilot=createPilot(m)
  const taps:number[]=[],reply:number[]=[],ages:number[]=[]
  let last=false,handoff=0,lit=false
  for(let frame=0;frame<24*135&&g.mission;frame++){
    const before=g.pos.clone(),time=g.world
    const active=detour(g,1/24)
    assert.ok(g.pos.equals(before)&&g.world===time)
    if(active){
      assert.equal(handoff,0)
      if(g.age!==ages.at(-1))ages.push(g.age)
      if(g.input.absorb){
        assert.ok(s.looking(g))
        taps.push(frame)
      }
      const on=s.light(g.world)>.5
      if(taps.length&&on&&!last)reply.push(frame)
      last=on
      if(s.looking(g)&&g.age===2&&s.restored(g.world)===1)lit=true
    }else{
      if(!handoff){
        handoff=frame
        assert.equal(m.phase,0)
        assert.ok(g.distance<57&&g.objective?.equals(mooring))
      }
      pilot.tick(g,1/24)
    }
    g.advance(1/24)
    g.cues.length=0
  }
  assert.equal(taps.length,3)
  assert.deepEqual(reply.map(n=>n-reply[0]),taps.map(n=>n-taps[0]))
  assert.deepEqual(ages,[1,0,1,2,0])
  assert.ok(lit&&handoff>0&&m.complete&&g.journey.done.has('pelagos'))
})
