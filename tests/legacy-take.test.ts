import assert from 'node:assert/strict'
import {test} from 'node:test'
import {ShaderMaterial} from 'three'
import {Cosmos} from '../src/cosmos'
import {Game} from '../src/game'
import {IRIS,V} from '../src/math'
import {edition} from '../src/voyage/route'
import type {Exodus} from '../src/voyage/shoal/sim'
import type {Vespers} from '../src/voyage/vespers/sim'
import {legacyCuts,startLegacy} from '../tools/eclipse/legacy'

test('Campaign takes require a valid chapter and a fresh suit',()=>{
  const g=new Game(edition)
  assert.throws(()=>startLegacy(g,'old-missing'))
  assert.ok(!g.active)
  g.start()
  assert.throws(()=>startLegacy(g,'old-molt'))
})

test('Campaign takes fly continuously from chapter save to last frame',()=>{
  const field=new Cosmos(new ShaderMaterial()).field
  const dt=1/60,position=V(),velocity=V(),heading=V()
  const ids=new Set(legacyCuts.map(c=>c.id))
  assert.ok(ids.size>0)
  for(const id of ids){
    const g=new Game(edition)
    g.field=field
    const pilot=startLegacy(g,id)
    assert.ok(g.active&&!g.journey.preview)
    const reel=legacyCuts.filter(c=>c.id===id)
    let frame=0
    for(const [index,cut] of reel.entries()){
      assert.match(id,/^old-/)
      assert.ok([cut.start,cut.still,cut.end].every(Number.isInteger))
      assert.ok(cut.start>=frame&&cut.still>=cut.start&&cut.still<cut.end)
      assert.ok(cut.end-cut.start>=120&&cut.end-cut.start<=240)
      let banked=0,reflected=false
      const cues:string[]=[]
      for(;frame<cut.end;frame++){
        position.copy(g.pos);velocity.copy(g.vel);heading.copy(g.forward)
        pilot.tick(g,dt)
        assert.ok(g.pos.equals(position)&&g.vel.equals(velocity),'Flight input moved the player in '+id)
        g.advance(dt)
        if(frame>=cut.start){
          assert.ok(heading.angleTo(g.forward)<=1.15*dt,'Abrupt turn in '+id+' frame '+frame)
          for(const c of g.cues){
            cues.push(c.kind)
            if(c.kind==='fire'&&c.banked)banked++
            if(c.kind==='ward'&&id==='old-iris'){
              assert.ok(g.pos.distanceTo(IRIS)<3&&g.speed>100)
            }
          }
          if(g.shots.some(s=>s.returned&&s.life>0))reflected=true
          if(frame===cut.still){
            if(id==='old-armada')assert.ok(g.held>=0)
            if(id==='old-custodian'&&index===1){
              assert.equal(g.readyShots,9)
              assert.ok(g.stopped>0&&g.shots.some(s=>s.life>0&&s.p.distanceTo(g.pos)<25))
            }
          }
        }
        g.cues.length=0
      }
      assert.ok(g.hp===100&&g.deaths===0&&!cues.includes('impact'))
      const events=cues.join(' ')
      switch(id){
        case 'old-molt':assert.match(events,/burst.*stasis/);break
        case 'old-vesper':assert.match(events,/shift/);break
        case 'old-armada':
          assert.match(events,/grip.*throw.*break/);assert.equal(g.sealHP,0);break
        case 'old-iris':assert.match(events,/accelerate.*rush.*ward/);break
        case 'old-fleet':
          if(index===0)assert.match(events,/grip/)
          else{
            assert.match(events,/reverse.*heal/)
            assert.equal((g.mission as Exodus).breach,0)
          }
          break
        case 'old-wardens':assert.match(events,/enemy.*reverse.*normal/);break
        case 'old-ione':
          assert.equal((g.mission as Vespers).fault,'none')
          assert.match(events,/accelerate.*throw/);break
        case 'old-custodian':
          if(index===0)assert.match(events,/hit.*fire.*enemy/)
          if(index===1){
            assert.equal(banked,9);assert.match(events,/stasis.*normal.*break/)
          }
          if(index===2)assert.ok(reflected&&!g.mirror)
          break
        case 'old-horizon':assert.ok(g.stage===7&&g.speed>110);break
      }
    }
  }
})
