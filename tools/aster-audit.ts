// node --import tsx tools/aster-audit.ts
// A partial rescue should cost the same amount of borrowed time after a
// mistake, even if the pilot waits at the wreck longer than rewind history.
import assert from 'node:assert/strict'
import {preview} from '../src/chapters'
import {instrument} from '../src/dial'
import {actions} from '../src/flight'
import {Game} from '../src/game'
import {launchPath} from '../src/launch-route'
import {extended} from '../src/voyage/route'
import type {Second} from '../src/voyage/second/sim'
import {HarbourPilot} from './second-pilot'

function close(actual:number,expected:number,label:string){
  assert.ok(Math.abs(actual-expected)<1e-7,`${label}: ${actual} vs ${expected}`)
}

function flight(interrupted:boolean){
  const g=new Game(extended),pilot=new HarbourPilot()
  assert.ok(preview(g,'second'))
  const m=g.mission as Second
  // Take the controls at the instant the pilot lends, before time advances.
  for(let frame=0;frame<60*60;frame++){
    pilot.tick(g,1/60)
    if(g.loan.has('aster'))break
    g.advance(1/60)
  }
  assert.equal(g.loan.owner,'aster',m.hint)
  Object.assign(g.input,actions())
  g.cues.length=0
  const initialGap=g.asterTime-g.harbourTime
  const cadence=interrupted?[1/120,1/27,1/60,.48,1/75,.104]:[1/60]
  let frame=0,borrowed=0
  function fly(seconds:number,lending:boolean){
    while(seconds>1e-10){
      const dt=Math.min(seconds,cadence[frame++%cadence.length])
      seconds-=dt
      const world=g.world,harbour=g.harbourTime
      g.advance(dt)
      if(lending){
        borrowed+=dt
        close(g.world,world,'World during loan')
        close(g.harbourTime,harbour,'Harbour during loan')
      }
      assert.equal(g.loan.owner,lending?'aster':'')
      close(g.asterTime-g.harbourTime,initialGap+borrowed,'Time credited to Aster')
      assert.equal(instrument(g).near,g.asterTime,'Wrist reading')
      assert.deepEqual(launchPath(g).current,m.launch,'Launch contact pose')
    }
  }
  fly(.6,true)
  const partial=m.offset
  assert.ok(partial>0&&partial<1)
  if(interrupted){
    const snapshot=()=>[g.now,g.world,g.asterTime,g.freezeCharge,m.offset,g.loan.owner,m.launch.position.toArray()]
    const before=snapshot()
    g.pause()
    g.advance(30)
    g.resume()
    assert.deepEqual(snapshot(),before,'Pause consumed the loan')
    g.press('KeyF') // Accidental thaw
    fly(.1,false)
    g.press('KeyE') // A retry outside stasis must do nothing.
    fly(12,false)
    assert.ok(m.committed&&!m.launch.visible,'Expected a missed rescue')
    g.input.rewind=true
    fly(1.2,false)
    g.input.rewind=false
    assert.ok(!m.committed&&m.launch.visible,'Rewind failed to restore Aster')
    close(m.offset,partial,'Partial rescue after rewind')
    g.press('KeyF')
    g.press('KeyE')
    fly(.12,true)
    g.press('KeyE') // Repeating Use must not restart or stack the loan.
    fly(.24,true)
  }else fly(.36,true)
  const progress=m.offset
  assert.ok(progress>partial&&progress<1)
  fly(.65,true)
  assert.equal(m.offset,1,'Rescue did not finish in stasis')
  assert.equal(g.cues.filter(c=>c.kind==='loan').length,Number(interrupted))
  g.press('KeyF')
  g.input.focus=true
  for(let i=0;i<30*60&&g.mission===m;i++)g.advance(1/60)
  assert.equal(g.mission?.id,'ocean',m.hint)
  assert.ok(g.journey.legacy.aster&&g.journey.legacy.waved)
  assert.equal(g.loan.owner,'')
  assert.equal(g.loan.clock('aster'),0,'Old clock leaked into the ocean')
  return progress
}

const baseline=flight(false),recovered=flight(true)
close(recovered,baseline,'Rescue progress at equal borrowed time')
console.log('PASS · Aster reached the ocean on both flights. Rescue progress at 0.96 s:',recovered.toFixed(4))
