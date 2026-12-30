import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {V,SEAL,rng,IRIS} from '../src/math'
import {Game} from '../src/game'
import {sweepHit} from '../src/trajectory'
import {triangleTime,capsuleTime} from '../src/swept'
import {Forge,Mat,q} from '../src/forge'
import {StructureField} from '../src/contact'
import {Architecture,irisRotation} from '../src/architecture'
function near(a:number,b:number,e=1e-7){assert.ok(Math.abs(a-b)<e,a+' != '+b)}
test('capsule impact includes glancing strikes and both spherical caps',()=>{
 const a=V(-5),b=V(5),from=V(0,-10,0),to=V(0,10,0)
 near(capsuleTime(from,to,a,b,1),.45)
 near(capsuleTime(V(7),V(-7),a,b,1),1/14)
 near(capsuleTime(V(-7),V(7),a,b,1),1/14)
 near(capsuleTime(V(-6,0,0),to,a,b,1),0)
 near(capsuleTime(V(5.6,0,5),V(5.6,0,-5),a,b,1),.42)
 assert.equal(capsuleTime(V(6.4,0,5),V(6.4,0,-5),a,b,1),Infinity)
 near(capsuleTime(from,to,b,V(5),6),(10-Math.sqrt(11))/20)
})
test('sphere hits the face, side, corner and grazing rim of a sheet',()=>{
 const a=V(0,0,0),b=V(10),c=V(0,10),p=V(),n=V()
 const run=(x:number,y:number)=>triangleTime(V(x,y,-5),V(x,y,5),a,b,c,1,p,n)
 near(run(2,2),.4);near(p.distanceTo(V(2,2)),0);near(n.z,-1)
 near(run(-.6,2),.42);near(p.distanceTo(V(0,2)),0);near(n.x,-.6)
 near(run(-.6,-.8),.5)
 near(run(-.48,-.36),.42);near(p.length(),0);near(n.z,-.8)
 assert.equal(run(-.6001,-.8001),Infinity)
 near(triangleTime(V(-10,.5,.6),V(10,.5,.6),a,b,c,1,p,n),.46)
 near(triangleTime(V(2,2,.33),V(2,2,30),a,b,c,1,p,n),0)
 assert.equal(triangleTime(V(10,10),V(10,10),a,b,c,1,p,n),Infinity)
})
test('8000 oblique sweeps agree with independent closest-distance minimization and bisection',()=>{
 const random=rng(1969),p=V(),n=V(),u=V(),v=V()
 const sample=()=>V(random(-4,4),random(-4,4),random(-4,4))
 let hits=0
 for(let i=0;i<8000;i++){
   const a=sample(),b=sample(),c=sample(),from=sample(),to=sample()
   const triangle=new T.Triangle(a,b,c),r=random(.02,1.4)
   const error=(t:number)=>{
     u.lerpVectors(from,to,t)
     return triangle.closestPointToPoint(u,v).distanceToSquared(u)-r*r
   }
   let left=0,right=1
   for(let j=0;j<74;j++){
     const mid=(right-left)/3
     if(error(left+mid)<error(right-mid))right-=mid
     else left+=mid
   }
   const t=triangleTime(from,to,a,b,c,r,p,n)
   if(error((left+right)*.5)>1e-10){assert.equal(t,Infinity);continue}
   hits++
   let lo=0,hi=right
   for(let j=0;j<60;j++){
     const mid=(lo+hi)*.5
     if(error(mid)>0)lo=mid
     else hi=mid
   }
   near(t,hi,1e-5)
   near(n.length(),1,1e-5)
   if(t>0)near(p.distanceTo(u.lerpVectors(from,to,t)),r,1e-5)
 }
 assert.ok(hits>1350&&hits<7000, 'observed hit count '+hits)
})
test('grazing cast on a stretched moving deck reports world metres and true surface',()=>{
 const field=new StructureField()
 field.add(new Forge(new T.ShaderMaterial()).box(Mat.Porcelain,V(),V(12,10,.02)).bake('Sheet'),1)
 const rotation=q(.3,.81,-.5)
 const tilt=new T.Matrix4().compose(V(3,5,7),rotation,V(1.33,.13,5))
 const from=V(6.36,0,-1).applyMatrix4(tilt),to=V(6.36,0,1).applyMatrix4(tilt)
 const right=V(1).applyQuaternion(rotation)
 assert.equal(field.sweep(from,to,1,0,Infinity,tilt,tilt.clone().invert()),null)
 assert.equal(field.sweep(from,to,.25,1,Infinity,tilt,tilt.clone().invert()),null)
 const hit=field.sweep(from,to,1,1,Infinity,tilt,tilt.clone().invert())!
 near(hit.d,4.95-Math.sqrt(1-(.36*1.33)**2))
 near(hit.p.distanceTo(V(6,0,-.01).applyMatrix4(tilt)),0)
 near(hit.n.dot(right),.36*1.33)
 assert.equal(field.sweep(from,to,1,1,hit.d-.01,tilt,tilt.clone().invert()),null)
})
test('actual moving iris receives the hit at contact and carries it away with the same blade',()=>{
 const field=new StructureField()
 const g=new Game()
 new Architecture(new T.ShaderMaterial(),field)
 g.age=2;g.stage=3
 g.world=Math.PI/1.16
 const at=(x:number,z:number)=>V(x,0,z).applyQuaternion(irisRotation).add(IRIS)
 const hit=field.castBall(g,at(7,36),at(7,-36),.33)
 assert.ok(hit?.anchor)
 near(at(7,36).lerp(at(7,-36),hit.d/72).distanceTo(hit.p),.33,.002)
 const local=hit.p.clone().applyMatrix4(hit.anchor.inverse)
 const frame=new T.Matrix4()
 assert.ok(hit.anchor.pose(g,frame))
 near(local.clone().applyMatrix4(frame).distanceTo(hit.p),0)
 g.world+=.5
 assert.ok(hit.anchor.pose(g,frame))
 assert.ok(local.clone().applyMatrix4(frame).distanceTo(hit.p)>.64)
})
function flight(z:number,shift=false){
 const g=new Game()
 g.start();g.advance(10);g.stage=2;g.cues.length=0
 for(const b of g.bodies)b.life=0
 g.field=new StructureField()
 if(z>0)g.field.add(new Forge(new T.ShaderMaterial()).box(Mat.Black,SEAL.clone().add(V(shift?2.45:0,0,z)),V(4,4,.02)).bake('Sheet'))
 g.pos.copy(SEAL).add(V(0,0,50));g.prev.copy(g.pos)
 const projectile=g.bodies[8]
 projectile.p.copy(SEAL).add(V(0,0,12));projectile.v.set(0,0,-450)
 projectile.thrown=1;projectile.radius=.6;projectile.life=1
 return g
}
test('a thrown body strikes the first thing it reaches even in an accelerated world',()=>{
 for(const fast of [true,false]){
   const clear=flight(7.77)
   clear.input.fast=fast;clear.advance(.01)
   assert.equal(clear.stage,3)
   const g=flight(10.72,true)
   g.input.fast=fast;g.advance(.01)
   assert.equal(g.stage,2)
   const plate=g.cues.find(c=>c.kind==='plate')
   assert.ok(plate)
   near(plate.at!.x-SEAL.x,.45,1e-5)
   near(plate.at!.z-SEAL.z,10.73,1e-5)
   near(g.bodies[8].p.distanceTo(plate.at!),.6,1e-5)
 }
})
test('a transverse interception is independent of body array order',()=>{
 for(const j of [0,14]){
   const g=flight(0)
   const other=g.bodies[j]
   other.life=1;other.radius=.44
   other.p.copy(SEAL).add(V(-1.11,0,10.78))
   other.v.set(430,0,0)
   g.advance(.01)
   assert.equal(other.life,0);assert.equal(g.bodies[8].life,0)
   assert.equal(g.stage,2)
   near(other.p.distanceTo(g.bodies[8].p),1.04,1e-4)
 }
})

test('a moving splinter crosses a cast before drag is applied, independent of pool slot',()=>{
 const positions=[]
 for(const j of [14,0]){
   const g=flight(0)
   const b=g.bodies[8],other=g.bodies[j]
   b.radius=.09;b.v.set(0,0,-210)
   other.life=1;other.radius=.062
   other.p.copy(SEAL).add(V(-.49,0,10.78));other.v.set(52,0,0)
   g.input.fast=true
   g.advance(.01)
   positions.push([other.life,g.stage,b.p.z])
 }
 assert.deepEqual(positions[1],positions[0])
})
test('a mass rests against a bulkhead and strikes that same face on release',()=>{
 for(const obstruction of [true,false]){
   const g=new Game();g.recall(2);g.age=1
   g.field=new StructureField()
   g.pos.copy(SEAL).add(V(0,0,35));g.prev.copy(g.pos);g.yaw=g.pitch=0;g.aim()
   for(const b of g.bodies)b.life=0
   if(obstruction)g.field.add(new Forge(new T.ShaderMaterial()).box(Mat.Alloy,
      SEAL.clone().add(V(0,0,33)),V(20,20,.2)).bake('Plate'))
   const b=g.bodies[8]
   b.life=1;b.mass=.45;b.radius=.18;b.v.setScalar(0);b.p.copy(g.pos).add(V(0,0,-1))
   g.input.grab=true;g.advance(.49)
   assert.equal(g.held,8)
   assert.equal(b.p.z-SEAL.z>33.27,obstruction)
   g.input.grab=false;g.advance(.24)
   assert.equal(g.stage,obstruction?2:3)
   assert.equal(g.cues.some(c=>c.kind==='plate'),obstruction)
 }
})
function lane(){
 const g=new Game()
 g.recall(4);g.field=new StructureField()
 g.pos.setScalar(0);g.prev.copy(g.pos);g.yaw=g.pitch=0;g.aim();g.invuln=0
 for(const b of g.bodies)b.life=0
 for(const a of g.actors)a.hp=0
 const a=g.actors[0];a.p.set(0,0,-55);a.hp=a.max
 return g
}
test('a stasis packet, the muzzle, a reflected bolt and gravity cannot cross near cover',()=>{
 for(const bank of [true,false]){
   const g=lane()
   g.field!.add(new Forge(new T.ShaderMaterial()).box(Mat.Alloy,V(0,0,-1.1),V(5,5,.2)).bake('Wall'))
   if(bank)g.press('KeyF')
   g.press('Mouse0')
   if(bank){
     assert.ok(g.volleyBank[0].origin.z>-.8)
     g.press('KeyF');g.advance(.001)
   }
   assert.ok(g.cues.some(c=>c.kind==='plate'))
   assert.equal(g.actors[0].hp,g.actors[0].max)
   const shot=g.shots[0]
   shot.p.set(0,0,-7);shot.v.set(0,0,20);shot.life=2;shot.age=g.age
   g.bodies[0].life=1;g.bodies[0].p.set(0,0,-5)
   g.press('Mouse2')
   assert.equal(g.held,-1)
   assert.equal(shot.returned,false)
 }
})
test('a visible intervening Warden takes the hit before the target under the reticle',()=>{
 const g=lane(),rear=g.actors[0],front=g.actors[1]
 front.hp=front.max;front.p.set(2,0,-23)
 g.press('Mouse0')
 assert.equal(rear.hp,rear.max)
 assert.ok(front.hp<front.max)
 near(g.cues.find(c=>c.kind==='fire')!.to!.distanceTo(front.p),front.r)
})
test('the muzzle cannot kick the target backwards at point blank',()=>{
 const g=lane(),a=g.actors[0]
 a.p.set(0,0,-6)
 g.press('Mouse0')
 assert.ok(a.v.z< -7)
 near(a.v.x,0);near(a.v.y,0)
})
test('a bolt that expires mid-step travels only for its remaining life',()=>{
 const g=lane()
 const s=g.shots[0]
 s.life=.001;s.p.set(0,0,-3);s.v.set(0,0,50);s.age=g.age;s.delay=.002
 g.advance(.01)
 near(s.p.z,-2.95)
 assert.equal(s.life,0);assert.equal(g.hp,100)
})

test('exact grazing contacts survive cancellation while a submicron gap still misses',()=>{
 const a=V(),b=V(10),c=V(0,10),center=V(2)
 for(const z of [.01,.2,.3,.4,.5,.6,.7,.99]){
  const from=V(2,-1,-z),to=V(2,-1,1-z)
  near(triangleTime(from,to,a,b,c,1,V(),V()),z)
  near(capsuleTime(from,to,a,b,1),z)
  near(sweepHit(from,to,center,center,1),z)
  from.y=to.y=-1.0000001
  assert.equal(triangleTime(from,to,a,b,c,1,V(),V()),Infinity)
  assert.equal(capsuleTime(from,to,a,b,1),Infinity)
  assert.equal(sweepHit(from,to,center,center,1),Infinity)
 }
})
