import {writeFile,mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {setup,offline,out} from './harness.mjs'
await mkdir(out,{recursive:true})
const {base,browser}=await setup()
const label=(offline?'disk-':'http-')+'Screening-Room-'
const p=await browser.newPage({offline,viewport:{width:1440,height:960},reducedMotion:'reduce'})
const info={passed:false,browser:browser.version(),offline,remote:[],errors:[],profiles:[],cuts:[],movies:[]}
p.setDefaultTimeout(65000)
p.on('pageerror',e=>info.errors.push(e.message.slice(0,170)))
p.on('request',r=>{if(/^https?:/.test(r.url())&&(offline||!r.url().startsWith(base)))info.remote.push(r.url().slice(0,120))})
const photo=tag=>p.screenshot({path:out+'/'+label+tag+'.jpg',type:'jpeg',quality:88})
const settle=async(n)=>{
  await p.waitForFunction(n=>{
    const v=document.getElementById('film')
    return v.readyState>=2&&!v.seeking&&Math.abs(v.currentTime*60-n)<.93
  },n)
  const snap=await p.evaluate(()=>{
    const $=id=>document.getElementById(id)
    return {n:+$('scrub').value,t:$('film').currentTime,time:$('counter').textContent,
      title:$('title').textContent,link:$('visit').getAttribute('href'),world:$('world').textContent,
      owner:$('dialName').textContent,dial:$('dial').textContent,mode:$('mode').textContent,
      age:$('age').textContent,selected:document.querySelector('#list [aria-current="true"] span')?.textContent}
  })
  assert.equal(snap.n,n)
  assert.equal(snap.title,snap.selected)
  return snap
}
const measure=async(w,h)=>{
  await p.waitForFunction(w=>document.querySelector('video').videoWidth===w&&document.querySelector('video').readyState>0,w)
  const state=await p.evaluate(()=>{
    const v=document.querySelector('video')
    return {w:v.videoWidth,h:v.videoHeight,seconds:v.duration,cues:v.textTracks[0]?.cues?.length}
  })
  console.log('Decoder',state)
  assert.equal(state.h,h)
  assert(Math.abs(state.seconds-89.5)<.1)
  assert.equal(state.cues,27)
  info.movies.push(state)
}
const seek=async n=>{
  await p.evaluate(v=>{const scrub=document.getElementById('scrub');scrub.value=v;scrub.dispatchEvent(new Event('input'))},n)
  return await settle(n)
}
try{
  await p.goto(base+'Screening-Room.html',{waitUntil:'domcontentloaded'})
  await p.evaluate(()=>document.fonts.ready)
  const shots=await p.evaluate(()=>JSON.parse(document.getElementById('telemetry').textContent).shots)
  assert.equal(shots.length,24)
  assert.equal(await p.locator('#list button').count(),24)
  await measure(1920,1080)
  await p.click('#toggle')
  await p.waitForFunction(()=>+document.getElementById('scrub').value>10)
  await p.keyboard.press('k')
  await p.waitForFunction(()=>document.querySelector('video').paused)
  const before=await seek(13)
  assert.equal(before.mode,'Flowing')
  await p.click('#forward')
  const held=await settle(14)
  assert.equal(held.mode,'Stopped')
  await p.keyboard.press('ArrowRight')
  const next=await settle(15)
  assert.equal(next.world,held.world)
  assert.notEqual(next.dial,held.dial)
  await p.click('#back')
  await settle(14)
  await p.keyboard.press('ArrowLeft')
  await settle(13)
  info.clock={before,held,next}
  await p.click('#cc')
  assert.equal(await p.locator('#cc').getAttribute('aria-pressed'),'true')
  await seek(204)
  await p.waitForFunction(()=>document.querySelector('video').textTracks[0].activeCues?.length>0)
  await p.keyboard.press('c')
  assert.equal(await p.locator('#cc').getAttribute('aria-pressed'),'false')
  for(const width of [1440,1120,1001,839,768,721,600,420,390,360,320]){
    await p.setViewportSize({width,height:width>720?960:844})
    const layout=await p.evaluate(()=>{
      const video=document.querySelector('video').getBoundingClientRect()
      return {width:innerWidth,overflow:document.documentElement.scrollWidth-innerWidth,w:video.width,h:video.height,
        top:video.top,bottom:video.bottom}
    })
    assert(layout.overflow<=1&&layout.w<=width+1&&Math.abs(16*layout.h/9-layout.w)<1,JSON.stringify(layout))
    info.profiles.push(layout)
    if(width===1440||width===390)await photo(width)
  }
  await p.setViewportSize({width:1280,height:900})
  await p.keyboard.press(']')
  await settle(shots[1].offset)
  await p.keyboard.press('[')
  await settle(0)
  for(const [index,s] of shots.entries()){
    await p.locator('#list button').nth(index).click()
    const cut=await settle(s.offset)
    assert.equal(cut.title,s.name)
    assert(cut.link.endsWith('?chapter='+(16+s.chapter)))
    info.cuts.push(cut)
    if(index===18)await photo('brood')
    console.log(index+1,cut.time,cut.title)
  }
  const last=await seek(5369)
  assert.equal(last.age,'Mortal')
  assert.equal(last.time,'01:29:29')
  for(let chapter=4;chapter>=0;chapter--){
    const entry=shots.find(s=>s.chapter===chapter)
    await p.locator('#chapters button').nth(chapter).click()
    await settle(entry.offset)
  }
  await p.click('#next')
  await settle(shots[1].offset)
  await p.click('#prev')
  await settle(0)
  await seek(4430)
  await p.selectOption('#copy','Reveal-720p60.mp4')
  await measure(1280,720)
  await settle(4430)
  await p.click('#toggle')
  await p.waitForFunction(()=>+document.getElementById('scrub').value>4434)
  await p.keyboard.press('k')
  await p.waitForFunction(()=>document.querySelector('video').paused)
  await seek(3130)
  await p.selectOption('#copy',{index:0})
  await measure(1920,1080)
  await settle(3130)
  assert.deepEqual(info.errors,[])
  assert.deepEqual(info.remote,[])
  info.passed=true
}finally{
  if(!info.passed){
    await photo('debug').catch(()=>{})
    console.log('STATE',await p.evaluate(()=>{const v=document.querySelector('video');return [v.currentTime,v.readyState,v.seeking,v.error?.message,document.getElementById('scrub').value]}).catch(()=>null),info.errors)
  }
  await browser.close()
  await writeFile(out+'/'+label+'audit.json',JSON.stringify(info,null,2)+'\n')
  console.log('PROFILES',info.profiles.length,'CUTS',info.cuts.length,'PASS',info.passed)
}
