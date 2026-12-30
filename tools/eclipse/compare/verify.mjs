// Run the comparison with all network requests blocked, from disk in WebKit
// or with an in-memory Chromium response. Save proofs outside the edition.
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {webkit} from 'playwright-core'
import {launch} from '../../browser.mjs'

const [folder,dest]=process.argv.slice(2)
if(!dest)throw Error('Usage: node tools/eclipse/compare/verify.mjs EDITION SCRATCH')
const disk=process.env.OFFLINE==='1'
const out=join(resolve(dest),disk?'disk':'web')
await mkdir(out,{recursive:true})
const file=resolve(folder,'Changes.html'),bytes=await readFile(file)
const url=disk?pathToFileURL(file).href:'http://127.0.0.1/Changes.html'
const sha=buf=>createHash('sha256').update(buf).digest('hex')
const report={passed:false,disk,sha256:sha(bytes),bytes:bytes.length,layouts:[],pairs:[],errors:[],unexpected:[]}
const body=JSON.parse(bytes.toString('utf8').match(/id="take">([^<]+)<\/script>/)[1])
assert(!body.draft&&body.shots.length>=6)
assert(bytes.length<=7_000_000)
for(const scene of body.shots){
  for(const layer of [scene.before,scene.after,scene.first].filter(Boolean)){
    assert.equal(sha(Buffer.from(layer.src.split(',')[1],'base64')),layer.sha)
  }
  assert.notEqual(scene.before.sha,scene.after.sha)
}
assert.equal(body.tracks.length,3)
process.env.LP_NUM_THREADS??='1'
let browser,page
const press=key=>page.keyboard.press(key)
const click=selector=>page.locator(selector).click()
const value=selector=>page.locator(selector).inputValue().then(Number)
const photo=tag=>page.screenshot({path:join(out,tag+'.jpg'),quality:91,fullPage:true})
async function checkImages(){
  return page.evaluate(async()=>{
    const a=document.getElementById('left'),b=document.getElementById('right')
    await Promise.all([a.decode(),b.decode(),document.fonts.ready])
    await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
    const r=a.getBoundingClientRect(),s=b.getBoundingClientRect()
    return {
      title:document.getElementById('scene').textContent,sources:[a.naturalWidth,a.naturalHeight],
      encoded:[a,b].every(im=>im.src.startsWith('data:image/jpeg;base64,')),
      matched:['x','y','width','height'].every(k=>r[k]===s[k])&&
        a.naturalWidth===b.naturalWidth&&a.naturalHeight===b.naturalHeight,
      width:r.width,height:r.height,x:r.x,y:r.y
    }
  })
}
async function layout(width,save=false){
  await page.setViewportSize({width,height:width>910?960:836})
  const image=await checkImages()
  const info=await page.evaluate(()=>{
    const r=id=>document.getElementById(id).getBoundingClientRect()
    const visible=id=>r(id).left>=-.25&&r(id).right<=innerWidth+.25&&r(id).width>0
    return {viewport:innerWidth,overflow:Math.max(0,document.documentElement.scrollWidth-innerWidth),
      stageWidth:r('stage').width,stageBottom:r('stage').bottom,overlap:r('look').right>r('fit').left,
      controls:['stage','prev','next','before','fit','actual','zoom','play','tracks','elapsed'].every(visible)}
  })
  assert(image.matched&&image.encoded)
  assert(info.controls&&!info.overlap&&!info.overflow,JSON.stringify(info))
  assert(Math.abs(info.stageWidth-image.width)<2)
  report.layouts.push(info)
  if(save)await photo(String(width))
}

try{
  browser=disk?await webkit.launch():await launch()
  report.browser=browser.version()
  page=await browser.newPage({offline:true,hasTouch:true,reducedMotion:'reduce',viewport:{width:1440,height:960}})
  page.setDefaultTimeout(15000)
  page.on('pageerror',e=>report.errors.push(e.message.slice(0,180)))
  page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,180))})
  page.on('request',req=>{
    if(req.url()!==url&&!req.url().startsWith('data:'))report.unexpected.push(req.url().slice(0,180))
  })
  if(!disk)await page.route('**/*',r=>r.request().url()===url?
    r.fulfill({body:bytes,contentType:'text/html; charset=utf-8'}):r.abort())
  await page.goto(url,{waitUntil:'load'})
  assert.equal(await page.locator('#list button').count(),body.shots.length)
  report.movie=await page.locator('#movie').count()?await page.locator('#movie').getAttribute('href'):null
  if(report.movie)assert.equal(report.movie,'Light-Age.mp4')
  for(const width of [1440,1080,960,940,740,720,450,392,340,320])await layout(width,[1440,392].includes(width))
  await click('#prev')
  assert.equal(await page.locator('#scene').textContent(),'Light age')
  await layout(320)
  await click('#next')
  const box=await page.locator('#stage').boundingBox()
  await page.touchscreen.tap(box.x+26,box.y+54)
  assert.equal(await value('#divider'),100)
  await page.touchscreen.tap(box.x+26,box.y+54)
  assert.equal(await value('#divider'),0)
  await click('#both')
  await click('#zoom')
  const initial=await checkImages()
  assert.equal(initial.width,2*initial.sources[0])
  await page.mouse.move(box.x+44,box.y+42)
  await page.mouse.down()
  await page.mouse.move(box.x+76,box.y+65,{steps:7})
  await page.mouse.up()
  const moved=await checkImages()
  assert(moved.x>initial.x&&moved.y>initial.y&&moved.matched)
  await press('Shift+ArrowRight')
  assert((await checkImages()).x<moved.x)
  await click('#fit')
  await layout(1440)
  const big=await page.locator('#stage').boundingBox()
  await page.mouse.move(big.x+big.width*.5,big.y+big.height*.5)
  await page.mouse.down()
  await page.mouse.move(big.x+big.width*.77,big.y+big.height*.5,{steps:5})
  await page.mouse.up()
  assert(Math.abs(await value('#divider')-77)<=1)
  await press('ArrowLeft')
  assert(await value('#divider')<77)
  await press('Home')
  assert.equal(await value('#divider'),0)
  await press('Space')
  assert.equal(await value('#divider'),100)
  await press(']')
  assert.equal(await page.locator('#scene').textContent(),body.shots[1].title)
  await press('[')
  for(const [i,shot] of body.shots.entries()){
    await page.locator('#list button').nth(i).click()
    await click('#actual')
    const info=await checkImages()
    assert.equal(info.title,shot.title)
    assert.equal(info.width,shot.width)
    assert.equal(info.height,shot.height)
    assert(info.matched&&info.encoded)
    assert.equal(await page.locator('#pass').isVisible(),!!shot.first)
    await click('#zoom')
    const close=await checkImages()
    assert.equal(close.width,2*shot.width)
    assert.equal(close.height,2*shot.height)
    assert(close.matched)
    if(shot.first){
      await click('#earlier')
      const src=await page.locator('#left').getAttribute('src')
      assert.equal(sha(Buffer.from(src.split(',')[1],'base64')),shot.first.sha)
      assert.equal(await page.locator('#before').textContent(),'First pass')
      assert((await checkImages()).matched)
      if(shot.key==='split')await photo('detail')
      await click('#earlier')
    }
    await click('#fit')
    report.pairs.push({scene:shot.title,sources:info.sources,step:shot.j,trial:!!shot.first})
  }
  await click('summary')
  assert((await page.locator('#stats dd').count())>=7)
  await photo('sweep')
  await click('#play')
  await page.waitForFunction(()=>Number(document.querySelector('#seek').value)>.2||
    document.getElementById('listening').textContent.includes('unavailable'))
  const t=await value('#seek')
  assert(t>.1,await page.locator('#listening').textContent())
  await click('#tracks button:last-child')
  assert(await value('#seek')>=t)
  await click('#jumps button:nth-child(2)')
  await page.waitForFunction(()=>Number(document.querySelector('#seek').value)>=4.05)
  await click('#play')
  const b=await value('#seek')
  assert(b>=4&&b<8)
  await page.waitForTimeout(100)
  assert.equal(await value('#seek'),b)
  await click('#jumps button:last-child')
  assert.equal(await value('#seek'),8)
  await click('#tracks button:first-child')
  await page.focus('#seek')
  await press('ArrowRight')
  assert.equal(await value('#seek'),8.01)
  await click('#play')
  await page.waitForFunction(()=>Number(document.querySelector('#seek').value)>8.15)
  report.decoded=await page.evaluate(()=>buffers.map(b=>[b.numberOfChannels,b.duration]))
  assert(report.decoded.length===3&&report.decoded.every(([channels,duration])=>channels===2&&Math.abs(duration-12)<.1))
  await page.waitForFunction(()=>document.querySelector('#play').title==='Play')
  assert.equal(await value('#seek'),12)
  await click('#play')
  await page.waitForFunction(()=>document.querySelector('#play').title==='Pause')
  assert(await value('#seek')<4)
  await click('#play')
  assert.deepEqual(report.unexpected,[])
  assert.deepEqual(report.errors,[])
  report.passed=true
  console.log(JSON.stringify({browser:report.browser,bytes:report.bytes,layouts:report.layouts.length,
    pairs:report.pairs.length,audio:report.decoded,film:report.movie}))
}finally{
  await browser?.close()
  await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n')
  if(!report.passed)console.error(report.errors,report.unexpected)
}
