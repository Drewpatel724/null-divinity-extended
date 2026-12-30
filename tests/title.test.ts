import {test} from 'node:test'
import assert from 'node:assert/strict'
import {chaptersFor,FlightLog,preview} from '../src/chapters'
import {Game} from '../src/game'
import {titleFlights} from '../src/title'
import {edition,extended,itinerary} from '../src/voyage/route'

test('The title offers the five campaign destinations and a separate, unnumbered Penumbra flight',()=>{
  const {flights,linked}=titleFlights(edition,'')
  assert.equal(linked,undefined)
  assert.deepEqual(flights.map(f=>f.id),['second','ocean','archive','eater','morning','penumbra'])
  const campaign=chaptersFor(edition)
  assert.equal(campaign.length,20)
  for(const flight of flights){
    assert.ok(flight.description)
    assert.equal(flight.number,String(campaign.findIndex(c=>c.id===flight.id)+1||''))
    const g=new Game(edition)
    assert.ok(preview(g,flight.id))
    assert.equal(g.title,flight.title)
    assert.ok(g.active&&g.journey.preview)
  }
})

test('Only existing, playable flights can become the title shortcut on a shared link',()=>{
  for(const [index,id] of ['second','ocean','archive','eater','morning','penumbra'].entries()){
    for(const param of ['preview','chapter']){
      assert.equal(titleFlights(edition,'?'+param+'='+id).linked,id)
      assert.equal(titleFlights(edition,'?'+param+'='+(16+index)).linked,index<5?id:undefined)
    }
  }
  assert.equal(titleFlights(edition,'?preview').linked,'second')
  assert.equal(titleFlights(edition,'?preview=home-8').linked,undefined)
  assert.equal(titleFlights(extended,'?preview=penumbra').linked,undefined)
  for(const manifest of [itinerary,{}])
    assert.deepEqual(titleFlights(manifest,'?preview=second'),{flights:[],linked:undefined})
})

test('Visiting every title showcase on a new profile cannot create a Continue button or campaign bookmark',()=>{
  const log=new FlightLog(edition,{getItem:()=>null,setItem:()=>assert.fail('A showcase wrote to campaign storage')})
  for(const {id} of titleFlights(edition,'').flights){
    const g=new Game(edition)
    assert.ok(preview(g,id))
    g.advance(.2)
    log.visit(g)
    assert.equal(log.resume,undefined)
    assert.deepEqual(log.unlocked.map(c=>c.id),['home-0'])
  }
})
