import {test} from 'node:test'
import assert from 'node:assert/strict'
import {V,clamp,rng} from '../src/math'
import {Game} from '../src/game'
import {preview} from '../src/chapters'
import {instrument} from '../src/dial'
import {coast,clockRate,launch} from '../src/voyage/penumbra/coast'
import {MASS as M,SPIN as a,LIGHT as c,second,Penrose} from '../src/voyage/penumbra/orbit'
import {createMission,type Penumbra} from '../src/voyage/penumbra/sim'
import {createPilot} from '../tools/eclipse/transit'

function close(x:number,y:number,tol:number){
  assert.ok(Math.abs(x-y)<tol,x+' vs '+y+' ±'+tol)
}
test('Unforced prograde circular orbits, frequencies and wrist rates agree with closed forms',()=>{
  for(const r of [1.84,2.51,4,8,12,19]){
    const rho2=r*r+a*a+2*a*a/r,D=r*r-2*r+a*a
    const omega=1/(r*Math.sqrt(r)+a)
    const speed=(omega-2*a/(rho2*r))*rho2/Math.sqrt(D)
    const p=V(0,0,r*M),v=V(speed*c,0,0)
    const d=1/120
    const n=Math.round(2*Math.PI*second/omega/d)
    let proper=0
    const {E,L,Q}=launch(p,v)
    const u=1/r,red=Math.sqrt(1-3*u+2*a*u**1.5)/(1+a*u**1.5)
    close(Q,0,1e-14)
    close(clockRate(r,E,L,1),red,3e-15)
    for(let i=0;i<n;i++)proper+=coast(p,p,v,d)
    close(proper/(n*d),red,1e-10)
    close(p.length(),r*M,1e-6)
    close(v.length(),speed*c,1e-6)
    const angle=(n*d)*omega/second
    close(p.x,M*r*Math.sin(angle),2e-6)
    close(p.z,M*r*Math.cos(angle),2e-6)
  }
})

test('Off-equator coast conserves the Carter constant, energy and axial momentum in both time directions',()=>{
  const random=rng(88034)
  for(let i=0;i<192;i++){
    const p=V(random(-.3,.3),random(-.22,.22),1).setLength(random(3.9,18)*M)
    const v=V(random(.15,.69),random(-.34,.34),random(-.28,.26)).multiplyScalar(c)
    const v0=v.clone(),p0=p.clone(),q=launch(p,v)
    let proper=0
    for(const s of [1,-1]){
      for(let j=0;j<240;j++)proper+=coast(p,p,v,s/120)
      const now=launch(p,v)
      close(now.Q,q.Q,1e-7);close(now.E,q.E,1e-8);close(now.L,q.L,1e-7)
    }
    close(p0.distanceTo(p),0,2e-7)
    close(v0.distanceTo(v),0,1e-7)
    close(proper,0,1e-9)
  }
})

test('The orbit rate computed by the watch matches the actual proper-time derivatives',()=>{
  const m=new Penrose()
  m.predict(m.closest+.48,true)
  for(const arc of [m.approach,m.escape]){
    const {E,L,mass}= {E:arc.body.E,L:arc.body.L,mass:arc.body.m}
    let t=.01
    for(;t<arc.duration-.001;t+=.115){
      const deriv=second*(arc.sample(t+.0005).proper-arc.sample(t-.0005).proper)/.001
      close(clockRate(arc.sample(t).r,E,L,mass),deriv,2e-7)
    }
  }
})

test('Dampers switch cleanly into and out of free coast. Time stasis still allows a flying observer.',()=>{
  const g=new Game({penumbra:createMission})
  assert.ok(preview(g,'penumbra'))
  assert.equal(instrument(g).rateRatio,null)
  g.input.coast=g.input.inspect=true
  g.advance(.55)
  const time=instrument(g)
  assert.ok(time.near!=null&&time.rateRatio!>0&&time.rateRatio!<1)
  g.press('KeyF')
  const p=g.pos.clone()
  g.advance(.25)
  assert.ok(g.pos.distanceTo(p)>1)
  close(instrument(g).near!,time.near,1e-9)
  g.input.coast=false
  g.advance(.5)
  assert.equal(instrument(g).rateRatio,null)
})

test('Carrier halt and departure keep a bounded lens velocity through a successful assisted rescue',()=>{
  const g=new Game({penumbra:createMission})
  assert.ok(preview(g,'penumbra'))
  const m=g.mission as Penumbra, pilot=createPilot(m)
  let last=0,peak=0,worst=0,samples=0
  for(let i=0;i<8460&&!m.complete;i++){
    pilot.tick(g,1/60)
    g.advance(1/60);g.cues.length=0
    peak=Math.max(peak,11*Math.abs(m.lensDrive-last))
    if(m.riding)worst=Math.max(worst,Math.abs(clamp((g.speed-32)/76)-m.lensDrive))
    if(g.raiseWrist>.58&&m.riding){assert.ok(instrument(g).rateRatio!>0);samples++}
    last=m.lensDrive
  }
  assert.ok(m.complete&&m.paired)
  assert.ok(peak<.97&&worst>.4&&samples>75)
})
