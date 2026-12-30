// Exercise local playback and map-only navigation in separate directories.
// The proxy is generated in scratch. Never write a movie to the edition.
import {strict as assert} from 'node:assert'
import {execFileSync} from 'node:child_process'
import {createServer} from 'node:http'
import {createReadStream,statSync} from 'node:fs'
import {readFile,writeFile,mkdir,symlink,lstat} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {webkit} from 'playwright-core'
import {launch} from '../../browser.mjs'
const [edition,scratch]=process.argv.slice(2)
if(!scratch||resolve(edition)===resolve(scratch))throw Error('Expected EDITION and a separate SCRATCH directory')
const offline=process.env.OFFLINE==='1',page='Logbook.html',file='Passage.mp4'
const movie=process.env.CAMPAIGN_MOVIE
const dir=resolve(scratch,movie?'campaign':'reference',offline?'disk':'web')
const path=join(dir,'linked',file),missing=join(dir,'map'),source=join(dir,'linked')
await mkdir(missing,{recursive:true});await mkdir(source,{recursive:true})
const html=await readFile(join(edition,page),'utf8')
const {trace,stride,frames,hz,chapters,timers}=JSON.parse(html.match(/<script id="data" type="application\/json">(.+?)<\/script>/s)[1])
const raw=Buffer.from(trace,'base64')
assert.equal(raw.length,stride*frames)
assert.equal(hz,60);assert.equal(chapters.length,20)
assert(Buffer.byteLength(html)<4e6)
for(const folder of [missing,source])await writeFile(join(folder,page),html)
function proxy(name,n){
  execFileSync('ffmpeg',['-nostdin','-y','-loglevel','error','-threads','1','-filter_threads','1',
    '-f','lavfi','-i','testsrc2=size=160x90:rate=60','-frames:v',String(n),'-c:v','libx264',
    '-threads','1','-preset','ultrafast','-crf','34','-video_track_timescale','60000','-movie_timescale',
    '60000','-g','120','-movflags','+faststart',name])
}
// Use a fresh scratch directory for the real movie. Symlinks avoid copying
// this 18-minute file between the two isolated player verification trees.
if(movie){
  assert.equal(statSync(resolve(movie)).isFile(),true)
  const existing=await lstat(path).catch(e=>{if(e.code!=='ENOENT')throw e})
  if(existing){
    assert.ok(existing.isSymbolicLink())
    assert.deepEqual(statSync(path).ino,statSync(resolve(movie)).ino)
    assert.deepEqual(statSync(path).dev,statSync(resolve(movie)).dev)
  }else await symlink(resolve(movie),path)
}else proxy(path,frames)
const wrong=join(dir,'short.mp4')
proxy(wrong,12)
let server,base=pathToFileURL(dir+'/').href
if(!offline){
  server=createServer((req,res)=>{
    const url=new URL(req.url,'http://127.0.0.1').pathname
    if(url==='/linked/'+page||url==='/map/'+page){
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'})
      res.end(html);return
    }
    if(url!=='/linked/'+file){res.writeHead(404);res.end();return}
    const length=statSync(path).size,r=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'')
    const first=r?+r[1]:0,last=r?.[2]?Math.min(+r[2],length-1):length-1
    if(last<first){res.writeHead(416);res.end();return}
    res.setHeader('Accept-Ranges','bytes');res.setHeader('Content-Length',last-first+1)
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
}
let browser,p
const report={offline,media:movie?'campaign':'timing reference',passed:false,bytes:Buffer.byteLength(html),frames,marks:0,attachedMarks:0,checks:[],errors:[],external:[]}
const shot=tag=>p.screenshot({path:join(dir,tag+'.png'),fullPage:true})
function pass(test){
  report.checks.push(test)
  console.log('OK',test)
}
async function open(where,query=''){
  await p.goto(base+where+'/'+page+query,{waitUntil:'domcontentloaded'})
  await p.evaluate(()=>document.fonts.ready)
  await p.waitForFunction(()=>document.querySelector('#title').textContent)
}
async function settle(frame,linked=false){
  await p.waitForFunction(([n,film])=>{
    const v=document.querySelector('video')
    return +document.querySelector('#scrub').value===n&&(!film||v&&v.readyState>=2&&!v.seeking&&Math.abs(v.currentTime*60-n)<.96)
  },[frame,linked])
  const result=await p.evaluate(()=>{
    const text=id=>document.getElementById(id).textContent
    return {title:text('title'),world:text('world'),clock:text('clock'),speed:text('speed'),status:text('mode'),
      time:text('time'),label:text('clockState'),frame:text('frame'),which:document.getElementById('visit').getAttribute('href'),
      nav:document.querySelector('#ring [aria-current="true"]').textContent,
      event:document.querySelector('#stops [aria-current="true"] span:last-child')?.textContent}
  })
  const ci=chapters.findIndex(c=>frame<c.end),c=chapters[ci]
  const i=frame*stride
  const world=raw.readUIntLE(i+30,3)/10000,speed=raw.readUInt16LE(i+33)/100,flags=raw.readUInt16LE(i+35)
  const local=timers.find(t=>frame>=t.start&&frame<t.start+t.ticks.length)
  const pad=n=>String(n).padStart(2,'0')
  const suffix=ci>=15?'?chapter='+(ci+1):''
  assert.equal(result.which,'NULL-DIVINITY-Penumbra.html'+suffix)
  assert.equal(result.title,c.title);assert.equal(result.nav,pad(ci+1))
  assert.equal(result.time,[Math.floor(frame/3600),Math.floor(frame/60)%60,frame%60].map(pad).join(':'))
  assert.equal(result.frame,'Frame '+frame.toLocaleString('en-US'))
  assert.equal(result.world,world.toFixed(3));assert.equal(result.speed,speed.toFixed(1))
  assert.equal(result.status,['Reversing','Flowing','Stopped','Accelerated'][(flags>>9)&3])
  assert.equal(result.label,local?'Time lent':flags&8192?'Mortal':['Past','Present','Future'][(flags>>11)&3])
  assert.equal(result.clock,(local?(local.ticks[frame-local.start]/1e4):((frame-c.frame)/hz)).toFixed(3))
  assert.equal(result.event,c.marks.filter(m=>m[0]<=frame).at(-1)?.[2])
}
async function profiles(linked){
  for(const width of [1920,1440,1280,1024,941,940,768,700,540,430,390,360,320]){
    await p.setViewportSize({width,height:width>720?900:780})
    await p.waitForFunction(()=>{
      const c=document.querySelector('#chart')
      return c.width===c.clientWidth&&c.height===c.clientHeight
    })
    const result=await p.evaluate(()=>{
      const el=s=>document.querySelector(s).getBoundingClientRect()
      const box=el('#chart')
      const blocked=Array.from(document.querySelectorAll('#ring button')).filter(item=>{
        if(!item.offsetWidth)return false
        const r=item.getBoundingClientRect()
        return r.x<box.x-1||r.y<box.y-1||r.right>box.right+1||r.bottom>box.bottom+1
      })
      return [document.documentElement.scrollWidth,blocked.length,el('#toggle').height,el('#plot').height]
    })
    assert(result[0]<=width&&result[1]===0&&result[2]>=36&&result[3]>=100,JSON.stringify([width,result]))
    if(width===1440||width===390)await shot((linked?'proxy-':'map-')+width)
  }
  await p.setViewportSize({width:1280,height:850})
  pass((linked?'Movie':'Map')+' layout at 13 widths')
}
async function navigate(linked){
  for(const [n,c] of chapters.entries()){
    if(linked)await p.selectOption('#list',String(n))
    else await p.locator('#ring button').nth(n).click()
    console.log('Visiting',n+1,c.title)
    await settle(c.frame,linked)
    for(const [j,m] of c.marks.entries()){
      await p.locator('#stops button').nth(j).click()
      await settle(m[0],linked)
      if(linked)report.attachedMarks++
      else report.marks++
    }
  }
  pass((linked?'Movie':'Map')+' chapters, clocks and all event stops')
}
async function playback(linked){
  await p.locator('#toggle').click()
  await p.waitForFunction(()=>Number(document.querySelector('#scrub').value)>10)
  await p.locator('#toggle').click()
  if(linked)await p.waitForFunction(()=>{
    const v=document.querySelector('video')
    return v.paused&&Math.floor(v.currentTime*60+.00001)===+document.querySelector('#scrub').value
  })
  const n=+await p.locator('#scrub').inputValue()
  assert(n<frames-3)
  await p.click('#forward')
  await settle(n+1,linked)
  await p.keyboard.press('Shift+ArrowRight')
  await settle(n+61,linked)
  await p.click('#back')
  await settle(n+60,linked)
  pass((linked?'Movie':'Map')+' playback and frame steps')
}
try{
  browser=offline?await webkit.launch():await launch()
  report.browser=browser.version()
  p=await browser.newPage({offline,hasTouch:true,reducedMotion:'reduce',viewport:{width:1280,height:850}})
  p.setDefaultTimeout(18000)
  p.on('pageerror',e=>report.errors.push(e.message))
  p.on('request',r=>{
    const url=r.url()
    if(/^https?:/.test(url)&&(offline||!url.startsWith(base)))report.external.push(url.slice(0,120))
  })
  await open('map')
  await settle(0)
  assert((await p.textContent('#status')).includes('works on its own'))
  assert.equal(await p.locator('video').count(),0)
  assert.equal(await p.locator('#list option').count(),20)
  pass('Missing optional movie')
  await profiles(false)
  await playback(false)
  await navigate(false)
  await open('map','?chapter=16')
  await settle(chapters[15].frame)
  await p.locator('#stops button').nth(1).tap()
  await settle(44797)
  await p.keyboard.press('b')
  assert.equal(await p.locator('.saved').count(),1)
  await open('map','?frame=2782')
  await settle(2782)
  await p.locator('.saved button').first().click()
  await settle(44797)
  await p.locator('.saved button').last().click()
  assert.equal(await p.locator('.saved').count(),0)
  pass('Bookmarks, touch, chapter and frame links')
  await p.click('#over')
  await p.waitForFunction(()=>document.querySelector('#over').getAttribute('aria-pressed')==='true')
  await p.click('#fit')
  await p.waitForFunction(()=>document.querySelector('#over').getAttribute('aria-pressed')==='false')
  const map=p.locator('#chart')
  await map.focus()
  await p.keyboard.press('ArrowRight')
  await settle(44797)
  const box=await map.boundingBox(),x=box.x+box.width*.5,y=box.y+box.height*.5
  await p.mouse.move(x,y);await p.mouse.down()
  await p.mouse.move(x+90,y-50,{steps:6});await p.mouse.up()
  await settle(44797)
  await shot('orbit')
  pass('Orbit without seeking')
  await p.click('#readout summary')
  await p.fill('#jump','45910')
  await p.keyboard.press('Enter')
  await settle(45910)
  const csv=p.waitForEvent('download')
  await p.click('#csv')
  const file=await csv
  assert.equal(file.suggestedFilename(),'Passage-16.csv')
  const rows=(await readFile(await file.path(),'utf8')).trim().split('\n')
  assert.equal(rows.length,chapters[15].end-chapters[15].frame+1)
  assert.equal(rows[1+45910-chapters[15].frame].split(',')[6],'aster')
  await open('map','?frame=44797')
  pass('Frame jump, chapter CSV and Aster’s clock')
  await p.setInputFiles('#file',wrong)
  await p.waitForFunction(()=>document.querySelector('#status').textContent.includes('timing'))
  await settle(44797)
  await p.setInputFiles('#file',path)
  await settle(44797,true)
  await p.setInputFiles('#file',wrong)
  await p.waitForFunction(()=>document.querySelector('#status').textContent.includes('timing'))
  await settle(44797,true)
  pass('File picker and recovery from wrong length')
  await open('map','?frame=45950')
  await p.evaluate(()=>{
    const slot=document.querySelector('#file').cloneNode()
    slot.id='testdrop'
    document.body.append(slot)
  })
  await p.setInputFiles('#testdrop',path)
  await p.evaluate(()=>{
    const dataTransfer=new DataTransfer()
    dataTransfer.items.add(document.getElementById('testdrop').files[0])
    window.dispatchEvent(new DragEvent('drop',{dataTransfer}))
  })
  await settle(45950,true)

  pass('Drop file onto map')
  await open('linked','?frame=45950')
  await settle(45950,true)

  const player=await p.evaluate(()=>{
    const v=document.querySelector('video')
    return [v.controls,v.textTracks[0]?.kind,v.textTracks[0]?.cues?.length,v.src.endsWith('Passage.mp4')]
  })
  assert.deepEqual(player,[true,'chapters',20,true])
  pass('Adjacent movie, native controls and chapter cues')
  await profiles(true)
  await p.click('#flight')
  await settle(45950,true)

  await p.click('#sound')
  assert(await p.evaluate(()=>document.querySelector('video').muted))
  await p.locator('#ring button').first().click()
  await settle(0,true)
  await p.click('#picture')
  await playback(true)
  await navigate(true)
  await p.evaluate(()=>document.querySelector('video').currentTime=44797.2/60)
  await settle(44797,true)
  await p.evaluate(()=>document.querySelector('video').currentTime=66912.2/60)
  await settle(frames-1,true)
  assert(await p.isDisabled('#forward'))
  pass('Native scrubbing and final frame')
  assert.deepEqual(report.external,[])
  assert.deepEqual(report.errors,[])
  report.passed=true
}finally{
  await writeFile(join(dir,'report.json'),JSON.stringify(report,null,2)+'\n')
  await browser?.close()
  if(server)server.close()
}
