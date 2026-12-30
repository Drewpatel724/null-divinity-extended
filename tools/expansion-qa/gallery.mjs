// Turn validated run.ts and replay.mjs results into a portable file:// review.
import assert from 'node:assert/strict'
import {copyFile,mkdir,readFile,stat,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'

const input=process.env.FLIGHT_DIR??'artifacts/expansion-qa'
const out=process.env.OUT??join(input,'gallery')
const folders=process.argv.slice(2)
if(!folders.length)folders.push(join(input,'browser'))
const load=async path=>JSON.parse(await readFile(path,'utf8'))
const notes={
  complete:['Give','Keyboard','All 2,048 families, the paper bird, Pelagos reply and Umbra repeater. The five later choices reached Morning.'],
  alternate:['Keep','Keyboard','Aster was lost. The suit kept time after two deaths and the final choice.'],
  pointer:['Rescue','Mouse + keys','Mouse fire and grip, keyboard flight and all five positive legacy flags.'],
  continue:['Restore','Gamepad','Revisited all 19 newly earned chapter entrances. The suit kept time after two deaths.'],
  assist:['Rewind','Touch','After the impact, rewinding saved Aster. The suit became mortal at Morning.'],
  penumbra:['Two pulses','Keyboard','Sounding, sextant and a paired signal. The Last Orbit recorded three seconds of flight.'],
  retry:['One pulse','Touch','Missed the split, rewound the seed and delivered a single pulse. Finished The Last Orbit.']
}
const staging=[]
const copy=(source,file)=>{
  assert.notEqual(resolve(source),resolve(out,file))
  staging.push([source,join(out,file)])
}
const flights=[]
for(const [index,folder] of folders.entries()){
  const path=join(folder,'replay.json'),record=await load(path)
  assert(record.passed&&record.flights.length,'Incomplete replay in '+folder)
  const replay='log/replay-'+(index+1)+'.json'
  copy(path,replay)
  for(const run of record.flights){
    const {name,shots}=run
    assert(Object.hasOwn(notes,name)&&!flights.some(r=>r.name===name))
    assert(run.passed&&!run.errors.length&&shots.length)
    const source=join(input,name+'.json'),tape=await load(source)
    assert.equal(tape.name,name)
    assert.equal(tape.frames,run.frames)
    assert.equal(tape.edges.length,run.edges)
    assert.deepEqual(tape.chapters.map(c=>[c.frame,c.id]),run.chapters)
    assert.deepEqual(tape.phases.map(p=>[p.frame,p.id,p.phase]),run.phases)
    assert.equal(tape.config.hz,run.hz)
    const recording='log/'+name+'.json'
    copy(source,recording)
    for(const shot of shots){
      assert(/^[a-z0-9-]+\.jpg$/.test(shot.file))
      const file=join(folder,shot.file)
      assert((await stat(file)).size>0)
      copy(file,'frames/'+shot.file)
    }
    const [title,control,description]=notes[name]
    flights.push({name,title,control,description,recording,replay,engine:record.engine,
      device:run.device,renderer:run.initial.device,viewport:run.viewport,
      hz:run.hz,ticks:run.frames,edges:run.edges,draws:run.drawn,
      chapters:tape.chapters.length,phases:tape.phases.length,transitions:tape.transitions.length,
      discoveries:tape.discoveries.length,restored:tape.restored.length,deaths:tape.respawns.length,
      writes:tape.writes,ending:tape.ending,bonus:tape.bonus,exposures:run.atlas,
      continued:!!run.continued,returned:!!run.roundTrip,samples:shots.length,shots})
  }
}
const order=Object.keys(notes)
flights.sort((a,b)=>order.indexOf(a.name)-order.indexOf(b.name))
const sum=k=>flights.reduce((n,r)=>n+r[k],0)
const totals={campaigns:flights.filter(f=>f.ending).length,previews:flights.filter(f=>f.bonus).length,
  ticks:sum('ticks'),edges:sum('edges'),draws:sum('draws'),samples:sum('samples'),
  restores:sum('restored'),deaths:sum('deaths')}
const summary={totals,flights:flights.map(({shots,...flight})=>flight)}
const payload=JSON.stringify({totals,flights}).replaceAll('<','\\u003c')
const page=await readFile(new URL('./gallery.html',import.meta.url),'utf8')
await mkdir(join(out,'frames'),{recursive:true})
await mkdir(join(out,'log'),{recursive:true})
for(const [from,to] of staging)await copyFile(from,to)
await writeFile(join(out,'summary.json'),JSON.stringify(summary,null,2)+'\n')
await writeFile(join(out,'index.html'),page.replace('<!-- FLIGHT_DATA -->',()=>payload))
console.log(JSON.stringify(totals))
