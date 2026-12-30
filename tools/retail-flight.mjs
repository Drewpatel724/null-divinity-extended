// Real-time campaign or preview through keyboard, touch or pad. No pilot imports, game hooks, clock override,
// writes to storage or access to the simulation. Use an ordinary release server.
// RETAIL_URL=http://127.0.0.1:3000/ node tools/retail-flight.mjs
import assert from 'node:assert/strict'
import {controls} from './retail-input.mjs'
import {launch} from './browser.mjs'
import {firefox,webkit} from 'playwright-core'
import {mkdir,writeFile,readFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {join} from 'node:path'
import {createHash} from 'node:crypto'

import {original,originalInputs} from './retail-campaign.mjs'

const chapters=[...original,'The Second Hand','The Ocean Above','The Archive of Dead Gods','The Eater of Light','The First Morning']
// PLAYER_KIT exercises the extracted player ZIP with networking disabled.
const kit=process.env.PLAYER_KIT
const url=kit?pathToFileURL(join(kit,'START-HERE.html')):new URL(process.env.RETAIL_URL||'http://127.0.0.1:3000/')
const origin=url.origin
const start=Number(process.env.FROM||16), end=Number(process.env.UNTIL||20)
const campaign=start===1
assert((campaign||start>=16)&&end<=20&&start<=end)
if(!campaign&&start!==16)url.searchParams.set('chapter',String(start))
const loss=process.env.LOSE_ASTER==='1',keep=process.env.KEEP_TIME==='1'
if(loss)assert.equal(start,16,'To lose Aster, start at 16')
const input=process.env.INPUT||'keyboard',phone=input==='touch'
if(campaign)assert.equal(input,'keyboard')
if(kit)assert(campaign,'Use FROM=1 to launch the player kit campaign')
const root=process.env.OUT||('artifacts/live-'+input+(campaign?'-campaign':''))
await mkdir(root,{recursive:true})
const width=+(process.env.WIDTH||640)
const engine=process.env.ENGINE||'chromium'
assert(['chromium','firefox','webkit'].includes(engine))
if(phone)assert.equal(engine,'chromium','The multi-pointer driver uses the Chromium input protocol')
const b=engine==='chromium'?await launch():await (engine==='firefox'?firefox:webkit).launch({headless:process.env.HEADED!=='1'})
const p=await b.newPage({viewport:{width,height:Math.floor(width*9/16)},hasTouch:phone,isMobile:phone,offline:!!kit})
const adapter=await controls(p,input)
const begun=Date.now(),when=()=>Math.round((Date.now()-begun)/10)/100
const report={passed:false,engine,browser:b.version(),input,start,end,width,loss,keep,errors:[],warnings:[],remote:[],visits:[],actions:[],states:[],photos:[]}
p.setDefaultTimeout(150000)
const httpRequests=[]
p.on('request',r=>{if(/^https?:/.test(r.url()))httpRequests.push(r.url())})
p.on('pageerror',e=>report.errors.push(e.message.slice(0,300)))
p.on('request',r=>{if(/^https?:/.test(r.url())&&new URL(r.url()).origin!==origin)report.remote.push(r.url().slice(0,160))})
p.on('response',async r=>{
  if(r.status()>=400)report.errors.push([r.status(),r.url().slice(0,120)])
  // A revalidated script can be returned as HTTP 304 with no body. Only
  // hash a fresh response. Retain the original proof across a cached reload.
  if(r.status()===200&&r.url().endsWith('/main.js')){
    try{
      const js=createHash('sha256').update(await r.body()).digest('hex')
      if(report.js&&report.js!==js)report.errors.push('Build changed during the campaign')
      report.js=js
    }catch(e){report.errors.push('Reading the game script: '+String(e).slice(0,130))}
  }
})
p.on('console',m=>{
  if(m.type()==='error')report.errors.push(m.text().slice(0,280))
  else if(m.type()==='warning')report.warnings.push(m.text().slice(0,280))
})
const held=new Set()
async function tap(key){
  report.actions.push([when(),'tap',key])
  await adapter.tap(key)
}
async function hold(key,want){
  if(Boolean(want)===held.has(key))return
  report.actions.push([when(),want?'down':'up',key])
  if(want)held.add(key)
  else held.delete(key)
  await adapter.sync(held,key,want)
}
const release=async()=>{for(const key of [...held])await hold(key,false)}
const photo=async name=>{
  if(report.photos.includes(name))return
  report.photos.push(name)
  await p.screenshot({path:join(root,name+'.jpg'),type:'jpeg',quality:91,timeout:60000})
}
const saves=()=>p.evaluate(()=>Object.entries(localStorage).filter(([k])=>k.includes('.chapters.')))
const observation=()=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>{
  const read=s=>(document.querySelector(s)?.textContent||'').replace(/\s+/g,' ').trim()
  const meter=s=>Number((document.querySelector(s)?.style.transform||'').match(/scaleX\(([\d.]+)/)?.[1]||0)
  const cls=document.querySelector('#hud').classList
  resolve({title:read('#quest'),task:read('#task'),hint:read('#prompt'),time:read('#chronos span'),
    banner:read('#alert'),era:read('#age'),stasis:meter('#timebar i'),ending:cls.contains('sunrise'),
    mortal:cls.contains('mortal'),lost:document.querySelector('canvas').getContext('webgl2').isContextLost()})
})))
try{
  await p.goto(url.href,{waitUntil:'domcontentloaded'})
  if(kit){
    const source=await p.locator('a.campaign').getAttribute('href')
    assert.equal(source,'NULL-DIVINITY-The-Second-Hand.html')
    report.offlineFile=source
    report.sha256=createHash('sha256').update(await readFile(join(kit,source))).digest('hex')
    await p.locator('a.campaign').click()
    await p.waitForURL(u=>u.protocol==='file:'&&u.pathname.endsWith('/'+source))
    assert.equal(await p.evaluate(()=>navigator.onLine),false)
  }
  await p.waitForSelector('#boot',{state:'detached'})
  assert.equal(await p.evaluate(()=>typeof window.lab),'undefined')
  assert.equal(await p.locator('#previewTitle').textContent(),chapters[campaign?15:start-1])
  const slot=await saves()
  if(campaign)assert.deepEqual(slot,[])
  await tap(campaign?'Enter':'y')
  await p.waitForFunction(t=>document.querySelector('#quest')?.textContent===t,chapters[start-1])
  await p.waitForFunction(()=>document.querySelector('#instruments').style.opacity==='1')
  let before='',last=when(),waved=false,greeted=false,spared=false,silent=false,chapter=start
  for(let frame=0;;frame++){
    const state=await observation()
    const {task,hint:h,time,era,banner}=state
    assert(!state.lost)
    assert(!report.errors.length,report.errors.join(' '))
    const index=chapters.indexOf(state.title)
    if(index>=0)chapter=1+index
    const key=[chapter,task,h,time,banner,era,state.mortal].join('|')
    if(key!==before){
      before=key
      last=when()
      report.states.push([last,chapter,task,h,time,banner,era,state.mortal])
      console.log(last,key)
    }
    if(index>=0&&!report.visits.includes(chapter)){
      report.visits.push(chapter)
      if(chapter>end)break
      if(chapter<=15)await photo(String(chapter).padStart(2,'0')+'-entry')
    }
    assert(when()-last<95&&when()<(campaign?4200:1800),'No progress for 95 s or wall time limit')
    if(!state.title){await release();continue}
    const frozen=time==='Stasis'||time==='Time lent'
    let focus=true,grip=false,fire=false,use=false,back=false,boost=false,fast=false,press=''
    if(chapter<16){
      ({focus,grip,fire,use,back,boost,fast,press}=originalInputs(chapter,state,held))
    }else if(chapter===16){
      if(task==='Find Aster’s window'||task==='The child is waiting'){
        if(h.includes('Stop time')){focus=false;press='f'}
      }else if(!task){
        focus=false
        if(!waved&&frozen&&state.stasis<.81&&state.stasis>.47){
          press='e';waved=true
        }else if(waved&&state.stasis<.739&&state.stasis>.59)await photo('16-window')
      }else if(task==='Wind the harbour clock'){
        if(h.includes('Freeze its housing'))press='f'
        if(h.includes('Lend the wheel'))press='e'
        if(h.includes('Let the wheel'))await photo('16-wheel')
      }else if(task==='Release the counterweight'){
        grip=h.includes('Catch the spring')
        if(h.includes('Resume time'))press='f'
      }else if(task==='Follow the counterweight'&&frozen)press='f'
      else if(task==='Aster fell silent'){
        silent=true
        if(loss){grip=true;await photo('16-loss')}else back=true
      }else if(task==='Carry Aster through the shock'&&!loss){
        if(h.includes('Stop the shock'))press='f'
        if(h.includes('Lend Aster'))press='e'
        if(h.includes('Stay in stasis'))await photo('16-loan')
      }else if(task==='Enter the clock'){
        if(banner.includes('clear'))spared=true
        if(banner.includes('quiet'))assert(loss)
        if(frozen)press='f'
      }
    }else if(chapter===17){
      boost=h.includes('Dive from orbit')||h.includes('Fly through the spray')
      fire=h.includes('Strike the gold')
      if(h.includes('Gather the wave')){back=true;focus=false}
      if(/Let the breaker|Freeze the wave|Free the iris|Release the wave|Shelter them|Let them swim|Let the water/.test(h))press='f'
      if(/Lend time/.test(h))press='e'
      if(h.includes('intact sluice'))press='1'
      if(h.includes('Hold the current')||h.includes('Aim at the gold')||h.includes('Face the blue'))grip=true
      if(task==='Wind the heart')await photo('17-pump')
      if(task==='The young are clear')await photo('17-nursery')
    }else if(chapter===18){
      if(/Aster in the Past/.test(h))press='1'
      if(/Return to the Present/.test(h))press='2'
      if(/Find the Future|Reach into the Future/.test(h))press='3'
      if(/Join the two wards|Close the breach/.test(h))grip=true
      if(/Keep her echo|Hold still/.test(h)){
        focus=false
        if(/Keep her echo/.test(h))press=frozen?'e':'f'
        else await photo('18-echo')
      }
      if(h.includes('Fly through the watch')&&frozen)press='f'
      if(h.includes('Reseat the gears'))back=true
      if(h.includes('Stop the other wheels')&&!held.has('r'))press='f'
      if(h.includes('Lend a beat')||h.includes('Take the imprint'))press='e'
      if(h.includes('Release the spring')||h.includes('Let time pass'))press='f'
      if(h.includes('Strike the dial'))fire=true
      if(h.includes('escapement is turning'))await photo('18-escapement')
    }else if(chapter===19){
      if(/Draw the shard|Wait for gold/.test(h))grip=true
      if(/Return the shard|Return the flare/.test(h))back=true
      if(/Weaken the well|Sever the gold/.test(h))fire=true
      if(/Resume time|Rescue|Freeze the great heart/.test(h))press='f'
      if(/Lend time/.test(h))press='e'
      if(h.includes('Find the first heart'))press='1'
      if(h.includes('Face the living tether'))press='2'
      if(h.includes('Find the return valve'))press='3'
      if(h.includes('Follow the eruption'))await photo('19-gill')
      if(h.includes('Wait for the hatch'))await photo('19-brood')
    }else{
      if(/Still the sea|Let the light travel/.test(h))press='f'
      if(/Lend it a heartbeat|Place it on the clock/.test(h))press='e'
      if(task==='Find the lost signal')await photo('20-signal')
      if(h.includes('Take the')){
        assert.equal(task,loss?'Find the lost signal':'Visit Aster')
        if(!greeted&&!loss){press='e';greeted=true}
        else grip=true
      }
      if(task==='One life, or all of time'){
        if(keep&&/keep time/i.test(h))grip=true
        if(!keep&&/give up immortality/i.test(h))use=true
      }
      if(task==='Carry the bird to the pier')await photo('20-bird')
      if(task==='Carry the light to the pier')await photo('20-light')
      if(state.ending){
        assert.equal(state.mortal,!keep)
        await release()
        await tap('f')
        await p.waitForTimeout(3400)
        const next=await observation()
        assert(next.ending)
        assert.equal(next.mortal,!keep)
        assert.equal(next.time==='Stasis',keep)
        report.stasisAfterDecision=next.time==='Stasis'
        if(keep){
          await photo('20-still')
          await tap('f')
          await p.waitForFunction(()=>document.querySelector('#chronos span')?.textContent!=='Stasis')
        }
        await p.waitForTimeout(31500)
        const dawn=await observation()
        assert(dawn.ending&&!dawn.lost)
        assert.equal(dawn.mortal,!keep)
        assert(!dawn.time.includes('Stasis'))
        await photo('20-morning')
        report.ending=keep?'immortal':'mortal'
        break
      }
    }
    await hold('g',focus)
    await hold('Shift',boost)
    await hold('x',grip)
    await hold('z',fire)
    if(campaign)await hold('t',fast)
    await hold('r',back)
    await hold('e',use)
    if(press)await tap(press)
  }
  await release()
  if(start<=16&&end>=16){
    assert(waved)
    if(loss)assert(silent&&!spared)
    else assert(spared)
  }
  if(end===20)assert(report.ending)
  const gl=await p.evaluate(()=>{
    const ctx=document.querySelector('canvas').getContext('webgl2')
    return {lost:ctx.isContextLost(),error:ctx.getError(),width:ctx.drawingBufferWidth,height:ctx.drawingBufferHeight}
  })
  assert(!gl.lost&&!gl.error)
  report.device=gl
  assert.deepEqual(report.visits,chapters.map((_,i)=>i+1).filter(i=>i>=start&&i<=end+1))
  if(campaign){
    const final=await saves()
    assert.equal(final.length,1)
    assert(final[0][0].includes('.v2.'))
    report.campaign=JSON.parse(final[0][1])
    if(end===20){
      const entries=report.campaign.entries
      assert.equal(entries.length,20)
      assert.equal(report.campaign.last,'morning')
      assert(entries.at(-1).families>=1434)
      assert.equal(!!entries.at(-1).bird,false)
      assert(entries.at(-1).legacy.aster)
      assert(report.photos.includes('20-light'))
      await p.reload({waitUntil:'domcontentloaded'})
      await p.waitForSelector('#boot',{state:'detached'})
      report.bookmark=await p.locator('#continue').innerText()
      assert(report.bookmark.includes(chapters[19]))
      await p.locator('#continue').click()
      await p.waitForFunction(()=>document.querySelector('#task')?.textContent==='Wake the harbour')
      await photo('20-restored')
      assert.deepEqual(await saves(),final)
    }
  }else{
    assert.deepEqual(await saves(),slot)
    report.unchangedCampaign=true
  }
  if(kit){
    assert.equal(await p.evaluate(()=>navigator.onLine),false)
    assert.deepEqual(httpRequests,[])
    report.httpRequests=httpRequests.length
    report.offline=true
  }
  if(!kit)assert.match(report.js??'',/^[0-9a-f]{64}$/)
  report.inputs=await adapter.summary()
  assert.deepEqual(report.errors,[])
  assert.deepEqual(report.remote,[])
  report.passed=true
  console.log('PASS',report.visits,report.ending)
}catch(error){
  report.failure=String(error)
  await photo('failure').catch(()=>{})
  throw error
}finally{
  report.elapsed=when()
  await b.close()
  await writeFile(join(root,'report.json'),JSON.stringify(report,null,2)+'\n')
}
