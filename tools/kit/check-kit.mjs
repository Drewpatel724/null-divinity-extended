import {writeFile,mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {setup,offline,out} from './harness.mjs'
await mkdir(out,{recursive:true})
const file=process.env.PAGE||'START-HERE.html'
assert(['Flight-Guide.html','Studio-Notes.html','START-HERE.html'].includes(file))
const {base,browser}=await setup()
const label=(offline?'disk-':'http-')+file.split('.')[0]+'-'
const p=await browser.newPage({offline,viewport:{width:1440,height:900},reducedMotion:'reduce'})
const errors=[],warnings=[],external=[]
p.setDefaultTimeout(60000)
p.on('pageerror',e=>errors.push(e.message.slice(0,230)))
p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,210));else if(m.type()==='warning')warnings.push(m.text().slice(0,210))})
p.on('response',r=>{if(r.status()>=400)errors.push([r.url().slice(0,190),r.status()])})
p.on('request',r=>{if(r.url().startsWith('http')&&!r.url().startsWith(base))external.push(r.url().slice(0,230))})
const info={file,browser:browser.version(),offline,errors,warnings,external,profiles:[]}
const shot=async(suffix,fullPage=false)=>p.screenshot({path:out+'/'+label+suffix+'.jpg',type:'jpeg',quality:87,fullPage,animations:'disabled',timeout:80000})
const afterPaint=()=>p.evaluate(async()=>{
  await document.fonts.ready
  await new Promise(y=>requestAnimationFrame(()=>requestAnimationFrame(y)))
})
try{
 await p.goto(base+file)
 await p.evaluate(async()=>{
   const imgs=[...document.querySelectorAll('img[src]')]
   for(const i of imgs)i.loading='eager'
   return Promise.all(imgs.map(i=>i.decode()))
 })
 await afterPaint()
 let widths=[1440,1024,850,1280,912,768,640,390,375,320]
 if(process.env.QUICK)widths=[1440,390]
 if(process.env.WIDTHS)widths=process.env.WIDTHS.split(',').map(Number)
 for(const width of widths){
  const height=width>=1024?Math.floor(width*.625):width>430?1000:850
  await p.setViewportSize({width,height})
  await afterPaint()
  const m=await p.evaluate(()=>({
    wide:document.documentElement.scrollWidth>innerWidth+1,
    uncontained:[...document.querySelectorAll('body *')].filter(n=>{
      if(!n.offsetWidth||n.tagName==='SCRIPT'||n.classList.contains('sr-only'))return false
      if(n.closest('pre,.tablewrap,.tableWrap,.rail,.scroll, .scrollable, #home figure'))return false
      const b=n.getBoundingClientRect()
      return b.right>innerWidth+1
    }).map(n=>[n.tagName,n.className,n.textContent.trim().slice(0,42)]).slice(0,4)
  }))
  info.profiles.push({width,height,...m})
  if([1440,390].includes(width))await shot(width,file==='START-HERE.html')
  else if([320,912,640,1024,1280].includes(width)&&process.env.PRINT)await shot(width)
  assert(!m.wide&&!m.uncontained.length,JSON.stringify({width,...m}))
 }
 if(file==='START-HERE.html'&&!process.env.QUICK){
  const tap=l=>p.locator(l).first().click()
  const sizes=[{width:1440,height:900},{width:390,height:844}]
  info.players=[]
  for(const size of sizes){
   await p.setViewportSize(size)
   await tap('.photo')
   await p.waitForSelector('#gallery[open]')
   for(let i=0;i<10;i++){
    await p.evaluate(()=>document.querySelector('#picture').decode())
    await afterPaint()
    const img=await p.locator('#picture').evaluate(el=>({w:el.naturalWidth,h:el.naturalHeight,src:el.src.split('/').pop()}))
    assert.equal(img.w,1920);assert.equal(img.h,1080)
    assert(img.src.startsWith(String(i+1).padStart(2,'0')+'-'))
    if(i===6)await shot('still-'+size.width)
    if(i%2)await tap('#next')
    else await p.keyboard.press('ArrowRight')
   }
   await p.keyboard.press('ArrowLeft')
   assert.match(await p.locator('#shotTitle').innerText(),/First Light/)
   await p.keyboard.press('Escape')
   await p.waitForSelector('#gallery',{state:'hidden'})
   await tap('.watch')
   await p.waitForSelector('#film[open]')
   await p.waitForFunction(()=>document.querySelector('video').currentTime>.20||document.querySelector('video').error)
   const meta=await p.evaluate(()=>{
     const v=document.querySelector('video')
     v.pause()
     return {w:v.videoWidth,h:v.videoHeight,time:v.currentTime,len:v.duration,cues:v.textTracks[0]?.cues?.length,error:v.error?.message}
   })
   info.players.push({size,meta})
   console.log(size,meta)
   assert(!meta.error,meta.error)
   {
    assert.equal(meta.cues,27);assert.equal(meta.len,89.5)
    await tap('#cc')
    console.log('TRACK',await p.evaluate(()=>[...document.querySelector('video').textTracks].map(t=>[t.mode,t.cues.length,[...t.cues].slice(0,2).map(c=>[c.startTime,c.endTime,c.text])])))
    assert.equal(await p.locator('#cc').getAttribute('aria-pressed'),'true')
    await p.evaluate(()=>{document.querySelector('video').currentTime=3.4})
    await p.waitForTimeout(400)
    console.log('SEEK',await p.evaluate(()=>{const v=document.querySelector('video');return [v.currentTime,v.readyState,v.seeking,v.seekable.length,[...v.textTracks].map(t=>[t.mode,t.activeCues?.length])]}))
    await p.waitForFunction(()=>!document.querySelector('video').seeking&&document.querySelector('video').textTracks[0].activeCues?.length>0,null,{timeout:24000})
    await afterPaint();await shot('film-'+size.width)
    for(const t of [10.35,33.25,52.15,76.3,0]){
     const a=p.locator('[data-seek="'+t+'"]')
     await a.click()
     await p.waitForFunction(t=>{
       const v=document.querySelector('video')
       return !v.seeking&&v.currentTime>=t&&Math.abs(v.currentTime-t)<1.9
     },t)
     await p.evaluate(()=>document.querySelector('video').pause())
     assert.equal(await a.getAttribute('aria-current'),'true')
    }
    await tap('#cc')
   }
   await tap('#film [data-close]')
   await p.waitForFunction(()=>document.querySelector('video').paused)
  }
  const links=await p.locator('.chapters article a').evaluateAll(els=>els.map(el=>el.getAttribute('href')))
  assert.deepEqual(links,[16,17,18,19,20].map(i=>'NULL-DIVINITY-The-Second-Hand.html?chapter='+i))
  info.gallery=20
  info.previews=links.length
 }
 if(file==='Flight-Guide.html'){
   await p.setViewportSize({width:390,height:845})
   await p.locator('#contents').selectOption('suit-controls')
   await afterPaint();await shot('controls')
   await p.locator('#spoilers summary').click()
   await p.locator('#spoilers h3').first().waitFor()
   await shot('help')
 }
 if(file==='Studio-Notes.html'){
  const p0=await p.evaluate(()=>[...document.querySelectorAll('a[href^="#"]')].filter(a=>!document.getElementById(a.hash.slice(1))).map(a=>a.hash))
  assert.deepEqual(p0,[])
  await p.setViewportSize({width:1440,height:960})
  await p.locator('.sidebar a[href="#bench"]').click()
  await afterPaint();await shot('bench')
  await p.locator('[data-mode="cinematic"]').click()
  assert.equal(await p.locator('.pacing b').first().textContent(),'5.12 ms')
  await p.locator('[data-mode="auto"]').click()
  assert.equal(await p.locator('.pacing b').first().textContent(),'4.83 ms')
  await p.setViewportSize({width:390,height:845})
  await p.locator('#contents').selectOption('evidence')
  await afterPaint();await shot('evidence')
  const current=p.locator('#flight-reader .sample-view:not([hidden])')
  for(const width of [390,1120,320]){
    await p.setViewportSize({width,height:width>720?940:846})
    await p.evaluate(()=>document.getElementById('flight-reader').scrollIntoView())
    const titles=new Set()
    for(let i=0;i<28;i++){
      await p.locator('#flight-pick').selectOption(String(i))
      await current.locator('img').evaluate(el=>el.decode())
      await afterPaint()
      assert.equal(await current.getAttribute('id'),'flight-'+i)
      titles.add(await current.locator('.frame-number').innerText())
      assert(await current.evaluate(el=>el.scrollWidth<=el.clientWidth+1))
      if(i===15&&width!==320)await shot('route-'+width)
    }
    assert.equal(titles.size,20)
    await p.click('#later')
    assert.equal(await current.getAttribute('id'),'flight-0')
    await p.click('#earlier')
    assert.equal(await current.getAttribute('id'),'flight-27')
    await p.locator('.readback').focus()
    await p.keyboard.press('ArrowLeft')
    assert.equal(await current.getAttribute('id'),'flight-26')
    await p.keyboard.press('Home')
    assert.equal(await current.getAttribute('id'),'flight-0')
    await p.evaluate(()=>document.querySelector('#story-the-wrong-side-of-aster').scrollIntoView())
    await afterPaint()
    if(width===1120)await shot('berth')
    const shore=p.locator('#shore')
    const moments=shore.locator('option')
    const count=await moments.count()
    const active=shore.locator('.shore-pair:not([hidden])')
    const visible=active.locator('figure:not([hidden])')
    assert(count>=3)
    for(let i=0;i<count;i++){
      await shore.locator('select').selectOption(String(i))
      const buttons=active.locator('button')
      await afterPaint()
      const check=async side=>{
        assert.equal(await visible.count(),1)
        assert.equal(await visible.getAttribute('id'),'shore-frame-'+i+'-'+side)
        assert.equal(await buttons.nth(side).getAttribute('aria-pressed'),'true')
        assert.equal(await buttons.nth(1-side).getAttribute('aria-pressed'),'false')
        assert.equal(await active.getAttribute('data-time'),await shore.locator('time').innerText())
        const note=await active.locator('.shore-note').innerText()
        assert(i===0?note.startsWith('Two approaches'):note==='Same position and aim')
        assert(await shore.evaluate(el=>el.scrollWidth<=el.clientWidth+1))
        return visible.locator('img').evaluate(async img=>{
          await img.decode()
          if(img.naturalWidth!==960||img.naturalHeight!==540||!img.alt)throw Error('Pier image incomplete')
          return img.src.length+':'+img.src.slice(8500,8800)
        })
      }
      const original=await check(0)
      await buttons.nth(1).click()
      assert.notEqual(await check(1),original)
      await buttons.nth(1).focus()
      await p.keyboard.press('ArrowLeft')
      assert.equal(await check(0),original)
      if(i===0&&width!==320){
        await shore.evaluate(el=>el.scrollIntoView())
        await afterPaint()
        await shot('pier-'+width)
      }
    }
    info.shore={pairs:count,profiles:[390,1120,320]}
  }
  info.flight={chapters:20,frames:28,profiles:[390,1120,320]}
 }
 assert.deepEqual(external,[])
 assert.deepEqual(errors,[])
 info.passed=true
}finally{
 await browser.close()
 await writeFile(out+'/'+label+'audit.json',JSON.stringify(info,null,2)+'\n')
 console.log('PROFILES',info.profiles.length,'ERRORS',errors.slice(0,3),'PASS',info.passed)
}
