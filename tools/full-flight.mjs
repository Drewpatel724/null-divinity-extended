// Exercise an existing --test build. No web files are built or changed here.
// STRIDE=1 WIDTH=320 MODE=performance LEGACY=0 node tools/full-flight.mjs
import {launch} from './browser.mjs'
import {build} from 'esbuild'
import {mkdir,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import assert from 'node:assert/strict'

const env=process.env, width=Number(env.WIDTH||672),height=Number(env.HEIGHT||Math.round(width*9/16))
const out=env.OUT||'artifacts/full-flight'
const stride=Number(env.STRIDE||0)
assert.ok(Number.isInteger(stride)&&stride>=0,'STRIDE must be a non-negative integer')
const mode=env.MODE||'auto',legacy=env.LEGACY!=='0'
const url=new URL(env.TEST_URL||'http://127.0.0.1:4173/')
for(const flag of ['core','original','preview','chapter'])assert(!url.searchParams.has(flag),'Expected a full route TEST_URL')
url.searchParams.set('fixed','')
const old=new URL(url);old.searchParams.set('original','')
assert(['auto','performance','cinematic'].includes(mode),'Unexpected MODE')
assert([width,height].every(n=>Number.isInteger(n)&&n>0),'Invalid viewport')

// Seconds from the corresponding entrance, with a final sample four seconds
// after the ending triggers. No camera changes or teleports for these shots.
const plan={
  'home-0':[5.7],'home-1':[4.8],pelagos:[37],'home-2':[3.6],pellicle:[51],
  'home-3':[3.3],shoal:[17],'home-4':[5.8],vespers:[77],'home-5':[2.49],
  parallax:[43.8],'home-6':[13.57],umbra:[58.3],'home-7':[4.1],'home-8':[5.7],
  second:[4.5,21.2],ocean:[6.5,48.8,75],archive:[12,67],eater:[11,36,73],
  morning:[18.5,39]
}
const route=Object.keys(plan),classic=route.slice(0,15)
const survivors={aster:true,nursery:true,archiveEcho:true,brood:true,waved:true}
const started=Date.now()
const report={
  passed:false,startedUtc:new Date(started).toISOString(),url:url.href,width,height,mode,
  fps:60,legacy,stride,method:'Ordinary pilot controls at fixed 1/60 s. Every tick dispatched. '+(stride?'Render every '+stride+' ticks and save selected JPEGs. ':'Sparse WebGL readbacks. ')+'Audio synthesis disabled during fast-forward.',
  warnings:[],errors:[],main:{},reload:{},migration:legacy?{}:undefined
}
await mkdir(out,{recursive:true})
let browser,script
function validGL(stats){
  assert.equal(stats.contextLost,false,'Lost the WebGL context')
  assert.equal(stats.glError,0,'WebGL error '+stats.glError)
  assert(stats.calls>0&&stats.triangles>0,'No triangles submitted')
}
function healthy(){
  if(report.errors.length)throw Error(report.errors.slice(-3).map(m=>m.message).join('\n'))
}
async function tab(){
  const p=await browser.newPage({viewport:{width,height}})
  const log=(kind,message)=>{
    const entry={kind,url:p.url(),message:message.slice(0,2600)}
    if(kind==='warning')report.warnings.push(entry)
    else report.errors.push(entry)
  }
  p.on('pageerror',e=>log('exception',e.stack||e.message))
  p.on('crash',()=>log('crash','Chromium renderer crashed'))
  p.on('console',m=>{if(['warning','error'].includes(m.type()))log(m.type(),m.text())})
  p.on('response',r=>{if(r.status()>=400)log('http',r.status()+' '+r.url().slice(0,180))})
  p.on('requestfailed',r=>{
    const error=r.failure()?.errorText
    if(error!=='net::ERR_ABORTED')log('network',error+' '+r.url().slice(0,180))
  })
  return p
}
async function open(p,where,fast){
  const opts={waitUntil:'domcontentloaded',timeout:110000}
  if(where)await p.goto(where.href,opts)
  else await p.reload(opts)
  await p.waitForFunction(()=>!!window.lab||!!document.querySelector('#boot.failure')||
    !document.querySelector('#boot'),null,{timeout:125000})
  healthy()
  assert(await p.evaluate(()=>!!window.lab),'Expected the --test build with ?fixed')
  await p.addScriptTag({content:script})
  const boot=await p.evaluate(({mode,fast})=>window.flight.prepare(mode,fast),{mode,fast})
  validGL(boot)
  assert.deepEqual(boot.route,where===old?classic:route)
  assert(!boot.initial.active&&!boot.initial.preview,'Unexpected active or preview session')
  return boot
}
function checkBookmark(record,expected){
  assert(record,'Missing save for '+expected.at(-1))
  assert.deepEqual(record.entries.map(e=>e.at),expected,'Wrong browser ledger entries')
  assert.equal(record.last,expected.at(-1),'Wrong browser ledger cursor')
}
function fullLedger(state){
  assert.equal(state.rescued,2048)
  assert.equal(state.paperBird,true)
  assert.deepEqual(state.legacy,survivors)
  assert.deepEqual(state.unlocked,route)
  checkBookmark(state.v2,route)
  assert.deepEqual(state.v2.entries.at(-1),{at:'morning',families:2048,bird:true,legacy:survivors})
}
async function run(p,data,isClassic){
  const start=Date.now(),expected=isClassic?classic:route
  Object.assign(data,{chapters:[],legs:[],incidents:[],samples:[]})
  data.boot=await open(p,isClassic?old:url,true)
  const initial=data.boot.initial
  assert.deepEqual(initial.unlocked,['home-0'])
  assert(!initial.v1&&!initial.v2,'Expected clean browser storage')
  console.log(isClassic?'Classic':'Full',data.boot.device,data.boot.width+'x'+data.boot.height,mode)
  await p.keyboard.press('Enter')
  await p.evaluate(({plan,isClassic,stride})=>window.flight.start(plan,isClassic,stride),{plan,isClassic,stride})
  while(!data.final){
    const result=await p.evaluate(()=>window.flight.step())
    data.legs.push(...result.legs)
    data.incidents.push(...result.incidents)
    for(const c of result.chapters){
      const n=data.chapters.push(c),prefix=expected.slice(0,n)
      console.log(String(n).padStart(2,'0'),c.id,c.t+'s',c.saved.length+' stored')
      assert.equal(c.id,expected[n-1],'Out-of-order chapter unlock')
      assert.deepEqual(c.unlocked,prefix,'Wrong in-memory unlocks')
      // home-0 is available without a save, so no write is required until home-1.
      if(n>1||c.saved.length){
        assert.deepEqual(c.saved,prefix,'Wrong persisted chapter sequence')
        assert.equal(c.last,c.id,'Wrong persisted Continue point')
      }
    }
    if(result.sample){
      const {image,...s}=result.sample
      s.file=String(data.samples.length+1).padStart(2,'0')+'-'+s.id+'.jpg'
      data.samples.push(s)
      await writeFile(join(out,s.file),Buffer.from(image,'base64'))
      validGL(s)
      assert(s.luma.max-s.luma.min>2,'Flat picture at '+s.file)
    }
    data.final=result.final
    healthy()
    if(Date.now()-start>(stride?21600000:900000))throw Error('Browser flight exceeded its wall time budget')
  }
  data.wallSeconds=(Date.now()-start)/1000
  const f=data.final
  assert.deepEqual(data.chapters.map(c=>c.id),expected)
  assert.equal(f.preview,false)
  if(stride===1)assert.equal(f.renders,f.frames,'A tick was left undrawn')
  assert.equal(f.deaths,f.events.respawn??0,'Unpaired death and respawn')
  assert.equal(f.deaths,0,'Pilot died')
  assert.equal(f.rescued,2048)
  assert.equal(f.paperBird,true)
  validGL(f)
  if(isClassic){
    assert(!f.v2)
    checkBookmark(f.v1,classic)
    return
  }
  assert.deepEqual(data.samples.map(s=>s.id),route.flatMap(id=>plan[id].map(()=>id)).concat('morning'))
  data.resources={}
  for(const k of ['geometries','textures','programs','heapBytes','calls','triangles']){
    const values=data.samples.map(s=>s[k]).filter(Number.isFinite)
    if(values.length)data.resources[k]={max:Math.max(...values),last:values.at(-1)}
  }
  fullLedger(f)
  assert.deepEqual(f.done,route.filter(id=>!id.startsWith('home-')))
  assert.equal(f.stage,9)
  assert.equal(f.id,'morning')
  assert.equal(f.mortal,true)
  assert.equal(f.ending.choice,'give')
  assert.equal(f.ending.complete,true)
  assert.equal(f.ending.rescued,2048)
  assert.equal(f.ending.paperBird,true)
  for(const key of Object.keys(survivors))assert.equal(f.ending[key],true,key+' missing in the ending')
  console.log('Finished',f.seconds+'s',f.frames+' ticks',f.renders+' renders',data.samples.length+' saved pictures',f.ending.choice)
}

async function resume(p,data,importV1){
  // Navigation keeps the same storage partition, with no test writes.
  const boot=await open(p,importV1?url:null,importV1)
  data.initial=boot.initial
  const expected=importV1?classic:route
  assert.equal(boot.initial.resume,expected.at(-1))
  assert.deepEqual(boot.initial.unlocked,expected)
  if(importV1){
    assert(!boot.initial.v2,'Unexpected v2 save before first Continue')
    assert.equal(boot.initial.v1.raw,report.migration.flight.final.v1.raw)
  }
  const button=p.locator('#continue')
  data.button=await button.innerText()
  await button.click({timeout:12000})
  const f=data.continued=await p.evaluate(()=>window.flight.resumed())
  validGL(f)
  assert(f.active&&!f.preview,'Continue did not restore an active campaign')
  assert.equal(f.id,expected.at(-1))
  assert.equal(f.rescued,2048)
  assert.equal(f.paperBird,true)
  if(importV1){
    await p.keyboard.down('g')
    const next=data.unsealed=await p.evaluate(()=>window.flight.unseal())
    await p.keyboard.up('g')
    validGL(next)
    assert.equal(next.id,'second')
    assert(next.active&&!next.preview)
    assert.equal(next.v1.raw,boot.initial.v1.raw,'Migration modified the v1 save')
    const advanced=route.slice(0,16)
    checkBookmark(next.v2,advanced)
    assert.deepEqual(next.v2.entries.slice(0,15),boot.initial.v1.entries,'Lost earlier entries during migration')
    assert.equal(next.v2.entries.at(-1).families,2048)
    assert.equal(next.v2.entries.at(-1).bird,true)
    const again=await open(p,null,false)
    data.reloaded=again.initial
    assert.deepEqual(again.initial.unlocked,advanced)
    assert.equal(again.initial.resume,'second')
    assert.equal(again.initial.v1.raw,boot.initial.v1.raw)
    assert.equal(again.initial.v2.raw,next.v2.raw)
  }else{
    assert.equal(f.v2.raw,report.main.final.v2.raw,'Changed save during Continue')
    fullLedger(f)
    assert.equal(f.mortal,false,'Continue restored a completed ending instead of the entrance')
    assert.equal(f.ending.choice,null)
    assert.equal(f.ending.complete,false)
  }
  healthy()
  console.log(importV1?'Migrated and reloaded':'Reloaded',data.button)
}
try{
  const result=await build({entryPoints:['tools/full-flight-steps.ts'],bundle:true,format:'iife',write:false,minify:true,target:'es2022',
    loader:{'.mesh':'binary'},
    plugins:[{name:'pilot-math',setup(b){
      b.onResolve({filter:/^three$/},()=>({path:resolve('tools/full-flight-math.ts')}))
    }}]})
  script=result.outputFiles[0].text
  browser=await launch()
  report.chromium=browser.version()
  const first=await tab()
  await run(first,report.main,false)
  await resume(first,report.reload,false)
  await first.context().close()
  if(legacy){
    const second=await tab()
    report.migration.flight={}
    await run(second,report.migration.flight,true)
    await resume(second,report.migration,true)
    await second.context().close()
  }
  healthy()
  report.passed=true
}catch(e){
  report.failure=e.stack||String(e)
  console.error(report.failure)
  process.exitCode=1
}finally{
  if(browser)await browser.close().catch(()=>{})
  report.wallSeconds=(Date.now()-started)/1000
  await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n')
  console.log(report.passed?'PASS':'FAIL',report.errors.length+' errors',report.warnings.length+' warnings',report.wallSeconds+'s',out)
}
