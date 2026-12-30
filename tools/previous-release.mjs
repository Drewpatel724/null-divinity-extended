// Build the old commit's dist and test-web beside the current checkout, then
// point V1 at its root. The flight log is never edited or seeded by the test.
import {launch} from './browser.mjs'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {resolve,extname} from 'node:path'
import {createServer} from 'node:http'
import {createHash} from 'node:crypto'
import {build} from 'esbuild'
import assert from 'node:assert/strict'

const archive=process.env.V1
assert(archive,'Set V1 to a checkout of the original compiled release')
const out=resolve(process.env.OUT||'artifacts/previous-release')
await mkdir(out,{recursive:true})
const roots={flight:resolve(archive,'test-web'),original:resolve(archive,'dist'),expansion:resolve('dist')}
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.webp':'image/webp','.woff2':'font/woff2','.mp3':'audio/mpeg','.txt':'text/plain'}
const server=createServer(async(req,res)=>{
  const path=new URL(req.url,'http://localhost').pathname
  if(path==='/favicon.ico'){res.writeHead(204);res.end();return}
  try{
    const [,name,leaf]=/^\/(flight|original|expansion)\/([\w.-]*)$/.exec(path)
    const file=leaf||'index.html',type=mime[extname(file)]
    if(!type)throw Error('unsupported')
    const bytes=await readFile(resolve(roots[name],file))
    res.setHeader('Content-Type',type)
    res.setHeader('Cache-Control','no-store')
    res.end(bytes)
  }catch{res.writeHead(404);res.end()}
})
const hash=b=>createHash('sha256').update(b).digest('hex')
const fingerprint=async root=>hash(await readFile(resolve(root,'main.js')))
const report={passed:false,startedUtc:new Date().toISOString(),hashes:{},errors:[],screens:[],
  method:'A fresh Chromium profile. The original release writes its own v1 save through a fixed 60 Hz flight with pilot inputs. Both subsequent releases run their ordinary production files on the same loopback origin.'}
for(const [k,r] of Object.entries(roots))report.hashes[k]=await fingerprint(r)
const source=(await build({absWorkingDir:resolve(archive),entryPoints:['tools/director.ts'],bundle:true,write:false,format:'iife',
  globalName:'v1Pilot',minify:true,target:'es2022',loader:{'.mesh':'binary'},
  plugins:[{name:'pilot-math',setup(b){
    b.onResolve({filter:/^three$/},()=>({path:resolve('tools/full-flight-math.ts')}))
  }}]})).outputFiles[0].text
await new Promise(y=>server.listen(0,'127.0.0.1',y))
let b
try{
  b=await launch()
  report.browser=b.version()
  const p=await b.newPage({viewport:{width:736,height:414}})
  p.setDefaultTimeout(160000)
  p.on('pageerror',e=>report.errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,260))})
  p.on('response',r=>{if(r.status()>=400)report.errors.push([r.status(),r.url()])})
  const read=()=>p.evaluate(()=>{
    const found={}
    for(const key of Object.keys(localStorage)){
      const version=/^null-divinity\.chapters\.(v[12])\./.exec(key)?.[1]
      if(version)found[version]=localStorage.getItem(key)
    }
    return found
  })
  async function visit(route){
    await p.goto('http://127.0.0.1:'+server.address().port+'/'+route,{waitUntil:'domcontentloaded'})
    await p.waitForSelector('#boot',{state:'detached'})
    assert.equal(await p.evaluate(()=>!!window.lab),route==='flight/?fixed')
    assert.deepEqual(report.errors,[])
  }
  async function proof(name){
    const gl=await p.evaluate(()=>{
      const g=document.querySelector('canvas').getContext('webgl2')
      return {lost:g.isContextLost(),error:g.getError()}
    })
    assert.deepEqual(gl,{lost:false,error:0})
    const file=name+'.png'
    await p.screenshot({path:resolve(out,file)})
    report.screens.push({file,...gl})
  }
  await visit('flight/?fixed')
  assert.deepEqual(await read(),{})
  await p.addScriptTag({content:source})
  await p.evaluate(()=>{
    Object.defineProperty(window,'AudioContext',{configurable:true,value:undefined})
    window.pilot=new v1Pilot.Director()
    window.frameCount=0
  })
  await p.keyboard.press('Enter')
  for(let i=0;i<100;i++){
    const data=await p.evaluate(()=>{
      const {controls,game:g}=lab
      for(let n=0;n<600;n++){
        if(!g.active||g.deaths)throw Error('v1 stopped at '+frameCount)
        pilot.tick(g,1/60,controls)
        lab.tick(1/60,false)
        lab.dispatch()
        window.frameCount++
        if(controls.log.cursor==='home-8'&&g.stage===8&&!g.mission&&!g.journey.crossing){
          lab.render()
          return {ticks:frameCount,chapter:g.title,deaths:g.deaths,bookmarks:controls.log.unlocked.map(c=>c.id)}
        }
      }
    })
    if(data){report.flight=data;break}
  }
  assert.equal(report.flight?.bookmarks.length,15)
  const {v1,v2}=await read()
  assert(v1&&!v2)
  const old=report.bookmark=JSON.parse(v1)
  assert.equal(old.entries.length,15)
  assert.deepEqual(old.entries.at(-1),{at:'home-8',families:2048,bird:true})
  report.before=hash(v1)
  console.log('Original flight',report.flight.ticks,'ticks',report.before)
  await proof('01-interval')
  const quest=title=>p.waitForFunction(text=>document.getElementById('quest').textContent===text,title)
  async function restore(title,name){
    const prompt=await p.locator('#continue').innerText()
    assert(prompt.endsWith(title),prompt)
    console.log(name,prompt)
    await proof(name)
    await p.locator('#continue').click()
    await quest(title)
    return prompt
  }
  await visit('expansion/')
  assert.deepEqual(await read(),{v1})
  report.migration=await restore('The Interval','02-expansion')
  await p.keyboard.down('g')
  await quest('The Second Hand')
  await p.waitForFunction(()=>document.querySelector('#prompt').textContent.includes('Stop time'))
  await p.keyboard.up('g')
  const ledger=await read()
  report.after=hash(ledger.v1)
  assert.equal(ledger.v1,v1)
  const fresh=report.extended=JSON.parse(ledger.v2)
  assert.equal(fresh.last,'second')
  assert.deepEqual(fresh.entries.slice(0,15),old.entries)
  assert.equal(fresh.entries.length,16)
  assert.equal(fresh.entries[15].families,2048)
  assert.equal(fresh.entries[15].bird,true)
  await p.waitForFunction(()=>document.querySelector('#prompt').textContent.includes('Stop time'))
  await p.keyboard.press('f')
  await p.waitForFunction(()=>document.querySelector('#chronos span').textContent==='Stasis')
  // Allow the child to raise a hand before answering.
  await p.waitForTimeout(1740)
  await p.keyboard.press('e')
  await p.waitForTimeout(450)
  await proof('03-aster')
  await visit('expansion/')
  report.reloaded=await restore('The Second Hand','04-continue')
  assert.deepEqual(await read(),ledger)
  await visit('original/')
  report.returned=await restore('The Interval','05-original')
  assert.deepEqual(await read(),ledger)
  await proof('06-restored')
  assert.deepEqual(report.errors,[])
  report.passed=true
  console.log('Migration, stasis, reload and backwards visit all passed.')
}finally{
  if(b)await b.close()
  server.close()
  report.endedUtc=new Date().toISOString()
  await writeFile(resolve(out,'report.json'),JSON.stringify(report,null,2)+'\n')
}
