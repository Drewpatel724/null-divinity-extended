import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {Game} from '../src/game'
import {itinerary} from '../src/voyage/route'
import {V} from '../src/math'
import {leadTime,strikePoint,ReturnPath,sweepHit,emitterPivot,frontage,muzzle} from '../src/trajectory'
import {StructureField} from '../src/contact'
import {Forge,Mat} from '../src/forge'
import {visorCues} from '../src/visor'

const near=(a:number,b:number,e=.000001)=>assert.ok(Math.abs(a-b)<e,a+' != '+b)
function duel(shell=0){
  const g=new Game(itinerary)
  g.recall(6)
  g.journey.done.add('parallax')
  for(const b of g.bodies)b.life=0
  g.armor=shell
  g.pos.copy(g.boss.p).add(V(0,0,73))
  g.prev.copy(g.pos)
  g.yaw=g.pitch=0
  g.boss.lock.copy(g.pos)
  g.boss.facing.set(0,0,1)
  g.age=g.bossAge
  g.aim()
  return g
}
test('lead accounts for transverse speed, closing velocity and an unreachable intercept',()=>{
 const o=V(8,3,14),p=V(8,3,-16)
 near(leadTime(o,p,V(3,0,0),5),7.5)
 near(leadTime(o,p,V(0,0,5),5),3)
 near(leadTime(o,p,V(0,0,9),5),30/14)
 near(leadTime(o,p,V(0,0,-8),5),0)
 near(leadTime(o,p,V(8,0,0),5),0)
 near(leadTime(o,o,V(2,1,1),5),0)
})
test('high-speed moving body contacts are early, symmetric, and can miss',()=>{
 const a=V(-8,0,0),b=V(8,0,0),c=V(0,0,-6),d=V(0,0,6)
 near(sweepHit(a,b,c,d,1),.45)
 near(sweepHit(c,d,a,b,1),.45)
 near(sweepHit(a,b,a,b,1),0)
 c.y=d.y=1.17
 assert.equal(sweepHit(a,b,c,d,1),Infinity)
 assert.equal(sweepHit(a,a,b,b,.01),Infinity)
})
test('aperture frame and visible articulated palms agree even at the poles',()=>{
 const q=new T.Quaternion(),k=new T.Quaternion()
 const base=V(700,80,-16)
 for(const direction of [V(0,1,0),V(0,-1,0),V(.42,-.64,.88).normalize()]){
   frontage(direction,4,true,3,q)
   near(V(0,0,1).applyQuaternion(q).distanceTo(direction),0)
   for(const side of [-1,1]){
     const pos=V()
     emitterPivot(side,4,.78,pos,k)
     const wrist=new T.Object3D(),aperture=new T.Object3D(),parent=new T.Group()
     parent.scale.x=side
     wrist.position.y=-5;wrist.scale.setScalar(.145)
     wrist.rotation.set(-.13+.78*.52,-.13,.4-.28*.78,'YXZ')
     aperture.position.set(-1,50,35.1)
     parent.add(wrist);wrist.add(aperture)
     const expected=aperture.getWorldPosition(V()).applyQuaternion(k).add(pos).applyQuaternion(q).add(base)
     near(expected.distanceTo(muzzle(base,q,side,4,.78,V())),0)
   }
 }
})
test('partial hits land on the curved face and a rail beside the hand blocks the muzzle',()=>{
 const g=duel()
 const center=g.boss.p,dir=V(0,0,-1),at=V()
 for(const miss of [0,4,11,16,18]){
   strikePoint(g.pos.clone().add(V(miss,0,0)),dir,center,16,at)
   near(at.distanceTo(center),16)
   assert.ok(at.z>center.z)
   if(miss>0)assert.ok(at.x>center.x)
 }
 const field=g.field=new StructureField()
 const rail=g.pos.clone().add(V(.73,-.46,-4.23))
 field.add(new Forge(new T.ShaderMaterial()).box(Mat.Alloy,rail,V(.34,1.2,.16)).bake('Rail'))
 assert.equal(field.intercept(g,g.pos,dir,100),null)
 g.press('Mouse0')
 const plate=g.cues.find(c=>c.kind==='plate')
 assert.ok(plate&&plate.at!.distanceTo(rail)<.17)
 assert.equal(g.boss.hp,g.boss.max)
})
test('past shots preserve the firing location and age and keep only the last six',()=>{
 const trail=new ReturnPath()
 const p=V(1,2,3)
 for(let i=0;i<9;i++)trail.remember(p.set(i,0,0),i%3,i*.2)
 p.x=58
 assert.deepEqual(trail.recent(0).where.toArray(),[8,0,0])
 assert.equal(trail.recent(1).age,1)
 assert.equal(trail.recent(5).where.x,3)
 trail.reset()
 assert.equal(trail.recent(0).time,-Infinity)
})
test('a lock commits before release and remains fixed while the pilot strafes in stasis',()=>{
 const g=duel()
 g.boss.clock=g.boss.period-.32
 const end=g.boss.lock.clone()
 g.input.strafe=1
 g.press('KeyF')
 g.advance(.91)
 assert.ok(g.pos.distanceTo(end)>14)
 near(g.boss.lock.distanceTo(end),0)
 near(g.boss.facing.distanceTo(V(0,0,1)),0)
 g.press('KeyF');g.advance(.34)
 const live=g.shots.filter(s=>s.life>0)
 assert.equal(live.length,7)
 const origins=live.filter(s=>s.delay>0)
 assert.equal(origins.length,3)
 const ray=origins[0]
 near(ray.v.clone().normalize().dot(end.clone().sub(ray.p).normalize()),1)
})
test('Future mirror rejects instantaneous lances and can be shattered by a volley stored in time',()=>{
 const g=duel(1)
 assert.match(visorCues(g).enemy,/Mirror/)
 g.press('Mouse0')
 assert.equal(g.boss.hp,g.boss.max)
 g.advance(.15)
 g.input.focus=true
 g.press('KeyF');g.input.fire=true
 g.advance(.83)
 assert.ok(g.readyShots>=5)
 assert.equal(g.boss.hp,g.boss.max)
 g.input.fire=false;g.press('KeyF')
 g.advance(.41)
 assert.equal(g.mirror,false)
 assert.ok(g.boss.hp<g.boss.max-90)
 g.input.rewind=true;g.advance(.35)
 assert.equal(g.mirror,false)
})
test('a reflected shell pierces the Future mirror when the time bank is empty',()=>{
 const g=duel(1)
 const s=g.shots[48]
 s.life=4;s.age=g.age;s.p.copy(g.pos).add(V(0,0,-18));s.v.set(0,0,27)
 g.press('Mouse2')
 assert.ok(s.returned)
 g.advance(.27)
 assert.equal(g.mirror,false)
 assert.ok(g.boss.hp<g.boss.max-195)
})
test('Present answers actual firing positions in reverse order and delayed bolts rewind',()=>{
 const g=duel(2)
 g.input.focus=true
 g.input.strafe=1
 g.input.fire=true
 g.boss.clock=g.boss.period-1.38
 g.advance(1.34)
 g.input.fire=false;g.input.strafe=0
 const at=g.paths.recent(0).where.clone()
 g.advance(.07)
 const echoes=g.shots.filter(b=>b.life>0&&b.echo)
 assert.equal(echoes.length,5)
 near(echoes[0].v.clone().normalize().dot(at.sub(echoes[0].p).normalize()),1)
 const delayed=echoes[4]
 const delay=delayed.delay
 const point=delayed.p.clone()
 assert.ok(delay>0)
 g.advance(.12);g.input.rewind=true;g.advance(.075)
 near(delayed.delay,delay,.012);near(delayed.p.distanceTo(point),0,.001)
})

test('a redirected bolt stops at the earlier of an enemy surface and a hull in one step',()=>{
 for(const hullOffset of [-.2,.2]){
   const g=duel()
   const core=g.boss
   const start=core.r+1.54
   const plate=core.p.clone().add(V(0,0,start+hullOffset))
   g.field=new StructureField()
   g.field.add(new Forge(new T.ShaderMaterial()).box(Mat.Alloy,plate,V(2,2,.05)).bake('Receptacle'))
   const s=g.shots[0]
   s.returned=true;s.life=2.64;s.age=g.age;s.p.copy(core.p).add(V(0,0,start+.88));s.v.set(0,0,-213)
   g.advance(.01)
   assert.equal(s.life,0)
   assert.equal(core.hp<core.max,hullOffset<0)
   assert.equal(g.cues.some(c=>c.kind==='plate'),hullOffset>0)
   near(s.p.z-core.p.z,start+Math.max(0,hullOffset+.025),.01)
 }
})
test('a new parry winds a new tail even during a stopped clock',async()=>{
 const {flightTime}=await import('../src/history')
 const g=duel(1)
 const s=g.shots[1]
 s.life=5;s.age=g.age;s.p.copy(g.pos).add(V(0,0,-19));s.v.set(0,0,39)
 g.press('KeyF')
 g.advance(.4)
 near(flightTime(s),1.02)
 g.press('Mouse2')
 assert.equal(s.returned,true)
 g.advance(.3)
 near(flightTime(s),0)
 g.press('KeyF');g.advance(.048)
 near(flightTime(s),.048)
})
test('the final gesture requires letting go of the absorb control too',()=>{
 const g=new Game()
 g.recall(8)
 g.pos.copy(g.objective).add(V(0,0,15))
 g.vel.set(0,0,0)
 g.input.absorb=true
 g.advance(16)
 assert.equal(g.stage,8)
 near(g.patience,0)
 g.input.absorb=false
 g.advance(6.7)
 assert.equal(g.stage,9)
})

function targetHand(g:Game,n:number){
 const aim=g.exposedHands[n].p.clone().sub(g.pos).normalize()
 g.yaw=Math.atan2(aim.x,-aim.z);g.pitch=Math.asin(aim.y);g.aim()
}
test('a precise hit on one palm cancels only that side of the upcoming volley',()=>{
 for(const n of [0,1]){
  const g=duel()
  g.lastDrain=g.now-6
  g.boss.clock=g.boss.period-.35;g.advance(.01)
  const aperture=g.exposedHands[n]
  targetHand(g,n)
  g.press('Mouse0')
  const flash=g.cues.find(c=>c.kind==='fire')!
  assert.ok(flash.to)
  near(flash.to.distanceTo(aperture.p),aperture.r,.005)
  assert.ok(aperture.recover>g.world+.34)
  assert.equal(g.boss.hp,g.boss.max)
  g.advance(.38)
  const shots=g.shots.filter(s=>s.life>0)
  assert.equal(shots.length,4)
  assert.ok(shots.every(s=>s.p.distanceTo(g.exposedHands[n].p)>15))
  assert.ok(g.interrupt(n?1:-1)>.02)
  g.advance(.65)
  assert.equal(g.interrupt(n?1:-1),0)
 }
})
test('a disabled hand stays disabled through a rewind and a pause in the external clock',()=>{
 const g=duel(1)
 g.lastDrain=g.now-5
 g.advance(.59)
 g.press('KeyF')
 targetHand(g,0)
 g.press('Mouse0');g.advance(.26)
 assert.ok(g.palms[0].recover===-Infinity)
 g.press('KeyF');g.advance(.71)
 g.press('KeyF')
 targetHand(g,0);g.press('Mouse0');g.advance(.35)
 assert.equal(g.mirror,true)
 const expiry=g.palms[0].recover
 assert.ok(expiry>g.world)
 assert.equal(g.interrupt(-1),1)
 g.input.rewind=true;g.advance(.21)
 assert.equal(g.palms[0].recover,expiry)
 assert.equal(g.interrupt(-1),1)
})
test('the wrong age cannot silence a palm and a reflected round can',()=>{
 const g=duel()
 g.lastDrain=g.now-5
 g.age=2;targetHand(g,1)
 g.press('Mouse0')
 assert.equal(g.palms[1].down,-Infinity)
 g.age=0
 const round=g.shots[4]
 round.life=2.64;round.returned=true;round.age=g.age
 round.p.copy(g.exposedHands[1].p).add(V(0,0,5.2))
 round.v.set(0,0,-213)
 g.advance(.009)
 near(round.life,0)
 assert.ok(g.palms[1].down>0)
 assert.equal(g.boss.hp,g.boss.max)
})
