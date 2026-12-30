import test from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../src/game'
import {actions,AIM_RATE} from '../src/flight'
import {GamepadPilot} from '../src/gamepad'
import {angleDiff,clamp,V} from '../src/math'
import {createMission} from '../src/voyage/umbra/sim'
import {CAUSTIC,FAR,FAR_RATE,first,frequency,imagePeriod,ISCO,LightHistory,LIGHT,LIMIT,MASS,metric,
  orbit,plunge,pole,ReturnRay,sample,secondary,shadowAngle,SPIN,tangent} from '../src/voyage/umbra/gravity'
import {critical,inclination,trace} from '../src/voyage/umbra/rays'
import {meetRelays} from '../src/voyage/umbra/structure'
import {createPilot} from '../tools/umbra-pilot'

function near(a:number,b:number,tolerance=1.e-7){
  assert.ok(Math.abs(a-b)<tolerance,a+' differs from '+b)
}
function arrive(){
  const g=new Game(),m=createMission()
  g.start();g.advance(9);g.unlocked=true;g.stage=7
  const origin=g.pos.clone()
  g.journey.enter(g,m,true)
  g.cues.length=0
  const advance=(time:number)=>{g.advance(time);g.cues.length=0}
  function until(done:()=>boolean,timeout=42){
    const end=g.now+timeout
    while(!done()&&g.now<end)advance(1/30)
    assert.ok(done(),'stalled during '+m.task+' at '+g.pos.toArray())
  }
  return {g,m,origin,advance,until}
}

test('The two clocks use the Kerr lapse, circular orbit proper rate and longitudinal Doppler shift',()=>{
  assert.ok(LIMIT>ISCO&&ISCO>2*MASS)
  for(const r of [LIMIT/MASS,3,4.5,8,17]){
    const free=metric(r*MASS,1),rest=metric(r*MASS)
    const boost=SPIN*r**-1.5
    near(free.proper,Math.sqrt(1-3/r+2*boost)/(1+boost))
    near(rest.proper,rest.lapse)
    near(rest.omega,rest.spin)
    assert.ok(free.omega>rest.spin&&rest.lapse>free.proper)
  }
  const bottom=plunge(15)
  assert.ok(bottom.proper<first.proper&&first.proper<FAR_RATE)
  assert.ok(bottom.spin>first.spin&&bottom.r>ISCO)
  assert.ok(frequency(bottom.proper,FAR_RATE,0)<1)
  assert.ok(frequency(bottom.proper,FAR_RATE,.45)>1)
  near(frequency(1,1,.31)*frequency(1,1,-.31),1)
})

test('The optical table captures and releases opposite sides of the same critical curve',()=>{
  const path=new Float64Array(1024)
  for(const r of [2.81,3,3.04,4.5,6,10.1]){
    const u=1/r,edge=critical(u)
    near(inclination(u,0),0);near(inclination(u,1),Math.PI)
    near(inclination(u,.5),edge)
    near(shadowAngle(V(0,0,r*MASS)),edge)
    const radial=trace(u,Math.PI-1.e-7,path)
    assert.ok(radial>0&&radial<.0001&&path[1]===0)
    assert.equal(trace(u,edge-.001,path),0)
    const wound=trace(u,edge+.001,path)
    const direct=trace(u,edge+.14,path)
    assert.ok(wound>direct&&direct>0)
    const h=Math.PI*3/(path.length-1)
    const b=r*Math.sin(edge+.14)/Math.sqrt(1-2/r)
    for(let j=1;j<path.length-1&&path[j+1]>0;j+=7){
      const slope=(path[j+1]-path[j-1])/(2*h),x=path[j]
      near(slope*slope+x*x*(1-2*x),1/(b*b),.00001)
    }
  }
})

test('The delayed image retains its earlier trajectory across history wrap and branch replacement',()=>{
  const history=new LightHistory(),s=sample(),eye=V(728,57,-282)
  for(let j=0;j<4100;j++){
    const t=j*.08
    history.put(t,t*.04,1000-t,112-2*t,.61*t)
  }
  history.put(322,13,912,51,208)
  history.put(324,13.4,844,39,210)
  history.read(323,s)
  near(s.r,878);near(s.angle,13.2);near(s.proper,209)
  const t=324-imagePeriod
  history.read(t,s)
  near(s.proper,.61*t);near(s.angle,.04*t)
  const direction=secondary(V(),eye,s).sub(eye)
  near(direction.length(),CAUSTIC)
  near(direction.angleTo(pole(V(),eye)),shadowAngle(eye)+.063)
  near(imagePeriod*LIGHT,2*Math.PI*3*Math.sqrt(3)*MASS)
})

test('The returning packet travels by distance even when the ray bends asymmetrically',()=>{
  const ray=new ReturnRay()
  ray.cast(V(0,341,872),V(-282,224,966),V(-1770,175,0))
  const a=ray.start.clone(),b=V()
  for(let i=1;i<16;i++){
    ray.at(b,i*LIGHT)
    near(b.distanceTo(a),LIGHT,3)
    a.copy(b)
  }
  assert.ok(ray.at(a,-1).equals(ray.start)&&ray.at(b,ray.distance+1).equals(ray.end))
})

test('A distant grip fails. A premature release, stasis and rewinding a fully wound clock are recoverable',()=>{
  const {g,m,until,advance}=arrive()
  g.press('KeyE');g.press('Mouse2')
  assert.equal(m.phase,0)
  g.input.focus=true;g.input.boost=true
  until(()=>g.distance<50)
  g.press('KeyE');g.press('KeyX')
  assert.equal(m.phase,1)
  until(()=>g.distance<47)
  g.input.grab=true
  until(()=>m.wind>.23)
  assert.ok(m.attached&&g.gripping)
  const before=m.wind
  g.input.grab=false;advance(.2)
  assert.ok(!m.attached&&!g.gripping&&m.wind>=before&&m.phase===1)
  g.input.grab=true;until(()=>m.attached)
  const position=m.skiff.clone(),time=m.near
  g.press('KeyF');advance(.48)
  near(m.near,time);near(position.distanceTo(m.skiff),0)
  g.press('KeyF');until(()=>m.wound)
  g.input.rewind=true;advance(.78)
  assert.ok(m.wind<1&&!m.wound)
  g.input.rewind=false;g.input.fast=true
  until(()=>m.wound,1)
  g.input.fast=false;g.input.grab=false;advance(.06)
  assert.equal(m.phase,3)
  assert.ok(g.vel.dot(tangent(V(),m.angle))>0)
})

test('Only a prograde skim recovers the blue interval. Aimed fire and opening both hands are necessary',()=>{
  const {g,m,until,advance}=arrive()
  g.input.focus=g.input.boost=g.input.absorb=g.input.grab=true
  until(()=>m.wound)
  Object.assign(g.input,actions())
  advance(1.04)
  const before=m.coverage
  advance(3.83)
  near(m.coverage,before)
  g.input.focus=true
  g.press('KeyF');advance(.45)
  near(m.coverage,before)
  g.press('KeyF')
  until(()=>m.phase===4)
  assert.equal(m.coverage,1)
  until(()=>m.lock>.97)
  g.look(Math.PI/AIM_RATE,0)
  g.press('Mouse0')
  assert.equal(m.phase,4)
  until(()=>m.lock>.95)
  g.input.fire=true
  until(()=>m.phase===5)
  const start=m.packet.clone()
  advance(.07)
  near(m.packet.distanceTo(start),LIGHT*.07,.25)
  g.press('KeyF')
  const held=m.packet.clone()
  advance(.27)
  near(m.packet.distanceTo(held),0)
  g.press('KeyF')
  until(()=>m.phase===6,67)
  advance(2.61)
  assert.equal(m.sync,0)
  assert.ok(m.packet.distanceTo(m.returnTo)<.001)
  g.input.fire=false;g.input.absorb=true;advance(1.5)
  assert.equal(m.sync,0)
  g.input.absorb=false
  until(()=>m.complete,5)
})

test('The physical probe spine, deployable cooling foils and the largest antenna spar have solid surfaces',()=>{
  const {g,m}=arrive()
  const {hull,left}=m.frame
  g.pos.set(0,1,-35).applyQuaternion(hull.quaternion).add(hull.position)
  const before=g.pos.clone()
  m.frame.collide(g)
  assert.ok(before.distanceTo(g.pos)>10)
  g.pos.set(-47,11.6,-12).applyQuaternion(left.quaternion).applyQuaternion(hull.quaternion).add(hull.position)
  before.copy(g.pos)
  m.frame.collide(g)
  assert.ok(before.distanceTo(g.pos)>.16)
  g.pos.copy(FAR).add(V(-66,-6,-27.5));before.copy(g.pos)
  meetRelays(g)
  assert.ok(before.distanceTo(g.pos)>2)
})

test('The film pilot visits all phases, separates the four lines and returns to the original flight',()=>{
  const {g,m,origin}=arrive(),pilot=createPilot(m),start=g.now
  const lines=new Map<number,number>(),visited=new Set<number>()
  while(g.mission&&g.now-start<160){
    visited.add(m.phase)
    pilot.tick(g,1/60);g.advance(1/60)
    assert.ok(Math.hypot(g.pos.x,g.pos.z)>=LIMIT-.01||!g.mission)
    for(const cue of g.cues)if(cue.kind==='voice')lines.set(cue.value!,g.now)
    g.cues.length=0
  }
  assert.deepEqual([...visited],[0,1,2,3,4,5,6,7])
  assert.deepEqual([...lines.keys()],[23,24,25,26])
  const stamps=[...lines.values()]
  for(let j=1;j<4;j++)assert.ok(stamps[j]-stamps[j-1]>7)
  assert.ok(m.heard-start>100&&m.heard-start<152)
  assert.ok(m.complete&&g.now-stamps[3]>5)
  assert.equal(g.stage,7)
  assert.equal(g.mission,null)
  assert.ok(g.journey.done.has('umbra')&&g.pos.distanceTo(origin)<2)
})

test('The prompts alone give a complete G, two-thumb, standard pad and tracked-hand route',()=>{
  for(const mode of ['G','touch','pad','spatial','outer']){
    const {g,m}=arrive(),p=new GamepadPilot(),start=g.now
    const dt=mode==='touch'?1/12:1/30
    const keys=Array.from({length:17},()=>({value:0,pressed:false}))
    if(mode==='touch'||mode==='spatial')g.motion=0
    if(mode==='spatial')g.spatial={front:g.forward,right:g.right,fire:V(.31,-.24,.32),grip:V(-.22,-.24,.32)}
    if(mode==='outer'){
      orbit(g.pos,2.9,749,76)
      g.prev.copy(g.pos);g.input.fast=true
    }
    g.aimAssist=mode!=='G'
    while(!m.complete&&g.now-start<280){
      const text=m.hint
      const grip=text.includes('[Grip]')&&!text.includes('Release')
      const absorb=text.includes('[E]'),fire=text.includes('[Fire]')
      Object.assign(g.input,actions())
      if(mode==='pad'){
        for(const [i,v] of [[2,absorb],[4,true],[6,grip],[7,fire]] as const){
          keys[i].pressed=v;keys[i].value=Number(v)
        }
        const edges=p.poll([{mapping:'standard',index:0,buttons:keys,axes:[0,0,0,0]}])
        p.merge(g.input)
        for(const key of edges)g.press(key)
      }else{
        Object.assign(g.input,{focus:true,grab:grip,absorb,fire,boost:mode==='touch',fast:mode==='outer'})
      }
      g.advance(dt);g.cues.length=0
    }
    assert.ok(m.complete,mode+' stalled during '+m.task)
  }
})

test('Unaided mouse steering, ordinary thrust and manual input can clear the whole mission',()=>{
  const {g,m}=arrive(),start=g.now,direction=V()
  const dt=1/30
  while(!m.complete&&g.now-start<245){
    const {x,y,z}=direction.subVectors(m.objective,g.pos)
    const yaw=angleDiff(g.yaw,Math.atan2(x,-z))
    const pitch=Math.atan2(y,Math.hypot(x,z))-g.pitch
    g.look(clamp(yaw*5,-1.7,1.7)*dt/AIM_RATE,-clamp(pitch*5,-1.41,1.41)*dt/AIM_RATE)
    g.input.forward=Math.abs(yaw)<.32&&g.distance>38&&m.phase!==2&&m.phase!==4?1:0
    g.input.grab=m.hint.includes('[Grip]')&&!m.hint.includes('Release')
    if(m.hint.includes('[E]'))g.press('KeyE')
    if(m.hint.includes('[Fire]'))g.press('KeyZ')
    g.advance(dt);g.cues.length=0
  }
  assert.ok(m.complete,'stalled during '+m.task)
})
