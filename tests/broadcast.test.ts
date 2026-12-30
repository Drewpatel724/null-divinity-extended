import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {DataUtils} from 'three'
import {preview} from '../src/chapters'
import {Game} from '../src/game'
import {Penrose,second,SPIN as a} from '../src/voyage/penumbra/orbit'
import {createMission,type Penumbra} from '../src/voyage/penumbra/sim'

const shader=readFileSync(new URL('../src/voyage/penumbra/kerr.frag',import.meta.url),'utf8')
const relayLatency=Number(/const\s+float\s+relayLatency\s*=\s*([\d.]+)\s*;/.exec(shader)?.[1])
const tau=2*Math.PI,shore=25.6
const W=320,H=48,tilt=.53
const bytes=readFileSync(new URL('../assets/broadcast.mesh',import.meta.url))
assert.equal(bytes.length,11*W*H*2)
const table=Float64Array.from(new Uint16Array(bytes.buffer,bytes.byteOffset,11*W*H),DataUtils.fromHalfFloat)
const radius=(n:number)=>n<3?1.54+n*.011:1.77+(n-3)*.17/7
function near(actual:number,expected:number,tolerance:number){
  assert.ok(Math.abs(actual-expected)<tolerance,actual+' differs from '+expected)
}

// The GPU stores t - 32 M. Column centres are turns relative to the
// source, rows are |cos θ| in the black hole frame before the city tilt.
function delay(layer:number,turn:number,y:number){
  const x=(turn-Math.floor(turn))*W-.5
  const v=Math.max(0,Math.min(H-1,Math.abs(y)*H/tilt-.5))
  const i=Math.floor(x),j=Math.floor(v),n=Math.floor(layer)
  const sample=(n:number)=>{
    const row=(j:number)=>{
      const k=(n*H+j)*W
      return table[k+(i+W)%W]*(1-x+i)+table[k+(i+1)%W]*(x-i)
    }
    return row(j)*(1-v+j)+row(Math.min(H-1,j+1))*(v-j)
  }
  return 32+sample(n)*(1-layer+n)+sample(Math.min(n+1,10))*(layer-n)
}

// Independent Hamiltonian ray. Fix p_t = -1, p_phi = L. Solve the null
// constraint for positive dr/dλ in the Boyer–Lindquist metric. Advance
// θ, p_θ, φ, t in log(r-1) without the baker's Mino or Cartesian steps.
function outgoing(start:number,L:number,polar:number){
  const x0=Math.log(start-1),steps=192,h=(Math.log(shore-1)-x0)/steps
  let state=[Math.PI/2,polar,0,0]
  function rate(x:number,[theta,q]:number[]){
    const r=1+Math.exp(x),s=Math.sin(theta),B=r*r+a*a,S=B-a*a*s*s,D=B-2*r
    const f=2*r/S,tt=f-1,tp=-a*s*s*f,pp=(B+a*a*s*s*f)*s*s,det=tt*pp-tp*tp
    const ut=(-pp-L*tp)/det,up=(tp+L*tt)/det
    const ur=Math.sqrt((ut-L*up-q*q/S)*D/S)
    const force=Math.cos(theta)*(L*L/s**3-a*a*s)/S
    return [q/S,force,up,ut].map(v=>v*(r-1)/ur)
  }
  const add=(k:number[],t:number)=>state.map((z,i)=>z+k[i]*t)
  for(let step=0;step<steps;step++){
    const x=x0+step*h
    const k1=rate(x,state),k2=rate(x+h/2,add(k1,h/2))
    const k3=rate(x+h/2,add(k2,h/2)),k4=rate(x+h,add(k3,h))
    state=state.map((z,i)=>z+h*(k1[i]+2*k2[i]+2*k3[i]+k4[i])/6)
  }
  const [theta,q,phi,time]=state
  return {theta,q,phi,time}
}

test('The first light surface matches inclined null flight times and arrival momenta',()=>{
  // Both polar signs, zero axial angular momentum, and two paths
  // that turn in latitude. Include every layer and intermediate radius.
  const launches=[[-5,-.85],[-3.5,1.4],[-2,-1],[0,.8],[1,-.78],[1.95,.75],[2.04,-.35]]
  for(let n=0;n<=10;n+=.5){
    if(n===2.5)continue // no interpolation between the two emission families
    for(const [L,p] of launches){
      const {theta,q,phi,time}=outgoing(radius(n),L,p)
      const at=(dphi:number,dtheta:number)=>delay(n,(phi+dphi)/tau,Math.cos(theta+dtheta))
      assert.ok(Math.abs(Math.cos(theta))<.49)
      near(at(0,0),time,.011)
      // Fermat's endpoint derivatives are p_i / E. Use several texels
      // to control half-float roundoff in the finite differences.
      near((at(.04,0)-at(-.04,0))/.08,L,.13)
      near((at(0,.03)-at(0,-.03))/.06,q,.14)
    }
  }
})

// The prograde image starts inward before turning at b. Substitution
// r = b + u² removes the radial singularity at u = 0. Integrate directly
// on both sides with Simpson quadrature and one continuous signed u.
function winding(start:number,u0:number){
  const b=start-u0*u0,L=a+b*b/(a+Math.sqrt(b*b-2*b+a*a))
  const count=1024,h=(Math.sqrt(shore-b)-u0)/count
  let time=0,phi=0
  for(let i=0;i<=count;i++){
    const r=b+(u0+h*i)**2,B=r*r+a*a,D=B-2*r,P=B-a*L
    // The equatorial radial potential factors into
    // r(r-b)(r²+br+b²+a²-L²).
    const weight=i===0||i===count?1:i%2?4:2
    const step=weight*2*h/(3*Math.sqrt(r*(r*r+b*r+b*b+a*a-L*L)))
    time+=step*(a*(L-a)+B*P/D)
    phi+=step*(L-a+a*P/D)
  }
  return {phi,time}
}

test('The receiver latency covers interpolation across competing first arrivals',()=>{
  // Roots of t_pro = t_retro, φ_pro = φ_retro + 2π. Recompute both
  // trajectories. The cusp is sharpest between adjacent source layers.
  for(const [layer,u,L] of [
    [.5,-.021547364419862606,-5.659016808909812],
    [3.5,-.14501199136436782,-5.823725794713549],
    [6.5,-.1803186737064196,-5.871355803474301]
  ]){
    const r=radius(layer),pro=winding(r,u),retro=outgoing(r,L,0)
    near(pro.time,retro.time,2e-7)
    near(pro.phi,retro.phi+tau,2e-7)
    const arrival=delay(layer,retro.phi/tau,0)+relayLatency
    assert.ok(arrival>=retro.time&&arrival<retro.time+relayLatency+.012)
  }
})

// Both emissions have the same receiver latency and subsequent
// light travel to the eye when evaluated at a fixed arrival location.
function checkOrder(r1:number,r2:number,turns:number,beat:number){
  const n1=Math.max(0,(r1-1.54)/.011),n2=3+(r2-1.77)*7/.17
  assert.ok(r1>=1.54-1e-10&&n1<=2&&n2>=3&&n2<=10)
  let minimum=Infinity
  // The two bilinear grids have the same row boundaries. The minimum
  // of their difference is at a corner of the overlaid grids. Include
  // both sets of longitudes, even across the periodic seam.
  for(const offset of [0,turns])for(let i=0;i<W;i++)for(let j=0;j<H;j++){
    const x=(i+.5)/W+offset,y=(j+.5)*tilt/H
    const early=delay(n1,x,y),late=beat+delay(n2,x-turns,y)
    minimum=Math.min(minimum,late-early)
  }
  assert.ok(minimum>0,'reversed pulse order by '+(-minimum)+' M')
}

test('The carrier’s second flash stays inside the first light cone across the whole sky band',()=>{
  const f=new Penrose()
  for(const t of [-.30,0,.22,.48,.75,1,1.13]){
    assert.ok(f.predict(f.closest+t,true)&&Number.isFinite(f.beat))
    const a=f.signal.sample(0),b=f.replyRay.sample(0)
    checkOrder(a.r,b.r,(b.phi-a.phi)/tau,f.beat/second)
  }
})

test('Alcyone and the Far Shore share emission events even after a recut',()=>{
  const g=new Game({penumbra:createMission})
  assert.ok(preview(g,'penumbra'))
  const m=g.mission as Penumbra
  const until=(ok:()=>boolean)=>{
    const deadline=g.now+40
    while(!ok()){
      assert.ok(g.now<deadline,'stalled in phase '+m.phase)
      g.advance(1/30)
      g.cues.length=0
    }
  }
  g.input.focus=g.input.boost=true
  until(()=>g.distance<90)
  g.press('Digit1');g.press('KeyF');g.press('KeyE')
  until(()=>m.phase===1)
  g.press('KeyF')
  until(()=>m.leg===2&&g.distance<93)
  g.press('Digit2');g.press('KeyX')
  until(()=>m.plunge>=m.flight.closest+.45)
  g.press('KeyZ')
  assert.ok(m.divided&&m.paired)
  const first=m.firstEvent.clone(),later=m.laterEvent.clone()
  for(const [event,ray] of [[first,m.signal],[later,m.replyRay]] as const){
    const source=ray.sample(0)
    near(event.x*tau,source.phi,1e-10)
    near(event.y,source.r,1e-10)
  }
  assert.equal(first.z,0)
  near(later.z*second,m.beat,1e-10)
  g.advance(.35)
  assert.deepEqual(m.firstEvent,first)
  assert.deepEqual(m.laterEvent,later)
  g.input.rewind=true
  until(()=>m.plunge<m.flight.closest-.80)
  g.input.rewind=false
  g.advance(.12)
  g.press('KeyZ')
  assert.ok(m.divided&&!m.paired&&m.laterEvent.z<0)
  assert.ok(m.firstEvent.x<first.x)
  near(m.firstEvent.x*tau,m.signal.sample(0).phi,1e-10)
  near(m.firstEvent.y,m.signal.sample(0).r,1e-10)
})
