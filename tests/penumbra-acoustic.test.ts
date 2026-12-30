import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {DataUtils} from 'three'
import {Game} from '../src/game'
import {preview} from '../src/chapters'
import {logShift,pickup,returnFlux} from '../src/voyage/penumbra/acoustic'
import {Penrose,SPIN,receiverRadius,second,type Orbit} from '../src/voyage/penumbra/orbit'
import {createMission,type Penumbra} from '../src/voyage/penumbra/sim'
import {createPilot} from '../tools/penumbra-pilot'

const data=readFileSync(new URL('../assets/returning.mesh',import.meta.url))
const table=new Uint16Array(data.buffer,data.byteOffset,512*260)

test('The signed pickup shift matches proper intervals across nearby Kerr wavefronts',()=>{
  const f=new Penrose(),a=SPIN
  assert.ok(f.predict(f.closest+.5,true))
  function check(trajectory:Orbit,t:number,ray?:Orbit){
    // Compare arrival times of adjacent phases on a k_phi=constant
    // wavefront. This uses the actual orbit samples and their proper
    // timestamps independently of the velocity formula in the pickup.
    const h=.0002
    const x=trajectory.sample(t),y=trajectory.sample(t+h)
    const r=.5*(x.r+y.r),d=r*r-2*r+a*a,b=ray?.body.L??0
    const radial=(ray?-1:1)*Math.sqrt((r*r+a*a-a*b)**2-d*(b-a)**2)/d
    const arrival=h/second-b*(y.phi-x.phi)-radial*(y.r-x.r)
    const ratio=(y.proper-x.proper)/(Math.sqrt(1-2/receiverRadius)*arrival)
    const shift=logShift(trajectory.sample(t+h/2),trajectory.body,ray)
    assert.ok(Math.abs(Math.exp(shift)-ratio)<1e-4)
    return shift
  }
  assert.ok(check(f.approach,3)<0)
  assert.ok(check(f.approach,20)<check(f.approach,3))
  assert.ok(check(f.escape,1)<-2)
  assert.ok(check(f.escape,17)>1)
  assert.ok(check(f.escape,0,f.signal)>check(f.escape,f.beat,f.replyRay))
})

test('The suit samples the same causal half-float operator as the sky',()=>{
  assert.equal(table.length,512*260)
  assert.equal(returnFlux(table,1.65,2),0)
  assert.equal(returnFlux(table,1.65,96),0)
  let peak=0
  for(let i=0;i<512;i+=15)for(let j=0;j<256;j+=7){
    const r=1.236970655*Math.exp((i+.5)*2.96/512)
    const value=returnFlux(table,r,(j+.5)*96/256)
    assert.ok(Math.abs(value-DataUtils.fromHalfFloat(table[(j+4)*512+i]))<1e-10)
    peak=Math.max(peak,value)
  }
  assert.ok(peak>0)
})

function enter(){
  const g=new Game({penumbra:createMission})
  assert.equal(pickup(g,table),null)
  assert.ok(preview(g,'penumbra'))
  const m=g.mission as Penumbra
  const step=(dt:number)=>{g.advance(dt);g.cues.length=0;return pickup(g,table)}
  return {g,m,step}
}

test('Pausing, stasis, reverse exhaustion and acceleration follow the sampled clock',()=>{
  const {g,m,step}=enter()
  const pilot=createPilot(m)
  for(let i=0;i<60*55&&m.phase<2;i++){pilot.tick(g,1/60);step(1/60)}
  assert.equal(m.phase,2)
  const first=step(.4)!
  assert.ok(first.tracking>0)
  g.press('KeyF')
  const frozen=step(.32)!
  assert.equal(first.proper,frozen.proper)
  assert.equal(frozen.tracking,0)
  g.press('KeyF')
  g.input.fast=true
  const fast=step(.3)!
  assert.equal(fast.mode,2)
  assert.ok(fast.proper>first.proper+.4)
  assert.ok(fast.shift<first.shift)
  g.input.fast=false;g.input.rewind=true
  const reverse=step(.2)!
  assert.equal(reverse.mode,-1)
  assert.ok(reverse.proper<fast.proper&&reverse.shift>fast.shift)
  g.pause()
  assert.equal(pickup(g,table),null)
  g.resume()
  assert.deepEqual(pickup(g,table),reverse)
  g.input.rewind=true
  for(let i=0;i<12;i++)step(.4)
  assert.equal(pickup(g,table)!.tracking,0)
})

test('The two glints track the solved arrival interval and the hand follows the pilot',()=>{
  const {g,m,step}=enter()
  const pilot=createPilot(m),peaks={call:0,answer:0,reply:0,departure:0,echo:0}
  const times={...peaks}
  for(let i=0;i<60*140&&!m.complete;i++){
    pilot.tick(g,1/60)
    const r=step(1/60)
    if(!r)continue
    assert.ok(Object.values(r).every(Number.isFinite))
    for(const k of Object.keys(peaks) as (keyof typeof peaks)[]){
      if(r[k]>peaks[k]){peaks[k]=r[k];times[k]=m.after}
    }
  }
  assert.ok(m.complete&&m.paired)
  assert.ok(peaks.echo>0&&peaks.call>.99&&peaks.answer>.99&&peaks.reply>.99)
  assert.ok(Math.abs(times.departure-m.beat)<1/60)
  assert.ok(Math.abs(times.answer-times.call-(m.beat+m.replyRay.duration-m.signal.duration))<1/60)
  assert.ok(times.reply>times.answer)
  assert.equal(pickup(g,table),null)
})
