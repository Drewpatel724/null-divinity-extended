import test from 'node:test'
import assert from 'node:assert/strict'
import {InstancedMesh,Matrix3,Matrix4,ShaderMaterial,Triangle,Vector2,type Vector3} from 'three'
import {Game} from '../src/game'
import {canopy,LaunchPose,launchPath} from '../src/launch-route'
import {V,Y,tau} from '../src/math'
import type {Effects} from '../src/fx'
import type {Shared} from '../src/sky'
import {Witnesses} from '../src/witnesses'
import {
  drapeTime,mantlePoint,mantleRows,opening,resolveWitnesses,robePoint,
  rows,sectors,witnesses,witnessLift
} from '../src/witness-contact'

function visit(id=1,dawn=13){
  const g=new Game()
  g.recall(8)
  g.stage=9;g.ended=g.now;g.now+=dawn;g.world=89+dawn
  const w=witnesses[id]
  const world=(p:Vector3)=>p.clone().multiplyScalar(w.s).applyAxisAngle(Y,w.yaw)
    .add(w.p).add(V(0,witnessLift(g)))
  const local=(p:Vector3)=>p.clone().sub(w.p).sub(V(0,witnessLift(g)))
    .applyAxisAngle(Y,-w.yaw).divideScalar(w.s)
  const sweep=(a:Vector3,b:Vector3)=>{
    g.prev.copy(world(a));g.pos.copy(world(b));g.vel.subVectors(g.pos,g.prev).setLength(113)
    resolveWitnesses(g)
    assert.ok(g.prev.distanceTo(world(a))<1e-9)
    assert.ok(g.vel.length()<=113.000001)
    return local(g.pos)
  }
  return {g,w,local,world,sweep}
}

const u={
  uCoarse:{value:0},uFocal:{value:new Vector2(1.16,.659)},uCenter:{value:new Vector2()},
  uEye:{value:V()},uLook:{value:new Matrix3()}
} as Shared
const fx={shared:u,point(){}} as unknown as Effects
const council=new Witnesses(new ShaderMaterial(),u)
const fabric=council.robes.geometry

// Measure the distance against the renderer's actual vertex attributes
// and indexed triangles, including the diagonals along the open hem.
function nearest({w,g}:ReturnType<typeof visit>,eye:Vector3){
  const {uv,position}=fabric.attributes
  const vertices:Vector3[]=[]
  const t=drapeTime(w,g),sun=opening(g)
  for(let i=0;i<position.count;i++){
    const k=position.getZ(i)
    if(Math.abs(k)>1)break
    vertices.push(k?mantlePoint(V(),k,2*uv.getX(i)-1,uv.getY(i),t,sun)
      :robePoint(V(),tau*uv.getX(i),uv.getY(i),t,sun))
  }
  let best=Infinity
  const face=new Triangle(),p=V(),index=fabric.index!.array
  for(let i=0;i<index.length;i+=3){
    const a=vertices[index[i]],b=vertices[index[i+1]],c=vertices[index[i+2]]
    if(!a||!b||!c)break
    best=Math.min(best,face.set(a,b,c).closestPointToPoint(eye,p).distanceTo(eye))
  }
  return best*w.s
}

test('The skirt seam closes and the two shoulder bands stay sewn to the gorget',()=>{
  assert.equal(council.origins.length,23)
  assert.equal(fabric.index!.count/3,2*rows*sectors+8*mantleRows+80)
  for(const t of [0,13,289.45,9701])for(const sun of [0,.455,1]){
    for(const f of [0,.2,.6,1]){
      const a=robePoint(V(),0,f,t,sun),b=robePoint(V(),tau,f,t,sun)
      assert.ok(a.distanceTo(b)<1e-9)
    }
    for(const k of [-1,1]){
      const p=mantlePoint(V(),k,0,0,t,sun)
      assert.ok(p.distanceTo(mantlePoint(V(),k,0,0,0,0))<1e-12)
    }
  }
})

test('A powered frontal sweep stays outside the pleats while the underside remains open',()=>{
  for(const id of [0,1,6,7])for(const dawn of [0,5,13]){
    const actor=visit(id,dawn)
    const p=actor.sweep(V(0,-1.34,3.35),V(0,-1.34,-.68))
    assert.ok(p.z>.7)
    assert.ok(nearest(actor,p)>.263)
    const under=V(0,-5.3,.69),through=V(0,-1,-.36)
    assert.ok(actor.sweep(V(0,-5.3,3.53),under).distanceTo(under)<1e-9)
    assert.ok(actor.sweep(V(0,-6.87,-.36),through).distanceTo(through)<1e-9)
  }
})

test('Both moving shoulder bands arrest a normal approach at their actual surface',()=>{
  for(const id of [0,1,7])for(const k of [-1,1])for(const dawn of [0,6.5,19]){
    const {g,w,sweep}=visit(id,dawn)
    const point=(u:number,j:number)=>mantlePoint(V(),k,u,j/mantleRows,drapeTime(w,g),opening(g))
    const panel=new Triangle(point(-1,9),point(0,9),point(0,10))
    const n=panel.getNormal(V()),center=panel.getMidpoint(V())
    if(n.x*k<0)n.negate()
    const at=sweep(center.clone().addScaledVector(n,1.7),center.clone().addScaledVector(n,-1))
    const expected=.267+.06*w.s
    assert.ok(Math.abs(at.distanceTo(center)*w.s-expected)<.003)
    assert.ok(g.vel.length()<.01)
    const away=at.clone().addScaledVector(n,1.2)
    assert.ok(sweep(at,away).distanceTo(away)<1e-8)
  }
})

test('Full boost glances off the cloth at 113 m/s with no damage or recoil',()=>{
  for(const id of [0,1,6,7]){
    const actor=visit(id)
    const {g,w,world,local}=actor
    g.yaw=-w.yaw;g.pitch=0;g.aim()
    g.input.boost=true;g.boost=1;g.input.forward=1
    g.vel.copy(g.forward).setLength(113)
    g.pos.copy(world(V(0,-1.34,3.35)));g.prev.copy(g.pos)
    for(let j=0;j<12;j++){
      g.advance(.01)
      const p=local(g.pos)
      assert.ok(p.z>.37)
      if(j===5||j===11)assert.ok(nearest(actor,p)>.254)
    }
    assert.ok(Math.abs(local(g.pos).x)>.28)
    assert.equal(g.cues.some(c=>c.kind==='impact'),false)
    assert.equal(g.hp,100)
  }
})

test('The opening hem gently displaces a still pilot at low and high refresh rates',()=>{
  const positions:Vector3[]=[]
  for(const fps of [12,24,60,144]){
    const {g,world}=visit(1,0)
    const p=world(V(2.61,-3.35,-1.43))
    g.pos.copy(p);g.prev.copy(p);g.vel.setScalar(0)
    for(let i=0;i<fps*9;i++)g.advance(1/fps)
    assert.ok(g.pos.distanceTo(p)>1.1)
    assert.equal(g.vel.lengthSq(),0)
    assert.equal(g.cues.some(c=>c.kind==='impact'),false)
    positions.push(g.pos.clone())
  }
  for(const p of positions)assert.ok(p.distanceTo(positions[1])<.045)
})

test('A pose restored inside a compressed fold finds the open side without bouncing',()=>{
  const actor=visit(7,2.6)
  const from=V(3.1099,-4.04113,-1.21111),goal=V(3.10075,-4.04497,-1.20873)
  assert.ok(nearest(actor,from)<.26)
  const p=actor.sweep(from,goal)
  assert.ok(nearest(actor,p)>.31)
  assert.ok(p.distanceTo(from)<.83)
  assert.ok(actor.sweep(p,p).distanceTo(p)<1e-6)
})

test('The rear pane and engine rims clear the moving hem on both legs of the launch route',()=>{
  const {g}=visit(7,0)
  g.entered=g.ended-12.5
  g.pos.set(0,4.097,-51.985);g.vel.setScalar(0)
  const path=launchPath(g),pose=new LaunchPose()
  const hull=[canopy(-1).a,canopy(1).a,V(-1.63,.062,.433),V(-1.63,.062,-.433)]
  // The voyage repeats every 40.8 seconds. Each return meets the cloth
  // at a different phase, including the long swing on the third crossing.
  for(const lap of [0,1,2,7])for(const t of [21.25,21.5,21+2/3,21.92,33.84,34.5,35]){
    const time=t+40.8*lap
    path.sample(time,g.motion,pose)
    g.now=g.ended+time;g.world=91.23+time
    for(const p of hull){
      g.pos.copy(p).multiplyScalar(pose.scale).applyQuaternion(pose.quaternion).add(pose.position)
      g.prev.copy(g.pos)
      resolveWitnesses(g)
      assert.ok(g.pos.equals(g.prev))
    }
  }
})

test('Pure Follow rounds a pleat on the far approach. Manual orbit retains the chosen course.',()=>{
  const g=new Game()
  g.recall(8)
  g.pos.set(-123.716,-14,-183.672)
  g.prev.copy(g.pos);g.vel.set(11.722,-10.096,8.628)
  g.yaw=.396;g.pitch=.515;g.world=26.95;g.aim()
  g.input.focus=true;g.input.boost=true
  for(let i=0;i<8*75&&g.distance>25;i++)g.advance(1/75)
  assert.ok(g.distance<=25)
  const w=witnesses[7],dir=g.objective.clone().sub(w.p).normalize()
  g.prev.copy(w.p).addScaledVector(dir,-16)
  g.pos.copy(g.prev).addScaledVector(dir,.69)
  g.vel.copy(dir).multiplyScalar(69)
  const original=g.pos.clone()
  g.input.strafe=.1;resolveWitnesses(g)
  assert.ok(g.pos.equals(original))
  g.input.strafe=0;resolveWitnesses(g)
  assert.ok(g.pos.distanceTo(original)>.01)
  assert.ok(Math.abs(g.vel.length()-69)<1e-8)
})

test('Compact rendering keeps the full grid near the visor and reuses it between visits',()=>{
  const {g,w,world}=visit(7)
  g.pos.copy(world(V(0,-1,3)))
  u.uEye.value.copy(g.pos)
  u.uCenter.value.set(.21,-.09)
  u.uCoarse.value=1
  council.update(g,fx)
  const compact=council.robes.geometry
  assert.ok(compact.index!.count<fabric.index!.count*.46)
  const nearby=council.root.children.find(c=>c instanceof InstancedMesh&&c.geometry===fabric)
  assert.ok(nearby instanceof InstancedMesh&&nearby.visible)
  const m=new Matrix4()
  let present=false
  for(let i=0;i<nearby.count;i++){
    nearby.getMatrixAt(i,m)
    if(V().setFromMatrixPosition(m).distanceTo(w.p)<1e-5)present=true
  }
  assert.ok(present)
  assert.ok(nearby.count+council.robes.count<witnesses.length)
  const count=council.root.children.length
  u.uCoarse.value=0;council.update(g,fx)
  assert.equal(council.robes.geometry,fabric)
  assert.equal(nearby.visible,false)
  u.uCoarse.value=1;council.update(g,fx)
  assert.equal(council.robes.geometry,compact)
  assert.equal(council.root.children.length,count)
})

test('Mirrored and stereo draws reuse the exact gesture until the clock advances',()=>{
  const {g,world}=visit(1,4)
  g.pos.copy(world(V(0,3.4,7)))
  u.uCoarse.value=0
  u.uEye.value.copy(g.pos)
  const links=council.root.getObjectByName('Interval • counting the seconds')
  assert.ok(links instanceof InstancedMesh)
  function pose(){
    council.update(g,fx)
    assert.ok(links instanceof InstancedMesh&&links.count>0)
    return links.instanceMatrix.array.slice(0,links.count*16)
  }
  const first=pose()
  assert.deepEqual(first,pose())
  g.pause();g.advance(.63)
  assert.deepEqual(first,pose())
  g.resume();g.advance(.63)
  assert.notDeepEqual(first,pose())
  assert.deepEqual(pose(),pose())
})
