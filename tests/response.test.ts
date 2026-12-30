import test from 'node:test'
import assert from 'node:assert/strict'
import {Matrix4,PlaneGeometry,Texture,type Vector3} from 'three'
import {Flight,type Cue} from '../src/flight'
import {Game} from '../src/game'
import {manualDrive} from '../src/attitude'
import {StructureField,type FrameQuery} from '../src/contact'
import {Mat} from '../src/forge'
import {Scars} from '../src/scars'
import {rng,V} from '../src/math'

const close=(a:number,b:number,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,`${a} differs from ${b}`)
function awake(){
  const g=new Flight()
  g.start();g.elapsed=11;g.freezeHappened=true
  g.pos.set(0,0,95)
  return g
}

test('Fine thrust reaches speed promptly, while an ordinary release still glides',()=>{
  for(const sign of [-1,1])for(const axis of ['forward','strafe','lift'] as const){
    const g=awake()
    g.input[axis]=sign*.1;g.advance(.1)
    close(g.speed,2.0314,.001)
    g.advance(1.5)
    close(g.speed,3.4,.0001)
    g.input[axis]=sign;g.advance(1)
    const start=g.pos.clone()
    g.input[axis]=0;g.advance(.1)
    assert.ok(g.speed>15&&g.speed<16)
    g.advance(.9)
    close(g.pos.distanceTo(start),4.19,.04)
  }
})

test('Boost release spends the remaining pressure on braking without affecting unpowered drift',()=>{
  for(const fps of [12,30,60,90,144]){
    const g=awake()
    g.input.forward=1;g.input.boost=true
    for(let j=0;j<fps;j++)g.advance(1/fps)
    close(g.speed,111.65,.06)
    g.input.forward=0
    const start=g.pos.clone()
    for(let j=0;j<fps;j++)g.advance(1/fps)
    close(g.pos.distanceTo(start),9.2,.16)
    assert.ok(g.speed<.02)
    const coast=awake()
    coast.vel.copy(coast.forward).multiplyScalar(108)
    coast.advance(.01)
    close(coast.speed,108*Math.exp(-.078))
    coast.input.coast=true
    coast.advance(.4)
    close(coast.speed,108*Math.exp(-.078))
  }
})

test('A square turn arrests side slip progressively and leaves the aiming frame alone',()=>{
  const g=awake()
  g.input.forward=1;g.advance(1)
  const start=g.pos.clone(),sight=g.forward.clone()
  g.input.forward=0;g.input.strafe=1;g.advance(.16)
  assert.ok(g.vel.x>24&&g.vel.z< -8&&g.vel.z> -10)
  assert.ok(g.turnX<0&&g.turnY>0)
  g.advance(.84)
  close(start.z-g.pos.z,4.12,.13)
  assert.ok(g.forward.equals(sight))
  const rand=rng(119)
  for(let i=0;i<1000;i++){
    const v=V(rand(-114,114),rand(-114,114),rand(-114,114))
    const target=V(rand(-70,70),rand(-70,70),rand(-70,70))
    const limit=Math.max(v.length(),target.length())
    manualDrive(v,target,113,rand(),rand(.001,.01))
    assert.ok(v.length()<=limit+1e-9)
  }
})

test('Headset thrust and Focus retain the original servo and bypass manual braking',()=>{
  const g=awake()
  g.spatial={front:V(0,0,-1),right:V(1),fire:V(1),grip:V(-1)}
  g.input.strafe=.1;g.advance(.1)
  close(g.vel.x,3.4*(1-Math.exp(-.61)))
  assert.equal(g.turnX,0)
  g.spatial=undefined
  g.input.strafe=0
  g.input.forward=1;g.input.boost=true
  g.advance(1)
  g.input.focus=true;g.input.forward=0
  g.pos.copy(g.objective).addScaledVector(g.forward,-g.targetRadius)
  const speed=g.vel.length()
  g.advance(.01)
  close(g.speed,speed*Math.exp(-.078))
})

function suit(){
  const g=new Game()
  g.recall(1)
  g.yaw=g.pitch=0;g.aim()
  for(const b of g.bodies)b.life=0
  return g
}

test('One free-coast shot imparts one opposite impulse on the converged ray with unchanged aim',()=>{
  const g=suit(),sight=g.forward.clone()
  g.input.coast=true
  g.press('Mouse0')
  const shot=g.cues.find(c=>c.kind==='fire')!
  const direction=shot.to!.clone().sub(shot.at!).normalize()
  g.cues.length=0
  g.advance(.02)
  close(g.vel.dot(direction),-.84)
  assert.ok(g.turnY>.19&&g.kick>.14)
  g.advance(.56)
  close(g.vel.dot(direction),-.84)
  assert.ok(g.forward.equals(sight))
  g.emitLance(g.pos,g.pos.clone().add(V(10)),true)
  const x=g.vel.x
  g.advance(.01)
  close(g.vel.x-x,-1.176)
})

test('Detached packets and the headset do not kick the pilot. Reduced motion preserves aim',()=>{
  const g=suit()
  g.input.coast=true
  g.press('KeyF');g.advance(.1)
  g.press('Mouse0');g.advance(.25)
  assert.equal(g.volleyBank.length,1)
  g.press('KeyF');g.advance(.16)
  assert.ok(g.cues.some(c=>c.kind==='fire'&&c.banked))
  assert.equal(g.turnY,0);assert.equal(g.speed,0)
  for(const headset of [true,false]){
    const g=suit()
    if(headset)g.spatial={front:g.forward,right:g.right,fire:V(0,0,-1),grip:V(-1)}
    else g.motion=0
    const sight=g.forward.clone()
    g.press('Mouse0');g.advance(.02)
    assert.equal(g.turnY,0);assert.equal(g.speed,0)
    assert.ok(g.forward.equals(sight))
  }
})

const face=new PlaneGeometry(1.6,1.2)
function fireAt(d:number,mat:Mat){
  const g=suit(),field=g.field=new StructureField()
  field.insert(face,new Matrix4().makeTranslation(0,g.pos.y,g.pos.z-d),mat)
  g.press('Mouse0')
  const c=g.cues.find(c=>c.kind==='plate')!,shot=g.cues.find(c=>c.kind==='fire')!
  assert.ok(c?.footprint&&c.at&&c.at.equals(shot.to!))
  close(c.at.distanceTo(g.pos),d)
  return {g,c}
}
function draw(s:Scars,g:Game){
  const points:Vector3[]=[],colors:Vector3[]=[],lines:Vector3[]=[]
  s.update(g,{
    point(p:Vector3,c:Vector3){points.push(p.clone());colors.push(c.clone())},
    line(p:Vector3,q:Vector3){lines.push(p.clone(),q.clone())}
  })
  const geometry=s.root.geometry,attr=geometry.getAttribute('position')
  const vertices=Array.from({length:geometry.drawRange.count},(_,i)=>V().fromBufferAttribute(attr,i))
  return {points,colors,lines,vertices}
}
test('A real near-wall hit preserves the plate under the flash and clips material-specific spall',()=>{
  const far=fireAt(34,Mat.Rib)
  for(const material of [Mat.Rib,Mat.Porcelain,Mat.Glass]){
    const {g,c}=fireAt(4,material)
    assert.ok(g.pulse<far.g.pulse*.2&&g.kick>far.g.kick)
    const s=new Scars(new Texture())
    s.strike(c,g)
    g.world+=.094
    const out=draw(s,g)
    assert.ok(out.vertices.length>=3&&out.vertices.length%3===0)
    for(const v of out.vertices){
      close(v.z,c.at!.z,.0001)
      assert.ok(Math.abs(v.x)<.801&&Math.abs(v.y-c.at!.y)<.601)
    }
    for(const v of out.lines)assert.ok(v.z>c.at!.z)
    const tint=out.colors[0]
    assert.equal(tint.z>tint.x,material===Mat.Glass)
    assert.equal(out.points.length,material===Mat.Rib?34:43)
    assert.deepEqual(draw(s,g),out)
    g.world+=.4;draw(s,g)
    g.world-=.4
    const replay=draw(s,g)
    replay.points.forEach((p,i)=>close(p.distanceTo(out.points[i]),0))
    g.world-=.11
    assert.equal(draw(s,g).vertices.length,0)
  }
})

test('A moving face carries its burn and light while the detached spray retains launch velocity',()=>{
  const g=suit(),t0=g.world
  const pose:FrameQuery=(g,m)=>{
    const t=g.world-t0
    m.makeScale(1,1+2*t,1).setPosition(14*t+20*t*t,0,0)
    return true
  }
  const anchor={pose,inverse:new Matrix4()}
  const footprint={geometry:face,frame:new Matrix4()}
  g.ignite(V(),V(1,.7,.4),3)
  g.cue('plate',V(),V(0,0,1),Mat.Rib,V(0,0,-1),anchor,footprint)
  const s=new Scars(new Texture()),fixed=new Scars(new Texture())
  const c:Cue=g.cues.at(-1)!
  s.strike(c,g);fixed.strike({...c,anchor:undefined},g)
  g.advance(.1)
  const out=draw(s,g),still=draw(fixed,g)
  close(out.points[0].x,1.6)
  close(g.pulseAt.x,1.6)
  close(out.points[1].x-still.points[1].x,(14-20/120)*.1)
  out.vertices.forEach((p,i)=>{
    close(p.x-still.vertices[i].x,1.6,.00001)
    close(p.y,still.vertices[i].y*1.2,.00001)
  })
  g.ignite(V(5),V(1),1);g.advance(.1)
  close(g.pulseAt.x,5)
  g.world=t0+5
  g.pos.set(570,0,1)
  assert.ok(draw(s,g).vertices.length>0)
  assert.equal(draw(fixed,g).vertices.length,0)
  g.age=2;assert.equal(draw(s,g).vertices.length,0)
})
