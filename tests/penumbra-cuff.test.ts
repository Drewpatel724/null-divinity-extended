import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../src/game'
import {preview} from '../src/chapters'
import {createMission,type Penumbra} from '../src/voyage/penumbra/sim'
import {Cuff} from '../src/voyage/penumbra/cuff'
import {createPilot} from '../tools/penumbra-pilot'

test('Cuff follows line load in suit time with separate finger delays and no render cadence dependence',()=>{
  const a=new Cuff(),b=new Cuff()
  assert.equal(a.active,false)
  for(let i=0;i<6;i++)a.pull(1/120,3,-2,43,-1)
  for(let i=0;i<3;i++)b.pull(1/60,3,-2,43,-1)
  assert.ok(Math.abs(a.travel-b.travel)<1e-10)
  assert.ok(Math.abs(a.speed-b.speed)<1e-10)
  assert.ok(a.side<0&&a.active&&a.tendons[0]>0)
  assert.ok(a.tendons.every((n,i)=>i===0||n>a.tendons[i-1]))
  const before=a.load
  a.pull(1/120,6,-2,43,-1)
  assert.ok(a.load>before)
  const bent=a.load
  a.pull(1/120,6,1,80,-1)
  assert.ok(a.load>bent)
  for(let i=0;i<240;i++)a.slack(1/120)
  assert.deepEqual(a,new Cuff())
})

test('Branch impulse follows the seed through stasis, rewind and uncoupling',()=>{
  const g=new Game({penumbra:createMission})
  assert.ok(preview(g,'penumbra'))
  const m=g.mission as Penumbra
  const pilot=createPilot(m)
  let attached=false,released=false,peak=0,rebound=0,frozen=0
  for(let i=0;i<60*90;i++){
    pilot.tick(g,1/60)
    g.advance(1/60)
    g.cues.length=0
    const c=m.cuff
    if(m.riding){
      attached=true
      assert.ok(c.active&&c.load>0&&c.load<1)
      assert.ok(c.tendons.every(n=>n>=0&&n<=1))
    }
    if(m.phase===3){
      peak=Math.max(peak,c.shock)
      if(g.mode===1){
        if(frozen)assert.equal(c.shock,frozen)
        frozen=c.shock
      }
    }
    if(m.phase===4){
      rebound=Math.min(rebound,c.shock)
      if(!c.active){released=true;break}
    }
  }
  assert.ok(attached&&released&&peak>.92&&frozen!==0&&rebound<-.6)
  const c=new Cuff()
  c.pull(1/120,2,3,26,.08)
  const mid=c.shock
  c.pull(1/120,2,3,26,.195)
  assert.ok(c.shock<0&&mid>0)
  c.pull(1/120,2,3,26,.08)
  assert.equal(c.shock,mid)
  c.pull(1/120,2,3,26,-1)
  assert.equal(c.shock,0)
})
