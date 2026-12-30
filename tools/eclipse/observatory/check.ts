// Deterministic tests independent of the plot and the DOM.
import assert from 'node:assert/strict'
import {
  a,bladeAngle,clock,Cone,fanAngle,fanOrigin,MASS,photonPoint,minimum,maximum,physical,presets,project,unproject,Ray,second,spherical,tau,vectors
} from './model'
import {tracePhoton,PhotonPath} from '../../../src/voyage/penumbra/photon'
import {Game} from '../../../src/game'
import {preview} from '../../../src/chapters'
import {edition} from '../../../src/voyage/route'
import type {Penumbra} from '../../../src/voyage/penumbra/sim'
import {Shutter} from '../shutter'
import {createPilot} from '../fan'
import type {Direction,Face} from './model'

function close(u:number,v:number,tol=1e-10){
  assert(Math.abs(u-v)<=tol,u+' vs '+v+' ± '+tol)
}
const [A,B]=presets('return').map(l=>new Ray(l))
// Independent 80 digit quadrature in tests/orbit-numerics.test.ts.
for(const [ray,b,r,t,turns] of [
  [A,3.051481196367148,2.049568371469377,42.97927440983581,1],
  [B,-7.010922921120801,4.174290848604686,56.05834484568473,-1]
] as const){
  close(ray.path.L/ray.path.E,b,1e-8)
  close(ray.nearest.r,r,1e-8)
  close(ray.duration/second,t,5e-8)
  close(ray.terminal.turns,turns,1e-8)
  close(ray.terminal.p.distanceTo(ray.points[0].p),0,.0001)
  close(ray.terminal.shift,1,1e-7)
  assert.equal(ray.result,'received')
  assert.equal(new Ray({...ray.launch,mirror:undefined}).result,'escaped')
}
close(B.duration-A.duration,9.933471217100445,2e-8)
close(clock*(B.duration-A.duration),9.028465029147238,2e-8)
close(physical(1).seconds,4.925490947641267e-6,1e-15)
close(physical(1).kilometres,1.47662503805,1e-10)
console.log('Return delay',B.duration-A.duration,'map s,',clock*(B.duration-A.duration),'receiver s')
for(const launch of presets('shell')){
  const {path,result}=new Ray(launch)
  assert.equal(result,'limit')
  for(const p of path.points)close(p.r,launch.source.r,2e-7)
}
const [zero,negative]=presets('zero').map(l=>new Ray(l))
close(zero.path.E,0)
assert(negative.path.E<0)
assert(negative.terminal.shift>0)
const [free,against]=presets('vortex').map(l=>new Ray(l))
close(free.path.L,0)
assert(free.terminal.turns>5)
assert(against.points.some(p=>p.turns<0)&&against.terminal.turns>0)
const [near,far]=presets('edge').map(l=>new Ray(l))
assert.equal(near.result,'captured')
assert.equal(far.result,'escaped')
// Fly normally, only feeding the mouse and input edges. The first 144
// operator frames include the one and only trigger on frame 143.
const game=new Game(edition)
assert(preview(game,'penumbra'))
const mission=game.mission as Penumbra
const sight=mission.sextant,shutter=new Shutter(game,createPilot(mission))
for(let j=0;j<=143;j++){
  assert.equal(sight.count,0)
  shutter.operate()
  game.advance(1/120)
  if(j===143){
    assert.equal(sight.count,1)
    assert.deepEqual(sight.departure,fanOrigin())
    assert.equal(sight.angle,fanAngle)
  }
  shutter.roll()
  game.advance(1/120)
  game.cues.length=0
}
assert.equal(sight.count,1)
const twins=presets('twins').map(l=>new Ray(l))
const [blue,amber]=twins.map(r=>vectors(r.launch).aim)
close(blue.angleTo(amber),2*bladeAngle)
for(const [i,beam] of [sight.pair,sight.companion].entries()){
  assert(beam)
  const ray=twins[i]
  assert.equal(beam.pair,i?-1:1)
  assert.equal(beam.path.outcome,i?'captured':'escaped')
  assert.equal(ray.result,beam.path.outcome)
  assert.equal(ray.duration,beam.path.duration)
  assert.deepEqual(ray.path.points,beam.path.points)
  for(const key of ['E','L','Q'] as const)assert.equal(ray.path[key],beam.path[key])
  assert.equal(ray.impacts.length,i?1:2)
  assert.equal(ray.impacts.length,beam.flares.length)
  for(const [k,f] of beam.flares.entries()){
    const entry=ray.impacts[k],p=ray.read(entry.t)
    close(entry.t+beam.launch,f.z)
    close(entry.r,f.x)
    close(p.r,f.x)
    close(Math.atan2(p.p.x,p.p.z),f.y)
    assert.equal(entry.side,f.w>0?'north':'south')
  }
  const ordinary=new Ray({...ray.launch,paired:false})
  assert.equal(ordinary.result,'limit')
  assert.equal(ordinary.duration,96)
  console.log('Twins',i?'B':'A',ray.result,ray.duration,'map s,',ray.path.points.length,'identical knots, disk',ray.impacts)
}
const long=new Ray({...presets('shell')[0],paired:true})
assert.equal(long.result,'limit')
assert.equal(long.duration,192)
for(const id of ['return','shell','vortex','zero','edge','pole','twins'] as const){
  for(const l of presets(id)){
    const {duration,path,points}=new Ray(l)
    const head=photonPoint()
    for(let i=0;i<=256;i++){
      path.read(Math.min(duration,i*duration/256),head)
      close(head.p.length(),head.r*MASS,1e-7)
      assert(head.shift>0)
    }
    assert(points.every((p,i)=>!i||p.t>points[i-1].t))
  }
}

let seed=0x5e72235
function rand(){
  seed=(Math.imul(1664525,seed)+1013904223)>>>0
  return seed/4294967296
}
const distance=(x:Direction,y:Direction)=>Math.hypot(x.east-y.east,x.north-y.north,x.inward-y.inward)
const trial=new PhotonPath()
let matches=0,limited=0,bracketed=0
function inside(p:Face,loop:Face[]){
  let isIn=false
  for(let i=0,j=loop.length-1;i<loop.length;j=i++){
    const u=loop[i],v=loop[j]
    if((u.y>p.y)!==(v.y>p.y)&&p.x<(v.x-u.x)*(p.y-u.y)/(v.y-u.y)+u.x)isIn=!isIn
  }
  return isIn
}
for(const lat of [-90,-89.999,-72,-31,0,14,55,90]){
  for(const r of [minimum,1.21,2.1,3.25,5,11.5,maximum]){
    const source={r,lat,lon:rand()*360-180}
    const cone=new Cone(source)
    assert(0<cone.fraction&&cone.fraction<1)
    close(cone.fraction,new Cone(source,4096).fraction,1e-7)
    if(Math.abs(lat)===90)close(cone.fraction,(1-cone.points[0].inward)*.5,1e-5)
    function test(dir:Direction,expected?:boolean){
      const q=project(dir)
      close(distance(unproject(q),dir),0,1e-9)
      const captured=inside(q,cone.points)
      if(expected!==undefined){
        assert.equal(captured,expected)
        bracketed++
      }
      const {start,aim}=vectors({source,dir})
      const {outcome}=tracePhoton(start,aim,trial)
      if(outcome==='limit'){limited++;return}
      assert.equal(outcome,captured?'captured':'escaped',JSON.stringify({source,dir,outcome}))
      matches++
    }
    for(let i=0;i<40;i++){
      // Uniform solid angle in the full local sky.
      const inward=2*rand()-1,alpha=tau*rand(),sin=Math.sqrt(1-inward*inward)
      test({inward,east:sin*Math.cos(alpha),north:sin*Math.sin(alpha)})
    }
    for(let i=0;i<1024;i+=128){
      // Check the double-root conditions as well as the handoff to the
      // launch tetrad. No assumptions about the solver's radial step size.
      const dir=cone.points[i],p=dir.p,{b,q}=spherical(p)
      const D=p*p-2*p+a*a,T=p*p+a*a-a*b,G=(b-a)**2+q
      close(T*T-D*G,0,1e-9)
      close(4*p*T-(2*p-2)*G,0,1e-9)
      const {start,aim}=vectors({source,dir}),{E,L,Q}=tracePhoton(start,aim,trial)
      close(L/E,b,2e-8)
      close(Q/(E*E),q,2e-8)
      const [u,v]=cone.bracket(dir)
      test(u.dir,true)
      test(v.dir,false)
    }
  }
}
console.log(matches,'classified paths agree,',limited,'undecided at game cutoff,',bracketed,'edge probes')
assert(matches>2500)
