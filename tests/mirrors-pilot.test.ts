import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Euler} from 'three'
import {Game} from '../src/game'
import {preview} from '../src/chapters'
import {V,angleDiff,clamp,smooth} from '../src/math'
import {createMission,type Penumbra} from '../src/voyage/penumbra/sim'
import {front,right,up} from '../src/voyage/penumbra/course'
import {exposure,primary,projection} from '../src/voyage/penumbra/circuit'
import {createPilot as transit} from '../tools/eclipse/transit'
import {createPilot,mirrorsFrames,transitFrames} from '../tools/eclipse/mirrors'
import {Shutter} from '../tools/eclipse/shutter'

function enter(plan=createPilot){
  const g=new Game({penumbra:createMission})
  assert.ok(preview(g,'penumbra'))
  const m=g.mission as Penumbra,pilot=plan(m)
  const shutter=new Shutter(g,pilot)
  function film(){
    g.cues.length=0
    shutter.operate()
    g.advance(1/120);shutter.roll();g.advance(1/120)
  }
  return {g,m,pilot,film}
}

// Conservatively bound the curved openings, bevels and pointers in the
// receiver frame. Test the actual pilot bearing at the narrow resting FOV.
const rim=[-1,1].map(side=>{
  const points=[projection.clone().addScaledVector(right,side*31+2.7)
    .addScaledVector(up,-29).addScaledVector(front,6)]
  for(const x of [2,60])for(const y of [-17,17]){
    points.push(projection.clone().addScaledVector(right,side*x)
      .addScaledVector(up,y).addScaledVector(front,x===2?2:13))
  }
  return points
})
function projected(g:Game,p:Game['pos']){
  const d=p.clone().sub(g.pos),h=d.dot(g.forward)*Math.tan(33*Math.PI/180)
  return h>0?Math.max(Math.abs(d.dot(g.right))*9/16,Math.abs(d.dot(g.up)))/h:Infinity
}

// The root of the folded mesh lies at the breast. Its highest corner
// belongs to a moving wing. Check both tips at the actual shutter time.
function tips(t:number,flight:number,breast:Game['pos']){
  const turn=new Euler(.096*Math.sin(t*1.27),.113*Math.sin(t*.8)+.61*flight,.069*Math.sin(t*1.62))
  const yaw=-.64-.19*Math.sin(.67*t),flap=.13-.21*Math.cos(2.81*t-.5)-.32*smooth(4,5.64,t)
  return [-1,1].map(side=>{
    const corner=V(.011,.137,.192*side).applyAxisAngle(right,side*flap).multiplyScalar(174)
    corner.applyEuler(new Euler(0,yaw,0))
    corner.y-=6
    corner.applyEuler(turn)
    return breast.clone().addScaledVector(right,corner.x)
      .addScaledVector(up,corner.y).addScaledVector(front,corner.z)
  })
}

test('The uninterrupted take flies the original rescue, sends two gestures and joins their returning images',()=>{
  const {g,m,film}=enter(),original=enter(transit),e=m.last
  assert.equal(transitFrames,134*60)
  assert.equal(mirrorsFrames,185*60)
  for(let n=0;n<transitFrames;n++){
    film();original.film()
    const o=original.g
    assert.ok(g.pos.equals(o.pos)&&g.forward.equals(o.forward)&&g.vel.equals(o.vel))
    assert.ok(g.world===o.world&&g.age===o.age&&g.mode===o.mode&&g.loan.owner===o.loan.owner)
    assert.deepEqual(g.input,o.input)
  }
  assert.ok(m.complete&&!e.active)
  const steps:number[]=[],guns:number[]=[],stops:number[]=[],samples:{t:number,wrist:number,fire:number}[]=[]
  const nearest=(t:number)=>samples.reduce((best,s)=>Math.abs(s.t-t)<Math.abs(best.t-t)?s:best)
  let vx=0,vy=0,ax=0,ay=0,first=-1,loan=0,rewind=0,valid=0
  for(let n=transitFrames;n<mirrorsFrames;n++){
    const {yaw,pitch,world}=g,step=e.step,[blue,gold]=e.samples
    film()
    assert.ok(!g.cues.some(c=>c.kind==='impact'||c.kind==='respawn'))
    const {forward,strafe,lift}=g.input
    assert.ok(Math.max(Math.abs(forward),Math.abs(strafe),Math.abs(lift))<=1+1e-8)
    const x=60*angleDiff(yaw,g.yaw),y=60*(g.pitch-pitch)
    const a=60*(x-vx),b=60*(y-vy)
    assert.ok(Math.hypot(x,y)<.8)
    if(n>transitFrames)assert.ok(Math.hypot(a,b)<2.3)
    if(n>transitFrames+1)assert.ok(60*Math.hypot(a-ax,b-ay)<12.1)
    vx=x;vy=y;ax=a;ay=b
    if(e.step!==step)steps.push(n)
    if(e.step===1||step===1){
      const t=e.exposureTime
      const slot=(v:number)=>Math.floor(25*v+1e-7)
      if(!samples.length||slot(t)>slot(samples.at(-1)!.t)){
        samples.push({t,wrist:g.raiseWrist,fire:g.fire})
      }
      if(g.cues.some(c=>c.kind==='fire')){
        assert.equal(samples.at(-1)!.t,t,'Lance missed the 25 Hz shutter')
        assert.ok(g.input.fire&&g.fire>.8)
        guns.push(n)
      }
      continue
    }
    const [l,r]=e.samples
    if(l>=0&&first<0)first=n
    if(l>=0&&e.step<=4){
      for(const p of rim[0])assert.ok(projected(g,p)<.94,'Blue rim left the frame at '+n)
      if(r>=0){
        for(const p of rim[1])assert.ok(projected(g,p)<.94,'Gold rim left the frame at '+n)
        if(l<=exposure&&r<=exposure)valid++
      }
    }
    if(g.cues.some(c=>c.kind==='stasis')){
      stops.push(n)
      assert.ok(nearest(l).wrist>.98&&nearest(r).fire>.8)
    }
    if(g.mode===-1){
      assert.ok(g.input.rewind&&r<gold&&g.world<world)
      rewind++
    }
    if(g.loan.owner){
      assert.equal(g.loan.owner,primary)
      assert.ok(g.stopped&&g.age===0&&g.world===world)
      assert.ok(l>blue&&l<r&&r===gold)
      loan++
    }
    if(e.locked)assert.equal(l,r)
    if(step===3&&e.locked)assert.ok(nearest(l).fire>.8)
    if(step===4&&e.step===5){
      assert.equal(g.age,1)
      assert.ok(!g.stopped&&projected(g,projection)<.02)
    }
    if(e.step>=5){
      const t=e.lensAge,out=clamp((t-6.54)/11),flight=out*out*(1.46-.46*out)
      const bird=projection.clone().addScaledVector(right,-863*flight)
        .addScaledVector(up,16*smooth(1.6,7,t)+979*flight)
        .addScaledVector(front,14*smooth(1,4,t)-42*flight)
      assert.ok(projected(g,bird)<.24,'Lost the bird at '+n)
      if(t>2.55)for(const tip of tips(t,flight,bird))
        assert.ok(projected(g,tip)<.94,'Clipped a wing at '+n)
    }
  }
  assert.equal(samples.length,76)
  assert.equal(first,9310)
  assert.deepEqual(guns,[8459,8512])
  assert.deepEqual(stops,[9861,10169])
  assert.deepEqual(steps,[8364,8543,9696,10331,10483,10765])
  assert.ok(valid>490&&rewind>85&&loan>105)
  assert.ok(e.done&&e.attempt===1&&e.lensAge>10&&g.mode===0)
  assert.ok(g.journey.done.has('penumbra'))
})

test('Ordinary 60 Hz input without the split shutter or aim assistance also clears both flights',()=>{
  const {g,m,pilot}=enter()
  g.sensitivity=1.37;g.motion=0;g.aimAssist=false
  for(let n=0;n<mirrorsFrames;n++){
    g.cues.length=0
    pilot.tick(g,1/60);g.advance(1/60)
    assert.ok(!g.cues.some(c=>c.kind==='impact'||c.kind==='respawn'))
  }
  assert.ok(m.complete&&m.last.done&&m.last.lensAge>10)
  assert.equal(m.last.attempt,1)
})
