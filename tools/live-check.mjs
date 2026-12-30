import {launch,openGame} from './browser.mjs'
import {mkdir,readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const folder=process.env.OUT||'artifacts'
const browser=await launch()
await mkdir(folder,{recursive:true})
const targets=[['site',process.env.RELEASE_URL||'http://127.0.0.1:3000/'],['offline',{html:await readFile('NULL-DIVINITY.html','utf8')}]]
try{
 for(const [label,url] of targets){
  if(process.env.ONLY&&process.env.ONLY!==label)continue
  const t=Date.now()
  const {p,errors}=await openGame(browser,{viewport:{width:1056,height:594}},url,()=>{
    // Observe the audio output and the browser's own animation clock.
    window.samples=[]
    window.activated=null
    const ready=new MutationObserver(()=>{
       if(document.getElementById('enter')&&!document.getElementById('boot')){
         window.readyTime=performance.now(); ready.disconnect()
       }
    })
    ready.observe(document,{childList:true,subtree:true})
    window.historyAudio=[]
    window.clips=[]
    const start=AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start=function(...args){
      window.clips.push([this.buffer?.duration,...args])
      window.historyAudio.push([this.context.currentTime,this.buffer?.duration,args[0]])
      return start.call(this,...args)
    }
    let previous
    function observe(ms){
      if(previous!==undefined)window.samples.push([ms,ms-previous])
      previous=ms
      requestAnimationFrame(observe)
    }
    requestAnimationFrame(observe)
  })
  const startup=Date.now()-t
  console.log(label,'loaded after',startup,'ms')
  const snap=name=>p.screenshot({path:folder+'/'+label+'-'+name+'.png',timeout:30000})
  assert.equal(await p.title(),'NULL//DIVINITY — EXTENDED')
  assert.ok(await p.evaluate(()=>!('lab' in window)))
  await p.evaluate(()=>document.fonts.ready)
  assert.ok(await p.evaluate(()=>document.fonts.check('500 14px Space')))
  if(label==='offline'){
    const requests=await p.evaluate(()=>performance.getEntriesByType('resource').filter(e=>/^https?:/.test(e.name)).map(e=>e.name))
    assert.deepEqual(requests,[])
  }
  p.setDefaultTimeout(120000)
  console.log('READY',await p.evaluate(()=>{const c=document.querySelector('canvas'),gl=c.getContext('webgl2'),i=gl.getExtension('WEBGL_debug_renderer_info'),nav=performance.getEntriesByType('navigation')[0];return JSON.stringify({url:location.href,ttfb:nav.responseStart,dom:nav.domContentLoadedEventEnd,ready:window.readyTime,now:performance.now(),paints:performance.getEntriesByType('paint').map(v=>[v.name,v.startTime]),webgl:i&&gl.getParameter(i.UNMASKED_RENDERER_WEBGL),size:[c.width,c.height],cookies:location.protocol.startsWith('http')?document.cookie.length:null})}))
  await p.click('#enter')
  await p.evaluate(()=>window.activated=performance.now())
  await p.keyboard.down('g')
  await p.waitForFunction(()=>window.clips.some(([d])=>d>90)&&window.clips.some(([d])=>d>7&&d<7.2),undefined,{timeout:125000})
    .catch(async err=>{console.log('events',await p.evaluate(()=>window.historyAudio.slice(0,12)),errors);throw err})
  console.log('Opening',await p.evaluate(()=>window.historyAudio.slice(0,6)))
  const first=await p.evaluate(()=>window.clips.map(c=>c[0]))
  assert.ok(first.some(d=>d>7&&d<7.2)&&first.some(d=>d>90))
  await p.waitForFunction(()=>document.querySelector('#prompt').textContent.includes('Absorb')&&document.querySelector('#instruments').style.opacity==='1',undefined,{timeout:180000})
  const pt=Date.now()
  console.log('FLIGHT',await p.evaluate(()=>{const raw=window.samples.filter(([t])=>t>window.activated).map(([,d])=>d).sort((a,b)=>a-b),tot=raw.reduce((a,b)=>a+b,0);return {intervals:raw.length,ms:tot,rafPerSecond:1000*raw.length/tot,p50:raw[Math.floor(raw.length*.5)],p95:raw[Math.floor(raw.length*.95)],toAbsorb:performance.now()-window.activated}}))
  await p.keyboard.up('g')
  await p.keyboard.press('e')
  await p.waitForFunction(()=>document.getElementById('quest').textContent==='Vesper')
  await p.keyboard.press('1')
  await p.waitForFunction(()=>document.getElementById('age').textContent==='Past')
  await p.waitForTimeout(1800)
  await snap('past')
  await p.keyboard.press('h')
  await p.waitForSelector('#guide')
  await p.locator('#detail').selectOption('performance')
  await p.check('#calm')
  await p.check('#mute')
  await p.click('#resume')
  await p.keyboard.down('g')
  await p.waitForFunction(()=>document.getElementById('prompt').textContent.includes('Absorb'))
  await p.keyboard.up('g')
  await p.keyboard.press('e')
  await p.waitForFunction(()=>document.getElementById('quest').textContent==='The Tidal Refuge',undefined,{timeout:180000})
  await p.waitForFunction(()=>document.getElementById('task').textContent.includes('mirror'))
  await p.keyboard.press('p')
  await p.waitForSelector('#guide')
  await p.click('#restart')
  await p.waitForFunction(()=>document.getElementById('quest').textContent==='The Molt'&&!document.getElementById('play').hidden)
  const result=await p.evaluate(()=>({
    clips:window.clips.length,average:window.samples.reduce((a,b)=>a+b[1],0)/window.samples.length,frames:window.samples.length,
    offline:!navigator.onLine,network:performance.getEntriesByType('resource').filter(e=>/^https?:/.test(e.name)).length,
    muted:document.getElementById('mute').checked,calm:document.getElementById('calm').checked
  }))
  console.log(label,'time to first absorb',pt-t-startup,'ms',JSON.stringify(result))
  assert.ok(result.muted&&result.calm&&result.clips>5)
  if(label==='offline'){assert.equal(result.network,0);assert.ok(result.offline)}
  console.log('ERRORS',JSON.stringify(errors));await p.close()
  assert.deepEqual(errors,[])
 }
}catch(e){for(const p of browser.contexts().flatMap(x=>x.pages())){console.log('failed state',await p.evaluate(()=>[document.title,document.body.innerText.slice(0,450)]).catch(()=>null))}throw e}finally{await browser.close()}
