// Verify the packaged page via a private byte-range server or offline WebKit.
// Browser diagnostics and screenshots go to the second argument only.
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {createReadStream,statSync} from 'node:fs'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {webkit} from 'playwright-core'
import {launch} from '../../browser.mjs'

const [folder,dest]=process.argv.slice(2)
if(!dest||resolve(dest)===resolve(folder))throw Error('Usage: node tools/eclipse/screen/verify.mjs EDITION SCRATCH')
const offline=process.env.OFFLINE==='1',room='Screening-Room.html',player='NULL-DIVINITY-Penumbra.html'
const out=join(resolve(dest),offline?'disk':'web'),root=resolve(folder)
await mkdir(out,{recursive:true})
const bytes=await readFile(join(root,room),'utf8')
assert(Buffer.byteLength(bytes)<3_000_000)
const {films,chapters,hz}=JSON.parse(bytes.match(/<script type="application\/json" id="data">(.+?)<\/script>/s)[1])
assert.equal(hz,60)
assert.deepEqual(['reveal','cuts','alcyone'].map(id=>films[id].samples.length),[5400,11520,11100])
assert.deepEqual(['reveal','cuts','alcyone'].map(id=>films[id].rows.length),[33,54,19])
assert(films.alcyone.rows.every(r=>r.source==='mirrors'))
const movies=['Penumbra-1080p60.mp4','Penumbra-4K60.mp4','All-Chapters.mp4','Alcyone.mp4']
assert.deepEqual(Object.values(films).flatMap(f=>f.files.map(m=>m.file)).sort(),movies.slice().sort())
for(const file of movies)assert(statSync(join(root,file)).isFile())
let server,base=pathToFileURL(root+'/').href
const missing='missing/'
if(!offline){
  server=createServer((req,res)=>{
    const name=new URL(req.url,'http://127.0.0.1').pathname.slice(1)
    if(name===room||name===missing+room){
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'})
      res.end(bytes)
      return
    }
    if(!movies.includes(name)){res.writeHead(404);res.end();return}
    const path=join(root,name),length=statSync(path).size
    const r=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'')
    const first=r?+r[1]:0,last=r?.[2]?Math.min(length-1,+r[2]):length-1
    if(last<first){res.writeHead(416,{'Content-Range':'bytes */'+length});res.end();return}
    res.setHeader('Accept-Ranges','bytes')
    res.setHeader('Content-Length',last+1-first)
    res.setHeader('Content-Type','video/mp4')
    if(r)res.setHeader('Content-Range','bytes '+first+'-'+last+'/'+length)
    res.writeHead(r?206:200)
    if(req.method==='HEAD'){res.end();return}
    const stream=createReadStream(path,{start:first,end:last})
    res.on('close',()=>stream.destroy())
    stream.on('error',()=>res.destroy())
    stream.pipe(res)
  })
  await new Promise((yes,no)=>{server.on('error',no);server.listen(0,'127.0.0.1',yes)})
  base='http://127.0.0.1:'+server.address().port+'/'
}else{
  await mkdir(join(out,missing),{recursive:true})
  await writeFile(join(out,missing,room),bytes)
}

const pad=n=>String(n).padStart(2,'0')
const code=n=>[Math.floor(n/3600),Math.floor(n/60)%60,n%60].map(pad).join(':')
const shots=Object.values(films).reduce((n,f)=>n+f.rows.length,0)
const report={passed:false,offline,bytes:Buffer.byteLength(bytes),shots:0,markers:0,profiles:[],missing:[],checks:[],
  media:[],errors:[],remote:[]}
process.env.LP_NUM_THREADS??='1'
let b,p,name,expected,testingFailure=false
const photo=tag=>p.screenshot({path:join(out,tag+'.jpg'),quality:91,fullPage:true})
async function load(id,copy=0){
  name=id
  expected=films[id]
  const entry=expected.files[copy]
  await p.waitForFunction(path=>{
    const film=document.querySelector('video')
    return film?.currentSrc.endsWith(path)&&(film.error||film.readyState>0)
  },entry.file)
  const actual=await p.evaluate(()=>{
    const v=document.querySelector('video'),c=v.textTracks[0]
    return {size:[v.videoWidth,v.videoHeight],seconds:v.duration,file:v.getAttribute('src'),error:v.error?.message||null,
      controls:v.controls,cues:Array.from(c?.cues||[]).map(c=>[Math.round(c.startTime*1000),Math.round(c.endTime*1000),c.text]),
      picture:v.parentElement.children.length,poster:v.poster.startsWith('data:image/webp;'),direct:document.querySelector('#mp4').href}
  })
  assert.equal(actual.error,null,JSON.stringify({...actual,cues:actual.cues.length}))
  assert.equal(actual.file,entry.file)
  assert.equal(await p.locator('[data-film="'+id+'"] small').innerText(),code(expected.samples.length).slice(0,5))
  assert(actual.controls&&actual.picture===1&&actual.poster&&actual.direct.endsWith(entry.file))
  assert.deepEqual(actual.size,[entry.width,entry.height])
  assert(Math.abs(actual.seconds-expected.samples.length/60)<.05)
  assert.deepEqual(actual.cues,expected.captions)
  assert.equal(await p.locator('#list button').count(),expected.rows.length)
  assert.equal(await p.locator('#lines button').count(),expected.captions.length)
  assert.equal(await p.locator('#jump option').count(),expected.chapters.length+1)
  assert.equal(await p.locator('#failure').isVisible(),false)
  for(const [selector,ext] of [['#captions','en'],['#chapterFile','chapters']]){
    const data=await p.locator(selector).getAttribute('href')
    const original=await readFile(new URL('../captions/'+id+'.'+ext+'.vtt',import.meta.url),'utf8')
    assert.equal(decodeURIComponent(data.slice(data.indexOf(',')+1)).trim(),original.replace(/\r\n/g,'\n').trim())
  }
  report.media.push({name,file:entry.file,dimensions:actual.size,seconds:actual.seconds,cues:actual.cues.length})
  console.log('Opened',entry.file,actual.size.join('×'),actual.cues.length,'cues')
}
async function settle(n){
  await p.waitForFunction(f=>{
    const v=document.querySelector('video')
    return v.readyState>=2&&!v.seeking&&Math.abs(v.currentTime*60-f)<1.01
  },n)
  const s=await p.evaluate(()=>{
    const $=id=>document.getElementById(id)
    return {frame:+$('scrub').value,time:$('counter').textContent,world:$('world').textContent,local:$('clock').textContent,
      mode:$('mode').textContent,age:$('age').textContent,speed:$('speed').textContent,title:$('title').textContent,
      label:$('clockName').textContent,description:$('clockState').textContent,link:$('visit').getAttribute('href'),
      gold:$('secondImage').hidden?null:$('gold').textContent,goldState:$('goldState').textContent,
      selected:document.querySelector('#list [aria-current="true"] span span')?.textContent,
      captions:$('cc').getAttribute('aria-pressed'),keys:$('keys').textContent,paused:$('film').paused}
  })
  assert.equal(s.frame,n,name+' '+JSON.stringify(s))
  const row=expected.rows.find(r=>n>=r.offset&&n<r.offset+r.end-r.start)
  const [world,mode,age,,speed,,dial,,mortal]=expected.samples[n]
  const [chapter]=chapters[row.chapter]
  const query=chapter===null?'?chapter=penumbra':chapter>15?'?chapter='+chapter:''
  assert.equal(s.time,code(n))
  assert.equal(s.world,world.toFixed(3))
  const [step,elapsed,blue,gold]=expected.glass[n]||[]
  const reading=step===1?elapsed:step>=2&&step<=5?blue:
    dial??expected.moments[n]?.[0]??(n-(name==='alcyone'?0:row.offset))/60
  assert.equal(s.local,reading<0?'—':reading.toFixed(3))
  assert.equal(s.gold,step>=2&&step<=4?(gold<0?'—':gold.toFixed(3)):null)
  if(step===1)assert.equal(s.label,'Suit camera')
  if(step>=2&&step<=4)assert.equal(s.label,'Blue mirror')
  if(step===5)assert.equal(s.label,'One image')
  assert.equal(s.mode,{'-1':'Reversing',0:'Flowing',1:'Stopped',2:'Accelerated'}[mode])
  assert.equal(s.speed,speed.toFixed(1))
  assert.equal(s.age,mortal?'Mortal':['Past','Present','Future'][age])
  assert.equal(s.title,row.title)
  assert.equal(s.selected,s.title)
  assert.equal(s.link,player+query)
  assert(s.paused)
  return s
}
async function seek(n){
  await p.evaluate(f=>{const r=document.getElementById('scrub');r.value=String(f);r.dispatchEvent(new Event('input'))},n)
  return settle(n)
}
async function profile(width,height){
  await p.setViewportSize({width,height})
  const result=await p.evaluate(()=>{
    const box=id=>document.querySelector(id).getBoundingClientRect()
    const v=box('video'),i=box('#index'),a=box('#viewer'),list=document.getElementById('list')
    return {width:innerWidth,overflow:document.documentElement.scrollWidth-innerWidth,
      aspect:v.width*9/16-v.height,indexHeight:i.height,playerHeight:a.height,scroll:list.scrollHeight-list.clientHeight,
      stable:box('.transport').top>=v.bottom-1&&box('#meters').top>=v.bottom}
  })
  assert(result.overflow<2&&Math.abs(result.aspect)<1&&result.stable&&result.scroll>0,JSON.stringify(result))
  if(width>940)assert(Math.abs(result.indexHeight-result.playerHeight)<1)
  report.profiles.push(result)
}
async function exercise(id){
  if(name!==id){
    await p.click('[data-film="'+id+'"]')
    await load(id)
  }
  for(const [i,row] of expected.rows.entries()){
    await p.locator('#list button').nth(i).click()
    await settle(row.offset)
    report.shots++
  }
  for(const [frame] of expected.chapters){
    await p.selectOption('#jump',String(frame))
    await settle(frame)
    report.markers++
  }
  await seek(expected.samples.length-1)
  assert(await p.locator('#next').isDisabled())
  assert(await p.locator('#forward').isDisabled())
  await p.click('#transcript summary')
  const [start]=expected.captions[2]
  await p.locator('#lines button').nth(2).click()
  await settle(Math.round(start*.06))
  await p.click('#transcript summary')
  await p.evaluate(()=>scrollTo(0,0))
  console.log(name,'verified',expected.rows.length,'cuts or sections and',expected.chapters.length,'chapter markers')
}
async function playback(){
  await p.click('#toggle')
  await p.waitForFunction(()=>+document.getElementById('scrub').value>8&&!document.querySelector('video').paused)
  await p.keyboard.press('k')
  await p.waitForFunction(()=>document.querySelector('video').paused)
}
try{
  b=offline?await webkit.launch():await launch()
  report.browser=b.version()
  p=await b.newPage({offline,hasTouch:true,viewport:{width:1440,height:960},reducedMotion:'reduce'})
  p.setDefaultTimeout(60000)
  p.on('pageerror',e=>report.errors.push(e.message.slice(0,300)))
  p.on('console',m=>{if(m.type()==='error'&&!testingFailure)report.errors.push(m.text().slice(0,300))})
  p.on('request',r=>{
    if(/^https?:/.test(r.url())&&(offline||!r.url().startsWith(base)))report.remote.push(r.url().slice(0,160))
  })
  await p.goto(base+room,{waitUntil:'domcontentloaded'})
  await load('reveal')
  await p.evaluate(()=>document.fonts.ready)
  await p.waitForFunction(()=>Array.from(document.querySelectorAll('#list img')).every(i=>i.complete&&i.naturalWidth>0))
  for(const width of [1920,1440,1280,1150,1024,941,940,820,768,755,600,570,430,390,360,320]){
    await profile(width,width>820?960:820)
    if(width===1440||width===390)await photo('player-'+width)
  }
  await p.tap('#forward')
  await settle(1)
  await p.tap('#back')
  await settle(0)
  await p.tap('#list button:nth-child(2)')
  await settle(expected.rows[1].offset)
  await p.setViewportSize({width:1280,height:850})
  await p.evaluate(()=>scrollTo(0,0))
  await p.click('#prev')
  await settle(0)
  await playback()
  const firstStop=expected.samples.findIndex(s=>s[1]===1)
  const live=await seek(firstStop-1)
  await p.click('#forward')
  const frozen=await settle(firstStop)
  await p.keyboard.press('ArrowRight')
  const next=await settle(firstStop+1)
  assert.equal(live.mode,'Flowing')
  assert.equal(frozen.mode,'Stopped')
  assert.equal(next.world,frozen.world)
  assert.notEqual(next.local,frozen.local)
  report.checks.push({live,frozen,next})
  await p.keyboard.press('ArrowLeft')
  await settle(firstStop)
  await p.keyboard.press(']')
  await settle(expected.rows[1].offset)
  await p.keyboard.press('[')
  await settle(0)
  await p.click('#cc')
  const [a,c]=expected.captions[1]
  const captionFrame=Math.floor((a+c)*.03)
  assert.equal((await seek(captionFrame)).captions,'true')
  await p.waitForFunction(()=>document.querySelector('video').textTracks[0].activeCues?.length)
  await p.selectOption('#rate','0.5')
  await p.selectOption('#copy','1')
  await load('reveal',1)
  assert.equal((await settle(captionFrame)).captions,'true')
  assert.equal(await p.evaluate(()=>document.querySelector('video').playbackRate),.5)
  await p.evaluate(()=>{document.querySelector('video').playbackRate=.75})
  await p.waitForFunction(()=>document.getElementById('rate').value==='0.75')
  await p.click('[data-film="alcyone"]')
  await load('alcyone')
  await p.click('[data-film="reveal"]')
  await load('reveal',1)
  await seek(captionFrame)
  await p.selectOption('#copy','0')
  await load('reveal')
  await settle(captionFrame)
  await p.click('#cc')
  assert.equal(await p.locator('#cc').getAttribute('aria-pressed'),'false')
  await p.selectOption('#rate','1')
  await exercise('reveal')
  await exercise('cuts')
  assert.equal(await p.evaluate(()=>document.querySelector('[data-target="alcyone"]').disabled),true)
  await exercise('alcyone')
  assert.equal(report.shots,shots)
  const split=await seek(4650)
  assert.equal(split.label,'Seed clock')
  assert.equal(split.mode,'Stopped')
  await p.evaluate(()=>scrollTo(0,0))
  await photo('split')
  for(const id of ['reveal','cuts','alcyone']){
    await p.click('[data-target="'+id+'"]')
    await load(id)
    const row=films[id].rows.find(r=>r.match==='mirrors'&&r.start<=4650&&r.end>4650)
    const same=await settle(row.offset+4650-row.start)
    assert.equal(same.local,split.local)
    assert.equal(same.world,split.world)
    report.checks.push(same)
  }
  assert.equal((await seek(7286)).description,'First signal')
  assert.equal((await seek(7384)).description,'Second signal')
  const exposure=await seek(8406)
  assert.equal(exposure.description,'Recording')
  assert.equal(exposure.keys,'Inspect')
  assert.equal((await seek(8512)).keys,'Fire')
  const blue=await seek(9358)
  assert.equal(blue.goldState,'In flight')
  assert.equal(blue.gold,'—')
  const back=await seek(9991)
  assert.equal(back.mode,'Reversing')
  assert(+back.local>+back.gold)
  const before=await seek(10200),lent=await seek(10280),aligned=await seek(10345)
  assert.equal(lent.description,'Time lent')
  assert.equal(lent.goldState,'Stopped')
  assert.equal(before.world,lent.world)
  assert.equal(before.gold,lent.gold)
  assert(+before.local<+lent.local&&+lent.local<+lent.gold)
  assert.equal(aligned.description,'In sync')
  assert.equal(aligned.local,aligned.gold)
  assert.equal((await seek(10483)).description,'In sync')
  report.checks.push({exposure,blue,back,before,lent,aligned})
  await seek(10280)
  await p.evaluate(()=>scrollTo(0,0))
  for(const width of [1440,1024,941,768,571,570,390,320]){
    await profile(width,width>820?960:820)
    if(width===1440||width===390)await photo('mirrors-'+width)
  }
  await p.setViewportSize({width:1280,height:850})
  for(const id of ['reveal','cuts','alcyone']){
    await p.click('[data-target="'+id+'"]')
    await load(id)
    const row=films[id].rows.find(r=>r.source==='mirrors'&&r.start<=10280&&r.end>10280)
    const same=await settle(row.offset+10280-row.start)
    assert.equal(same.local,lent.local)
    assert.equal(same.gold,lent.gold)
    assert.equal(same.world,lent.world)
    report.checks.push(same)
  }
  await p.goto(base+room+'?film=cuts&shot=18',{waitUntil:'domcontentloaded'})
  await load('cuts')
  await settle(expected.rows[17].offset)
  await p.waitForFunction(()=>document.fonts.status==='loaded')
  await photo('all-chapters')
  testingFailure=true
  await p.goto(offline?pathToFileURL(join(out,missing,room)).href:base+missing+room,{waitUntil:'domcontentloaded'})
  for(const file of movies){
    await p.waitForFunction(file=>!document.getElementById('failure').hidden&&document.getElementById('error').textContent.includes(file),file)
    assert((await p.locator('#direct').getAttribute('href')).endsWith(file))
    assert(await p.locator('#toggle').isDisabled())
    report.missing.push(file)
    if(file===movies[0])await p.click('#alternate')
    if(file===movies[1])await p.click('[data-film="cuts"]')
    if(file===movies[2])await p.click('[data-film="alcyone"]')
  }
  await photo('missing-film')
  assert.deepEqual(report.remote,[])
  assert.deepEqual(report.errors,[])
  report.passed=true
}finally{
  if(p&&!report.passed){
    await photo('failure').catch(()=>{})
    console.log('Decoder state',await p.evaluate(()=>{
      const v=document.querySelector('video')
      return {file:v?.currentSrc,at:v?.currentTime,ready:v?.readyState,seeking:v?.seeking,error:v?.error?.message,
        caption:document.getElementById('error')?.textContent}
    }).catch(()=>null),report.errors)
  }
  await b?.close()
  server?.close()
  await writeFile(join(out,'screening-room.json'),JSON.stringify(report,null,2)+'\n')
  console.log(out,report.shots,'shots or sections,',report.markers,'chapters,',report.missing.length,'missing media cases. Passed',report.passed)
}
