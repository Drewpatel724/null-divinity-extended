// Smoke-test release bytes using a disposable Chromium profile. The web
// origin is supplied from WEB_OUTPUT by Playwright. No server required.
// Run with node tools/eclipse/retail-penumbra.mjs after a retail build.
// Optional CASE=restore FULL=1 flies the rescue by reading the live HUD.
// Outputs include screenshots, retail-penumbra.json and (on FULL) rescue.json.
import assert from 'node:assert/strict'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {basename,join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {launch} from '../browser.mjs'

const root=resolve(process.env.WEB_OUTPUT||'dist')
const portable=resolve(process.env.PORTABLE_OUTPUT||'NULL-DIVINITY.html')
const out=resolve(process.env.OUT||'artifacts/retail-penumbra')
// FILE=1 also exercises native file navigation where browser policy permits.
const native=process.env.FILE==='1'
const only=process.env.CASE?.split(',')
const full=process.env.FULL==='1'
const web='http://flight.localhost/'
const key='null-divinity.chapters.v2.pelpelshovesparumbsecocearceatmor'
const route=['home-0','home-1','pelagos','home-2','pellicle','home-3','shoal','home-4','vespers','home-5',
  'parallax','home-6','umbra','home-7','home-8','second','ocean','archive']
const previous=JSON.stringify({last:'archive',entries:route.map((at,i)=>({
  at,families:i>=7?1729:0,bird:i>=7||undefined,
  legacy:i>=15?{waved:i>15,aster:i===15,nursery:i>16,archiveEcho:false,brood:false}:undefined
}))})
const selected='Penumbra',campaign='The Archive of Dead Gods'
const menu=['second','ocean','archive','eater','morning','penumbra']
const types={html:'text/html',css:'text/css',js:'application/javascript',svg:'image/svg+xml',
  woff2:'font/woff2',webp:'image/webp',mp3:'audio/mpeg',txt:'text/plain'}
await mkdir(out,{recursive:true})
process.env.LP_NUM_THREADS??='2'
const browser=await launch()
const report={browser:browser.version(),full,runs:[]}

async function run(name,{touch=false,offline=false,save=false,width=740,height=416,query=''}={},flight){
  if(only&&!only.includes(name))return
  // The storage-enabled portable case serves the single unmodified document
  // at an isolated local origin. All dependent requests remain forbidden.
  const origin=offline?save?'isolated':native?'file':'opaque':'web'
  const record={name,touch,offline,save,width,height,query,origin,errors:[],checks:[]}
  report.runs.push(record)
  const p=await browser.newPage({offline,hasTouch:touch,isMobile:touch,viewport:{width,height}})
  p.setDefaultTimeout(95000)
  const errors=record.errors
  p.on('console',message=>{if(message.type()==='error')errors.push(message.text().slice(0,400))})
  p.on('pageerror',error=>errors.push(error.message.slice(0,400)))
  await p.route('**/*',async req=>{
    const url=new URL(req.request().url())
    if(origin==='file'&&url.href===pathToFileURL(portable).href)return req.continue()
    if(origin==='isolated'&&url.href===web+query&&req.request().isNavigationRequest()){
      return req.fulfill({body:await readFile(portable),contentType:types.html})
    }
    if(offline||url.origin!==new URL(web).origin){
      errors.push('Unexpected resource '+url.href.slice(0,120))
      return req.abort()
    }
    const name=basename(url.pathname)||'index.html'
    return req.fulfill({body:await readFile(join(root,name)),contentType:types[name.split('.').at(-1)]})
  })
  await p.addInitScript(({key,previous,save})=>{
    try{
      localStorage.setItem('null-divinity.settings.v1',JSON.stringify({detail:'performance',muted:true}))
      if(save&&!localStorage.getItem(key))localStorage.setItem(key,previous)
    }catch{}
  },{key,previous,save})
  const shot=async id=>{
    await p.screenshot({path:join(out,name+'-'+id+'.jpg'),quality:94})
  }
  const checkProgress=async()=>{
    if(origin==='opaque'){
      // Offline setContent lives in an opaque document without storage.
      assert.equal(await p.evaluate(()=>{try{return localStorage.length}catch{return null}}),null)
      return
    }
    const progress=await p.evaluate(()=>Object.fromEntries(Object.keys(localStorage)
      .filter(name=>name.startsWith('null-divinity.chapters.')).map(name=>[name,localStorage.getItem(name)])))
    assert.deepEqual(progress,save?{[key]:previous}:{},name+' changed the campaign')
  }
  const ready=async title=>{
    await p.waitForFunction(t=>document.getElementById('quest').textContent===t&&
      document.getElementById('instruments').style.opacity==='1'&&document.getElementById('veil').hidden,title)
    if(title===selected){
      assert.match(await p.locator('#task').textContent(),/Wake Alcyone/)
      assert.match(await p.locator('#prompt').textContent(),/Fly to rescue.*Read light/)
    }
  }
  async function button(id){
    const el=p.locator('#'+id)
    if(touch)await el.tap()
    else await el.click()
  }
  async function tab(id){
    for(let n=0;n<24;n++){
      if(await p.evaluate(id=>document.activeElement?.id===id,id))return
      await p.keyboard.press('Shift+Tab')
    }
    throw Error('Keyboard cannot focus '+id)
  }
  async function guide(restart){
    if(touch)await button('help')
    else await p.keyboard.press('p')
    await p.locator('#guide').waitFor()
    assert.equal(await p.locator('#resume').evaluate(el=>document.activeElement===el),true)
    const text=await p.locator('#guideText').textContent()
    if(!restart&&!touch)assert.match(text,/U opens Penumbra/i)
    if(touch)assert.doesNotMatch(text,/U opens Penumbra/i)
    if(restart&&await p.locator('#quest').textContent()===selected){
      assert.match(text,/lend time to the iris/i)
      assert.match(text,/split the seed/i)
      assert.match(text,/watch/i)
      assert.equal(await p.locator('#previewList').inputValue(),'penumbra')
    }
    if(restart)assert.equal(await p.locator('#restart').textContent(),restart)
    else assert.equal(await p.locator('#restart').isVisible(),false)
    assert.equal(await p.locator('#guide').evaluate(el=>el.scrollWidth<=el.clientWidth+2),true,'guide width')
    if(save)assert.deepEqual(await p.locator('#chapter option').evaluateAll(o=>o.map(e=>e.value)),route)
  }
  async function play(){
    if(touch){
      const list=p.locator('#previewList')
      await list.scrollIntoViewIfNeeded()
      assert.ok(await list.evaluate(el=>{
        const b=el.getBoundingClientRect()
        return b.height>=30&&el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))
      }))
      await list.selectOption('penumbra')
      await shot('list')
      await button('previewGo')
    }else{
      await tab('previewList')
      await p.keyboard.press('End')
      await p.keyboard.press('Tab')
      assert.equal(await p.evaluate(()=>document.activeElement?.id),'previewGo')
      await p.keyboard.press('Enter')
    }
    await ready(selected)
  }
  async function exit(){
    if(touch)await button('restart')
    else{await tab('restart');await p.keyboard.press('Enter')}
  }
  async function hud(stage){
    const state=await p.evaluate(()=>{
      const id=key=>document.getElementById(key)
      const gl=document.querySelector('canvas').getContext('webgl2')
      const rect=e=>{
        const r=e.getBoundingClientRect()
        return [r.x,r.y,r.width,r.height].map(n=>Math.round(n*100)/100)
      }
      const rects=Object.fromEntries(['quest','task','prompt','help','timeline','chronos'].map(k=>[k,rect(id(k))]))
      const controls=Array.from(document.querySelectorAll('[data-touch]'),el=>{
        const r=rect(el),label=el.dataset.touch
        return {r,label,hit:el.contains(document.elementFromPoint(r[0]+r[2]/2,r[1]+r[3]/2))}
      })
      return {viewport:[innerWidth,innerHeight],task:id('task').textContent,age:id('age').textContent,
        title:id('quest').textContent,prompt:id('prompt').dataset.hint,chronos:id('chronos').textContent,
        buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],error:gl.getError(),lost:gl.isContextLost(),rects,controls}
    })
    record.checks.push({stage,...state})
    console.log(name,stage,state.viewport,state.title,state.task,state.prompt)
    await shot(stage)
    assert.equal(state.error,0);assert.equal(state.lost,false)
    assert.ok(state.buffer.every(n=>n>0))
    const [w,h]=state.viewport
    const inside=([x,y,width,height])=>x>=-1&&y>=-1&&x+width<=w+1&&y+height<=h+1&&width>0&&height>0
    const overlap=([x,y,a,b],[s,t,c,d])=>Math.max(0,Math.min(x+a,s+c)-Math.max(x,s))*Math.max(0,Math.min(y+b,t+d)-Math.max(y,t))
    for(const k of ['quest','task','help',...(state.prompt?['prompt']:[])])assert.ok(inside(state.rects[k]),name+' clipped '+k)
    for(const pair of [['task','help'],['quest','help'],['task','timeline'],['prompt','timeline']]){
      const [a,b]=pair.map(k=>state.rects[k])
      assert.ok(overlap(a,b)<1,name+' overlap '+pair)
    }
    if(touch){
      assert.match(state.prompt,/⊕/)
      assert.ok(state.controls.length>=11)
      for(const {r,label,hit} of state.controls){
        assert.ok(hit&&inside(r),name+' inaccessible '+label)
        assert.ok(overlap(r,state.rects.prompt)<1,name+' hint crosses '+label)
      }
    }
    return state
  }
  try{
    if(origin==='opaque')await p.setContent(await readFile(portable,'utf8'),{waitUntil:'domcontentloaded'})
    else await p.goto(origin==='file'?pathToFileURL(portable).href:web+query,{waitUntil:'domcontentloaded'})
    await p.locator('#boot').waitFor({state:'detached'})
    assert.equal(await p.evaluate(()=>typeof window.lab),'undefined')
    assert.equal(await p.title(),'NULL//DIVINITY — EXTENDED')
    if(offline)assert.ok(await p.evaluate(file=>!navigator.onLine&&(!file||location.protocol==='file:'),origin==='file'))
    if(save)assert.equal(await p.locator('#continue').textContent(),'Continue  ·  '+campaign)
    assert.deepEqual(await p.locator('#previewList option').evaluateAll(o=>o.map(e=>e.value)),menu)
    await checkProgress()
    await flight({p,shot,checkProgress,ready,button,tab,guide,play,exit,hud})
    await checkProgress()
    assert.deepEqual(errors,[])
    record.passed=true
    console.log('PASS',name)
  }catch(e){
    record.failure=e.message
    console.error(name,e.message,errors)
    await shot('failure').catch(()=>{})
    process.exitCode=1
  }finally{
    await p.close()
    await writeFile(join(out,'retail-penumbra.json'),JSON.stringify(report,null,2))
  }
}

// Follow visible prompts with real key events. Keep held controls through
// rendering stalls and allow a missed split to recover by normal rewind.
async function complete(p){
  const held=new Set(),began=Date.now()
  const hold=async(key,want)=>{
    if(held.has(key)===want)return
    if(want){held.add(key);await p.keyboard.down(key)}
    else{held.delete(key);await p.keyboard.up(key)}
  }
  let state='',last=began,done=0
  const observations=[]
  try{
    while(done<4){
      const frame=await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>{
        const read=s=>(document.querySelector(s)?.textContent||'').replace(/\s+/g,' ').trim()
        resolve([read('#quest'),read('#task'),read('#prompt'),read('#age'),read('#chronos span')])
      })))
      const [title,task,hint]=frame,now=Date.now()
      assert.equal(title,selected)
      const next=frame.join('|')
      if(next!==state){
        last=now;state=next
        const seconds=Math.round((now-began)/100)/10
        observations.push([seconds,...frame])
        console.log(seconds,state)
      }
      assert.ok(now-last<120000&&now-began<900000,'No progress in '+state)
      if(task==='Alcyone is clear')done++
      await hold('g',true)
      await hold('Shift',hint.includes('Shift')&&!hint.includes('Shift to'))
      await hold('r',hint.includes('Hold R'))
      await hold('t',hint.includes('Bring the echo closer'))
      await hold('z',hint.includes('Split'))
      await hold('x',hint.includes('Link to the seed'))
      await hold('e',hint.includes('Lend time')||hint.includes('Wave back'))
      const era=hint.match(/^([123]) Shift to/)
      if(era)await p.keyboard.press(era[1])
      if(/^F (Freeze|Resume|Release|Let the light)/.test(hint))await p.keyboard.press('f')
    }
  }finally{
    for(const key of held)await p.keyboard.up(key)
    await writeFile(join(out,'rescue.json'),JSON.stringify(observations,null,2))
  }
}
async function shortcut({p,ready,guide,exit,hud,shot}){
  await guide()
  await p.keyboard.press('Escape')
  await p.locator('#guide').waitFor({state:'hidden'})
  await p.keyboard.press('u')
  await ready(selected)
  await hud('receiver')
  await guide('End preview')
  await p.locator('#guideText').scrollIntoViewIfNeeded()
  await shot('guide')
  await exit()
  await p.locator('#preview').waitFor()
}
async function restore({p,guide,play,ready,exit,hud,checkProgress,button}){
  await button('continue')
  await ready(campaign)
  await p.keyboard.press('3')
  await p.waitForFunction(()=>document.getElementById('age').textContent==='Future')
  await p.keyboard.press('f')
  await p.waitForFunction(()=>document.querySelector('#chronos span').textContent==='Stasis')
  await guide('Restart cycle')
  await play()
  await hud('paused-campaign')
  await checkProgress()
  if(full){
    await complete(p)
    await hud('alcyone-clear')
    await checkProgress()
  }
  await guide('Return to flight')
  await exit()
  await ready(campaign)
  assert.equal(await p.locator('#age').textContent(),'Future')
  assert.equal(await p.locator('#chronos span').textContent(),'Stasis')
  await checkProgress()
}
async function nested({p,button,guide,ready,play,exit,checkProgress,shot}){
  assert.equal(await p.locator('#previewTitle').textContent(),selected)
  await button('preview')
  await ready(selected)
  await guide('End preview')
  await exit()
  await p.locator('#continue').waitFor()
  await button('continue')
  await ready(campaign)
  await p.locator('[data-touch="KeyQ"]').tap()
  await p.waitForFunction(()=>document.getElementById('age').textContent==='Future')
  await p.locator('[data-touch="KeyF"]').tap()
  await p.waitForFunction(()=>document.querySelector('#chronos span').textContent==='Stasis')
  await guide('Restart cycle')
  await play()
  await guide('Return to flight')
  // Replace the current sampler. The suspended flight must remain Archive.
  await p.locator('#previewList').selectOption('ocean')
  await button('previewGo')
  await ready('The Ocean Above')
  await checkProgress()
  await guide('Return to flight')
  await exit()
  await ready(campaign)
  assert.equal(await p.locator('#age').textContent(),'Future')
  assert.equal(await p.locator('#chronos span').textContent(),'Stasis')
  await shot('returned')
}
async function small({p,guide,play,hud,exit}){
  await guide()
  await play()
  await hud('portrait')
  await p.setViewportSize({width:568,height:320})
  await p.waitForFunction(()=>innerWidth>innerHeight)
  await hud('landscape')
  await guide('End preview')
  await exit()
  await p.locator('#preview').waitFor()
}
try{
  await run('shortcut',{},shortcut)
  await run('restore',{save:true},restore)
  await run('touch',{touch:true,width:320,height:568},small)
  await run('nested',{touch:true,width:360,height:640,save:true,query:'?preview=penumbra'},nested)
  await run('portable',{offline:true,width:640,height:360},shortcut)
  await run('portable-nested',{offline:true,touch:true,save:true,width:320,height:568,query:'?chapter=penumbra'},nested)
  assert.ok(report.runs.length,'No cases matched CASE='+process.env.CASE)
}finally{await browser.close()}
