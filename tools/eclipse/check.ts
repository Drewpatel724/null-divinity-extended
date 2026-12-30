// Rehearse each uninterrupted take, recording the exact cues, suit
// telemetry and post-step transforms. Never write a camera transform.
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {Game} from '../../src/game'
import {BRANCH,nextCell} from '../../src/voyage/archive/fold'
import type {Penumbra} from '../../src/voyage/penumbra/sim'
import type {Archive} from '../../src/voyage/archive/sim'
import {edition} from '../../src/voyage/route'
import {ShaderMaterial} from 'three'
import {Cosmos} from '../../src/cosmos'
import {Controls} from '../../src/input'
import type {Cue} from '../../src/flight'
import {pickup,type Reading} from '../../src/voyage/penumbra/acoustic'
import {Shutter} from './shutter'
import {mark,operate,type Cut} from './takes'

type Effect=Pick<Cue,'kind'|'pan'|'room'|'value'|'distance'|'rear'|'doppler'|'banked'>
type State=ReturnType<typeof mark>
type Sample={glass?:number[],state:State,events:(Effect&{part:number})[],ambient:Effect[],reading:Reading,
  sample:(string|number|null)[],branch:boolean,direction:Game['forward']}
const columns=['world','mode','timeline','loan','speed','dial','dialSeconds','heldMask','mortal']
const holds=['focus','boost','coast','grab','fire','absorb','inspect','rewind','fast'] as const
const dir=process.env.OUT||'artifacts/eclipse'
const tables=await readFile('assets/returning.mesh')
assert.equal(tables.byteLength,512*260*2)
const returns=new Uint16Array(tables.buffer,tables.byteOffset,512*260)
const field=new Cosmos(new ShaderMaterial()).field
const flow=['medium','pressure']
function operator(id:string,last:number){
  const g=new Game(edition)
  g.field=field
  const controls=Object.assign(Object.create(Controls.prototype),{game:g,held:new Set<string>(),stick:{x:0,y:0}})
  const pilot=operate(g,id,controls),samples:Sample[]=[],drift=new Map<string,Effect>()
  const shutter=new Shutter(g,pilot)
  for(let frame=0;frame<last;frame++){
    const ambient=[...drift.values()],events:Sample['events']=[]
    const archive=g.mission?.id==='archive'?g.mission as Archive:null
    const address=archive?.address??0
    if(id==='campaign')pilot.tick(g,1/60)
    else shutter.operate()
    for(let part=0;part<2;part++){
      if(part===1&&id!=='campaign')shutter.roll()
      g.advance(1/120)
      for(const cue of g.cues){
        const {kind,pan,room,value,distance,rear,doppler,banked}=cue
        assert.notEqual(kind,'respawn',id+' frame '+frame)
        if(kind==='awaken')continue
        const event={kind,pan,room,value,distance,rear,doppler,banked}
        if(flow.includes(kind))drift.set(kind,event)
        events.push({...event,part})
      }
      g.cues.length=0
    }
    const dial=g.loan.owner||(id==='new-second'?'aster':'')
    const mask=holds.reduce((bits,k,i)=>g.input[k]?bits|(1<<i):bits,0)
    const sample=[+g.world.toFixed(4),g.mode,g.age,g.loan.owner,
      +g.vel.length().toFixed(2),dial,dial?+g.loan.clock(dial).toFixed(4):null,mask,+g.mortal]
    const state=mark(g)
    assert.ok(state.aim.concat(state.xyz).every(Number.isFinite))
    const branch=!!archive&&archive.address===nextCell(address)
    const orbit=(g.mission as Penumbra|null)?.last
    const glass=orbit?.active?[orbit.step,...[orbit.exposureTime,...orbit.samples].map(t=>+t.toFixed(4))]:undefined
    samples.push({glass,state,branch,direction:g.forward.clone(),events,ambient,reading:pickup(g,returns),sample})
  }
  return samples
}
const data:Record<string,Cut[]>={}
const names=process.argv.slice(2)
for(const name of names.length?names:['cuts','reveal','alcyone']){
  data[name]=JSON.parse(await readFile('tools/eclipse/'+name+'.json','utf8'))
}
const reels=Object.values(data).flat()
const raw=new Map<string,Sample[]>()
for(const id of new Set(reels.map(c=>c.id))){
  const end=Math.max(...reels.filter(c=>c.id===id).map(c=>c.end))
  raw.set(id,operator(id,end))
}
for(const [title,edit] of Object.entries(data)){
  const samples:Sample['sample'][]=[],radio:{time:number,reading:Reading}[]=[]
  const glass:number[][]=[]
  const shots=[],events:(Effect&{time:number})[]=[]
  let offset=0
  const out=dir+'/'+title
  await mkdir(out,{recursive:true})
  console.log('Edit',title)
  for(const c of edit){
    const {start,end,id,still}=c,track=raw.get(id)!
    assert.equal(c.shot,shots.length+1)
    assert.ok(start>=0&&still>=start&&end>still)
    assert.equal(offset,c.offset)
    const keys=[start,still,end-1].map(k=>track[k].state)
    let rate=0,max=0,maxAt=start
    const counts:Record<string,number>={},at:[number,string][]=[]
    // Reset carried sound controls at a picture cut, then pick up from
    // their actual last value in the incoming flight.
    for(const kind of flow){
      const e=track[start].ambient.find(f=>f.kind===kind)
      if(e)events.push({...e,time:offset/60})
      else if(offset)events.push({kind:kind as Cue['kind'],value:0,room:0,time:offset/60})
    }
    for(let f=start;f<end;f++){
      const {events:here,reading,sample}=track[f]
      for(const {part,...event} of here){
        const {kind}=event
        events.push({...event,time:(offset+part*.5)/60})
        counts[kind]=(counts[kind]||0)+1
        if(!flow.includes(kind)&&!['watch','fire','hit'].includes(kind))at.push([f,kind])
      }
      if(f===start||reading||track[f-1].reading)radio.push({time:offset/60,reading})
      if(f>start){
        // Fold the old look into the new local coordinates exactly as
        // the live off-axis portal camera does. Keep physical turns.
        const before=track[f-1].direction
        const ref=track[f].branch?before.clone().applyQuaternion(BRANCH.inverse):before
        const delta=track[f].direction.angleTo(ref)*180/Math.PI
        if(delta>max){max=delta;maxAt=f}
        rate+=delta
      }
      const pair=track[f].glass
      if(pair)glass.push([offset,...pair])
      samples.push(sample)
      offset++
    }
    if(title==='extended'||title==='reveal'||title==='cuts'||title==='alcyone')
      assert.ok(max<=1.025,'Abrupt turn in '+id+' at '+maxAt+' ('+max+' degrees)')
    const turnDps=+(rate*60/(end-start)).toFixed(2)
    const take={...c,keys,counts,at,turnDps,max:+max.toFixed(3),maxAt}
    console.log(c.shot,c.id,start,end,turnDps,take.max,maxAt,at.map(a=>a.join(':')).join(' ').slice(0,96))
    shots.push(take)
  }
  const frames=samples.length
  assert.equal(offset,frames)
  if(title==='extended')assert.equal(frames,5160)
  if(title==='reveal')assert.equal(frames,5400)
  if(title==='cuts'){
    assert.equal(frames,11520)
    assert.equal(new Set(shots.map(c=>c.keys[0].chapter)).size,21)
  }
  radio.push({time:frames/60,reading:null})
  console.log('TOTAL',frames,frames/60,'seconds',events.length,'events')
  await writeFile(out+'/telemetry.json',JSON.stringify({hz:60,columns,holds,samples})+'\n')
  await writeFile(out+'/flight.json',JSON.stringify({duration:frames/60,frames,shots,events,radio,glass})+'\n')
}
