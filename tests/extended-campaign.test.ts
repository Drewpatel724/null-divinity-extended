import {test} from 'node:test'
import assert from 'node:assert/strict'
import {FlightLog} from '../src/chapters'
import {Game} from '../src/game'
import {edition} from '../src/voyage/route'
import {fly,Save} from '../tools/expansion-qa/flight'

// A tape must be playable in order, without repeating a key-down, dropping
// a key-up or assuming a button is held before a restart.
function controls(flight:ReturnType<typeof fly>){
  const held=new Set<string>(),used=new Set<string>()
  let previous=0
  for(const [frame,action,down] of flight.edges){
    assert(frame>=previous&&frame<flight.frames)
    assert.equal(held.has(action),!down,action+' at tick '+frame)
    if(down)held.add(action)
    else held.delete(action)
    used.add(action)
    previous=frame
  }
  assert.equal(held.size,0)
  return used
}

test('From the Molt to Morning, every earned bookmark restores the history known at its entrance',()=>{
  const store=new Save()
  const trip=fly('complete',store)
  assert(trip.ending)
  assert.equal(trip.ending.beacon,1)
  assert.equal(trip.ending.clockHeld,false)
  assert.equal(trip.phases.length,106)
  assert.equal(trip.respawns.length,0)
  const used=controls(trip)
  for(const code of ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyX','KeyZ'])assert(used.has(code))
  const raw=store.raw
  for(const {id,history} of trip.chapters.slice(1)){
    const log=new FlightLog(edition,store),g=new Game(edition)
    assert(log.restore(g,id))
    assert.equal(g.mission?.id??'home-'+g.stage,id)
    assert.equal(g.journey.rescued,history.families)
    assert.equal(g.journey.paperBird,history.bird)
    assert.deepEqual(g.journey.legacy,history.legacy)
    assert(!log.restore(new Game(edition),'penumbra'))
    assert.equal(store.raw,raw)
  }
  const preview=fly('penumbra',store)
  assert(preview.bonus?.paired&&preview.bonus.quiet)
  assert(preview.bonus.pulseGap!>0)
  assert(controls(preview).has('KeyZ'))
  assert.equal(store.raw,raw)
  assert.equal(store.writes,19)
})

test('A standard pad can complete the Keep route across two deaths and nineteen fresh Continue loads',()=>{
  const trip=fly('continue')
  assert(trip.ending?.clockHeld)
  assert(controls(trip).size>0)
  assert(trip.edges.every(([,button])=>/^Button\d+$/.test(button)))
  assert.deepEqual(trip.restored.map(r=>r.id),trip.chapters.slice(1).map(c=>c.id))
  assert.deepEqual(trip.respawns.map(d=>[d.id,d.armor,d.health]),[['home-4',0,100],['home-6',1,100]])
  assert(trip.ending.wreck&&!trip.ending.legacy.aster)
  assert(!trip.phases.some(s=>s.id==='ocean'&&s.phase===11))
})

test('With touch bindings, rewind saves Aster after impact and recovers a missed Penumbra split',()=>{
  const store=new Save(),trip=fly('assist',store)
  assert(trip.ending?.wreck&&trip.ending.legacy.aster)
  assert(trip.ending.mortal)
  assert(trip.phases.some(s=>s.id==='ocean'&&s.phase===11))
  const campaign=store.raw,preview=fly('retry',store)
  assert(preview.bonus?.missed&&preview.bonus.quiet&&!preview.bonus.paired)
  assert.equal(preview.bonus.pulseGap,null)
  assert.equal(store.raw,campaign)
  const bindings=['KeyG','ShiftLeft','KeyQ','KeyI','KeyF','KeyE','KeyR','KeyT','Mouse0','Mouse2']
  for(const flight of [trip,preview])assert.deepEqual(controls(flight),new Set(bindings))
})

test('Mouse fire and grip with keyboard flight complete the rescue without aim assist',()=>{
  const trip=fly('pointer'),used=controls(trip)
  assert(used.has('Mouse0')&&used.has('Mouse2')&&!used.has('KeyX')&&!used.has('KeyZ'))
  assert(trip.events.fire>0&&trip.events.grip>0&&trip.events.throw>0)
  assert(trip.ending?.mortal&&!trip.ending.wreck&&trip.ending.legacy.aster)
})
