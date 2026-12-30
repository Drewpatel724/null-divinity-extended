import {ThroughFlight} from './whole-pilot'
import {Cosmos} from '../src/cosmos'
import {ShaderMaterial} from 'three'
import {Game} from '../src/game'
import {extended} from '../src/voyage/route'
import {Controls} from '../src/input'
import {FlightLog} from '../src/chapters'
import {strict as assert} from 'node:assert'
import {writeFileSync} from 'node:fs'

const fps=+(process.argv[2]||60),dt=1/fps
const memory=new Map<string,string>()
const storage={getItem:(k:string)=>memory.get(k)??null,setItem:(k:string,s:string)=>memory.set(k,s)}
const log=new FlightLog(extended,storage)
const game=new Game(extended)
game.field=new Cosmos(new ShaderMaterial()).field
const controls=Object.assign(Object.create(Controls.prototype),{game,held:new Set<string>(),stick:{x:0,y:0}})
const pilot=new ThroughFlight()
const q=(n:number)=>+n.toFixed(4)
const events:Record<string,number>={},chapters:unknown[]=[],legs:unknown[]=[]
let code='',stage='',marker=0,minHP=100,maxVel=0,maxSeconds=0,end=Infinity
game.start()
for(let i=0;i<Math.min(fps*1850,end);i++){
  pilot.tick(game,dt,controls)
  game.advance(dt)
  log.visit(game)
  const m=game.mission,id=m?.id??(game.journey.crossing?'fold':('home-'+game.stage))
  if(stage!==id){
    stage=id
    if(id!=='fold'&&id!=='home-9'&&log.cursor===id){
      console.log('→',q(i*dt),id,game.title,log.unlocked.length)
      chapters.push({id,title:game.title,t:q(i*dt),frame:i,families:game.journey.rescued,bird:game.journey.paperBird,legacy:{...game.journey.legacy}})
    }
  }
  const step=id+(m?'-'+m.phase:'')
  if(code!==step){
    code=step;marker=i
    if(m)console.log(' ',q(i*dt),code,m.task)
    legs.push({frame:i,t:q(i*dt),id:code,task:m?.task,position:game.pos.toArray().map(q)})
  }
  if(i-marker>147*fps)throw Error('Stalled at '+step+' '+game.pos.toArray().map(q)+' '+game.distance+' '+m?.hint+' '+game.age)
  if(m?.id==='morning'&&m.complete&&end===Infinity)end=i+4*fps
  minHP=Math.min(minHP,game.hp);maxVel=Math.max(maxVel,game.vel.length())
  maxSeconds=Math.max(maxSeconds,game.journey.rewind)
  for(const c of game.cues)events[c.kind]=(events[c.kind]??0)+1
  game.cues.length=0
  assert.ok(Number.isFinite(game.distance+game.vel.length()+game.pos.length()+game.world+game.hp+game.pitch+game.yaw))
}
const final={fps,seconds:q(game.now),deaths:game.deaths,rescued:game.journey.rescued,paperBird:game.journey.paperBird,legacy:game.journey.legacy,
  minimumHP:q(minHP),peakSpeed:q(maxVel),largestReverseWindow:q(maxSeconds),mortal:game.mortal,
  done:[...game.journey.done],checkpoints:log.unlocked.length}
console.log(JSON.stringify(final))
assert.equal(game.stage,9);assert.equal(game.mission?.id,'morning');assert.equal(game.mortal,true)
assert.equal(game.journey.done.size,Object.keys(extended).length)
assert.equal(game.journey.rescued,2048)
assert.equal(game.journey.paperBird,true)
assert.equal(chapters.length,20)
assert.deepEqual(chapters.map((c:any)=>c.id),log.route.map(c=>c.id))
const restored=new FlightLog(extended,storage)
assert.equal(restored.unlocked.length,20)
const visited=[]
for(const checkpoint of restored.unlocked){
  const g=new Game(extended)
  assert.equal(restored.restore(g,checkpoint.id),true)
  if(checkpoint.stage===0)g.start()
  else assert.equal(g.stage,checkpoint.stage)
  assert.equal(g.mission?.id,checkpoint.away)
  const m=g.mission
  g.advance(dt);assert.ok(Number.isFinite(g.distance+g.world))
  assert.equal(g.mission,m)
  visited.push({id:checkpoint.id,bird:g.journey.paperBird,families:g.journey.rescued,legacy:{...g.journey.legacy}})
}
console.log('Restored all',visited.length,'chapter entrances from reloaded storage.')
if(process.env.OUT)writeFileSync(process.env.OUT,JSON.stringify({final,chapters,legs,visited,events},null,2)+'\n')
