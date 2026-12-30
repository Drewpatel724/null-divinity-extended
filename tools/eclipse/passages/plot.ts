// Re-fly the campaign with its original input pilot. The screen coordinates
// and the suit's heading are independent of any camera orbit in Logbook.
import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {ShaderMaterial} from 'three'
import {Cosmos} from '../../../src/cosmos'
import {Game} from '../../../src/game'
import {Controls} from '../../../src/input'
import {FlightLog} from '../../../src/chapters'
import {edition} from '../../../src/voyage/route'
import {ThroughFlight} from '../../whole-pilot'

type Chapter={id:string,title:string,frame:number}
type Leg={frame:number,id:string,position:number[],task?:string}
const input=(file:string)=>JSON.parse(readFileSync(join(process.argv[2],file),'utf8'))
const {frames,shots,events}=input('flight.json')
const {hz,holds,columns,samples}=input('telemetry.json')
const {legs,chapters,final}:{legs:Leg[],chapters:Chapter[],final:any}=input('expedition.json')
const shot=shots[0]
assert.equal(hz,60)
assert.equal(shots.length,1)
assert.equal(shot.id,'campaign')
assert.equal(shot.start,0)
assert.equal(shot.end,frames)
assert.equal(shot.offset,0)
assert.equal(frames,samples.length)
assert.equal(frames,Math.round(final.seconds*hz))
assert.equal(chapters.length,20)
assert.deepEqual(columns,['world','mode','timeline','loan','speed','dial','dialSeconds','heldMask','mortal'])
const actions=['focus','boost','coast','grab','fire','absorb','inspect','rewind','fast'] as const
assert.deepEqual(actions,holds)

const game=new Game(edition),pilot=new ThroughFlight()
game.field=new Cosmos(new ShaderMaterial()).field
const log=new FlightLog(edition,{getItem(){return null},setItem(){}})
const controls=Object.assign(Object.create(Controls.prototype),{game,held:new Set<string>(),stick:{x:0,y:0}})
const timers:{start:number,owner:string,ticks:number[]}[]=[]
const jumps:number[]=[]
const choices:[number,string][]=[]
const counts:Record<string,number>={}
let ch=-1,leg=-1,cursor=0,last='',carried=''
game.start()
// Per frame little-endian record. Position and objective are Float32,
// forward is three normalized signed 16-bit components, world is 10⁻⁴ s,
// speed 10⁻² game units/s, then packed controls and rounded suit health.
const stride=38,bytes=Buffer.alloc(stride*frames)
const q=(v:number)=>+v.toFixed(4)
for(let i=0;i<frames;i++){
  pilot.tick(game,1/hz,controls)
  for(let part=0;part<2;part++){
    game.advance(1/120)
    for(const cue of game.cues){
      if(cue.kind==='awaken')continue
      counts[cue.kind]=(counts[cue.kind]??0)+1
      const event=events[cursor++]
      assert.ok(event&&event.kind===cue.kind&&Math.round(event.time*120)===2*i+part,'Cue at '+i)
    }
    game.cues.length=0
  }
  log.visit(game)
  if(chapters[ch+1]?.frame===i)ch++
  assert.equal(log.cursor,chapters[ch].id,'Entrance at '+i)
  const {pos,forward,objective,mission,journey}=game
  const phase=mission?mission.id+'-'+mission.phase:journey.crossing?'fold':'home-'+game.stage
  if(phase!==last){
    const check=legs[++leg]
    assert.ok(check?.frame===i&&check.id===phase,'Phase at '+i)
    assert.deepEqual(check.position,pos.toArray().map(q))
    last=phase
  }
  const state=JSON.stringify({...journey.legacy,bird:journey.paperBird,rescued:journey.rescued,mortal:game.mortal})
  if(i&&carried!==state){
    const past=JSON.parse(carried)
    for(const [key,value] of Object.entries(JSON.parse(state)))if(past[key]!==value)choices.push([i,key])
  }
  carried=state
  const row=samples[i]
  const mask=actions.reduce((bits,k,j)=>bits|(game.input[k]?1<<j:0),0)
  const owner=game.loan.owner
  assert.deepEqual([q(game.world),game.mode,game.age,owner,+game.vel.length().toFixed(2),owner,
    owner?q(game.loan.clock(owner)):null,mask,+game.mortal],row,'Flight data at '+i)
  if(owner){
    if(!i||samples[i-1][3]!==owner)timers.push({start:i,owner,ticks:[]})
    timers[timers.length-1].ticks.push(Math.round(row[6]*1e4))
  }
  const p=i*stride
  for(const [j,v] of [...pos.toArray(),...objective.toArray()].entries()){
    assert.ok(Number.isFinite(v))
    bytes.writeFloatLE(v,p+4*j)
  }
  for(const [j,v] of forward.toArray().entries())bytes.writeInt16LE(Math.round(32767*v),p+24+2*j)
  bytes.writeUIntLE(Math.round(row[0]*1e4),p+30,3)
  bytes.writeUInt16LE(Math.round(row[4]*100),p+33)
  bytes.writeUInt16LE(mask|((game.mode+1)<<9)|(game.age<<11)|(+game.mortal<<13)|(+!!(game.changingChapter||(!mission&&game.stage===9)||mission?.complete)<<14),p+35)
  bytes.writeUInt8(Math.round(game.hp),p+37)
  if(i){
    const prev=p-stride
    const d=Math.hypot(pos.x-bytes.readFloatLE(prev),pos.y-bytes.readFloatLE(prev+4),pos.z-bytes.readFloatLE(prev+8))
    if(d>4)jumps.push(i)
  }
}
assert.equal(ch,chapters.length-1)
assert.equal(leg,legs.length-1)
assert.equal(events.length,cursor)
assert.deepEqual(counts,shot.counts)
assert.ok(game.mortal&&game.mission?.complete&&!game.deaths)
const stops=chapters.map(({id,title,frame})=>({id,title,frame}))
const phases=legs.map(({id,frame,task})=>({id,frame,task}))
process.stdout.write(JSON.stringify({hz,frames,stride,holds,chapters:stops,phases,jumps,choices,timers,
  trace:bytes.toString('base64')}))
