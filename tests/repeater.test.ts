import test from 'node:test'
import assert from 'node:assert/strict'
import {Raycaster,ShaderMaterial} from 'three'
import {FlightLog} from '../src/chapters'
import {instrument} from '../src/dial'
import {actions} from '../src/flight'
import {Game} from '../src/game'
import {GamepadPilot} from '../src/gamepad'
import {V} from '../src/math'
import {FAR,FAR_RATE,LIGHT} from '../src/voyage/umbra/gravity'
import {aperture,bezel,crown,glassHeight,hinge,hub,lip,mallet,onGlass,panes,striker} from '../src/voyage/umbra/repeater'
import {RepeaterCase} from '../src/voyage/umbra/repeater-view'
import {createMission,type PhotonSea} from '../src/voyage/umbra/sim'

const route={umbra:createMission}
function near(a:number,b:number,tolerance=1e-7){
  assert.ok(Math.abs(a-b)<tolerance,a+' differs from '+b)
}
function chapter(){
  const g=new Game(route)
  g.recall(7)
  const m=createMission()
  g.journey.enter(g,m,true)
  return {g,m}
}
function pose(g:Game,m:PhotonSea,from=V(3,4,37),at=V(0,0,crown)){
  const {position,quaternion}=m.frame.hull
  g.pos.copy(from).applyQuaternion(quaternion).add(position)
  g.prev.copy(g.pos);g.vel.setScalar(0)
  const d=at.clone().sub(from).normalize().applyQuaternion(quaternion)
  g.yaw=Math.atan2(d.x,-d.z);g.pitch=Math.asin(d.y)
  g.aim()
}
function tether(g:Game,m:PhotonSea){
  g.pos.copy(FAR)
  g.press('KeyE')
  pose(g,m)
  g.input.grab=true
  g.input.focus=true
  g.press('Mouse2')
  assert.ok(m.attached&&m.phase===2)
  g.cues.length=0
}
function aboard(){
  const {g,m}=chapter()
  tether(g,m)
  return {g,m}
}
const tones=(g:Game)=>g.cues.filter(c=>c.kind==='watch'&&(c.value??0)>=10).map(c=>c.value)

test('The skiff crystal and both hammers occupy the same places optically and mechanically',()=>{
  const {g,m}=aboard(),body=m.frame.hull
  const rig=new RepeaterCase(new ShaderMaterial(),'')
  const marker=V(),ray=new Raycaster()
  for(const t of [0,2.37,17.43]){
    m.frame.update(m.skiff,t,t*5,.37,0)
    rig.root.position.copy(body.position)
    rig.root.quaternion.copy(body.quaternion)
    rig.root.updateMatrixWorld()
    for(const x of [0,.1,3,8.614,12.9]){
      const point=V(x,0,glassHeight(x))
      pose(g,m,V(-8,6,32),point)
      assert.ok(onGlass(marker,g,m.frame))
      near(marker.distanceTo(point),0)
      ray.set(g.pos,g.forward)
      const front=ray.intersectObject(rig.crystal)[0]
      assert.ok(front)
      near(front.point.distanceTo(point.applyQuaternion(body.quaternion).add(body.position)),0,.004)
    }
    for(const glass of panes.slice(1)){
      const point=V(glass.x,glass.y,glassHeight(0,glass))
      pose(g,m,V(3,4,37),point)
      assert.ok(onGlass(marker,g,m.frame))
      near(marker.distanceTo(point),0)
      ray.set(g.pos,g.forward)
      const front=ray.intersectObject(rig.crystal)[0]
      assert.ok(front)
      near(front.point.distanceTo(point.applyQuaternion(body.quaternion).add(body.position)),0,.004)
    }
    pose(g,m,V(0,0,50),V(aperture+.01,0,glassHeight(aperture+.01)))
    assert.equal(onGlass(marker,g,m.frame),false)
    for(const distance of [-98,496]){
      pose(g,m,V(0,0,distance))
      assert.equal(onGlass(marker,g,m.frame),false)
    }
  }
  const samples=[0,.28,.83,.963,1,1.25,1.91,1.963,2,2.015,2.072,2.4]
  for(const t of samples){
    for(const h of m.chime.pair)h.elapsed=t
    rig.update(g,m,[])
    for(const [i,arm] of rig.forks.entries()){
      const h=m.chime.pair[i]
      arm.updateMatrix()
      const tip=striker.clone().applyMatrix4(arm.matrix)
      const centre=V(h.side*bezel,bezel,hinge.z)
      const gap=tip.distanceTo(centre)-mallet-lip
      assert.ok(tip.length()+mallet<17.7,'arm leaves the protected nose of the skiff')
      if(t===2){
        near(gap,0)
        near(tip.distanceTo(h.contact),mallet)
      }else assert.ok(gap>0,'hammer struck early or dragged against the bell')
    }
  }
})

test('Only a tethered, front-facing sight line winds the bells and stops a lance at the glass',()=>{
  const {g,m}=chapter()
  g.pos.copy(FAR);g.press('KeyE')
  pose(g,m,V(0,0,59))
  g.press('Mouse2');g.press('Mouse0')
  assert.equal(m.attached,false)
  g.advance(.31)
  pose(g,m)
  g.press('Mouse0')
  assert.deepEqual(tones(g),[])
  g.advance(.31)
  pose(g,m,V(0,0,57))
  g.input.grab=true;g.press('Mouse2')
  pose(g,m,V(0,0,-101))
  g.press('Mouse0')
  g.advance(.31)
  pose(g,m,V(0,0,27),V(15,2,3))
  g.press('Mouse0')
  assert.deepEqual(tones(g),[])
  g.advance(.31)
  const hit=V(-5.2,4.1,glassHeight(Math.hypot(5.2,4.1)))
  pose(g,m,V(-7,3,20),hit)
  g.spatial={front:g.forward,right:g.right,fire:V(.51,-.24,.12),grip:V(-.29,-.13,.02)}
  g.press('KeyZ')
  const shot=g.cues.at(-1)!
  const latch=g.cues.at(-2)!
  assert.deepEqual(tones(g),[10])
  assert.equal(shot.kind,'fire')
  near(shot.at!.distanceTo(g.pos.clone().add(g.spatial.fire)),0)
  near(shot.to!.distanceTo(latch.at!),0)
  near(m.chime.impact.distanceTo(hit),0)
  const {quaternion,position}=m.frame.hull
  near(shot.to!.distanceTo(hit.applyQuaternion(quaternion).add(position)),0)
})

test('The afterglow follows both moving endpoints once per eye without moving unrelated shots or the recorded cue',()=>{
  const {g,m}=aboard(),rig=new RepeaterCase(new ShaderMaterial(),'')
  g.advance(10.7)
  g.press('Mouse0')
  const cue=g.cues.at(-1)!,start=cue.at!.clone(),end=cue.to!.clone()
  const shot={time:cue.time!,a:cue.at!,b:cue.to!,color:V(),double:false,stored:false,age:1}
  const other={...shot,time:g.now-.04}
  const point=m.chime.point.clone()
  g.advance(.16)
  assert.ok(g.pos.distanceTo(start)>4)
  rig.update(g,m,[other])
  assert.ok(other.a.equals(start)&&other.b.equals(end))
  const {position,quaternion}=m.frame.hull
  const at=point.clone().applyQuaternion(quaternion).add(position)
  for(let i=0;i<4;i++){
    rig.update(g,m,[shot])
    near(shot.b.distanceTo(at),0)
    near(shot.a.clone().sub(g.pos).dot(g.forward),1.67)
    assert.ok(cue.at!.equals(start)&&cue.to!.equals(end)&&m.chime.point.equals(point))
  }
  g.spatial={front:g.forward,right:g.right,fire:V(.22,-.18,.11),grip:V(-.19,-.32,.03)}
  rig.update(g,m,[shot])
  near(shot.a.distanceTo(g.pos.clone().add(g.spatial.fire)),0)
  near(shot.b.distanceTo(at),0)
})

test('Each bell waits for two seconds on its displayed clock, including accelerated substeps and wrap',()=>{
  const splits:number[]=[]
  for(const start of [0,8.28,10.7,16.31]){
    const {g,m}=aboard()
    g.advance(start)
    g.input.fast=start>0
    const scale=g.input.fast?2.75:1
    const clocks=()=>[m.reference,m.near]
    const when=clocks(),origin=g.world
    g.press('Mouse0')
    assert.deepEqual(tones(g),[10])
    const strikes:number[]=[]
    const dt=.0091
    for(let i=0;i<330&&strikes.length<2;i++){
      g.cues.length=0
      const before=clocks(),world=g.world
      g.advance(dt)
      for(const c of g.cues){
        if(c.kind!=='watch'||(c.value??0)<11)continue
        const j=c.value!-11
        const t=(c.world!-world)/(g.world-world)
        assert.ok(t>=0&&t<=1)
        near(before[j]+(clocks()[j]-before[j])*t,when[j]+2)
        near(g.now-c.time!,dt*(1-t))
        near((g.world-c.world!)/scale,g.now-c.time!)
        const hit=m.chime.pair[j].contact.clone().applyQuaternion(m.frame.hull.quaternion).add(m.skiff)
        near(c.at!.distanceTo(hit),0)
        strikes.push(c.world!)
      }
    }
    assert.equal(strikes.length,2)
    if(!m.wound)near(strikes[0]-origin,2/FAR_RATE)
    splits.push(strikes[1]-strikes[0])
  }
  assert.ok(splits[0]>.28&&splits[1]>.6&&splits[2]>.8&&splits[2]>splits[1])
  near(splits[3],0)
})

test('A held lance and early repeated taps cannot restart a loaded spring or keep it ringing',()=>{
  const {g,m}=aboard()
  g.input.fire=true
  g.advance(5.2)
  assert.deepEqual(tones(g),[10,11,12])
  assert.ok(g.cues.filter(c=>c.kind==='fire').length>=17)
  g.input.fire=false
  g.advance(.31)
  g.press('Mouse0')
  const p=m.chime.impact.clone()
  g.advance(.37)
  g.press('Mouse0')
  assert.equal(m.chime.impact.distanceTo(p),0)
  near(m.chime.age,.37)
  g.advance(3.13)
  assert.deepEqual(tones(g),[10,11,12,10,11,12])
  assert.equal(m.chime.ready,true)
})

test('Stopping exactly on the reference tooth holds the hammer in contact without a deferred strike',()=>{
  const {g,m}=aboard()
  g.advance(2)
  g.press('Mouse0')
  g.advance(2/FAR_RATE)
  g.press('KeyF')
  g.advance(.58)
  assert.deepEqual(tones(g),[10,11])
  assert.equal(m.chime.pair[0].angle,0)
  g.press('KeyF')
  g.advance(.07)
  assert.deepEqual(tones(g),[10,11])
})

test('Stasis holds the loaded train and travelling pulse. Rewind retracts them without extra strikes',()=>{
  const {g,m}=aboard(),[first,second]=m.chime.pair
  g.advance(4)
  g.press('Mouse0')
  g.advance(.73)
  function freeze(){
    const read=()=>m.chime.pair.map(h=>[h.elapsed,h.wave,h.angle,h.pulse])
    const before=read()
    g.press('KeyF');g.advance(.53)
    assert.deepEqual(read(),before)
    g.press('KeyF')
  }
  freeze()
  assert.deepEqual(tones(g),[10])
  g.advance(1.94)
  assert.ok(first.pulse>0&&first.pulse<1&&second.pulse<0)
  freeze()
  const pulse=first.pulse
  g.input.rewind=true;g.advance(.042)
  assert.ok(first.pulse<pulse&&first.pulse>0)
  g.advance(.27)
  assert.ok(first.elapsed<2&&second.elapsed<2)
  assert.ok(first.pulse<0&&second.pulse<0)
  g.input.rewind=false;g.advance(1.25)
  assert.deepEqual(tones(g),[10,11,12])
  assert.ok(instrument(g).chime>0)
  g.input.rewind=true;g.advance(.31)
  assert.equal(instrument(g).chime,0)
  g.advance(2.12)
  assert.equal(m.chime.age,-1)
  g.input.rewind=false;g.advance(2.38)
  assert.deepEqual(tones(g),[10,11,12])
  assert.equal(instrument(g).chime,0)
})

test('A pulse crosses the clock and stretched tether at the signal speed and catches the third wrist hand',()=>{
  const {g,m}=aboard()
  g.spatial={front:g.forward,right:g.right,fire:V(.21,-.19,.06),grip:V(-.3,-.5,-.36)}
  g.press('Mouse0')
  const answer=m.chime.pair[1],limit=g.now+3
  while(answer.wave<0&&g.now<limit)g.advance(.01)
  const tone=g.cues.find(c=>c.kind==='watch'&&c.value===12)!
  const p=hub.clone().applyQuaternion(m.frame.hull.quaternion).add(m.skiff)
  const span=answer.contact.distanceTo(hub)+p.distanceTo(g.pos.clone().add(g.spatial.grip))
  near((answer.arrival-tone.world!)*LIGHT,span)
  g.advance(answer.arrival-g.world-.001)
  assert.equal(instrument(g).chime,0)
  g.advance(.001)
  assert.equal(instrument(g).chime,1)
  g.input.grab=false;g.advance(.28)
  assert.ok(instrument(g).chime>.5)
  g.advance(2.4)
  assert.equal(instrument(g).chime,0)
})

test('Releasing the line or restoring the chapter cannot leave a pending answer in the next flight',()=>{
  const {g,m}=aboard()
  const log=new FlightLog(route)
  log.visit(g)
  g.press('Mouse0')
  g.advance(.68)
  g.input.grab=false
  g.advance(.03)
  assert.equal(m.phase,1)
  assert.equal(m.chime.age,-1)
  g.input.grab=true;g.advance(2.43)
  assert.equal(m.phase,2)
  assert.deepEqual(tones(g),[10])
  g.press('Mouse0')
  g.advance(2.53)
  assert.deepEqual(tones(g),[10,10,11])
  const next=new Game(route)
  assert.ok(log.restore(next,'umbra'))
  const fresh=next.mission as PhotonSea
  assert.equal(fresh.chime.age,-1)
  assert.equal(fresh.phase,0)
  tether(next,fresh)
  next.advance(2.49)
  assert.deepEqual(tones(next),[])
  assert.equal(instrument(next).chime,0)
  next.press('Mouse0');next.advance(3.4)
  assert.deepEqual(tones(next),[10,11,12])
})

test('Two-thumb and pad flights can hear both bells and read the wrist with no route or prompt change',()=>{
  for(const fps of [12,60]){
    const {g,m}=aboard(),plain=aboard()
    const pad=new GamepadPilot(),buttons=Array.from({length:17},()=>({pressed:false,value:0}))
    const sample=()=>pad.poll([{index:0,mapping:'standard',buttons,axes:[0,0,0,0]}])
    sample()
    let received=false
    for(let i=0;i<18*fps;i++){
      const time=i/fps,fire=time>=10.7&&time<10.82,inspect=time>=13.85&&time<14.97
      const grab=m.phase===2&&!m.wound
      Object.assign(g.input,actions())
      if(fps===12){
        // Lift the thumb off Follow to fire and then to inspect.
        Object.assign(g.input,{focus:!fire&&!inspect,grab,fire,inspect})
      }else{
        for(const [index,held] of [[4,true],[6,grab],[7,fire],[8,inspect],[13,inspect]] as const)
          buttons[index]={pressed:held,value:Number(held)}
        const keys=sample()
        pad.merge(g.input)
        for(const key of keys)g.press(key)
      }
      Object.assign(plain.g.input,{focus:g.input.focus,grab})
      for(const flight of [plain.g,g])flight.advance(1/fps)
      assert.ok(g.pos.equals(plain.g.pos)&&g.vel.equals(plain.g.vel))
      assert.ok(m.objective.equals(plain.m.objective)&&m.coverage===plain.m.coverage)
      assert.equal(m.hint,plain.m.hint)
      assert.equal(m.phase,plain.m.phase)
      if(g.raiseWrist===1&&instrument(g).chime>.65)received=true
    }
    assert.equal(m.phase,3)
    assert.deepEqual(tones(plain.g),[])
    assert.deepEqual(tones(g),[10,11,12])
    assert.equal(received,true)
  }
})
