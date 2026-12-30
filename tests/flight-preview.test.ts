import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../src/game'
import {FlightLog,chaptersFor,preview,previewFlights,previewID} from '../src/chapters'
import {edition,extended} from '../src/voyage/route'
import {visorCues} from '../src/visor'

// Fixed to the shipping Second Hand layout, independently of the new route.
// Recomputing either the key or the names here would mask a broken migration.
const key='null-divinity.chapters.v2.pelpelshovesparumbsecocearceatmor'
const route=['home-0','home-1','pelagos','home-2','pellicle','home-3','shoal','home-4','vespers','home-5',
  'parallax','home-6','umbra','home-7','home-8','second','ocean','archive','eater','morning']
const entries=route.map((at,i)=>({
  at,families:i>=7?1729:0,bird:i>=7||undefined,
  legacy:i>=15?{waved:i>15,aster:i===15,nursery:i>16,archiveEcho:i>17,brood:false}:undefined
}))
function original(count:number){
  const bytes=JSON.stringify({last:route[count-1],entries:entries.slice(0,count)})
  return new FlightLog(edition,{
    getItem:name=>name===key?bytes:null,
    setItem:name=>assert.fail('Unexpected write to '+name)
  })
}

test('All twenty v2 entrances retain their numbers and decisions in the new edition',()=>{
  assert.deepEqual(chaptersFor(edition),chaptersFor(extended))
  const log=original(route.length)
  assert.deepEqual(log.unlocked.map(c=>c.id),route)
  assert.equal(log.resume?.id,'morning')
  for(const row of entries){
    const g=new Game(edition)
    assert.ok(log.restore(g,row.at))
    assert.equal(g.journey.preview,false)
    assert.equal(g.journey.rescued,row.families)
    assert.equal(g.journey.paperBird,!!row.bird)
    if(row.legacy){
      assert.equal(g.mission?.id,row.at)
      assert.deepEqual(g.journey.legacy,row.legacy)
    }
  }
})

test('Penumbra is a named sampler and never the twenty-first campaign chapter',()=>{
  const menu=route.slice(15)
  assert.deepEqual(previewFlights(extended).map(c=>c.id),menu)
  assert.deepEqual(previewFlights(edition).map(c=>c.id),[...menu,'penumbra'])
  for(const [i,name] of menu.entries())assert.equal(previewID('?chapter='+(16+i)),name)
  assert.equal(previewID('?chapter=21'),undefined)
  for(const query of ['?preview=penumbra','?chapter=penumbra']){
    const id=previewID(query)
    assert.equal(id,'penumbra')
    assert.ok(!preview(new Game(extended),id))
    assert.ok(!original(20).restore(new Game(edition),id))
    const g=new Game(edition)
    assert.ok(preview(g,id))
    g.advance(.05)
    assert.equal(g.mission?.id,id)
    assert.equal(g.journey.preview,true)
    for(const input of ['keys','pad','xr'] as const){
      const cues=visorCues(g,input)
      assert.equal(cues.title,'Penumbra')
      assert.match(cues.task,/Alcyone/)
      assert.match(cues.hint,/Fly to rescue.*Read light/)
      assert.equal(cues.end,false)
    }
  }
})

test('Sampling locked chapters and Penumbra leaves a paused v2 Archive flight intact',()=>{
  const log=original(18),originalFlight=new Game(edition)
  assert.ok(log.restore(originalFlight,'archive'))
  originalFlight.advance(.02)
  log.visit(originalFlight)
  assert.ok(!preview(originalFlight,'penumbra'))
  originalFlight.press('Digit3')
  originalFlight.press('KeyF')
  originalFlight.advance(.2)
  originalFlight.pause()
  const {now,world,age,stopped,mission}=originalFlight
  assert.equal(age,2)
  assert.ok(stopped>0)
  for(const id of ['penumbra','eater','morning','penumbra']){
    const sample=new Game(edition)
    assert.ok(preview(sample,id))
    sample.advance(1.6)
    log.visit(sample)
    assert.equal(sample.mission?.id,id)
    assert.equal(log.resume?.id,'archive')
    assert.equal(log.cursor,'archive')
    assert.deepEqual(log.unlocked.map(c=>c.id),route.slice(0,18))
    assert.ok(!log.restore(new Game(edition),id))
  }
  originalFlight.resume()
  log.visit(originalFlight)
  assert.equal(originalFlight.now,now)
  assert.equal(originalFlight.world,world)
  assert.equal(originalFlight.age,age)
  assert.equal(originalFlight.stopped,stopped)
  assert.equal(originalFlight.mission,mission)
  assert.deepEqual(originalFlight.journey.legacy,entries[17].legacy)
  assert.equal(originalFlight.journey.rescued,1729)
  assert.equal(originalFlight.journey.paperBird,true)
})
