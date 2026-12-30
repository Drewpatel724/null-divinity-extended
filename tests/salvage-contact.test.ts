import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Flight} from '../src/flight'
import {collide,DriftSolver,mass,moment} from '../src/kinetics'
import {V,X,Z,rng} from '../src/math'
import type {Body} from '../src/matter'

function part(x=0,radius=1,scale=1):Body{
  return {p:V(x),v:V(),axis:Z.clone(),rot:0,spin:0,size:V(scale,scale,scale),
    radius,mass:scale,type:1,life:1,thrown:0,torn:0,damage:0,flash:0}
}
function close(x:number,y:number,tolerance=1e-10){
  assert.ok(Math.abs(x-y)<=tolerance,x+' expected '+y)
}
const translation=(a:Body,b:Body)=>a.v.clone().multiplyScalar(mass(a)).addScaledVector(b.v,mass(b))
const centre=(a:Body,b:Body)=>a.p.clone().multiplyScalar(mass(a)).addScaledVector(b.p,mass(b))
const angular=(b:Body)=>V().crossVectors(b.p,b.v).multiplyScalar(mass(b)).addScaledVector(b.axis,b.spin*moment(b))
const energy=(b:Body)=>(mass(b)*b.v.lengthSq()+moment(b)*b.spin**2)*.5
const surface=(b:Body,arm:Body['p'])=>b.v.clone().addScaledVector(V().crossVectors(b.axis,arm),b.spin)
const bounce=(speed:number)=>speed*(.32+.16/(1+.16*speed))

test('rolling contact sees no tangential impulse despite transverse centre motion',()=>{
  const a=part(0,.75,1.37),b=part(2,1.25,2.2)
  a.spin=2;b.spin=1
  a.v.set(4,-1,1);b.v.set(-1,1.75,1)
  close(moment(a),.59*(.18+.4*1.37**2)*.75**2)
  close(collide(a,b),5)
  close(b.v.x-a.v.x,bounce(5))
  close(a.spin,2);close(b.spin,1)
  close(a.v.y,-1);close(b.v.y,1.75)
})

test('pure rim slip transfers spin to transverse motion and ends in sticking contact',()=>{
  const a=part(),b=part(2)
  a.v.x=4;b.v.x=-4;a.spin=1.3;b.spin=-.3
  const l=angular(a).add(angular(b))
  const impulse=1/(2/mass(a)+2/moment(a))
  close(collide(a,b),8)
  close(b.v.y*mass(b),impulse)
  close(1.3-a.spin,impulse/moment(a))
  close(-.3-b.spin,impulse/moment(b))
  close(surface(a,X).y,surface(b,V(-1)).y)
  close(l.distanceTo(angular(a).add(angular(b))),0)
})

test('a fast rim can reverse the direction of friction without adding kinetic energy',()=>{
  const a=part(),b=part(1.999)
  a.spin=b.spin=5
  b.v.set(-.5,1,0)
  const initial=energy(a)+energy(b)
  close(collide(a,b),.5)
  // The rims pass at roughly 10 m/s against 1 m/s of centre slip.
  assert.ok(b.v.y>1&&a.v.y<0)
  assert.ok(a.spin<5&&b.spin<5)
  assert.ok(energy(a)+energy(b)<initial)
})

test('tilted hinges stick on both tangent axes or slide against the final slip at the Coulomb limit',()=>{
  for(const slide of [false,true]){
    const a=part(0,.9,1.7),b=part(2,1.1,1.3)
    a.axis.set(.4,.1,.9).normalize();b.axis.set(.3,-.8,.3).normalize()
    a.spin=.4;b.spin=.15
    if(slide)b.v.set(-2,15,7)
    else b.v.set(-18,.68,-.31)
    const before=b.v.clone()
    const speed=collide(a,b)
    const j=b.v.clone().sub(before).multiplyScalar(mass(b))
    const cap=.27*j.x
    const slip=surface(b,V(-1.1)).sub(surface(a,V(.9)))
    close(slip.x,bounce(speed))
    slip.x=j.x=0
    if(slide){
      close(j.length(),cap)
      close(j.dot(slip),-cap*slip.length())
      assert.ok(slip.length()>1)
    }else{
      assert.ok(j.length()<cap)
      close(slip.length(),0)
    }
  }
})

test('a saturated axis limits the whole impulse without discarding angular momentum',()=>{
  const a=part(),b=part(2)
  a.spin=11.8;a.v.x=12;b.v.set(-12,90,0)
  const before=angular(a).add(angular(b))
  close(collide(a,b),24)
  close(a.spin,12);close(b.spin,.2)
  close(angular(a).add(angular(b)).distanceTo(before),0)
  close(b.v.x-a.v.x,bounce(24))
})

test('overlaps preserve mass centre, momentum, hinge torque and restitution without adding energy',()=>{
  const random=rng(2684)
  const direction=()=>V(random(-1,1),random(-1,1),random(-1,1)).normalize()
  for(let i=0;i<1536;i++){
    const a=part(0,random(.036,2.4),random(.1,5)),b=part(0,random(.036,2.4),random(.1,5))
    const n=direction(),depth=random(.03,.999)
    a.p.copy(direction()).multiplyScalar(10)
    b.p.copy(a.p).addScaledVector(n,depth*(a.radius+b.radius))
    a.axis.copy(direction());b.axis.copy(i%2?a.axis:direction())
    a.spin=random(-12,12);b.spin=random(-12,12)
    a.v.copy(direction()).multiplyScalar(random(0,46))
    b.v.copy(a.v).addScaledVector(direction(),random(0,66))
    const closing=random(.1,80)
    b.v.addScaledVector(n,a.v.dot(n)-b.v.dot(n)-closing)
    const initial=energy(a)+energy(b),distance=a.p.distanceTo(b.p)
    const c=centre(a,b),p=translation(a,b),l=angular(a).add(angular(b))
    const velocity=b.v.clone(),sa=a.spin,sb=b.spin
    close(collide(a,b),closing)
    const j=b.v.clone().sub(velocity).multiplyScalar(mass(b))
    const torque=n.clone().cross(j)
    close(moment(a)*(a.spin-sa),-depth*a.radius*torque.dot(a.axis))
    close(moment(b)*(b.spin-sb),-depth*b.radius*torque.dot(b.axis))
    close(centre(a,b).distanceTo(c),0)
    close(translation(a,b).distanceTo(p),0)
    close(b.v.dot(n)-a.v.dot(n),bounce(closing))
    if(i%2)close(angular(a).add(angular(b)).sub(l).dot(a.axis),0)
    assert.ok(a.p.distanceTo(b.p)>=distance-1e-12)
    assert.ok(energy(a)+energy(b)<=initial+1e-10)
    assert.ok(Math.max(Math.abs(a.spin),Math.abs(b.spin))<=12)
    assert.ok(torque.length()<=.27*j.dot(n)+1e-10)
  }
})

test('coincident fragments rebound in the approach direction and a separating pair takes no impulse',()=>{
  const a=part(),b=part()
  b.v.set(3,0,-4);a.spin=-4
  close(collide(a,b),5)
  close(b.v.distanceTo(a.v),bounce(5))
  assert.ok(a.p.distanceTo(b.p)>0)
  const v=b.v.clone()
  close(collide(a,b),0)
  close(b.v.distanceTo(v),0)
  close(a.spin,-4)
})

test('a close pair in aliased grid neighbourhoods receives exactly one overlap correction',()=>{
  const solver=new DriftSolver(),g=new Flight()
  g.pos.setScalar(0)
  // Cells (1,1,0) and (2,0,1) previously both visited bucket 256.
  for(const [x,y,z] of [[1,1,0],[-1,1,0],[2,0,1],[-3,1,0],[0,0,0]]){
    const a=part(),b=part()
    a.p.set(8*x+2,8*y+3,8*z+2);b.p.copy(a.p).addScaledVector(X,1.5)
    solver.solve(g,[a,b],-1)
    close(a.p.distanceTo(b.p),1.5+.68*(.5-.0006))
  }
})

test('all neighbour cells across the origin and wrapped buckets match a direct pair solve',()=>{
  const solver=new DriftSolver(),g=new Flight()
  g.pos.setScalar(0)
  for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++){
    const a=part(),b=part()
    const inner=(s:number)=>s>0?7.75:.25
    a.p.set(inner(x),inner(y),inner(z))
    b.p.copy(a.p).add(V(x,y,z).multiplyScalar(.5))
    if(a.p.equals(b.p))b.p.x+=.5
    a.v.subVectors(b.p,a.p).normalize().multiplyScalar(6)
    const c=part(),d=part()
    c.p.copy(a.p);d.p.copy(b.p);c.v.copy(a.v)
    collide(c,d)
    solver.solve(g,[a,b],-1)
    close(a.v.distanceTo(c.v)+b.v.distanceTo(d.v),0)
    close(a.p.distanceTo(c.p)+b.p.distanceTo(d.p),0)
  }
})

test('the drift pass leaves held, thrown, dormant, assembled and remote fragments to their own solvers',()=>{
  const solver=new DriftSolver(),g=new Flight()
  g.pos.setScalar(0)
  for(const mode of ['held','thrown','inactive','courier','distant']){
    const a=part(),b=part(1.4)
    a.v.x=8
    if(mode==='thrown')b.thrown=1
    if(mode==='inactive')b.life=0
    if(mode==='courier')b.type=8
    if(mode==='distant')a.p.y=b.p.y=221
    solver.solve(g,[a,b],mode==='held'?1:-1)
    close(a.v.x,8);close(b.v.x,0)
    close(a.p.distanceTo(b.p),1.4)
  }
  assert.equal(g.cues.length,0)
  const a=part(),b=part(1.4)
  a.v.x=8;b.type=8;b.spin=.4
  solver.solve(g,[a,b],-1)
  assert.ok(b.v.x>0)
  assert.deepEqual(g.cues.map(c=>c.kind),['graze'])
})
