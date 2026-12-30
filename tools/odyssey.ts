import {CampaignPilot} from './route-pilot'
import {Director} from './director'
import {Cosmos} from '../src/cosmos'
import {ShaderMaterial} from 'three'
import {Game} from '../src/game'
import {itinerary} from '../src/voyage/route'
import {Controls} from '../src/input'
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'

const pilot=process.env.VISIT?new Director():new CampaignPilot()
const g=new Game(itinerary)
g.field=new Cosmos(new ShaderMaterial()).field
const c=Object.assign(Object.create(Controls.prototype),{game:g,held:new Set<string>(),stick:{x:0,y:0}})
const fps=Number(process.argv[2]||60),idle=1.2
const n=(v:number)=>+v.toFixed(3)
let code='',low=100,end=Infinity
const events=[],stageTimes=[],legs=[]
let stage=-1,marker=0
for(let frame=0;frame<Math.min(fps*1650,end);frame++){
  if(frame===Math.round(idle*fps))g.start()
  if(g.active)pilot.tick(g,1/fps,c)
  g.advance(1/fps)
  const key=g.mission?g.mission.id+'-'+g.mission.phase:g.journey.crossing?'fold-'+g.stage:'stage-'+g.stage
  if(stage!==g.stage){
    stage=g.stage
    stageTimes.push([stage,frame,n(frame/fps)])
    if(stage===9)end=frame+Math.ceil(+(process.env.TAIL||38)*fps)
  }
  if(code!==key){
    console.log(n(frame/fps),key,g.title,Math.round(g.distance),g.mission?.task||'')
    code=key
    legs.push([key,frame,n(frame/fps)])
    marker=frame
  }
  if(frame-marker>fps*133)throw Error('Stalled at '+key+' '+g.pos.toArray().map(n)+' '+g.distance+' '+g.mission?.hint+' '+g.age)
  if(stage===9&&process.env.PLACES&&frame%fps===0)console.log('at',n(frame/fps),g.pos.toArray().map(n),n(g.vel.length()),n(g.yaw),n(g.pitch))
  low=Math.min(low,g.hp)
  for(const cue of g.cues){
    const {pan=0,rear,distance,doppler}=cue
    events.push({time:+cue.time!.toFixed(6),kind:cue.kind,pan:+pan.toFixed(4),rear,distance,doppler,value:cue.value})
    if(process.env.VISIT&&cue.kind==='watch'&&cue.value!>=5)console.log('  Clock',n(g.now),cue.value)
    if(cue.kind==='voice')console.log('  Voice',n(frame/fps),cue.value,g.voiceLine)
  }
  g.cues.length=0
  assert.ok(Number.isFinite(g.distance+g.vel.length()+g.world+g.hp))
}
console.log({time:n(g.now),low,rescued:g.journey.rescued,paperBird:g.journey.paperBird,deaths:g.deaths,told:g.told,events:events.length,chapters:[...g.journey.done]})
assert.equal(g.stage,9)
if(process.env.VISIT){
  assert.equal(g.journey.rescued,2048)
  assert.ok(g.journey.paperBird)
  for(const hit of [10,11,12])assert.equal(events.filter(e=>e.kind==='watch'&&e.value===hit).length,1)
}
assert.equal(g.journey.done.size,Object.keys(itinerary).length)
if(process.env.OUT)writeFileSync(process.env.OUT,JSON.stringify({events,stageTimes,legs,bird:g.journey.paperBird,rescued:g.journey.rescued,duration:end/fps,fps,idle,width:1920,height:1080}))

