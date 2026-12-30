import test from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../src/game'
import {preview} from '../src/chapters'
import {translateHint} from '../src/hud'
import {visorCues,visorHint} from '../src/visor'
import {continuation} from '../src/voyage/types'
import {extended} from '../src/voyage/route'
import {MorningPilot} from '../tools/morning-pilot'

test('A touch or headset fracture tells the pilot when a second tap is needed',()=>{
  for(let age=0;age<3;age++)for(const key of [1,2,3]){
    const text='['+key+']  Shift',twice=(age+2)%3===key-1
    assert.equal(translateHint(text,true,false,age),(twice?'⚡ ×2':'⚡')+'  Shift')
    assert.equal(visorHint(text,'xr',age),twice?'B ×2 Shift':'B Shift')
    assert.equal(translateHint(text,false,false,age),key+'  Shift')
    assert.equal(translateHint(text,true,true,age),'View + '+'XAB'[key-1]+'  Shift')
  }
})

test('Grip and lend stay distinct on each control scheme',()=>{
  const text='[F] [E] [Grip] [G]'
  assert.equal(translateHint(text,true),'Ⅱ ◇ ◈ ⊕')
  assert.equal(translateHint(text,false),'F E RMB G')
  assert.equal(translateHint(text,false,true),'D-pad up X LT LB')
  assert.equal(visorHint(text,'xr',0),'X A L trigger R squeeze')
  assert.equal(visorHint(text,'pad',0),'D-pad up X LT LB')
})

test('A stage nine mission has navigation and the live objective in the visor',()=>{
  for(const id of continuation){
    const g=new Game(extended)
    assert.ok(preview(g,id))
    g.advance(.04)
    const mission=g.mission!
    for(const input of ['pad','keys','xr'] as const){
      const cues=visorCues(g,input)
      assert.equal(cues.title,mission.title)
      assert.equal(cues.task,mission.task)
      assert.equal(cues.hint,visorHint(mission.hint,input,g.age))
      assert.equal(cues.end,false)
    }
    assert.ok(g.stage===9&&g.away)
  }
})

test('The visor stays clear of instruments through both sunrises, including late banners',()=>{
  for(const keep of [true,false]){
    const g=new Game(extended),pilot=new MorningPilot(keep)
    assert.ok(preview(g,'morning'))
    for(let frame=0;frame<60*150&&!g.mission?.complete;frame++){
      pilot.tick(g,1/60);g.advance(1/60)
    }
    assert.ok(g.mission?.silence&&g.mission?.complete)
    assert.equal(g.mortal,!keep)
    g.note('Hidden at sunrise')
    for(const input of ['pad','keys','xr'] as const){
      const s=visorCues(g,input)
      assert.equal(s.caption+s.title+s.time+s.hint+s.prompt+s.stored+s.age+s.task+s.enemy+s.families,'')
      assert.equal(s.progress,-1)
      assert.equal(s.charge,-1)
      assert.equal(s.end,false)
    }
  }
})

test('On the last substep of a home objective, the visor waits for the intervening voyage',()=>{
  const voyagers=['pelagos','pellicle','shoal','vespers','parallax','umbra'] as const
  for(const [index,id] of voyagers.entries()){
    const stage=index+2
    // The stage has advanced but the next simulation step has not scheduled the fold.
    const g=new Game(extended)
    g.recall(stage)
    assert.equal(g.journey.crossing,false)
    assert.equal(g.changingChapter,true)
    assert.equal(g.inBattle,false)
    assert.equal(g.hostiles.length,0)
    g.press('KeyQ')
    assert.equal(g.age,stage===2?0:stage===4?2:1)
    for(const input of ['xr','keys','pad'] as const){
      const s=visorCues(g,input)
      assert.equal(s.title+s.task+s.enemy+s.hint+s.prompt,'',id)
    }
    g.advance(.01)
    assert.equal(g.journey.crossing,true)
    assert.equal(visorCues(g).title,'')
    g.advance(2.7)
    assert.equal(g.mission?.id,id)
    assert.equal(visorCues(g).title,g.mission!.title)
  }
})

test('A completed or omitted voyage leaves the home objective available immediately',()=>{
  const finished=new Game(extended),direct=new Game()
  finished.recall(3)
  finished.journey.done.add('pellicle')
  direct.recall(3)
  for(const g of [finished,direct]){
    const s=visorCues(g,'keys')
    assert.equal(s.title,'The Iris')
    assert.equal(s.task,'Fly through the iris')
    assert.match(s.hint,/Future/)
    g.advance(.02)
    assert.equal(visorCues(g).title,s.title)
  }
})
