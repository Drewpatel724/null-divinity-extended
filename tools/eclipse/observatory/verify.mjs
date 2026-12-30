// Run an offline UI and data-export smoke test on the assembled document.
// Use FILE=webkit or FILE=chromium,webkit where local navigation is allowed.
import assert from 'node:assert/strict'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium,webkit} from 'playwright-core'

if(!process.argv[2]||!process.argv[3])throw Error('Usage: node verify.mjs Observatory.html OUTPUT_DIRECTORY')
const file=resolve(process.argv[2]),out=resolve(process.argv[3])
const html=await readFile(file,'utf8')
const report={bytes:Buffer.byteLength(html),browsers:[]}
await mkdir(out,{recursive:true})

for(const engine of [chromium,webkit]){
  const name=engine.name(),native=process.env.FILE?.split(',').includes(name)
  const env={...process.env,LIBGL_ALWAYS_SOFTWARE:'1',WEBKIT_DISABLE_COMPOSITING_MODE:'1',WEBKIT_DISABLE_DMABUF_RENDERER:'1'}
  const options=engine===chromium?
    {executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--disable-gpu','--disable-webgl']}:
    {executablePath:process.env.WEBKIT||webkit.executablePath()}
  const browser=await engine.launch({env,...options})
  try{
    const run={name,version:browser.version(),offline:true,document:native?'file':'setContent',presets:{},checks:[],errors:[],requests:[]}
    report.browsers.push(run)
    const page=await browser.newPage({viewport:{width:1440,height:1024},offline:true,hasTouch:true,reducedMotion:'reduce'})
    page.setDefaultTimeout(12000)
    page.on('pageerror',e=>run.errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')run.errors.push(m.text().slice(0,300))})
    page.on('request',r=>{
      if(!r.url().startsWith('data:')&&!r.url().startsWith('blob:')&&r.url()!==pathToFileURL(file).href)run.requests.push(r.url().slice(0,200))
    })
    const get=id=>page.locator('#'+id),text=async id=>(await get(id).textContent()).replaceAll('\u00a0',' ')
    const click=id=>get(id).click()
    const shot=label=>page.screenshot({path:join(out,name+'-'+label+'.png')})
    if(native)await page.goto(pathToFileURL(file).href)
    else await page.setContent(html)
    await page.evaluate(()=>document.fonts.ready)
    assert.equal(await text('headline'),'9.933 map seconds')
    await shot('return')
    const presets=['return','edge','shell','vortex','zero','pole','twins']
    assert.equal(await page.locator('#compact option').count(),presets.length)
    for(const id of presets){
      await page.locator('[data-preset='+id+']').click()
      assert.equal(await get('compact').inputValue(),id)
      const values=await page.locator('#readings tbody tr').allTextContents()
      assert(!values.join('').match(/NaN|Infinity|undefined/))
      run.presets[id]={headline:await text('headline'),A:await text('end0'),B:await text('end1')}
    }
    assert.equal(run.presets.edge.A,'Capture · 91.80 s')
    assert.equal(run.presets.edge.B,'Escape · 47.39 s')
    assert.equal(run.presets.twins.A,'Escape · 126.07 s')
    assert.equal(run.presets.twins.B,'Capture · 119.85 s')
    assert.equal(await get('axis').inputValue(),'gap')
    await shot('twins')
    run.checks.push('Seven presets')
    const entries=page.locator('#entries button')
    run.disk=await entries.allTextContents()
    assert.deepEqual(run.disk,['A north · 15.867 s','B north · 15.915 s','A south · 97.850 s'])
    for(const [i,entry] of run.disk.entries()){
      await entries.nth(i).click()
      assert.equal(await text('now'),entry.split(' · ')[1])
    }
    await click('min0')
    assert.equal(await text('now'),'59.305 s')
    await click('end1')
    assert.equal(await text('now'),'119.847 s')
    run.checks.push('All three disk entries, closest approach and endpoint')
    await click('fit')
    for(const id of ['pole','near','plus','minus'])await click(id)
    await get('map').press('ArrowLeft')
    await get('map').press('Shift+ArrowRight')
    await get('map').press('Home')
    for(const axis of ['turns','r','shift','gap'])await get('axis').selectOption(axis)
    await get('seek').scrollIntoViewIfNeeded()
    const box=await get('profile').boundingBox()
    await page.mouse.click(box.x+1+.75*(box.width-62),box.y+box.height/2)
    assert(Math.abs(Number(await get('seek').inputValue())/126.074823-.75)<.005)
    await get('rate').selectOption('-4')
    const before=Number(await get('seek').inputValue())
    await click('play')
    await page.waitForFunction(t=>Number(document.querySelector('#seek').value)<t,before)
    await click('play')
    await click('fire')
    await page.waitForFunction(()=>Number(document.querySelector('#seek').value)>0)
    await click('play')
    assert.equal(await get('rate').inputValue(),'4')
    run.checks.push('Map controls, profiles, seek at 75%, reverse, restart')
    await page.locator('#numbers summary').click()
    await get('mass').fill('1')
    assert.match(await text('units'),/1.47663 km/)
    const download=page.waitForEvent('download')
    await click('csv')
    const csv=await download
    assert.equal(csv.suggestedFilename(),'Kerr-twins.csv')
    const rows=(await readFile(await csv.path(),'utf8')).trimEnd().split(/\r?\n/).map(r=>r.split(','))
    assert.equal(rows.length,1548)
    assert.equal(rows.shift().at(-1),'disk_entry')
    assert(rows.every(r=>r.length===19&&r.slice(2,18).every(x=>Number.isFinite(+x))))
    const hits=rows.filter(r=>r.at(-1)).sort((a,b)=>a[10]-b[10])
    assert.deepEqual(hits.map(r=>r[0]+' '+r.at(-1)+' · '+Number(r[10]).toFixed(3)+' s'),run.disk)
    run.checks.push('Physical conversion and CSV download with '+rows.length+' samples')
    await get('sky').press('ArrowRight')
    assert.equal(await text('headline'),'Your light paths')
    await get('r').fill('5')
    await get('r').press('Enter')
    await page.locator('#tabs [data-ray="0"]').click()
    assert.equal(await get('r').inputValue(),'5')
    await get('offset').selectOption('.002')
    await click('probe')
    assert.equal(await text('headline'),'±0.002°')
    await click('restore')
    assert.equal(await text('headline'),'0.0745° apart')
    run.checks.push('Aim, shared source, probe and restore')
    run.widths=[1366,1081,901,768,640,390,320]
    for(const width of run.widths){
      await page.setViewportSize({width,height:width>1000?768:844})
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width)
      if(width===390){
        await get('compact').selectOption('return')
        assert.equal(await text('headline'),'9.933 map seconds')
        await get('compact').selectOption('twins')
        await page.evaluate(()=>window.scrollTo(0,0))
        await shot('mobile')
        await entries.first().tap()
        assert.equal(await text('now'),'15.867 s')
      }
    }
    run.checks.push('Responsive widths, compact menu and touch entry')
    assert.deepEqual(run.errors,[])
    assert.deepEqual(run.requests,[])
    console.log(name,run.version,run.checks)
  }finally{await browser.close()}
}
await writeFile(join(out,'browsers.json'),JSON.stringify(report,null,2)+'\n')
