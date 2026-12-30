// Run after node tools/build.mjs --test. CASE=touch,xr-return,xr-title,xr-fresh
// optionally selects tests. No server required. Inputs and WebGL are real,
// simulated features are WebXR poses, controllers, and a reduced GL profile.
import {build} from 'esbuild'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {basename,join,resolve} from 'node:path'
import {launch} from '../browser.mjs'
import {xrLab,readEyes} from '../xr-lab.mjs'

const root=resolve(process.env.TEST_OUTPUT||'test-web')
const out=resolve(process.env.OUT||'artifacts/continuity')
const names=process.env.CASE?.split(',')??['touch','xr-return','xr-title','xr-fresh']
const key='null-divinity.chapters.v2.pelpelshovesparumbsecocearceatmor'
const route=['home-0','home-1','pelagos','home-2','pellicle','home-3','shoal','home-4','vespers','home-5',
  'parallax','home-6','umbra','home-7','home-8','second','ocean']
const saved=last=>JSON.stringify({last,entries:route.slice(0,route.indexOf(last)+1).map((at,i)=>({
  at,families:i>=7?1729:0,bird:i>=7||undefined,
  legacy:i>=15?{waved:i===16,aster:true,nursery:false,archiveEcho:false,brood:false}:undefined
}))})
const pilot=(await build({stdin:{contents:"import {createPilot} from './tools/penumbra-pilot';window.fly=createPilot",
  resolveDir:process.cwd()},write:false,minify:true,platform:'browser',bundle:true})).outputFiles[0].text
await mkdir(out,{recursive:true})
process.env.LP_NUM_THREADS??='1'
const browser=await launch()
const report={browser:browser.version(),method:'Emulated touch and WebXR, constrained WebGL 2 and context loss',runs:[]}

function constrained(){
  const gl=WebGL2RenderingContext.prototype
  const get=gl.getParameter,ext=gl.getExtension
  gl.getParameter=function(k){return k===this.MAX_TEXTURE_SIZE?2048:get.call(this,k)}
  gl.getExtension=function(k){return k==='EXT_color_buffer_float'?null:ext.call(this,k)}
}
function state(){
  const {game:g,headset,view,hud,renderer}=lab
  const m=g.mission
  return {id:m?.id,stage:g.stage,phase:m?.phase,complete:m?.complete,status:g.status,preview:g.journey.preview,reply:g.journey.legacy.waved,
    age:g.age,stopped:g.stopped,mode:g.mode,now:g.now,world:g.world,local:m?.asterTime,help:hud.help,
    xr:headset.presenting,linked:view.linked,spatial:!!g.spatial,restored:g===window.original,
    holding:Object.values(g.input).some(Boolean),gl:renderer.getContext().getError()}
}
async function run(name){
  const touch=name==='touch',suspended=name==='xr-return',fresh=name==='xr-fresh'
  assert(touch||suspended||name==='xr-title'||fresh,'Unknown case '+name)
  const campaign=fresh?undefined:name==='xr-title'?'ocean':'second'
  const previous=fresh?null:saved(campaign)
  const viewport=touch?{width:320,height:568}:{width:768,height:488}
  const record={name,viewport,errors:[],checks:[]}
  report.runs.push(record)
  const p=await browser.newPage({viewport,hasTouch:touch,isMobile:touch})
  p.setDefaultTimeout(110000)
  p.on('pageerror',e=>record.errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error'||/Interrupted headset frame/.test(m.text()))record.errors.push(m.text().slice(0,450))})
  const origin='http://flight.localhost'
  await p.route('**/*',async request=>{
    const url=new URL(request.request().url())
    if(url.origin!==origin)throw Error('Unexpected origin '+url.origin)
    return request.fulfill({path:join(root,basename(url.pathname)||'index.html')})
  })
  await p.addInitScript(({key,previous})=>{
    if(previous)localStorage.setItem(key,previous)
    localStorage.setItem('null-divinity.settings.v1',JSON.stringify({detail:'performance',muted:true}))
  },{key,previous})
  await p.addInitScript(touch?constrained:xrLab)
  await p.goto(origin+'/?fixed')
  await p.waitForFunction(()=>window.lab)
  await p.evaluate(()=>{lab.sound.prime=()=>{};lab.sound.muted=true})
  const activate=id=>touch?p.tap('#'+id):p.click('#'+id)
  const tick=dt=>p.evaluate(dt=>lab.tick(dt),dt)
  async function check(tag,capture=false){
    const s=await p.evaluate(state)
    if(capture){
      const path=join(out,name+'-'+tag+'.jpg')
      if(s.xr)s.eyes=await readEyes(p,path)
      else await p.screenshot({path,quality:92})
    }
    console.log(name,tag,s.id,s.phase,s.status,s.mode,s.age)
    record.checks.push({tag,...s})
    assert.deepEqual(record.errors,[])
    assert.equal(s.gl,0)
    assert.equal(s.xr,s.linked)
    assert.equal(s.xr,s.spatial)
    assert.equal(await p.evaluate(key=>localStorage.getItem(key),key),previous)
    return s
  }
  const pause=()=>touch?activate('help'):p.keyboard.press('p')
  async function preview(){
    await p.evaluate(()=>{window.original=lab.game})
    await p.selectOption('#previewList','penumbra')
    await activate('previewGo')
    await tick(.09)
    const s=await check('preview')
    assert(s.preview&&s.id==='penumbra'&&s.status===1)
  }
  async function drive(dt=.04,keys=[]){await p.evaluate(([dt,keys])=>xrtest.drive(dt,keys),[dt,keys])}
  async function enter(keys=[]){
    await pause();await activate('guideXR')
    await p.waitForFunction(()=>xrtest.session?.cb&&!xrtest.session.done)
    await drive(0,keys)
  }
  async function leave(id){
    await p.evaluate(async()=>{await xrtest.session.end();lab.render()})
    const s=await check('flat')
    assert(!s.xr&&s.help&&s.status===2&&!s.preview&&s.id===id)
    return s
  }
  if(!touch)await p.evaluate(()=>{xrtest.deny=false;xrtest.dimension=400})
  if(touch||suspended){
    await activate('continue')
    await tick(.14)
    if(suspended)await enter()
    assert.equal((await check('continue')).id,'second')
    const input=async key=>{
      if(touch){await p.tap('[data-touch='+key+']');await tick(.04)}
      else await drive(.04,[key])
    }
    await input('KeyF')
    const frozen=await check('freeze')
    assert.equal(frozen.mode,1)
    if(touch)for(let i=0;i<3;i++)await tick(.4)
    else await drive(1.12)
    await input('KeyE')
    const waved=await check('wave',true)
    assert(waved.reply&&waved.local>frozen.local+1)
    assert.equal(waved.world,frozen.world)
    if(touch)await pause()
    else{
      await p.evaluate(()=>{xrtest.lost=true})
      await drive()
      assert.equal((await check('tracking-lost')).status,2)
      await p.evaluate(()=>{xrtest.lost=false})
      await drive();await drive(.03,['Pause'])
      assert.equal((await check('tracking-restored')).status,1)
      await leave('second')
    }
    record.suspended=await check('suspended')
    await preview()
  }else{
    await p.keyboard.press('u');await tick(.09)
    const s=await check('direct')
    assert(s.preview&&s.id==='penumbra'&&s.status===1)
  }
  if(touch){
    const cdp=await p.context().newCDPSession(p)
    const b=await p.locator('[data-touch=KeyG]').boundingBox()
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:b.x+b.width/2,y:b.y+b.height/2}]})
    await tick(.09)
    assert(await p.evaluate(()=>lab.game.input.focus))
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    assert(!await p.evaluate(()=>lab.game.input.focus))
    await check('constrained',true)
    record.limit=await p.evaluate(()=>{
      const gl=lab.renderer.getContext()
      const profile={limit:lab.renderer.capabilities.maxTextureSize,float:!!gl.getExtension('EXT_color_buffer_float')}
      window.loss=gl.getExtension('WEBGL_lose_context')
      loss.loseContext()
      return profile
    })
    assert.deepEqual(record.limit,{limit:2048,float:false})
    await p.waitForFunction(()=>document.getElementById('resume').disabled&&!lab.game.active)
    await p.evaluate(()=>loss.restoreContext())
    await p.waitForFunction(()=>!document.getElementById('resume').disabled)
    await p.evaluate(()=>lab.render())
    const paused=await check('recovered',true)
    assert(paused.help&&paused.preview&&paused.status===2)
    await activate('restart')
    await p.evaluate(()=>lab.render())
  }else{
    await p.addScriptTag({content:pilot})
    record.flight=await p.evaluate(near=>{
      const g=lab.game,m=g.mission,flight=fly(m)
      for(let i=0;i<60*210&&!m.complete;i++){
        if(near&&m.phase===6&&m.lift>.994)break
        flight.tick(g,1/60);lab.tick(1/60,false);lab.dispatch()
      }
      lab.render()
      return {complete:m.complete,lift:m.lift,seconds:g.now,age:g.age}
    },suspended)
    assert.equal(record.flight.complete,!suspended)
    assert(record.flight.lift>.994)
    await enter(['KeyQ'])
    await drive(.06,['KeyQ']);await drive(.06,['KeyQ'])
    const held=await check('complete-held',true)
    assert(held.complete&&held.preview&&held.xr&&held.status===1)
    assert.equal(held.age,suspended?(record.flight.age+1)%3:record.flight.age)
    await drive()
    if(suspended){
      await p.evaluate(()=>{xrtest.tracked[1]=false})
      await drive()
      await p.evaluate(()=>{xrtest.tracked[1]=true})
      await drive(.05,['KeyQ'])
      assert((await check('held-reconnect')).preview)
    }else{
      await drive(.04,['Pause'])
      assert.equal((await check('complete-paused',true)).status,2)
    }
    await drive()
    await drive(.03,['KeyQ','KeyE','KeyF','Mouse0'])
    const out=await check('exit',true)
    assert(out.xr&&!out.preview&&!out.holding)
    if(!suspended){
      assert.equal(out.status,0)
      await drive(.05,['KeyQ','KeyE','KeyF','Mouse0'])
      assert.equal((await check('held-title')).status,0)
      await drive();await drive(.04,[fresh?'Pause':'KeyE'])
      const resumed=await check('resume',true)
      assert.equal(resumed.id,campaign)
      assert(resumed.status===1&&!resumed.preview)
      if(fresh)assert.equal(resumed.stage,0)
      else assert(resumed.reply)
    }
  }
  const back=await check('back',touch)
  assert(back.status===1&&!back.preview&&!back.help&&back.id===campaign)
  if(record.suspended){
    assert(back.restored)
    for(const k of ['world','now','age','mode','stopped','phase','local','reply'])assert.equal(back[k],record.suspended[k],k)
  }
  if(!touch){
    await drive();await drive(.04,['KeyQ'])
    // The Second Hand and the initial Molt lock age. Ocean allows shifting.
    const after=await check('age')
    assert.equal(after.id,back.id)
    assert.equal(after.age,campaign==='ocean'?(back.age+1)%3:back.age)
    await drive();await drive(.04,['Pause'])
    assert.equal((await check('pause')).status,2)
    await drive();await drive(.04,['Pause'])
    assert.equal((await check('resume-button')).status,1)
    await leave(campaign)
  }
  await p.close()
  console.log('PASS',name)
}
try{
  for(const name of names)await run(name)
  report.passed=true
}finally{
  await writeFile(join(out,'continuity.json'),JSON.stringify(report,null,2))
  await browser.close()
}
