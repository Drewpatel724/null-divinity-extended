// Play the uncut flights. Verify windows, events and control continuity.
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {Game} from '../../src/game'
import type {Cue} from '../../src/flight'
import type {Shot} from './flight'
import {extended} from '../../src/voyage/route'
import {preview} from '../../src/chapters'
import {chapters,edit,frames,operator,mark} from './flight'

const dir=process.env.OUT||'artifacts/edition'
await mkdir(dir,{recursive:true})
type EventSample=Pick<Cue,'kind'|'pan'|'room'|'value'|'distance'|'rear'|'doppler'|'banked'>
type Take=Shot&{
  keys: ReturnType<typeof mark>[]
  at: [number,Cue['kind']][]
  turnDps?:number
  max?:number
  maxAt?:number
  counts?:Record<string,number>
}
const events:(EventSample&{time:number})[]=[], shots:Take[]=[]
// Read-only companion to the edit. Record post-step state, never steer the pilot.
const holds=['focus','boost','coast','grab','fire','absorb','inspect','rewind','fast'] as const
const samples:(string|number|null)[][]=[]
let offset=0
for(const id of chapters){
  const game=new Game(extended)
  assert.ok(preview(game,id))
  const m=game.mission!,pilot=operator(game)
  const drift:Partial<Record<string,EventSample>>={}
  let frame=0,peak=0
  for(const cut of edit.filter(c=>c.id===id)){
    assert.ok(cut.end>cut.start&&cut.still>=cut.start&&cut.still<cut.end)
    assert.equal(offset,cut.offset)
    assert.ok(frame<=cut.start)
    const record:Take={...cut,keys:[],at:[]},counts:Record<string,number>={}
    let last=game.forward.clone(),rate=0,max=0,who=0
    const flow=['medium','pressure']
    while(frame<cut.end){
      if(frame>0){
        assert.equal(game.mission,m)
        pilot.tick(game,1/60)
        game.advance(1/60)
      }
      if(frame===cut.start){
        for(const kind of flow)if(drift[kind])events.push({...drift[kind],time:offset/60})
        record.keys.push(mark(game))
      }
      for(const cue of game.cues){
        const {kind,pan,room,value,distance,rear,doppler,banked}=cue
        const event={kind,pan,room,value,distance,rear,doppler,banked}
        if(flow.includes(kind))drift[kind]=event
        if(frame>=cut.start&&kind!=='awaken'){
          events.push({...event,time:(offset+frame-cut.start)/60})
          counts[kind]=(counts[kind]||0)+1
          if(!flow.includes(kind)&&kind!=='watch')record.at.push([frame,kind])
        }
        assert.notEqual(kind,'respawn')
      }
      if(frame>=cut.start){
        const dial=game.loan.owner||(id==='second'?'aster':'')
        const mask=holds.reduce((bits,k,i)=>game.input[k]?bits|(1<<i):bits,0)
        samples.push([+game.world.toFixed(4),game.mode,game.age,game.loan.owner,
          +game.vel.length().toFixed(2),dial,dial?+game.loan.clock(dial).toFixed(4):null,mask,+game.mortal])
      }
      game.cues.length=0
      if(frame===cut.still||frame===cut.end-1)record.keys.push(mark(game))
      if(frame>cut.start){
        const deg=game.forward.angleTo(last)*180/Math.PI
        if(deg>max){max=deg;who=frame}
        rate+=deg
        peak=Math.max(peak,deg)
      }
      last.copy(game.forward)
      frame++
    }
    offset+=cut.end-cut.start
    record.turnDps=+(rate*60/(cut.end-cut.start)).toFixed(1)
    record.max=+max.toFixed(2)
    record.maxAt=who
    record.counts=counts
    console.log(cut.shot,cut.id,cut.start,cut.end,record.turnDps,record.max,who,record.at.map(a=>a.join(':')).join(' ').slice(0,105))
    shots.push(record)
  }
  while(frame<11000&&!m.complete){
    pilot.tick(game,1/60);game.advance(1/60);game.cues.length=0
    frame++
  }
  if(id!=='morning')assert.ok(m.complete)
  else assert.ok(game.mortal)
  console.log(id,frame,'maximum angle step',peak.toFixed(3))
}
assert.equal(offset,frames)
assert.equal(samples.length,frames)
const columns=['world','mode','timeline','loan','speed','dial','dialSeconds','heldMask','mortal']
await writeFile(dir+'/telemetry.json',JSON.stringify({hz:60,columns,holds,samples})+'\n')
assert.ok(frames>=3600&&frames<=5400)
console.log('TOTAL',frames,frames/60,'seconds',events.length,'events')
await writeFile(dir+'/flight.json',JSON.stringify({duration:frames/60,frames,shots,events},null,1)+'\n')
