// Inspect Chapter 20 on matched simulated frames. Load the v2 entries made
// by tools/endings.ts via Continue. Never alter the active mission or camera.
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {launch} from './browser.mjs'

const out=process.env.OUT||'artifacts/returns'
const raw=join(out,'images')
await mkdir(raw,{recursive:true})
const url=new URL('?fixed',process.env.TEST_URL||'http://127.0.0.1:4173/')
const js=(await build({stdin:{contents:"import {MorningPilot} from './tools/morning-pilot';window.returnFlight=MorningPilot",resolveDir:process.cwd()},
  bundle:true,write:false,platform:'browser',format:'iife',plugins:[{name:'pilot-math',setup(api){
    api.onResolve({filter:/^three$/},()=>({path:resolve('tools/full-flight-math.ts')}))
  }}]})).outputFiles[0].text
const b=await launch()
const width=960,height=540
const report={passed:false,browser:b.version(),width,height,mode:'cinematic',warnings:[],errors:[],views:{}}
const p=await b.newPage({viewport:{width,height}})
p.setDefaultTimeout(110000)
p.on('pageerror',e=>report.errors.push(e.message.slice(0,240)))
p.on('console',m=>{
  if(m.type()==='warning')report.warnings.push(m.text().slice(0,300))
  if(m.type()==='error')report.errors.push(m.text().slice(0,300))
})
const scenarios=['home','repeat','aster','bird','reply','population','brood','nursery','echo','keep']
const probes=[6.5,8,9.5,11,13,15,16,17,18,18.5,19.5,21,22.5,24,25,28,30,32,34,36,37.5,
  39,40.5,43,45,47,49,50.5,52,54,57,60,63.5]
// The time points are identical across the pair, even if a branch changes the
// target. Capture all chapters from a fresh page, including a repeated control.
function frameAt(second){
  const {game:g,renderer}=lab
  const m=g.mission,pilot=window.pilot
  if(m?.id!=='morning'||!g.active||g.journey.preview)throw Error('Expected active morning campaign')
  const goal=Math.round(second*60)
  while(window.step<goal){
    pilot.tick(g,1/60)
    const warm=goal-window.step<=7&&goal-window.step>1
    lab.tick(1/60,warm)
    if(!warm)lab.dispatch()
    ++window.step
  }
  // Six contiguous warm-up frames before every picture. Do not touch the
  // camera matrix, clock, time choice, animation state or chapter data.
  lab.render()
  const c=renderer.domElement
  const jpg=c.toDataURL('image/jpeg',.94).split(',')[1]
  const gl=renderer.getContext()
  return {t:second,step:window.step,jpg,position:g.pos.toArray(),aim:[g.yaw,g.pitch],
    width:c.width,height:c.height,phase:m.phase,world:g.world,choice:m.choice,mortal:g.mortal,
    bearing:m.task,glError:gl.getError(),lost:gl.isContextLost(),beacon:m.beacon,reply:m.replied,
    crew:m.vessel,echo:m.echo,brood:m.brood,nursery:m.nursery,bird:m.hasBird,families:m.rescued,
    turn:m.greeting,rise:m.rise}
}
try{
  report.js=createHash('sha256').update(await (await p.request.get(new URL('main.js',url).href)).body()).digest('hex')
  // Use an empty document on the test origin for fixture setup.
  await p.route('**/test-entry.html',r=>r.fulfill({status:200,body:'<!doctype html><title>Flight fixture</title>',contentType:'text/html'}))
  await p.goto(new URL('test-entry.html',url).href)
  await p.addInitScript(()=>Object.defineProperty(window,'AudioContext',{configurable:true,value:undefined}))
  for(const id of scenarios){
    const fixture=JSON.parse(await readFile(join(out,'entrances',id==='repeat'?'home.json':id+'.json'),'utf8'))
    const {key,log,keep}=fixture
    assert(log.entries.length===20&&log.last==='morning')
    await p.evaluate(([k,l])=>localStorage.setItem(k,JSON.stringify(l)),[key,log])
    await p.goto(url.href,{waitUntil:'domcontentloaded'})
    await p.waitForSelector('#boot',{state:'detached'})
    assert.equal(await p.locator('#continue').innerText(),'Continue · The First Morning')
    await p.addScriptTag({content:js})
    await p.click('#continue')
    await p.evaluate(keep=>{
      lab.hud.hidden=true
      lab.view.setQuality('cinematic')
      window.pilot=new window.returnFlight(keep)
      window.step=0
    },keep)
    const row=report.views[id]=[]
    for(const sec of probes){
      const {jpg,...stats}=await p.evaluate(frameAt,sec)
      assert.equal(stats.glError,0)
      assert.equal(stats.lost,false)
      assert.equal(stats.width,width)
      assert.equal(stats.height,height)
      assert.equal(stats.crew,id!=='aster')
      assert.equal(stats.reply,id!=='reply')
      assert.equal(stats.bird,id!=='bird')
      assert.equal(stats.echo,id!=='echo')
      assert.equal(stats.brood,id!=='brood')
      assert.equal(stats.nursery,id!=='nursery')
      assert.equal(stats.families,id==='population'?1434:2048)
      const buf=Buffer.from(jpg,'base64')
      const file=id+'-'+String(stats.step).padStart(4,'0')+'.jpg'
      await writeFile(join(raw,file),buf)
      row.push({...stats,file,sha256:createHash('sha256').update(buf).digest('hex')})
    }
    assert.equal(row.at(-1).choice,keep?'keep':'give')
    assert.equal(row.at(-1).mortal,!keep)
    const changes=row.map((x,n)=>x.sha256!==report.views.home[n].sha256).filter(Boolean).length
    console.log(id,row.length,'captures,',changes,'distinct from control, errors',report.errors.length)
    await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n')
    assert.equal(changes>0,!['home','repeat'].includes(id))
    assert.deepEqual(report.errors,[])
    assert.deepEqual(report.warnings,[])
  }
  report.passed=true
  console.log('PASS',scenarios.length,'variations including repeated control')
}finally{
  await b.close()
  await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n')
}
