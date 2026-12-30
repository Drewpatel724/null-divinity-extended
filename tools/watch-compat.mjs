// Exercise a real stasis / inspect gesture against an existing local test
// build. Read the material's linked program before the watch becomes visible.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {firefox,webkit} from 'playwright-core'
import {launch,openGame,target} from './browser.mjs'

const out=join(process.env.OUT||join(tmpdir(),'null-divinity-compat'),'instrument')
const server=new URL('.',target)
assert(['127.0.0.1','localhost','[::1]'].includes(server.hostname)&&['http:','https:'].includes(server.protocol),
  'Use a local test server')
const engines=process.argv.length>2?process.argv.slice(2):['chromium']
const assets={uAir:'air',uSpray:'drops',uCaustic:'tide',uStars:'firmament'}
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')

async function served(name){
  const url=new URL(name,server)
  assert.equal(url.origin,server.origin)
  const response=await fetch(url,{redirect:'error'})
  assert(response.ok,'Missing local resource '+name)
  return Buffer.from(await response.arrayBuffer())
}

async function textures(page){
  const bindings=await page.evaluate(names=>names.map(uniform=>{
    const image=lab.shared[uniform].value.image
    return {uniform,url:image.currentSrc||image.src,width:image.naturalWidth,height:image.naturalHeight,loaded:image.complete}
  }),Object.keys(assets))
  const results=[]
  for(const {url,uniform,width,height,loaded} of bindings){
    const file=new URL(url)
    assert.equal(file.origin,server.origin)
    const src=file.pathname.split('/').at(-1),name=assets[uniform]
    assert.equal(file.href,new URL(src,server).href)
    assert(loaded&&width>0&&height>0&&src.startsWith(name+'-')&&src.endsWith('.webp'),uniform+' texture')
    const source=await readFile(new URL('../assets/'+name+'.webp',import.meta.url))
    const bytes=await served(src)
    assert(source.equals(bytes),uniform+' asset mismatch')
    results.push({uniform,src,width,height,loaded,sourceMatchesServed:true,sha256:hash(bytes)})
  }
  return results
}

// Keep the object reference inside the page. Comparing only program IDs
// would miss an object recreated after a graphics context change.
function observe(){
  const {view,renderer}=lab
  const instrument=view.hands.instrument,body=instrument.body
  const gl=renderer.getContext()
  const initial=renderer.properties.get(body.material).currentProgram
  const read=()=>{
    const program=renderer.properties.get(body.material).currentProgram
    return {
      primed:instrument.primed,visible:body.visible,linked:!!program&&gl.getProgramParameter(program.program,gl.LINK_STATUS),
      program:program?.id,sameProgram:initial===program,triangles:body.geometry.index?.count/3,programs:renderer.info.programs.length,
      mode:lab.game.mode,raise:lab.game.raiseWrist,chapter:lab.game.mission?.id,suit:lab.game.elapsed,local:lab.game.mission?.dialEpoch,
      hands:body.material.uniforms.rotationClock.value.toArray(),glError:gl.getError(),lost:gl.isContextLost()
    }
  }
  window.watchSteps=n=>{
    for(let j=0;j<n;j++){
      lab.controls.poll(1/60)
      lab.tick(1/60,false)
      lab.dispatch()
    }
    lab.render()
    return read()
  }
  const boot=read()
  view.setQuality('cinematic')
  return boot
}

async function inspect(browser,report){
  const url=new URL('?fixed&preview=16',server)
  const {p,errors}=await openGame(browser,{viewport:{width:704,height:396}},url.href,()=>{
    Object.defineProperty(window,'AudioContext',{configurable:true,value:undefined})
  })
  report.errors=errors
  report.textureBindings=await textures(p)
  report.boot=await p.evaluate(observe)
  const advance=n=>p.evaluate(steps=>window.watchSteps(steps),n)
  const capture=async label=>{
    const image=await p.evaluate(()=>lab.renderer.domElement.toDataURL('image/jpeg',.94).split(',')[1])
    await writeFile(join(out,report.engine+'-'+label+'.jpg'),Buffer.from(image,'base64'))
  }
  await p.keyboard.press('Enter')
  report.enter=await advance(72)
  await p.keyboard.press('f')
  await p.keyboard.down('i')
  report.raised=await advance(39)
  await capture('raised')
  report.frozen=await advance(51)
  await capture('frozen')
  await p.keyboard.up('i')
  report.lower=await advance(23)

  for(const step of ['boot','enter','raised','frozen','lower']){
    const r=report[step]
    assert(r.primed&&r.linked&&r.sameProgram&&r.triangles>0&&!r.lost&&r.glError===0,step+' shader')
  }
  assert.equal(report.boot.visible,false)
  assert.equal(report.enter.chapter,'second')
  for(const step of ['raised','frozen']){
    const r=report[step]
    assert(r.mode===1&&r.raise>.99&&r.visible,step+' pose')
    assert.equal(r.programs,report.enter.programs,step+' program count')
    assert(Math.abs(r.hands[0]-r.suit)<1e-6&&Math.abs(r.hands[1]-r.local)<1e-6,step+' clock readings')
  }
  assert(Math.abs(report.frozen.hands[0]-report.raised.hands[0]-51/60)<1e-6,'Suit time')
  assert(Math.abs(report.frozen.hands[1]-report.raised.hands[1])<1e-6,'Local stasis')
  assert.equal(report.lower.raise,0)
  assert.equal(report.lower.visible,false)
  assert.deepEqual(errors,[])
  assert.equal(report.bundleSha256,hash(await served('main.js')),'Served script changed during the check')
}

await mkdir(out,{recursive:true})
for(const engine of engines){
  assert(['chromium','firefox','webkit'].includes(engine),'Choose chromium, firefox or webkit')
  const report={engine,passed:false}
  let browser
  try{
    report.bundleSha256=hash(await served('main.js'))
    browser=engine==='chromium'?await launch():await (engine==='firefox'?firefox:webkit).launch({headless:process.env.HEADED!=='1'})
    report.browser=browser.version()
    await inspect(browser,report)
    report.passed=true
    console.log(engine,'PASS')
  }catch(error){
    report.failure=String(error.message).slice(0,1200)
    console.error(engine,'FAIL',report.failure)
    process.exitCode=1
  }finally{
    await browser?.close()
    await writeFile(join(out,engine+'.json'),JSON.stringify(report,null,2)+'\n')
  }
}
