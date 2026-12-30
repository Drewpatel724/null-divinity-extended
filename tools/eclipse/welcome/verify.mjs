// Run against a completed local edition. Both modes disable the network.
// Chromium receives the page from a local file via Playwright. WebKit also
// tests file: URLs directly, so its input may include folder names with spaces.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,readFile,stat,writeFile} from 'node:fs/promises'
import {join,resolve,relative,sep} from 'node:path'
import {pathToFileURL} from 'node:url'
import {webkit} from 'playwright-core'
import {launch} from '../../browser.mjs'

const [folder,dest]=process.argv.slice(2)
if(!dest)throw Error('Usage: node tools/eclipse/welcome/verify.mjs EDITION SCRATCH')
const root=resolve(folder),scratch=resolve(dest),diff=relative(root,scratch)
if(!(diff==='..'||diff.startsWith('..'+sep)))throw Error('Use a scratch folder outside the edition')
const offline=process.env.OFFLINE==='1'
const out=join(scratch,offline?'disk':'web')
await mkdir(out,{recursive:true})
const file=join(root,'START-HERE.html'),bytes=await readFile(file)
const address=offline?pathToFileURL(file).href:'http://127.0.0.1/START-HERE.html'
const previews=['second','ocean','archive','eater','morning']
const player='NULL-DIVINITY-Penumbra.html'
const films=['Penumbra-1080p60.mp4','Penumbra-4K60.mp4','All-Chapters.mp4','Alcyone.mp4']
const archives=['NULL-DIVINITY-Source.zip','NULL-DIVINITY-Web.zip']
const companions=['Screening-Room.html','Logbook.html','Observatory.html']
const directories=['Original/','Verification/']
const two=n=>String(n).padStart(2,'0')
const originals=Array.from({length:10},(_,i)=>'Stills/'+two(i+1)+'.jpg')
const present=name=>stat(join(root,name)).catch(e=>{if(e.code!=='ENOENT')throw e})
if(await present('Passage.mp4'))films.push('Passage.mp4')
const changes=!!await present('Changes.html')
const sweep=!!await present('Light-Age.mp4')
if(changes)companions.push('Changes.html')
if(sweep)films.push('Light-Age.mp4')
const assets=[player,...films,...companions,...archives,...originals]
for(const name of assets){
  const info=await stat(join(root,name))
  assert(info.isFile()&&info.size>0,'Missing or empty local file '+name)
}
for(const name of directories)assert((await stat(join(root,name))).isDirectory())
const report={passed:false,offline,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex'),
  assets,profiles:[],stills:[],requests:[],errors:[]}
process.env.LP_NUM_THREADS??='1'
let browser,page

async function open(js){
  const p=await browser.newPage({offline:true,javaScriptEnabled:js,reducedMotion:'reduce',hasTouch:true,
    viewport:{width:1440,height:940}})
  p.on('pageerror',e=>report.errors.push(e.message.slice(0,220)))
  p.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,220))})
  p.on('request',req=>{if(!req.url().startsWith('data:'))report.requests.push(req.url().slice(0,300))})
  if(!offline)await p.route('**/*',route=>route.request().url()===address?
    route.fulfill({body:bytes,contentType:'text/html; charset=utf-8'}):route.abort())
  await p.goto(address,{waitUntil:'load'})
  await p.evaluate(async()=>{
    await document.fonts.ready
    await Promise.all(Array.from(document.querySelectorAll('#lead,.revisions img'),img=>img.decode()))
  })
  return p
}
const photo=tag=>page.screenshot({path:join(out,tag+'.jpg'),quality:92,fullPage:true})
async function profile(width){
  await page.setViewportSize({width,height:width>=740?940:800})
  const check=await page.evaluate(()=>{
    const box=s=>document.querySelector(s).getBoundingClientRect()
    const overlap=(a,b)=>{
      const x=box(a),y=box(b)
      return x.left<y.right&&x.right>y.left&&x.top<y.bottom&&x.bottom>y.top
    }
    const bad=Array.from(document.querySelectorAll('a:not(.skip)')).filter(a=>{
      const r=a.getBoundingClientRect()
      return r.width&&(r.height<40||r.left<-.2||r.right>innerWidth+.2)
    }).map(a=>a.textContent.trim())
    const lead=box('#lead')
    const revisions=Array.from(document.querySelectorAll('.revisions a')).map(a=>{
      const img=a.querySelector('img').getBoundingClientRect()
      const label=a.querySelector('h2').getBoundingClientRect()
      return img.width>84&&img.height>42&&
        (img.right<=label.left||img.bottom<=label.top)&&label.right<=innerWidth
    })
    return {width:innerWidth,height:document.documentElement.scrollHeight,
      overflow:document.documentElement.scrollWidth-innerWidth,
      lead:[lead.width,lead.height],bad,revisions,
      overlap:overlap('.brand','.top nav')||overlap('#rescue','#optional')||
        overlap('#play','.trailer')||overlap('#title','#browse')||overlap('.launch','#browse')}
  })
  assert.equal(check.width,width)
  assert(check.overflow<2&&check.lead[1]>150&&!check.overlap&&!check.bad.length&&
    check.revisions.every(Boolean),JSON.stringify(check))
  report.profiles.push(check)
  if([1440,768,390,320].includes(width))await photo('welcome-'+width)
}

async function still(index){
  const item=await page.evaluate(async()=>{
    const $=id=>document.getElementById(id),img=$('photo'),viewer=$('viewer')
    await img.decode()
    const r=img.getBoundingClientRect(),c=$('close').getBoundingClientRect()
    return {counter:$('counter').textContent,title:$('caption').textContent,file:$('full').getAttribute('href'),
      alt:img.alt,inline:img.src.startsWith('data:image/webp;base64,'),
      visible:viewer.open&&r.width>100&&r.height>80&&r.left>=0&&r.right<=innerWidth+1&&
        c.bottom<=innerHeight+1&&$('next').getBoundingClientRect().bottom<=innerHeight+1}
  })
  assert.equal(item.counter,two(index+1)+' / 10')
  assert.equal(item.file,originals[index])
  assert(item.title&&item.alt&&item.inline&&item.visible,JSON.stringify(item))
  return item
}

// Inject the pointer sequence directly so this runs on WebKit as well.
async function swipe(x,dx,dy){
  const start={pointerId:4,pointerType:'touch',isPrimary:true,clientX:x,clientY:320}
  await page.dispatchEvent('#photo','pointerdown',start)
  await page.dispatchEvent('#photo','pointerup',{...start,clientX:x+dx,clientY:320+dy})
}

try{
  browser=offline?await webkit.launch():await launch()
  report.browser=browser.version()
  page=await open(true)
  page.setDefaultTimeout(12000)
  const start=await page.evaluate(()=>{
    const hrefs=selector=>Array.from(document.querySelectorAll(selector),a=>a.getAttribute('href'))
    return {
      title:document.title,lang:document.documentElement.lang,
      all:hrefs('a[href]'),launch:hrefs('a[target="_blank"][rel~="noopener"][aria-describedby="newtab"]'),
      downloads:hrefs('a[download]'),films:hrefs('#films nav a'),
      lead:document.getElementById('lead').src.startsWith('data:image/webp;base64,'),
      controls:document.querySelector('.training').textContent,
      revisions:hrefs('.revisions a'),header:hrefs('.top nav a'),
      revisionImages:Array.from(document.querySelectorAll('.revisions img'),img=>
        img.src.startsWith('data:image/webp;base64,')&&img.naturalWidth>0),
      instruction:document.querySelector('#lightAge p')?.textContent,
      hint:document.getElementById('flights').textContent,
      missing:Array.from(document.querySelectorAll('a[href^="#"]'),a=>a.hash)
        .filter(hash=>!document.getElementById(hash.slice(1))),
      dynamic:!!document.querySelector('video,audio,iframe,object,source,embed,script[src],link[rel="stylesheet"]'),
      reduced:getComputedStyle(document.documentElement).scrollBehavior==='auto',
      ids:Array.from(document.querySelectorAll('[id]'),el=>el.id)
    }
  })
  assert.match(start.title,/NULL\/\/DIVINITY.*Penumbra/)
  assert.equal(start.lang,'en')
  assert(start.lead&&!start.dynamic&&start.reduced)
  assert.equal(start.ids.length,new Set(start.ids).size)
  assert.deepEqual(start.missing,[])
  const launches=[player,player+'?preview=penumbra',...previews.map(id=>player+'?preview='+id)]
  assert.deepEqual(start.launch,launches)
  assert.deepEqual(start.downloads,archives)
  assert.deepEqual(start.films,films)
  const expected=[...(changes?['Changes.html']:[]),...(sweep?['Light-Age.mp4']:[])]
  assert.deepEqual(start.revisions,expected)
  assert.equal(start.header.includes('Changes.html'),changes)
  assert.equal(start.revisionImages.length,(changes?2:0)+(sweep?1:0))
  assert(start.revisionImages.every(Boolean))
  if(sweep)assert.match(start.instruction,/press E or tap ◇/)
  report.revisions=start.revisions
  const linked=new Set(start.all.filter(href=>!href.startsWith('#')))
  assert.deepEqual(linked,new Set([...launches,...films,...archives,...companions,...directories,originals[0]]))
  assert.match(start.controls,/Y starts the selected preview and U opens Penumbra/)
  assert.match(start.hint,/The Last Orbit/)
  await page.keyboard.press('Tab')
  assert(await page.evaluate(()=>document.activeElement.classList.contains('skip')))
  await page.keyboard.press('Enter')
  await page.waitForFunction(()=>document.activeElement?.id==='play')
  await page.evaluate(()=>window.scrollTo(0,0))
  for(const width of [1920,1440,1280,1161,1160,1024,976,975,820,768,741,740,600,516,515,430,390,360,351,320])
    await profile(width)

  // Check every image at phone width. The viewer must open with focus
  // inside, close with Escape and return focus to the original link.
  await page.tap('#browse')
  await page.waitForSelector('#viewer[open]')
  assert.equal(await page.evaluate(()=>document.activeElement?.id),'close')
  for(let i=0;i<10;i++){
    const item=await still(i)
    report.stills.push(item)
    if(i===0)await photo('stills-phone')
    await page.keyboard.press('ArrowRight')
  }
  await still(0)
  await page.tap('#prev')
  await still(9)
  await page.tap('#next')
  await still(0)
  await swipe(245,-140,3)
  await still(1)
  await swipe(245,-140,3)
  await still(2)
  await swipe(64,52,-104)
  await still(2)
  await swipe(80,140,3)
  await still(1)
  await swipe(80,140,3)
  await still(0)
  await page.keyboard.press('Escape')
  await page.waitForFunction(()=>!document.getElementById('viewer').open&&document.activeElement?.id==='browse')
  await page.setViewportSize({width:1440,height:900})
  await page.keyboard.press('Enter')
  await page.waitForSelector('#viewer[open]')
  await page.keyboard.press('End')
  await page.keyboard.press('ArrowLeft')
  await still(8)
  await photo('stills-desktop')
  await page.keyboard.press('Home')
  await still(0)
  for(const [width,height] of [[740,320],[515,250],[360,240]]){
    await page.setViewportSize({width,height})
    await still(0)
  }
  await page.click('#close')
  await page.setViewportSize({width:1280,height:800})
  for(const hash of ['flights','guide','films','files']){
    await page.click('.top nav [href="#'+hash+'"]')
    assert.equal(new URL(page.url()).hash,'#'+hash)
    assert(await page.evaluate(id=>document.getElementById(id).getBoundingClientRect().top<innerHeight,hash))
  }
  await page.close()
  page=await open(false)
  assert.deepEqual(await page.locator('noscript a').evaluateAll(nodes=>nodes.map(a=>a.getAttribute('href'))),originals)
  assert.equal(await page.locator('#play').getAttribute('href'),player)
  assert.deepEqual(await page.locator('.revisions a').evaluateAll(nodes=>nodes.map(a=>a.getAttribute('href'))),expected)
  assert.equal(await page.locator('.flight').count(),5)
  assert.deepEqual(report.errors,[])
  assert.deepEqual(report.requests,[address,address])
  report.passed=true
}finally{
  if(page&&!report.passed)await photo('failure').catch(()=>{})
  await browser?.close()
  await writeFile(join(out,'welcome.json'),JSON.stringify(report,null,2)+'\n')
  console.log(out,report.profiles.length,'layouts,',report.stills.length,'stills,',assets.length,'assets. Passed',report.passed)
}
