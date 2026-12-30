// Release WebGL frame pacing, without a test bundle or an overridden clock.
// Use loopback HTTP origins so network variance is kept out of comparisons.
// Set ORIGINAL_URL for a second, independently built game on another port.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {launch} from './browser.mjs'
const base=process.env.RETAIL_URL||'http://127.0.0.1:3000/',original=process.env.ORIGINAL_URL
const dir=process.env.OUT||'artifacts/pacing'
const width=Number(process.env.WIDTH||640),height=Math.round(width*9/16)
const count=Number(process.env.SAMPLES||120),warm=Number(process.env.WARM||30)
assert(count>=30&&warm>=1&&width>=320)
const detail=process.env.DETAIL||'performance'
assert(['auto','performance','cinematic'].includes(detail))
const playlist=[['extended','home',base],['extended','second',base],['extended','ocean',base],['extended','penumbra',base]]
if(original)playlist.unshift(['original','home',original])
const run=process.env.SCENES?.split(',')
const cases=playlist.filter(([v,id])=>!run||run.includes(v+'-'+id))
assert(cases.length>0)
await mkdir(dir,{recursive:true})
const b=await launch(),report={browser:b.version(),width,height,count,warm,detail,measured:[],passed:false}
try{
 for(const [edition,place,url] of cases){
  const target=new URL(url)
  assert(['127.0.0.1','localhost','[::1]'].includes(target.hostname),'Only a local retail build may be measured')
  if(place!=='home')target.searchParams.set('preview',place)
  const name=edition+'-'+place
  const p=await b.newPage({viewport:{width,height},deviceScaleFactor:1})
  const errors=[]
  p.setDefaultTimeout(155000)
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,110))})
  p.on('pageerror',e=>errors.push(e.message.slice(0,110)))
  p.on('response',r=>{if(r.status()>=400)errors.push(r.status())})
  await p.addInitScript(detail=>{
    localStorage.setItem('null-divinity.settings.v1',JSON.stringify({detail,muted:true}))
  },detail)
  await p.goto(target.href,{waitUntil:'domcontentloaded'})
  await p.waitForSelector('#boot',{state:'detached'})
  const initial=await p.evaluate(async()=>{
    await document.fonts.ready
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
    const nav=performance.getEntriesByType('navigation')[0]
    const entries=[nav,...performance.getEntriesByType('resource')].filter(e=>e.name.startsWith(location.origin+'/'))
    const paths=entries.map(e=>[new URL(e.name).pathname,e.decodedBodySize])
    return {debug:'lab' in window,detail:document.querySelector('#detail').value,
      entries:paths,bytes:paths.reduce((n,entry)=>n+entry[1],0),readyMs:Math.round(performance.now())}
  })
  assert.equal(initial.debug,false)
  assert.equal(initial.detail,detail)
  await p.keyboard.press('Enter')
  const title={home:'The Molt',second:'The Second Hand',ocean:'The Ocean Above',penumbra:'Penumbra'}[place]
  await p.waitForFunction(t=>document.querySelector('#quest')?.textContent===t,title)
  await p.waitForFunction(()=>document.querySelector('#instruments').style.opacity==='1')
  // Measure the display clock: no screen capture, force-finish or logging
  // on the measured frames. Free look stays on the initial objective.
  const result=await p.evaluate(async({warm,count})=>{
    const gl=document.querySelector('canvas').getContext('webgl2')
    const info=gl.getExtension('WEBGL_debug_renderer_info')
    const renderer=info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)
    const tick=()=>new Promise(resolve=>requestAnimationFrame(resolve))
    for(let i=0;i<warm;i++)await tick()
    const before=[gl.drawingBufferWidth,gl.drawingBufferHeight]
    const times=[]
    for(let i=0;i<=count;i++)times.push(await tick())
    const d=times.slice(1).map((t,i)=>Number((t-times[i]).toFixed(3)))
    const ordered=[...d].sort((x,y)=>x-y)
    const pct=p=>ordered[Math.ceil(count*p)-1]
    const span=times.at(-1)-times[0]
    return {renderer,before,after:[gl.drawingBufferWidth,gl.drawingBufferHeight],title:document.querySelector('#quest').textContent,
      lost:gl.isContextLost(),error:gl.getError(),spanMs:+span.toFixed(2),hz:+(1000*count/span).toFixed(3),
      p50:pct(.5),p95:pct(.95),p99:pct(.99),max:pct(1),over33:d.filter(ms=>ms>33.5).length,over50:d.filter(ms=>ms>50).length,ms:d}
  },{warm,count})
  assert.equal(result.title,title)
  assert.equal(result.lost,false)
  assert.equal(result.error,0)
  assert.deepEqual(errors,[])
  report.measured.push({name,initial,...result})
  console.log(name,initial.bytes,'title bytes',result.before,result.after,'hz',result.hz,'p50',result.p50,'p95',result.p95,'max',result.max)
  await p.screenshot({path:join(dir,name+'.jpg'),type:'jpeg',quality:85})
  await p.close()
 }
 report.passed=true
}finally{
 await b.close()
 await writeFile(join(dir,'report.json'),JSON.stringify(report,null,2)+'\n')
}
