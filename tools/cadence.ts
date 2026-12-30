// Uneven delivery of player inputs across a whole campaign. Uses the
// actual suit controls and integrates elapsed time including missed frames.
// This tests simulation stability. It makes no claim about display timing.
import {ThroughFlight} from './whole-pilot'
import {Cosmos} from '../src/cosmos'
import {ShaderMaterial} from 'three'
import {Game} from '../src/game'
import {extended} from '../src/voyage/route'
import {Controls} from '../src/input'
import {FlightLog} from '../src/chapters'
import {strict as assert} from 'node:assert'
import {writeFileSync} from 'node:fs'

const q=(x:number)=>+x.toFixed(5)
const plans=[
  {label:'refresh',seed:1673,steps:[1/144,1/90,1/72,1/60,1/45,1/30],spike:0},
  {label:'uneven',seed:7442,steps:[1/120,1/60,1/60,1/48,1/35,1/28],spike:.083},
  {label:'slow',seed:384,steps:[1/50,1/34,1/24,1/22,1/20],spike:.147},
  {label:'stall',seed:7429,steps:[1/90,1/72,1/60,1/60,1/48,1/36],spike:.48}
]
function fly(plan:typeof plans[number]){
  let seed=plan.seed
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const records=new Map<string,string>()
  const memory={getItem:(k:string)=>records.get(k)??null,setItem:(k:string,s:string)=>records.set(k,s)}
  const log=new FlightLog(extended,memory)
  const game=new Game(extended)
  game.field=new Cosmos(new ShaderMaterial()).field
  const controls=Object.assign(Object.create(Controls.prototype),{game,held:new Set<string>(),stick:{x:0,y:0}})
  const pilot=new ThroughFlight()
  const order:string[]=[],stalls:Record<string,number>={},pauses:string[]=[],loans=new Set<string>()
  const intervals=Array(plan.steps.length).fill(0)
  let ticks=0,mark=0,step='',min=100,speed=0,turn=0,longest=0,next=14,stop=Infinity
  let maxAdvanceError=0,maxControlStep=0
  game.start()
  for(;game.now<Math.min(stop,1850);ticks++){
    const sample=Math.floor(random()*plan.steps.length)
    let dt=plan.steps[sample]
    const m=game.mission
    const leg=m?.id??(game.journey.crossing?'fold':'home-'+game.stage)
    if(plan.spike&&game.now>=next){
      dt=plan.spike
      next=game.now+11+random()*26
      stalls[leg]=(stalls[leg]||0)+1
    }else intervals[sample]++
    const key=leg+(m?'-'+m.phase:'')
    if(key!==step){mark=game.now;step=key}
    else if(game.now-mark>170)throw Error('No progress at '+step+' '+game.now+' '+m?.task+' '+m?.hint)
    // Interrupt each new loan after the pilot has already handed time away.
    const owner=game.loan.owner
    if(owner&&!loans.has(owner)){
      loans.add(owner)
      const saved=()=>[game.now,game.world,game.loan.owner,game.loan.clock(owner),game.mode,
        game.hp,game.stopped,game.freezeCharge,game.journey.rewind,game.pos.toArray(),game.vel.toArray()]
      const before=saved()
      game.pause()
      game.advance(37.7)
      assert.deepEqual(saved(),before)
      game.resume()
      pauses.push(leg+'/'+owner)
    }
    pilot.tick(game,dt,controls)
    const before=game.now
    game.advance(dt)
    maxAdvanceError=Math.max(maxAdvanceError,Math.abs(game.now-before-dt))
    log.visit(game)
    if(log.cursor&&order.at(-1)!==log.cursor)order.push(log.cursor)
    if(game.mission?.id==='morning'&&game.mission.complete&&!Number.isFinite(stop))stop=game.now+4
    game.cues.length=0
    assert(game.active)
    maxControlStep=Math.max(maxControlStep,dt)
    min=Math.min(min,game.hp)
    speed=Math.max(speed,game.vel.length())
    turn=Math.max(turn,Math.abs(1-game.forward.length()))
    longest=Math.max(longest,game.journey.rewind)
    assert(Number.isFinite(game.pos.lengthSq()+game.vel.lengthSq()+game.world+game.distance+game.hp+
      game.pitch+game.yaw+game.roll+game.freezeCharge+game.journey.rewind+turn))
  }
  const checkpoint=new FlightLog(extended,memory)
  const result={profile:plan.label,seed:plan.seed,steps:plan.steps,intervals,stalls,maxControlStep,
    seconds:q(game.now),ticks,deaths:game.deaths,order,pauses,maxAdvanceError,maxAimLengthError:turn,
    minHp:q(min),peakSpeed:q(speed),history:q(longest),rescued:game.journey.rescued,
    paperBird:game.journey.paperBird,legacy:game.journey.legacy,mortal:game.mortal,checkpoints:checkpoint.unlocked.length}
  console.log(JSON.stringify(result))
  assert(game.mission?.complete&&game.mortal)
  assert(maxAdvanceError<1e-8&&turn<1e-6&&game.deaths===0)
  assert.deepEqual(order,log.route.map(x=>x.id))
  assert.equal(checkpoint.unlocked.length,20)
  assert.equal(game.journey.rescued,2048)
  assert(game.journey.paperBird&&Object.values(game.journey.legacy).every(Boolean))
  return result
}
const which=process.argv.slice(2)
const selected=plans.filter(p=>!which.length||which.includes(p.label))
assert(selected.length)
const report=selected.map(fly)
if(process.env.OUT)writeFileSync(process.env.OUT,JSON.stringify(report,null,2)+'\n')
