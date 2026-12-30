import assert from 'node:assert/strict'
import {test} from 'node:test'
import {WebGLRenderTarget,type WebGLRenderer} from 'three'
import {Game} from '../src/game'
import {preview} from '../src/chapters'
import {instrument} from '../src/dial'
import {AIM_RATE,actions} from '../src/flight'
import {angleDiff,V} from '../src/math'
import {createMission,front,right,type Penumbra} from '../src/voyage/penumbra/sim'
import {clock,period,primary,projection,screens,secondary} from '../src/voyage/penumbra/circuit'
import {OrbitMemory} from '../src/voyage/penumbra/memory'

// Reach the postflight recorder with controls only. Keep the complete
// rescue, paused controls and signed world clock intact across each test.
function rescue(){
  const g=new Game({penumbra:createMission})
  assert.ok(preview(g,'penumbra'))
  const m=g.mission as Penumbra,film=m.last
  const press=(...keys:string[])=>keys.forEach(k=>g.press(k))
  const advance=(dt:number)=>{g.advance(dt);g.cues.length=0}
  const until=(done:()=>boolean,limit=50)=>{
    const deadline=g.now+limit
    while(!done()&&g.now<deadline)advance(1/30)
    assert.ok(done(),'Stalled on '+m.task+' / '+m.hint)
  }
  g.input.focus=g.input.boost=true
  until(()=>g.distance<90)
  press('Digit1','KeyF','KeyE')
  until(()=>m.phase===1)
  press('KeyF')
  until(()=>m.leg===2&&g.distance<93)
  press('Digit2','KeyX')
  until(()=>m.plunge>=m.flight.closest+.42)
  press('KeyZ','Digit3')
  until(()=>m.phase===5)
  press('KeyE')
  until(()=>m.complete)
  const receive=()=>{
    g.input.fast=true
    until(()=>film.tuning)
    g.input.fast=false
    advance(.2)
  }
  return {g,m,film,advance,press,until,receive}
}

function near(a:number,b:number){
  assert.ok(Math.abs(a-b)<1e-8,`${a} differs from ${b}`)
}

for(const side of [0,1]){
  const name=side?secondary:primary
  test(`The wrist follows the ${name} mirror through interruptions, the loop seam and lock`,()=>{
    const {g,film,advance,press,until,receive}=rescue()
    const read=()=>{
      const {near:seconds,rateRatio}=instrument(g)
      assert.ok(seconds!==null)
      near(rateRatio!,clock)
      near(seconds%period,film.samples[side])
      return seconds
    }
    press('KeyE')
    receive()
    press(side?'Digit3':'Digit1','KeyF','KeyE')
    advance(.27)
    assert.equal(g.loan.owner,name)
    const before=read()
    const other=film.samples[1-side]
    advance(.38)
    near(read()-before,.38*clock)
    near(film.samples[1-side],other)
    press('KeyF')
    const paused=read()
    advance(4.82)
    near(read()-paused,4.82*clock)
    assert.equal(g.loan.owner,'')
    press('KeyF','KeyE')
    assert.equal(g.loan.owner,name)
    let previous=read()
    until(()=>{
      const now=read()
      assert.ok(Math.abs(now-previous)<.05)
      previous=now
      return film.locked
    },3)
    assert.equal(g.loan.owner,'')
    near(film.samples[0],film.samples[1])
    press('Digit2','KeyE','KeyF')
    advance(1.08)
    near(read()-previous,1.08*clock)
  })
}

test('Losing the picture re-arms one exposure on resume and leaves a finished fold alone',()=>{
  const {g,m,film,advance,press,receive,until}=rescue()
  const restore=()=>{
    const attempt=film.attempt
    g.pause()
    film.loseRecording()
    film.loseRecording()
    advance(9)
    assert.equal(film.attempt,attempt)
    g.resume()
    advance(.02)
    assert.ok(m.complete&&g.journey.done.has('penumbra')&&g.journey.preview)
    assert.equal(g.loan.owner,'')
    g.input.focus=g.input.boost=true
  }
  restore()
  assert.equal(film.attempt,0)
  press('KeyE')
  advance(1.6)
  restore()
  assert.equal(film.step,1)
  assert.equal(film.attempt,2)
  assert.ok(film.exposureTime<.03)
  receive()
  press('Digit3','KeyF','KeyE')
  advance(.44)
  assert.equal(g.loan.owner,secondary)
  restore()
  assert.equal(film.attempt,3)
  assert.equal(film.step,1)
  assert.ok(film.samples[0]<.03&&film.samples[1]<0)
  assert.match(g.banner,/Recording/)
  assert.ok(g.stopped>0)
  press('KeyF')
  receive()
  press('Digit1','KeyF','KeyE')
  until(()=>film.locked,3)
  press('Digit2','KeyE','KeyF')
  until(()=>film.done,6)
  restore()
  assert.equal(film.attempt,3)
  assert.ok(film.done)
})

test('Follow can lend to the selected mirror near the edge of the viewing area',()=>{
  const {g,film,advance,press,receive,until}=rescue()
  press('KeyE')
  receive()
  press('Digit3','KeyF')
  // Fly closer by hand, then let Follow centre the target between the
  // screens. From here the gold screen lies outside its manual aim cone.
  const point=projection.clone().addScaledVector(right,15).addScaledVector(front,44)
  const dir=V()
  Object.assign(g.input,actions())
  for(let i=0;i<300;i++){
    const d=dir.subVectors(point,g.pos).length()
    dir.normalize()
    g.look(angleDiff(g.yaw,Math.atan2(dir.x,-dir.z))/AIM_RATE,(g.pitch-Math.asin(dir.y))/AIM_RATE)
    g.input.forward=Math.min(1,.034*d)
    advance(1/60)
  }
  Object.assign(g.input,actions())
  g.input.focus=true
  advance(1)
  assert.ok(g.objective.equals(projection)&&dir.subVectors(projection,g.pos).normalize().dot(g.forward)>.99)
  assert.ok(dir.subVectors(screens[1],g.pos).normalize().dot(g.forward)<.8)
  assert.match(film.hint,/\[E\].*gold/)
  press('KeyE')
  assert.equal(g.loan.owner,secondary)
  until(()=>film.locked,3)
})

test('A 60 Hz flight fills all 76 slots while a sparsely drawn one holds its last in-window image',()=>{
  const {g,film,press,advance}=rescue()
  const frame=new WebGLRenderTarget(320,180)
  const renderer={
    xr:{enabled:false},autoClear:true,capabilities:{maxTextureSize:4096},
    getRenderTarget:()=>null,getActiveCubeFace:()=>0,getActiveMipmapLevel:()=>0,
    setRenderTarget(){},render(){}
  } as unknown as WebGLRenderer
  const full=new OrbitMemory(renderer),sparse=new OrbitMemory(renderer)
  const fast:number[]=[],slow:number[]=[]
  press('KeyE')
  g.input.fast=true
  // The game advances at 120 Hz. The two capture schedules share the
  // suit clock, even while the rest of the world is accelerated.
  for(let frameNumber=1;frameNumber<=211;frameNumber++){
    advance(1/120)
    advance(1/120)
    const time=film.captureAge(g)
    if(full.capture(frame,time))fast.push(frameNumber)
    if(frameNumber%17===1&&sparse.capture(frame,time))slow.push(frameNumber)
  }
  assert.equal(film.exposureTime,3)
  near(film.captureAge(g),211/60)
  assert.equal(fast.length,76)
  assert.equal(fast.at(-1),180)
  assert.deepEqual(slow,[1,18,35,52,69,86,103,120,137,154,171])
  sparse.sample(171/60+1e-6,3)
  const u=sparse.uniforms
  assert.ok(u.uMemoryA.value.equals(u.uMemoryB.value))
  assert.deepEqual(u.uMemoryMix.value.toArray(),[0,0,1,1])
  full.dispose()
  sparse.dispose()
  frame.dispose()
})
