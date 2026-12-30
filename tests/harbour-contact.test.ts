import test from 'node:test'
import assert from 'node:assert/strict'
import type {Vector3} from 'three'
import {Game,RELIC} from '../src/game'
import {V,Y} from '../src/math'
import {bearing,quay,resolveHarbour,wingAngle} from '../src/harbour-contact'

const world=(p:Vector3)=>p.clone().applyAxisAngle(Y,bearing).add(quay)
const local=(p:Vector3)=>p.clone().sub(quay).applyAxisAngle(Y,-bearing)
const radius=(p:Vector3)=>Math.hypot(p.x,p.z)
function visit(count=2048){
  const g=new Game()
  g.recall(8)
  g.stage=9;g.ended=g.now;g.patience=6.6
  g.journey.rescued=count
  const sweep=(start:Vector3,finish:Vector3,dawn=35)=>{
    g.now=g.ended+dawn
    g.prev.copy(world(start));g.pos.copy(world(finish))
    g.vel.subVectors(g.pos,g.prev)
    const speed=g.vel.length()
    resolveHarbour(g)
    assert.ok(g.pos.toArray().every(Number.isFinite))
    assert.ok(g.vel.length()<=speed+1e-8)
    assert.ok(g.prev.equals(world(start)))
    return local(g.pos)
  }
  return {g,sweep}
}

test('Only the clock opens the harbour and the glass protects even an empty crossing',()=>{
  const {g,sweep}=visit(0)
  const a=V(24,4),b=V(0,4)
  assert.ok(sweep(a,b).distanceTo(b)<1e-9)
  g.stage=8
  g.prev.copy(RELIC);g.pos.copy(RELIC)
  resolveHarbour(g)
  assert.ok(g.pos.equals(RELIC))
  g.stage=9
  for(const t of [0,2.105,4.21,60]){
    g.now=g.ended+t
    g.prev.copy(RELIC).add(V(0,0,32))
    g.pos.copy(RELIC).add(V(0,0,-32))
    g.vel.set(0,0,-113)
    resolveHarbour(g)
    const expected=2.04*(.72+(t<1?0:t<3?.72:1.44))+.66
    assert.ok(Math.abs(g.pos.z-RELIC.z-expected)<.004)
    assert.ok(g.vel.length()<1e-8)
  }
  g.prev.copy(RELIC);g.pos.copy(RELIC)
  resolveHarbour(g)
  assert.ok(g.pos.distanceTo(RELIC)>5)
  assert.deepEqual(g.cues,[])
})

test('Boost stops at the glass at different frame rates and reversing clears it',()=>{
  for(const rate of [20,60,144]){
    const {g}=visit(0)
    g.now=g.ended+12
    g.pos.copy(RELIC).add(V(0,0,20))
    g.vel.set(0,0,0)
    g.yaw=g.pitch=0
    g.input.forward=1;g.input.boost=true
    for(let i=0;i<rate;i++)g.advance(1/rate)
    assert.ok(Math.abs(g.pos.z-RELIC.z-5.0664)<.003)
    assert.ok(g.vel.length()<.01)
    g.input.forward=-1
    g.advance(.28)
    assert.ok(g.pos.distanceTo(RELIC)>14)
  }
})

test('A sweep catches the inside and outside of every crescent bay on both wings',()=>{
  const {sweep}=visit(1)
  for(const side of [-1,1]){
    for(let i=0;i<32;i++){
      const a=wingAngle((i+.5)/32)
      const point=(r:number)=>V(side*r*Math.sin(a),5,r*Math.cos(a))
      const exterior=sweep(point(29),point(4))
      const interior=sweep(point(4),point(29))
      assert.ok(radius(exterior)>16.10&&radius(exterior)<16.16)
      assert.ok(radius(interior)>11.94&&radius(interior)<12)
    }
    const inside=V(side*14,5)
    assert.ok(radius(sweep(inside,inside))<12)
    const slope=sweep(V(side*21,4),V(side*9,7))
    assert.ok(Math.abs(slope.y-7)<1e-9)
    assert.ok(radius(slope)>16.1)
  }
})

test('Both entrances, the water above the berth and air over the roof stay open',()=>{
  const {sweep}=visit()
  for(const k of [-1,1]){
    for(const y of [2.2,4,8]){
      const end=V(0,y,k*6.5)
      assert.ok(sweep(V(0,y,k*25),end).distanceTo(end)<1e-8)
    }
    const cap=sweep(V(0,5,14*k),V(4,5,14*k))
    assert.ok(cap.x>1.8&&cap.x<2.4)
    const high=V(21,14,k*5)
    assert.ok(sweep(V(-21,14,k*5),high).distanceTo(high)<1e-8)
    const post=sweep(V(0,1.86,14.351),V(5*k,1.86,14.351))
    assert.ok(post.x*k>1.54&&post.x*k<1.59)
  }
  const landing=sweep(V(0,8,16.59),V(0,.5,16.59))
  assert.ok(landing.y>=1.84&&landing.y<=1.92)
})

test('A stationary pilot rides the rising vaulted roof and can leave it in either direction',()=>{
  const {sweep}=visit()
  const low=V(14.035,2,0)
  assert.ok(sweep(V(14.035,32,0),low,7.62).distanceTo(low)<1e-8)
  let p=low
  for(let i=0;i<=600;i++){
    const next=sweep(p,p,7.6+i/60)
    assert.ok(next.y>=p.y-1e-8&&next.y<p.y+.045)
    p=next
  }
  assert.ok(p.y>12.86&&p.y<12.96)
  for(const x of [7,21]){
    const next=V(x,p.y+.2,0)
    assert.ok(sweep(p,next).distanceTo(next)<1e-7)
  }
})

test('The island and growing trunk catch crossings while leaving room beneath the boughs',()=>{
  const {sweep}=visit()
  const island=sweep(V(2.2,10,0),V(2.2,1.85,0))
  assert.ok(island.y>2.2&&island.y<2.46)
  const a=V(0,8,6),b=V(0,8,-6)
  assert.ok(sweep(a,b,22).distanceTo(b)<1e-8)
  assert.ok(sweep(a,b,35).z>.7)
  const clear=V(3.6,7,-5)
  assert.ok(sweep(V(3.6,7,5),clear).distanceTo(clear)<1e-8)
})

test('The guided arrival stays still and normal flight can reach the island after release',()=>{
  const g=new Game()
  g.recall(8)
  g.journey.rescued=754
  g.input.focus=true
  for(let i=0;i<1200&&g.stage===8;i++)g.advance(1/60)
  assert.equal(g.stage,9)
  const arrival=g.pos.clone()
  for(let i=0;i<600;i++)g.advance(1/30)
  assert.ok(g.pos.distanceTo(arrival)<.2)
  g.input.focus=false
  // Follow the launch past the left side of the glass and over the pier.
  for(const next of [V(-7.9,2.11,-70.16),V(-12.11,-.37,-82.47),V(-18.7,-10.253,-99.61),
    world(V(0,4.96,24)),world(V(0,3.89,10)),world(V(0,4.1,5.2))]){
    g.input.forward=1
    for(let i=0;i<180;i++){
      const v=next.clone().sub(g.pos)
      if(v.length()<Math.max(.24,.127*g.speed))break
      v.normalize()
      g.yaw=Math.atan2(v.x,-v.z);g.pitch=Math.asin(v.y)
      g.advance(1/60)
    }
    g.input.forward=0
    for(let i=0;i<36;i++)g.advance(1/60)
    assert.ok(g.pos.distanceTo(next)<1)
  }
  g.input.focus=true
  for(let i=0;i<400;i++)g.advance(1/60)
  assert.ok(g.pos.distanceTo(RELIC)<16)
  assert.equal(g.stage,9)
  assert.equal(g.journey.rescued,754)
  assert.equal(g.cues.filter(c=>c.kind==='impact').length,0)
})

