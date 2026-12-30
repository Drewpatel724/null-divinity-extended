import assert from 'node:assert/strict'
import {test} from 'node:test'
import type {Vector3} from 'three'
import {V,tau} from '../src/math'
import {SPIN as a,MASS,horizon,second} from '../src/voyage/penumbra/orbit'
import {PhotonPath,tracePhoton,photonCapture,photonShore} from '../src/voyage/penumbra/photon'
import {EscapeCone,divisions} from '../src/voyage/penumbra/sextant'

function near(x:number,y:number,tolerance:number){
  assert.ok(Math.abs(x-y)<tolerance,`${x} differs from ${y}`)
}
function place(r:number,y:number,phi:number){
  const s=Math.sqrt(1-y*y)
  return V(s*Math.sin(phi),y,s*Math.cos(phi)).multiplyScalar(r*MASS)
}
// Include some room for the offset of the launch aperture from the suit.
const observers=[
  place(1.143,.52,-2.6),place(1.15,0,0),place(1.16,-.69,.32),
  place(1.5,.34,1.44),place(2.4,-.47,-.13),place(3.91,.68,2.38),
  place(6,0,1.9),place(11.5,-.22,-.96),place(21.01,.69,Math.PI)
]
const epsilon=(r:number)=>Math.max(.00065,Math.min(.0045,.00918/r))

// Independent inverse check. A unit photon in the local nonrotating
// frame determines the two Killing momenta via the metric tensor. Form
// the radial quartic from the inverse-metric null condition, then find
// its exterior minimum without using the spherical orbit formulas or
// integrating a trajectory. See tools/eclipse/escape-cone.md.
function radial(from:Vector3,v:Vector3){
  const r=from.length()/MASS,er=from.clone().normalize()
  const north=V(0,1,0).addScaledVector(er,-er.y).normalize()
  const east=V().crossVectors(north,er)
  const vr=v.dot(er),vn=v.dot(north),ve=v.dot(east)
  const y=er.y,s2=1-y*y,S=r*r+a*a*y*y
  const tt=2*r/S-1,tp=-2*a*r*s2/S,pp=(r*r+a*a-a*tp)*s2
  const dt=1/Math.sqrt(tp*tp/pp-tt),dphi=ve/Math.sqrt(pp)-tp*dt/pp
  const E=-tt*dt-tp*dphi,L=tp*dt+pp*dphi,pt2=S*vn*vn
  const A=E*E,C=a*a*(1+y*y)*A-L*L/s2-pt2
  const B=pt2+(L-a*E*s2)**2/s2
  const F=-a*a*(pt2+y*y*(L*L/s2-a*a*A))
  const derivative=(x:number)=>2*((2*A*x*x+C)*x+B)
  // The derivative cubic is increasing to the right of its positive
  // minimum. At sqrt(-C/2A) its linear and cubic terms cancel.
  let lo=Math.max(horizon,Math.sqrt(-C/(6*A))),hi=Math.sqrt(-C/(2*A))
  const dip=lo<hi&&derivative(lo)<0&&derivative(hi)>=0
  if(dip)for(let i=0;i<54;i++){
    const x=.5*(lo+hi)
    if(derivative(x)<0)lo=x
    else hi=x
  }
  const p=dip ? .5*(lo+hi) : NaN
  const value=(A*p*p+C)*p*p+2*B*p+F
  const residual=value/((A*p*p+Math.abs(C))*p*p+2*B*p+Math.abs(F))
  // A negative minimum creates a forbidden shell. Its outer component
  // leads to infinity, the inner component leads to the horizon.
  const escape=E>0&&(dip&&value<0?r>p:vr>0)
  return {r,p,E,vr,vn,ve,residual,escape}
}

test('The future rim aims toward an exterior double root from both sides of the photon region',()=>{
  const cone=new EscapeCone(),d=V(),blue=V(),amber=V()
  for(const from of observers){
    cone.set(from)
    const er=from.clone().normalize()
    near(cone.direction(0,d).distanceTo(cone.direction(tau,blue)),0,1e-12)
    for(const joint of [0,Math.PI]){
      const before=cone.direction(joint-1e-7,V()),after=cone.direction(joint+1e-7,V())
      near(before.distanceTo(after),0,2e-6)
      const end=radial(from,cone.direction(joint,d))
      near(end.vn,0,2e-13)
      assert.ok(joint===0?end.ve>0:end.ve<0)
    }
    for(let i=0;i<96;i++){
      const angle=tau*i/96
      cone.direction(angle,d)
      const rim=radial(from,d)
      near(d.length(),1,2e-14)
      near(rim.residual,0,3e-12)
      assert.ok(rim.E>0&&rim.p>horizon&&rim.vr*(rim.p-rim.r)>=0)
      if(i!==0&&i!==48)assert.equal(Math.sign(rim.vn),i<48?1:-1)
      // Bracket the separatrix at much smaller angles than the game
      // uses, perturbing the radial component independently of split().
      const tangent=er.clone().addScaledVector(d,-rim.vr).normalize()
      for(const side of [-1,1]){
        const probe=d.clone().addScaledVector(tangent,side*1e-8).normalize()
        assert.equal(radial(from,probe).escape,side>0)
      }
      const eps=epsilon(rim.r)
      cone.split(angle,eps,blue,amber)
      for(const v of [blue,amber]){
        const sign=v===blue?1:-1
        near(v.dot(d),Math.cos(eps),2e-14)
        near(v.dot(tangent),sign*Math.sin(eps),2e-14)
        near(v.length(),1,2e-14)
        assert.equal(radial(from,v).escape,sign>0)
      }
    }
  }
})

test('The drawn chords resolve the launch separation, including the prograde throat',()=>{
  const cone=new EscapeCone(),h=tau/divisions,n=V(),left=V(),right=V(),d=V()
  for(const from of [...observers,place(1.5,0,0),place(14.123,0,0)]){
    const eps=epsilon(from.length()/MASS)
    cone.set(from).direction(0,left)
    for(let i=1;i<=divisions;i++){
      cone.direction(i*h,right)
      assert.ok(left.angleTo(right)<.11)
      // A chord on the perspective display subtends a great circle.
      // Compare the actual curve to its plane between sample points.
      n.crossVectors(left,right).normalize()
      for(const t of [.25,.5,.75]){
        cone.direction((i-t)*h,d)
        assert.ok(Math.abs(Math.asin(n.dot(d)))<.6*eps)
      }
      left.copy(right)
    }
  }
})

test('A tangential shot changes its radial sign smoothly at the critical orbit',()=>{
  const cone=new EscapeCone(),p=3.998221892847946
  for(const offset of [-1e-7,0,1e-7]){
    const from=place(p+offset,0,.812)
    const k=radial(from,cone.set(from).direction(Math.PI,V()))
    near(k.p,p,2e-13)
    near(k.ve,-1,2e-14)
    if(offset===0)near(k.vr,0,1e-14)
    else assert.equal(Math.sign(k.vr),-Math.sign(offset))
  }
})

test('Inclined pairs reach the outer sphere and stretched horizon within the 192 second budget',()=>{
  const cone=new EscapeCone(),blue=V(),amber=V(),path=new PhotonPath()
  for(const from of observers){
    cone.set(from)
    for(let i=0;i<16;i++){
      const angle=(i+.31)*tau/16
      cone.split(angle,epsilon(from.length()/MASS),blue,amber)
      for(const v of [blue,amber]){
        const escape=radial(from,v).escape
        assert.equal(escape,v===blue)
        tracePhoton(from,v,path,192)
        assert.equal(path.outcome,escape?'escaped':'captured')
        assert.ok(path.duration>0&&path.duration<192&&path.points.length<2048)
        near(path.points.at(-1)!.r,escape?photonShore:photonCapture,1e-12)
      }
    }
  }
})

test('The four equatorial blades at 1.15 M match 55-digit quadrature, including both radial reversals',()=>{
  const from=place(1.15,0,0),cone=new EscapeCone().set(from)
  const blue=V(),amber=V(),path=new PhotonPath()
  // Angle, blade, L/E, elapsed coordinate time in M, signed turns.
  for(const [angle,v,b,t,turns] of [
    [0,blue,2.1117022291676736,211.66302971087666,13.374756447508395],
    [0,amber,2.1100632519964894,169.8923929182994,12.748168270342596],
    [Math.PI,blue,-5.256975481606133,54.80399514277078,.6615815521380392],
    [Math.PI,amber,-9.769919023291203,113.7402310335356,6.666931737265703]
  ] as const){
    cone.split(angle,.0045,blue,amber)
    tracePhoton(from,v,path,192)
    near(path.L/path.E,b,1e-11)
    near(path.duration/second,t,1e-8)
    near(path.turns,turns,1e-9)
    assert.equal(path.outcome,v===blue?'escaped':'captured')
    if(angle===0&&v===blue)near(path.periapsis,1.0790087290075376,1e-10)
    if(angle===Math.PI&&v===amber)near(Math.max(...path.points.map(k=>k.r)),2.6527151980907626,1e-10)
    if(angle===0){
      tracePhoton(from,v,path)
      assert.equal(path.outcome,'limit')
      near(path.duration,96,1e-12)
    }
  }
})
