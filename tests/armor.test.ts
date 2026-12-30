import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Matrix4,Object3D,Group,type Vector3} from 'three'
import {Flight} from '../src/flight'
import {Game} from '../src/game'
import {itinerary} from '../src/voyage/route'
import {Mat,Pattern,q} from '../src/forge'
import {V,Z} from '../src/math'
import {Articulation,Link} from '../src/articulation'
import {ArmorContact} from '../src/armor-contact'
import {emitterPivot,frontage} from '../src/trajectory'
import {ulna} from '../src/reliquary'

function near(a:number,b:number,tol=1e-6){assert.ok(Math.abs(a-b)<tol,a+' != '+b)}
function plate(){
  const g=new Flight(),rig=new Articulation()
  const link=new Link(new Pattern().box(Mat.Steel,V(),V(8,3,.02)))
  const step=(time:number,frame:Matrix4)=>{
    rig.begin(time,.01)
    rig.attach(link,frame)
    return rig.resolve(g)
  }
  return {g,step}
}

test('a thin plate catches flight on either face without changing tangent speed',()=>{
  for(const k of [-1,1]){
    const {g,step}=plate()
    g.prev.set(-.8,0,1.25*k);g.pos.set(.8,0,-1.25*k)
    g.vel.set(42,0,-110*k)
    const energy=g.vel.lengthSq()
    assert.ok(step(1,new Matrix4()))
    near(g.pos.x,.8)
    near(g.pos.z,.704*k)
    near(g.vel.x,42)
    assert.ok(g.vel.lengthSq()<energy)
    g.prev.copy(g.pos)
    g.pos.z=1.1*k
    assert.equal(step(1.01,new Matrix4()),false)
  }
})

test('a rotating link sweeps a stationary pilot and cannot launch the suit or bridge a gap in time',()=>{
  const {g,step}=plate()
  g.prev.set(2.75,0,0);g.pos.copy(g.prev)
  const left=new Matrix4().makeRotationY(-.39),right=new Matrix4().makeRotationY(.39)
  assert.equal(step(5,left),false)
  assert.ok(step(5.01,right))
  const at=g.pos.clone().applyMatrix4(right.clone().invert())
  near(at.z,-.704)
  near(g.vel.length(),0)
  g.pos.copy(g.prev)
  assert.equal(step(6,left),false)
})

test('a plate closing around the camera ejects it through the nearest face',()=>{
  const g=new Flight(),rig=new Articulation()
  g.prev.set(0,0,.3);g.pos.copy(g.prev)
  rig.begin(0,.01)
  rig.attach(new Link(new Pattern().box(Mat.Steel,V(),V(6,5,3))),new Matrix4())
  assert.ok(rig.resolve(g))
  near(g.pos.z,2.194)
  near(g.vel.length(),0)
})

test('two vanes pinching the camera still leave clearance against both surfaces',()=>{
  const g=new Flight(),rig=new Articulation()
  const plates=new Pattern(),angle=.19
  for(const k of [-1,1])plates.box(Mat.Steel,V(),V(16,9,.02),q(0,k*angle))
  g.prev.set(.95,0,0);g.pos.set(.85,0,0)
  rig.begin(0,.01)
  rig.attach(new Link(plates),new Matrix4())
  assert.ok(rig.resolve(g))
  assert.ok(g.pos.x*Math.sin(angle)-Math.abs(g.pos.z)*Math.cos(angle)-.01>.28)
  near(g.vel.length(),0)
})

test('parallel leaves closer than the suit width do not push the eye through either sheet',()=>{
  const g=new Flight(),rig=new Articulation(),plates=new Pattern()
  for(const k of [-1,1])plates.box(Mat.Steel,V(0,0,k*.48),V(16,9,.02))
  rig.begin(0,.01)
  rig.attach(new Link(plates),new Matrix4())
  g.prev.setScalar(0);g.pos.set(.6,0,.12)
  assert.ok(rig.resolve(g))
  near(g.pos.z,0)
  near(g.pos.x,.6)
})

function combat(id=3,t=0,learned=true){
  const g=new Game(learned?itinerary:{})
  g.recall(id===3?6:4)
  g.journey.done.add(id===3?'parallax':'shoal')
  for(const a of g.actors)if(a.id!==id)a.hp=0
  for(const b of g.bodies)b.life=0
  g.world=t;g.lastDrain=-20;g.age=g.bossAge
  const a=g.actors[id],rig=new ArmorContact(id)
  a.p.setScalar(0);a.prev.copy(a.p);a.facing.set(0,0,1)
  a.clock=1;a.charge=0
  const frame=frontage(a.facing,t,a.boss,id,q())
  const fly=(from:Vector3,to:Vector3)=>{
    g.prev.copy(from).applyQuaternion(frame)
    g.pos.copy(to).applyQuaternion(frame)
    g.vel.subVectors(g.pos,g.prev).normalize().multiplyScalar(113)
    const touched=rig.slide(g,a,.01)
    assert.ok(g.vel.length()<=113.00001)
    assert.ok(g.pos.toArray().every(Number.isFinite))
    return touched
  }
  return {g,a,frame,fly}
}

test('all three Warden silhouettes intercept flight at the deployed feather, with open sky above',()=>{
  for(let id=0;id<3;id++){
    const t=1.97,{g,a,fly}=combat(id,t)
    for(const side of [-1,1])for(const charge of [0,1]){
      a.charge=charge
      const angle=-side*(Math.PI*.5+[0,-.5,-2.5][id]*.37)
      const distance=[8.1,9.3,9][id]
      const orientation=q(0,side*(.34-charge*.74+Math.sin(t*3+id)*.21),side*(-.19+.21*charge))
      const p=(z:number)=>V(-Math.sin(angle)*distance+side*1.44,Math.cos(angle)*distance,z).applyQuaternion(orientation)
      assert.ok(fly(p(3.2),p(-2.6)))
      assert.ok(g.pos.length()>6)
      assert.equal(fly(V(0,13,4),V(0,13,-4)),false)
    }
  }
})

test('only a visible secondary Warden lens obstructs the path beside its bore',()=>{
  for(const learned of [false,true]){
    const {a,fly}=combat(2,0,learned)
    a.clock=a.period;a.charge=1
    assert.equal(fly(V(1.2,8.9,6),V(1.2,8.9,2)),learned)
  }
})

test('the mask, shoulder, spine and crown stop flight while an open lane through the crown stays clear',()=>{
  const {g,fly}=combat()
  assert.ok(fly(V(0,21,15),V(0,21,4)))
  assert.ok(g.pos.z>9.9&&g.pos.z<10.5)
  assert.ok(fly(V(20,4,7),V(20,4,-3)))
  assert.ok(fly(V(0,-46,1),V(0,-46,-5)))
  assert.ok(fly(V(0,43,-6),V(0,43,-18)))
  assert.ok(g.pos.z> -10)
  assert.equal(fly(V(0,39,-6),V(0,39,-18)),false)
})

test('a discarded wing no longer blocks flight and the shield closes only while visible',()=>{
  const {g,fly}=combat()
  const wing=()=>fly(V(34,38,0),V(34,38,-32))
  const front=()=>fly(V(0,0,21),V(0,0,16.98))
  assert.ok(wing())
  assert.equal(front(),false)
  g.armor=1;g.age=g.bossAge
  assert.equal(wing(),false)
  assert.ok(front())
  near(g.pos.z,18.944)
  g.mirror=false
  assert.equal(front(),false)
  g.age=0
  assert.ok(front())
  g.age=g.bossAge;g.shieldUntil=g.now+1
  assert.ok(front())
})

test('telescoping arms and mirrored fingertips stay solid while extended or interrupted',()=>{
  const t=1.92,{g,a,frame,fly}=combat(3,t)
  g.armor=2;g.age=g.bossAge
  for(const k of [-1,1])for(const jam of [0,1]){
    const h=g.palms[k<0?0:1]
    h.down=jam?g.now-1:-Infinity;h.recover=jam?g.world+1:-Infinity
    a.charge=1;a.clock=a.period
    const reach=g.palmReach(k)
    const parent=new Group(),mirror=new Group(),wrist=new Group()
    emitterPivot(k,t,reach,parent.position,parent.quaternion)
    const elbow=ulna(k,reach,parent.position,parent.quaternion,V())
    const center=V(k*15,4,-3).lerp(elbow,.51)
    const along=elbow.clone().sub(center).normalize()
    const across=V().crossVectors(along,Z).normalize()
    assert.ok(fly(center.clone().addScaledVector(across,8),center))
    assert.ok(g.pos.distanceTo(center.clone().applyQuaternion(frame))>4.4)
    // Measure against the visible three-pivot index finger independently
    // of the solver, including the reflection and the interrupted curl.
    parent.add(mirror);mirror.add(wrist)
    mirror.scale.x=k
    wrist.scale.setScalar(.145)
    wrist.position.set(0,-5,0)
    wrist.rotation.set(-.13+reach*.52,-.13,.4-.28*reach,'YXZ')
    const base=new Object3D(),mid=new Object3D(),tip=new Object3D()
    wrist.add(base);base.add(mid);mid.add(tip)
    base.position.set(-32,98,4);mid.position.y=44;tip.position.y=27
    const curl=.23+.12*Math.cos(1.6*(t+k))-.16*reach+.53*jam
    base.rotation.set(curl,-.12,.53*(1+.4*reach),'ZXY')
    mid.rotation.x=curl*1.8;tip.rotation.x=.16+curl*.92
    const target=tip.localToWorld(V(0,11,1)),start=tip.localToWorld(V(0,11,34))
    assert.ok(fly(start,target))
    assert.ok(g.pos.distanceTo(target.applyQuaternion(frame))>1.55)
    const eye=wrist.localToWorld(V(-1,50,35.1))
    assert.ok(fly(wrist.localToWorld(V(-1,50,95)),eye))
    assert.ok(g.pos.distanceTo(eye.applyQuaternion(frame))>h.r+.5)
  }
})

test('an actual boost at a frozen face arrests the camera, permits reversal and leaves combat intact',()=>{
  const {g,a}=combat()
  g.pos.set(0,21,18);g.prev.copy(g.pos)
  g.yaw=g.pitch=0;g.aim()
  g.input.forward=1;g.input.boost=true;g.boost=1;g.vel.z=-113
  g.press('KeyF')
  for(let i=0;i<35;i++){
    g.advance(.01)
    assert.ok(g.pos.z>=10)
  }
  assert.equal(g.cues.filter(c=>c.kind==='impact').length,1)
  g.input.forward=-1
  g.advance(.41)
  assert.ok(g.pos.z>30)
  assert.equal(g.world,0)
  assert.equal(a.hp,a.max)
  assert.equal(g.stage,6)
})
