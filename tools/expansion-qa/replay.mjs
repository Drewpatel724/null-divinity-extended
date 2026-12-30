// Play back the input edges from run.ts. A test build supplies the clock
// and observations. No game fields or browser saves are assigned here.
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {launch,openGame} from '../browser.mjs'
import {deviceFor} from './devices.mjs'

const input=process.env.FLIGHT_DIR??'artifacts/expansion-qa'
const out=process.env.OUT??join(input,'browser')
const width=Number(process.env.WIDTH??448),height=Math.round(width*9/16)
const url=new URL(process.env.TEST_URL??'http://127.0.0.1:4173/')
url.searchParams.set('fixed','')
url.searchParams.set('qa','1')
const targets=process.argv.slice(2)
if(!targets.length)targets.push('complete','penumbra','alternate')
for(const name of targets)assert(['complete','penumbra','alternate','continue','assist','pointer','retry'].includes(name))
await mkdir(out,{recursive:true})
const browser=await launch()
const report={passed:false,engine:browser.version(),width,height,
  method:'Simulated inputs. Fixed test clock. All ticks dispatched. Selected WebGL frames rendered. Audio synthesis disabled.',
  flights:[]}
const save=()=>writeFile(join(out,'replay.json'),JSON.stringify(report,null,2)+'\n')

// One readback per mission phase or home stage, plus the hidden events,
// both respawns, the final choice and the optional puzzle. The film atlas
// receives all its intended exposure slots, even on software rendering.
function shots(tape){
  const plan=new Map()
  const add=(at,label)=>plan.set(at,label)
  const barriers=[...tape.chapters,...tape.phases,...tape.transitions].map(m=>m.frame)
  barriers.push(tape.terminal)
  for(const mark of [...tape.chapters.filter(c=>c.id.startsWith('home-')),...tape.phases]){
    const end=Math.min(...barriers.filter(f=>f>mark.frame))
    const target=Math.floor((mark.frame+end-1)/2)
    // The Interval has a playable approach and a timed passage. Both
    // share a chapter even though the internal stage changes in between.
    if(mark.id==='home-8'){
      add(mark.frame+2*tape.config.hz,'home-8')
      add(target,'interval')
    }else add(target,mark.id+(mark.phase==null?'':'-'+mark.phase))
  }
  for(const d of tape.discoveries)add(d.frame,d.id+'-watch-'+d.value)
  for(const d of tape.respawns)add(d.frame+7,d.id+'-respawn')
  if(tape.bonus){
    const steps=tape.bonus.orbits
    for(const m of steps.slice(1))add(m.frame+2,'orbit-'+m.step)
    const first=steps[1].frame
    for(let slot=0;slot<=75;slot++){
      const frame=first+Math.max(0,Math.ceil(slot*tape.config.hz/25)-1)
      if(!plan.has(frame))add(frame,slot%15===0?'exposure-'+slot:'')
    }
    if(tape.bonus.received)
      for(const [frame,label] of [[2,'sounding'],[6,'sextant'],[23,'twins']])add(frame*tape.config.hz,label)
  }else if(tape.ending.probe)add(tape.terminal+Math.floor(tape.config.hz/4),'stasis-probe')
  add(tape.frames-1,'finish')
  return [...plan].sort((a,b)=>a[0]-b[0])
}

function prepare(){
  const {game:g,view,renderer}=window.lab
  view.setQuality('performance')
  const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info')
  return {device:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER),
    api:gl.getParameter(gl.VERSION),size:[view.width,view.height],quality:view.quality,
    active:g.active,unlocked:window.lab.controls.log.unlocked.map(c=>c.id)}
}
function ledger(){
  return Object.fromEntries(Object.entries(localStorage).filter(([k])=>k.startsWith('null-divinity.chapters.')))
}
function advance({from,to,hz,draw,label,bonus,lastPhase,lastStep,pad}){
  const {game:g,tick,render,dispatch,renderer,view,controls}=window.lab
  const stats={phase:[],entries:[],deaths:[],discoveries:[],transitions:[],steps:[]}
  for(let i=from;i<to;i++){
    if(!g.active||g.journey.preview!==bonus)throw Error('Lost the active flight at '+i)
    const cursor=controls.log.cursor
    if(pad)controls.poll(1/hz)
    tick(1/hz,false)
    const m=g.mission
    for(const cue of g.cues){
      if(cue.kind==='respawn')stats.deaths.push(i)
      if(cue.kind==='arrive'||cue.kind==='fold')stats.transitions.push([i,cue.kind,cue.value])
      if(cue.kind==='watch'&&cue.value>=10&&['pelagos','shoal','umbra'].includes(m?.id))
        stats.discoveries.push([i,m.id,cue.value])
    }
    if(draw&&i===to-1)render()
    else dispatch()
    // A keypress can finish an objective before the next clock tick.
    if(m&&(m.id!==lastPhase?.[1]||m.phase!==lastPhase?.[2])){
      lastPhase=[i,m.id,m.phase]
      stats.phase.push(lastPhase)
    }
    if(bonus&&m?.last.step!==lastStep){
      lastStep=m.last.step
      stats.steps.push([i,lastStep])
    }
    if(!bonus&&(i===0||cursor!==controls.log.cursor))stats.entries.push([i,controls.log.cursor])
  }
  const m=g.mission,id=m?.id??controls.log.cursor
  stats.current=[to-1,id,m?.phase]
  if(!draw)return stats
  const gl=renderer.getContext(),canvas=renderer.domElement
  const info=renderer.info,error=gl.getError()
  if(gl.isContextLost()||error||!info.render.triangles)throw Error('WebGL failed at '+to+' ('+error+')')
  stats.atlas=view.excursion?.speculum?.memory.count??0
  if(!label)return stats
  const small=document.createElement('canvas')
  small.width=48;small.height=27
  const ctx=small.getContext('2d')
  ctx.drawImage(canvas,0,0,48,27)
  const pixels=ctx.getImageData(0,0,48,27).data
  let lo=255,hi=0
  for(let i=0;i<pixels.length;i+=4){
    const v=(54*pixels[i]+183*pixels[i+1]+19*pixels[i+2])/256
    lo=Math.min(lo,v);hi=Math.max(hi,v)
  }
  stats.photo={frame:to-1,id,stage:g.stage,phase:m?.phase,task:m?.task,label,mode:g.mode,age:g.age,
    title:g.title,hp:g.hp,range:Math.round(hi-lo),calls:info.render.calls,triangles:info.render.triangles,
    textures:info.memory.textures,geometries:info.memory.geometries,programs:info.programs?.length,
    jpg:canvas.toDataURL('image/jpeg',.87).split(',')[1]}
  return stats
}
function observe(){
  const {game:g,controls}=window.lab,m=g.mission,j=g.journey
  return {title:g.title,mission:m?.id,done:[...j.done],finished:m?.complete,choice:m?.choice,mortal:g.mortal,
    saved:controls.log.resume?.id,preview:j.preview,legacy:{...j.legacy},families:j.rescued,
    bird:j.paperBird,clock:g.mode,elapsed:g.elapsed,deaths:g.deaths,paired:m?.paired,lastOrbit:m?.last?.done,
    active:g.active,position:g.pos.toArray(),velocity:g.vel.toArray(),phase:m?.phase}
}
async function pauseAndReturn(p,storage){
  // Move off the checkpoint. A restart must be distinguishable from an
  // exact return, even if Morning was already the latest unlocked chapter.
  await p.keyboard.down('KeyG')
  await p.evaluate(()=>{for(let i=0;i<90;i++){window.lab.tick(1/60,false);window.lab.dispatch()}})
  await p.keyboard.up('KeyG')
  const before=await p.evaluate(observe)
  assert(before.active&&!before.preview&&before.mission==='morning')
  await p.keyboard.press('p')
  await p.locator('#previewList').selectOption('penumbra')
  await p.locator('#previewGo').click()
  await p.keyboard.down('KeyG')
  await p.evaluate(()=>{for(let i=0;i<90;i++){window.lab.tick(1/60,false);window.lab.dispatch()};window.lab.render()})
  await p.keyboard.up('KeyG')
  const during=await p.evaluate(observe)
  assert(during.active&&during.preview&&during.mission==='penumbra')
  assert.deepEqual(await p.evaluate(ledger),storage)
  await p.keyboard.press('p')
  assert.equal(await p.locator('#restart').textContent(),'Return to flight')
  await p.locator('#restart').click()
  await p.evaluate(()=>window.lab.render())
  const after=await p.evaluate(observe)
  assert.deepEqual(after,before,'The preview did not return to the paused state')
  assert.deepEqual(await p.evaluate(ledger),storage)
  return {before,during,after}
}
async function run(name){
  const tape=JSON.parse(await readFile(join(input,name+'.json'),'utf8'))
  assert.equal(tape.name,name)
  const phone=tape.config.device==='touch',pad=tape.config.device==='pad'
  const hz=tape.config.hz,bonus=!!tape.bonus
  const data={name,frames:0,hz,shots:[],drawn:0,atlas:0,edges:0,errors:[],warnings:[]}
  report.flights.push(data)
  const viewport=phone&&width<640?{width:640,height:360}:{width,height}
  data.viewport=viewport
  const {p,errors}=await openGame(browser,{viewport,hasTouch:phone,isMobile:phone,reducedMotion:'no-preference'},url.href,()=>{
    Object.defineProperty(window,'AudioContext',{value:undefined,configurable:true})
  })
  data.errors=errors
  p.on('console',m=>{if(m.type()==='warning'&&data.warnings.length<10)data.warnings.push(m.text().slice(0,350))})
  const plan=shots(tape)
  let press=0,sample=0,resume=0
  const chapters=[],phases=[],deaths=[],discoveries=[],transitions=[],steps=[]
  Object.assign(data,{chapters,phases,deaths,discoveries,transitions,steps})
  try{
    data.initial=await p.evaluate(prepare)
    assert(!data.initial.active)
    assert.deepEqual(await p.evaluate(ledger),{})
    console.log(name,data.initial.device,data.initial.size)
    const device=await deviceFor(p,tape)
    data.device=device.info
    while(data.frames<tape.frames){
      const from=data.frames
      if(tape.restored[resume]?.frame===from)await device.restore(tape.restored[resume++].id)
      const start=press
      while(tape.edges[press]?.[0]===from)press++
      if(press>start)await device.send(tape.edges.slice(start,press))
      data.edges=press
      const [at,label]=plan[sample]??[Infinity,'']
      const to=Math.min(tape.frames,from+480,at+1,tape.edges[press]?.[0]??Infinity,tape.restored[resume]?.frame??Infinity)
      assert(to>from,'Out-of-order input or sample')
      const draw=to===at+1
      const result=await p.evaluate(advance,{from,to,hz,draw,label,bonus,pad,
        lastPhase:phases.at(-1),lastStep:steps.at(-1)?.[1]})
      if(draw){data.drawn++;sample++;data.atlas=Math.max(data.atlas,result.atlas)}
      data.frames=to
      for(const entry of result.entries){
        console.log(name,entry.join(' '))
        chapters.push(entry)
      }
      phases.push(...result.phase)
      deaths.push(...result.deaths)
      discoveries.push(...result.discoveries)
      transitions.push(...result.transitions)
      steps.push(...result.steps)
      if(result.photo){
        const {jpg,...photo}=result.photo
        const file=name+'-'+String(photo.frame).padStart(5,'0')+'-'+label+'.jpg'
        await writeFile(join(out,file),Buffer.from(jpg,'base64'))
        data.shots.push({...photo,file})
        if(data.shots.length%10===0)await save()
      }
      assert.deepEqual(errors,[])
    }
    await device.finish?.()
    data.final=await p.evaluate(observe)
    const state=data.final
    assert.equal(press,tape.edges.length)
    assert.equal(resume,tape.restored.length)
    assert.equal(data.drawn,plan.length)
    assert.deepEqual(chapters,tape.chapters.map(c=>[c.frame,c.id]))
    assert.deepEqual(phases,tape.phases.map(m=>[m.frame,m.id,m.phase]))
    assert.deepEqual(deaths,tape.respawns.map(r=>r.frame))
    assert.deepEqual(discoveries,tape.discoveries.map(d=>[d.frame,d.id,d.value]))
    assert.deepEqual(transitions,tape.transitions.map(t=>[t.frame,t.kind,t.to]))
    assert.deepEqual(steps,tape.bonus?.orbits.map(o=>[o.frame,o.step])??[])
    assert(state.finished)
    assert.equal(state.deaths,tape.respawns.filter(d=>d.frame>=(tape.restored.at(-1)?.frame??0)).length)
    for(const id of bonus?['penumbra']:tape.chapters.map(c=>c.id))
      assert(data.shots.some(s=>s.id===id&&s.range>2),'No non-flat WebGL image for '+id)
    const storage=await p.evaluate(ledger)
    if(bonus){
      assert.equal(data.atlas,76,'Incomplete three-second exposure')
      assert.equal(state.paired,tape.bonus.paired)
      assert(state.lastOrbit&&state.preview)
      assert.deepEqual(storage,{})
    }else{
      const {choice,mortal,legacy,families,bird,clockHeld}=tape.ending
      assert.equal(state.choice,choice)
      assert.equal(state.mortal,mortal)
      assert.deepEqual(state.legacy,legacy)
      assert.equal(state.families,families)
      assert.equal(state.bird,bird)
      if(tape.ending.probe)assert.equal(data.shots.find(s=>s.label==='stasis-probe').mode===1,clockHeld)
      assert.equal(Object.keys(storage).length,1)
      const persisted=JSON.parse(Object.values(storage)[0])
      assert.deepEqual(persisted.entries.map(e=>e.at),tape.chapters.map(c=>c.id))
      assert.equal(persisted.last,'morning')
      await p.reload({waitUntil:'domcontentloaded'})
      await p.waitForFunction(()=>!!window.lab,null,{timeout:120000})
      await p.locator('#continue').click()
      await p.evaluate(()=>window.lab.tick(1/60))
      data.continued=await p.evaluate(observe)
      assert.equal(data.continued.mission,'morning')
      assert.equal(data.continued.choice,null)
      assert(!data.continued.finished&&!data.continued.mortal&&!data.continued.preview)
      assert.deepEqual(await p.evaluate(ledger),storage)
      if(name==='complete')data.roundTrip=await pauseAndReturn(p,storage)
    }
    assert.deepEqual(errors,[])
    data.passed=true
    console.log('PASS',name,data.frames+' ticks',data.drawn+' draws',data.shots.length+' readbacks')
  }finally{
    await p.context().close()
    await save()
  }
}
try{
  for(const name of targets)await run(name)
  report.passed=true
}catch(error){
  report.failure=error.message
  throw error
}finally{
  await browser.close()
  await save()
}
