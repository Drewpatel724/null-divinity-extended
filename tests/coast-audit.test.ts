import {test} from 'node:test'
import assert from 'node:assert/strict'
import {V,Y} from '../src/math'
import {Game} from '../src/game'
import {AIM_RATE} from '../src/flight'
import {preview} from '../src/chapters'
import {instrument} from '../src/dial'
import {coast,launch,releaseVelocity} from '../src/voyage/penumbra/coast'
import {MASS as M,LIGHT as c,SPIN as a,second} from '../src/voyage/penumbra/orbit'
import {createMission,type Penumbra} from '../src/voyage/penumbra/sim'
import {launchRay,ray,reference} from '../tools/eclipse/ray-test'

// Independent Hamiltonian integrator. Evolve canonical radial and polar
// momenta directly from metric derivatives. No separated potentials,
// Carter constant, Mino time or sign choice at either turning point.
function metric(r:number,t:number){
  const s=Math.sin(t)**2,B=r*r+a*a,D=B-2*r,S=B-a*a*s,f=2*r/S
  return {tt:f-1,tp:-a*f*s,pp:(B+a*a*f*s)*s,rr:S/D,th:S}
}
function initial(r:number,y:number,vr:number,vn:number,ve:number){
  const t=Math.acos(y),g=metric(r,t)
  const gamma=1/Math.sqrt(1-vr*vr-vn*vn-ve*ve)
  const ut=gamma/Math.sqrt(g.tp*g.tp/g.pp-g.tt)
  const up=ve*gamma/Math.sqrt(g.pp)-ut*g.tp/g.pp
  const Et=g.tt*ut+g.tp*up,L=g.tp*ut+g.pp*up
  const start=[r,t,0,vr*gamma*Math.sqrt(g.rr),-vn*gamma*Math.sqrt(g.th),0]
  function tangent([r,t,,pr,pt]:number[]){
    const m=metric(r,t),det=m.tt*m.pp-m.tp*m.tp
    return {ut:(Et*m.pp-L*m.tp)/det,up:(L*m.tt-Et*m.tp)/det,ur:pr/m.rr,un:pt/m.th}
  }
  function rate(state:number[]){
    const [r,t]=state,{ut,up,ur,un}=tangent(state)
    // Contract partial_i(g_ab) with the current tangent held fixed.
    const f=(r:number,t:number)=>{
      const m=metric(r,t)
      return .5*(ut*ut*m.tt+2*ut*up*m.tp+up*up*m.pp+ur*ur*m.rr+un*un*m.th)
    }
    const force=(dr:number,dt:number)=>
      (8*(f(r+dr,t+dt)-f(r-dr,t-dt))-(f(r+2*dr,t+2*dt)-f(r-2*dr,t-2*dt)))/(12*(dr+dt))
    return [ur/ut,un/ut,up/ut,force(1e-4*Math.min(1,r-1.05),0)/ut,force(0,1e-4)/ut,1/ut]
  }
  function step(q:number[],h:number){
    const advance=(v:number[],x:number)=>q.map((u,i)=>u+x*v[i])
    const x=rate(q),y=rate(advance(x,h/2)),z=rate(advance(y,h/2)),w=rate(advance(z,h))
    return q.map((p,i)=>p+(h/6)*(x[i]+2*y[i]+2*z[i]+w[i]))
  }
  function map(q:number[]){
    const [r,t,phi]=q,{ut,ur,un,up}=tangent(q)
    const radial=V(0,Math.cos(t),Math.sin(t)).applyAxisAngle(Y,phi)
    const north=V(0,Math.sin(t),-Math.cos(t)).applyAxisAngle(Y,phi)
    const east=V(1,0,0).applyAxisAngle(Y,phi)
    const v=radial.clone().multiplyScalar(ur).addScaledVector(north,-r*un)
      .addScaledVector(east,r*Math.sin(t)*up).multiplyScalar(c/ut)
    return {p:radial.multiplyScalar(r*M),v}
  }
  const s=Math.sqrt(1-y*y)
  return {start,map,step,E:-Et,v:V(ve,y*vr+s*vn,s*vr-y*vn).multiplyScalar(c)}
}

test('Coast tracks the metric through paired turns, including a negative-energy polar pass',()=>{
  // First orbit is within .004 M of the safety radius. The pilot moves
  // retrograde locally and still advances east in map coordinates.
  for(const [r,y,vr,vn,ve,n] of [
    [1.154,.678,.012,.021,-.79,204],
    [3.4,.675,.055,.01,.32,480],
    [8.5,.38,-.16,.2,.72,720],
    [2.5,-.67,.01,-.018,.49,468]
  ]){
    const ref=initial(r,y,vr,vn,ve)
    let q=ref.start,proper=0
    const {p}=ref.map(q),v=ref.v.clone(),dt=1/120
    for(let i=0;i<n;i++){
      proper+=coast(p,p,v,dt)
      for(let k=0;k<3;k++)q=ref.step(q,dt/(3*second))
      const map=ref.map(q)
      assert.ok(p.distanceTo(map.p)<2e-6,'position at step '+i)
      assert.ok(releaseVelocity(p,v.clone()).distanceTo(map.v)<2e-6,'tangent at step '+i)
      assert.ok(Math.abs(proper-q[5]*second)<2e-9)
    }
    assert.ok(q[3]*ref.start[3]<0&&q[4]*ref.start[4]<0)
    if(r<1.2)assert.ok(ref.E<0&&q[2]>0&&proper>0)
  }
})

test('Opposite past-directed sky rays reconstruct the future-directed pilot momentum',()=>{
  // With weights (1±beta)/2 the spatial components sum to -beta*n.
  // The sky uses p_t for E, while the pilot uses -p_t.
  for(const r of [1.15,1.64,3,20.99])for(const y of [-.68,0,.68]){
    const n=ray(r,y,.19,-.41,-.81)
    const ahead=launchRay(n),behind=launchRay(ray(r,y,-n.radial,-n.north,-n.east))
    for(const beta of [.23,.91,.9997]){
      const q=initial(r,y,beta*n.radial,beta*n.north,beta*n.east)
      const {E,L}=launch(q.map(q.start).p,q.v)
      const sum=(x:number,z:number)=>.5*((1-beta)*x+(1+beta)*z)/Math.sqrt(1-beta*beta)
      assert.ok(Math.abs(E-sum(ahead.E,behind.E))<1e-9)
      assert.ok(Math.abs(L+sum(ahead.j,behind.j))<1e-9)
    }
  }
})

test('A meridional ray through either axis meets the same disk sector as its neighbours',()=>{
  for(const y of [-.68,.68]){
    const azimuth=(east:number)=>
      reference(ray(3.4,y,-.2,Math.sign(y)*Math.sqrt(.96),east)).contacts[0].phi
    const phi=azimuth(0)
    for(const d of [-1e-4,1e-4]){
      const delta=azimuth(d)-phi
      assert.ok(Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta)))<2e-4)
    }
  }
})

function suit(){
  const g=new Game({penumbra:createMission})
  assert.ok(preview(g,'penumbra'))
  // A steep high-latitude plunge away from station geometry.
  const approach=initial(1.24,.636,-.91,-.04,-.08)
  g.pos.copy(approach.map(approach.start).p)
  g.vel.copy(approach.v)
  g.input.coast=true
  return g
}

test('Releasing coast inherits the map tangent in normal, halted, reverse and accelerated time',()=>{
  const dt=1/120
  for(const mode of [0,1,-1,2]){
    const g=suit(),m=g.mission as Penumbra
    g.advance(.08)
    if(mode===1)g.press('KeyF')
    g.input.rewind=mode===-1
    g.input.fast=mode===2
    g.advance(dt)
    assert.equal(g.mode,mode)
    const eye=g.pos.clone(),before=m.lensVelocity.clone()
    const tangent=releaseVelocity(eye,g.vel.clone().multiplyScalar(Math.exp(-7.8*dt)))
    g.input.coast=false
    g.advance(dt)
    const velocity=g.pos.clone().sub(eye).divideScalar(dt)
    assert.ok(velocity.distanceTo(tangent)<1e-6)
    assert.ok(m.lensVelocity.distanceTo(before)<.075*c)
    g.input.rewind=g.input.fast=false
    if(g.stopped)g.press('KeyF')
    g.advance(.55)
    assert.ok(g.pos.length()>1.2*M)
    assert.ok(!g.cues.some(q=>q.kind==='impact'))
  }
})

test('Stasis preserves the local velocity and map tangent on both sides of a moving pause',()=>{
  const g=suit(),dt=.005
  g.advance(.05)
  const first=g.pos.clone(),v=g.vel.length(),near=instrument(g).near
  const radial=g.vel.dot(g.pos)/g.pos.length()
  const tangent=releaseVelocity(first,g.vel.clone())
  g.press('KeyF')
  g.advance(dt)
  const actual=g.pos.clone().sub(first).divideScalar(dt)
  assert.ok(actual.distanceTo(tangent)<1)
  g.advance(.39)
  assert.equal(instrument(g).near,near)
  assert.ok(Math.abs(g.vel.length()-v)<1e-7)
  assert.ok(Math.abs(g.vel.dot(g.pos)/g.pos.length()-radial)<1e-7)
  const last=g.pos.clone()
  const exit=releaseVelocity(last,g.vel.clone())
  g.press('KeyF')
  g.advance(dt)
  assert.ok(g.pos.clone().sub(last).divideScalar(dt).distanceTo(exit)<1)
})

test('A polar sightline survives release and a horizontal look before the pilot pitches away',()=>{
  for(const sign of [-1,1]){
    const g=suit(),pole=sign*Math.PI/2
    g.look(0,(g.pitch-pole)/AIM_RATE)
    g.advance(1/120)
    assert.ok(Math.abs(g.pitch-pole)<1e-10)
    const sight=g.forward.clone()
    g.input.coast=false
    for(let i=0;i<360&&g.free;i++){
      g.advance(1/120)
      assert.ok(g.forward.distanceTo(sight)<1e-8)
    }
    assert.equal(g.free,false)
    g.look(1,0)
    assert.ok(g.forward.distanceTo(sight)<1e-8)
    g.look(0,4*sign)
    assert.ok(Math.abs(g.pitch-(pole-4*sign*AIM_RATE))<1e-8)
  }
})
