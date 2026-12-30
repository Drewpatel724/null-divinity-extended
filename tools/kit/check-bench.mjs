// Check real scenes, abort, isolated offline operation and JSON export.
import {writeFile,mkdir,readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {setup,offline,out} from './harness.mjs'
const mode=process.env.BENCH_MODE||'performance',width=Number(process.env.BENCH_WIDTH||320)
const steps=Number(process.env.BENCH_LENGTH||12),pick=process.env.BENCH_SCENE||'all'
const {base,browser}=await setup()
const name=offline?'webkit':'chromium'
const id=[name,mode,width,steps,pick].join('-')
const path=out+'/'+id
const report={passed:false,offline,name,mode,width,steps,pick,browser:browser.version(),
  problems:[],warnings:[],requests:[],samples:[],sizes:[]}
try{
  await mkdir(out,{recursive:true})
  const p=await browser.newPage({viewport:{width:1440,height:980},offline,reducedMotion:'reduce',acceptDownloads:true})
  p.setDefaultTimeout(100000)
  p.on('pageerror',e=>{report.problems.push(e.message.slice(0,220));console.log('error',e.message.slice(0,200))})
  p.on('console',e=>{
    if(e.type()==='error'){report.problems.push(e.text().slice(0,220));console.log('console',e.text().slice(0,185))}
    if(e.type()==='warning')report.warnings.push(e.text().slice(0,220))
  })
  p.on('request',r=>{if(/^https?:/.test(r.url()))report.requests.push(r.url().slice(0,165))})
  const snap=async label=>p.screenshot({path:path+'-'+label+'.jpg',quality:89,type:'jpeg'})
  await p.goto(base+'GPU-Benchmark.html')
  await p.evaluate(async()=>{await document.fonts.ready;await document.getElementById('still').decode()})
  assert.equal(await p.locator('#results tr').count(),7)
  for(const w of [1440,1200,1024,940,820,768,672,640,390,350,320]){
    await p.setViewportSize({width:w,height:w>940?960:852})
    const ok=await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&
      [...document.querySelectorAll('form button,form select')].every(el=>el.scrollWidth<=el.clientWidth+2))
    assert(ok,'overflow '+w)
    report.sizes.push(w)
    if(w===390||w===1440)await snap('ready-'+w)
  }
  await p.setViewportSize({width:1280,height:940})
  await p.selectOption('#mode','cinematic')
  assert.equal(await p.locator('#results tr').first().locator('td').nth(5).textContent(),'5.12')
  await p.selectOption('#resolution',String(width))
  await p.selectOption('#length',String(steps))
  await p.selectOption('#mode',mode)
  await p.selectOption('#scene',pick)
  await p.click('#start')
  await p.locator('iframe').waitFor()
  await p.click('#stop')
  assert(await p.locator('#status').textContent().then(t=>t.includes('Stopped')))
  assert.equal(await p.locator('iframe').count(),0)
  assert(await p.locator('#download').isDisabled())
  await p.click('#start')
  let prior=''
  for(let i=0; i<2900;i++){
    const status=await p.locator('#status').textContent()
    if(status!==prior){
      prior=status
      console.log('state',status)
      report.samples.push(status)
    }
    if(await p.locator('#start').isVisible())break
    if(report.problems.length)break
    await p.waitForTimeout(650)
  }
  await snap('result')
  const message=await p.locator('#status').textContent()
  assert.match(message,/^Complete/)
  assert.equal(await p.locator('#results tr').count(),pick==='all'?7:1)
  assert.equal(await p.locator('iframe').count(),0)
  assert(await p.locator('#download').isEnabled())
  assert(Number(await p.locator('#still').getAttribute('data-frame'))>0)
  assert(await p.locator('#still').evaluate(el=>el.complete&&el.naturalWidth>0&&el.hasAttribute('data-frame')))
  if(mode!=='performance'){
    const local=await p.locator('#results').textContent()
    await p.click('#reference')
    assert((await p.locator('#kind').textContent()).includes('L4'))
    await p.click('#reference')
    assert.equal(await p.locator('#results').textContent(),local)
  }else assert(await p.locator('#reference').isHidden())
  const file=p.waitForEvent('download')
  await p.click('#download')
  const download=await file
  await download.saveAs(path+'-timings.json')
  const summary=JSON.parse(await readFile(path+'-timings.json','utf8'))
  assert.equal(summary.results.at(-1).points.at(-1).frame,Number(await p.locator('#still').getAttribute('data-frame')))
  assert(summary.complete&&summary.options.width===width)
  assert(summary.options.steps===steps&&summary.options.mode===mode)
  assert.deepEqual(summary.results.map(s=>s.shot),pick==='all'?[1,2,7,14,18,22,24]:[+pick])
  assert(summary.results.every(s=>s.device.mode===mode&&s.ms.n===steps&&s.submit.n===steps&&s.device.w>0&&s.device.h>0&&s.fps>0))
  assert.equal(report.requests.length,offline?0:1)
  assert.deepEqual(report.problems,[])
  report.shots=summary.results.map(s=>s.shot)
  report.passed=true
  console.log('PASS',id)
}finally{
  await browser.close()
  await writeFile(path+'-audit.json',JSON.stringify(report,null,2)+'\n')
}
