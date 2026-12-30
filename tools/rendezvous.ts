// Aster has two different starting conditions. The isolated preview is
// already facing a window. Chapter 15 leaves both bodies in free flight.
// Exercise that second case through controls from the Chapter 15 entrance.
import {strict as assert} from 'node:assert'
import {writeFileSync} from 'node:fs'
import {Game} from '../src/game'
import {type Second,createMission} from '../src/voyage/second/sim'
import {HarbourPilot} from './second-pilot'
import {V} from '../src/math'
import {actions} from '../src/flight'
import {launchPath} from '../src/launch-route'

const durations=[.28,.77,1.9,.38,.21,1.62,1.25,2.15]
function fly(fps:number,index:number,through:boolean){
  const dt=1/fps,g=new Game({second:createMission})
  g.recall(8)
  g.journey.rescued=2048
  g.journey.paperBird=true
  g.input.focus=true
  const heading=index%16*Math.PI/8,profile=index>>4
  // Sixteen directions at eight combinations of speed, height and range.
  for(let i=0;i<44*fps&&!g.mission;i++){
    if(g.stage===9){
      Object.assign(g.input,actions())
      const t=g.now-g.ended
      if(t>13.6&&t<13.6+durations[profile]){
        g.input.lift=[0,0,0,1,-1,.31,-.31,-.31][profile]
        g.input.forward=Math.cos(heading)
        g.input.strafe=Math.sin(heading)
      }
    }
    g.advance(dt)
    g.cues.length=0
  }
  assert.equal(g.mission?.id,'second')
  const m=g.mission as Second
  const from=g.pos.toArray()
  let aim=2,incidence=2,near=Infinity,far=0,seen=0,first=-1
  for(let i=0;i<20*fps&&m.phase<2;i++){
    g.input.focus=true
    g.input.boost=profile>4
    if(m.hideBearing&&m.phase===0&&g.stopped<=0)g.press('KeyF')
    if(m.phase===1&&m.waveAge>=1.7&&!m.answered)g.press('KeyE')
    if(m.phase===1&&index%2===1)g.input.focus=false
    g.advance(dt)
    g.cues.length=0
    if(m.phase===1&&first<0)first=i/fps
    if(m.phase!==1||m.waveAge<1.25||m.waveAge>2.8)continue
    // The cabin is opaque on the far side. Measure the angle from the
    // actual child's helmet toward the eye, as well as the gaze direction.
    const helmet=V(.105,.209,.249).applyQuaternion(m.launch.quaternion).add(m.launch.position)
    const gaze=helmet.sub(g.pos).normalize()
    const normal=V(0,0,1).applyQuaternion(m.launch.quaternion)
    incidence=Math.min(incidence,-gaze.dot(normal))
    aim=Math.min(aim,gaze.dot(g.forward))
    near=Math.min(near,g.distance)
    far=Math.max(far,g.distance)
    seen++
    assert.ok(launchPath(g).current.position.equals(m.launch.position))
  }
  const where=fps+' Hz / '+index+' / '+from
  assert.equal(m.phase,2,where)
  assert.ok(seen>1.4*fps&&first>=0&&first<15,where)
  assert.ok(incidence>.86&&aim>.92,where)
  assert.ok(near>1.16&&far<5,where)
  assert.ok(m.answered,where)
  if(through){
    const pilot=new HarbourPilot()
    for(let frame=0;frame<70*fps&&g.mission===m&&!m.complete;frame++){
      pilot.tick(g,dt)
      g.advance(dt)
      g.cues.length=0
    }
    assert.ok(m.complete&&g.journey.legacy.aster&&g.journey.legacy.waved,where)
  }
  return {index,fps,from,aim,incidence,near,far,seen,first,reply:m.answered,rescued:through?g.journey.legacy.aster:undefined}
}
const logs=[]
for(const rate of [30,45,60,90,120]){
  const trials=Array.from({length:128},(_,i)=>fly(rate,i,rate===60))
  const round=(v:number)=>Math.round(v*10000)/10000
  const summary={rate,approaches:trials.length,replies:trials.filter(t=>t.reply).length,
    rescues:rate===60?trials.filter(t=>t.rescued).length:null,latestWaveStart:round(Math.max(...trials.map(t=>t.first))),
    lowestAim:round(Math.min(...trials.map(t=>t.aim))),lowestIncidence:round(Math.min(...trials.map(t=>t.incidence))),
    nearest:round(Math.min(...trials.map(t=>t.near))),farthest:round(Math.max(...trials.map(t=>t.far)))}
  logs.push({summary,trials})
  console.log(JSON.stringify(summary))
}
if(process.env.OUT)writeFileSync(process.env.OUT,JSON.stringify(logs,null,2)+'\n')
