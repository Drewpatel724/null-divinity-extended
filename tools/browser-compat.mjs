// Run against an existing local test server. Only the pilot code is
// bundled in memory. Nothing is written to test-web or the distribution.
import {build} from 'esbuild'
import {chromium,firefox,webkit} from 'playwright-core'
import {launch,openGame} from './browser.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

const profiles={
  auto:{byte:true,quality:'auto',gpu:'absent'},
  cinematic:{byte:true,quality:'cinematic',gpu:'denied'},
  performance:{byte:true,quality:'performance',gpu:'timeout',reduced:true,restricted:true},
  reduced:{quality:'cinematic',reduced:true},
  native:{quality:'cinematic',gpu:'request'},
  swift:{quality:'cinematic',gpu:'request',engine:'swift'},
  swift8:{byte:true,quality:'cinematic',gpu:'request',engine:'swift',reload:true},
  failure:{failure:true},
  firefox:{quality:'performance',engine:'firefox'},
  firefox8:{byte:true,quality:'cinematic',engine:'firefox',gpu:'request'},
  webkit:{quality:'performance',engine:'webkit'},
  webkit8:{byte:true,quality:'cinematic',engine:'webkit',gpu:'request'}
}
const names=process.argv.length>2?process.argv.slice(2):['auto','cinematic','performance','reduced','native','failure']
const chapters=['second','ocean','archive','eater','morning']
const out=process.env.OUT||'/tmp/null-divinity-compat'
const server=new URL(process.env.TEST_URL||'http://127.0.0.1:4173/')
assert(['127.0.0.1','localhost','[::1]'].includes(server.hostname),'Use a local test server')
const imports=chapters.map(id=>"import {createPilot as "+id+"} from './tools/"+id+"-pilot'").join('\n')
const pilot=(await build({stdin:{contents:imports+'\nwindow.compatPilots={'+chapters.join(',')+'}',resolveDir:process.cwd()},
  loader:{'.mesh':'binary'},write:false,bundle:true,minify:true,target:'es2021',
  plugins:[{name:'pilot-math',setup(api){
    api.onResolve({filter:/^three$/},()=>({path:resolve('tools/full-flight-math.ts')}))
  }}]})).outputFiles[0].text

async function browserFor(engine){
  if(engine==='firefox'||engine==='webkit'){
    const browser=engine==='firefox'?firefox:webkit
    return browser.launch({headless:process.env.HEADED!=='1'})
  }
  if(engine==='swift'){
    return chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',
      args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-webgpu','--ignore-gpu-blocklist',
        '--disable-gpu-watchdog','--use-angle=swiftshader','--enable-unsafe-swiftshader','--use-vulkan=swiftshader']})
  }
  return launch()
}

// Restrict only the selected capabilities. No software GL implementation
// is substituted inside the page. Every submitted pixel uses WebGL 2.
function limits(){
  const mode=new URLSearchParams(location.search)
  window.requests=0
  window.bootWarnings=[]
  const warn=console.warn.bind(console)
  console.warn=(...args)=>{
    if(window.bootWarnings.length<20)window.bootWarnings.push(args.map(String).join(' ').slice(0,390))
    warn(...args)
  }
  if(mode.has('bytes')){
    const gl=WebGL2RenderingContext.prototype
    const query=gl.getExtension,list=gl.getSupportedExtensions
    const usable=s=>!/^EXT_color_buffer_(half_)?float$/i.test(s)
    gl.getExtension=function(s){return usable(s)?query.call(this,s):null}
    gl.getSupportedExtensions=function(){return list.call(this)?.filter(usable)??null}
  }
  const gpu=mode.get('adapter')
  if(gpu==='request'&&navigator.gpu){
    const request=navigator.gpu.requestAdapter.bind(navigator.gpu)
    navigator.gpu.requestAdapter=async options=>{
      window.requests++
      const adapter=await request(options)
      const info=adapter?.info
      window.adapter=info?{vendor:info.vendor,architecture:info.architecture,
        description:info.description,fallback:info.isFallbackAdapter}:adapter?'available':'unavailable'
      return adapter
    }
  }
  if(gpu==='absent')Object.defineProperty(navigator,'gpu',{value:undefined})
  if(gpu==='denied'||gpu==='timeout')Object.defineProperty(navigator,'gpu',{value:{
    requestAdapter:async()=>{
      window.requests++
      if(gpu==='denied')throw new DOMException('Adapter denied','NotAllowedError')
      return new Promise(()=>{})
    }
  }})
  if(mode.has('restricted')){
    const denied=()=>{throw new DOMException('Unavailable in this test','SecurityError')}
    Object.defineProperty(window,'localStorage',{get:denied})
    Object.defineProperty(navigator,'getGamepads',{value:denied})
  }
  // Don't queue minutes of audio in a few CPU seconds. The real no-audio
  // path also needs to keep working when AudioContext is absent.
  Object.defineProperty(window,'AudioContext',{configurable:true,value:undefined})
}

function start(quality){
  const {game,view,renderer,shared}=lab
  const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info')
  const lens=shared.uGeodesic.value
  const table=lens.image.data
  let exponentErrors=0
  for(const half of table)if((half&0x7c00)===0x7c00)exponentErrors++
  view.setQuality(quality)
  lab.hud.hidden=true
  const thumb=document.createElement('canvas')
  thumb.width=64;thumb.height=36
  const ctx=thumb.getContext('2d',{willReadFrequently:true})
  let previous
  const round=v=>+v.toFixed(2)
  let elapsed=0,leg=0,active,pilot
  const completed=[],modes=new Set(),ages=new Set(),loans=new Set()
  window.nextPicture=()=>{
    const g=lab.game,m=g.mission
    if(!m||!g.active||!g.journey.preview)throw new Error('Lost active preview')
    if(m!==active){active=m;pilot=compatPilots[m.id](m);leg=0}
    for(let j=0;j<600;j++){
      pilot.tick(g,1/60)
      lab.tick(1/60,false);lab.dispatch()
      elapsed++;leg++
      modes.add(g.mode);ages.add(g.age)
      if(g.loan.owner)loans.add(g.loan.owner)
      if(!Number.isFinite(g.pos.lengthSq()+g.vel.lengthSq()+g.world))throw new Error('Nonfinite simulation')
      if(m.complete&&!completed.includes(m.id))completed.push(m.id)
      if(elapsed>60*750)throw new Error('Timed out in '+m.id+' phase '+m.phase)
      if(g.mission!==m)return {}
      if(m.id==='morning'&&m.complete){
        return {completed,legacy:g.journey.legacy,choice:m.choice,mortal:g.mortal,
          seconds:round(elapsed/60),modes:[...modes],ages:[...ages],loans:[...loans],
          unlocked:lab.controls.log.unlocked.map(c=>c.id)}
      }
      const seconds={second:[4.5,21.2],ocean:[6.5,48.8,75],archive:[7,15.14,67],
        eater:[11,36,73],morning:[18.5,39]}
      if(seconds[m.id].some(t=>leg===Math.round(t*60)))return {draw:true}
    }
    return {}
  }
  window.picture=()=>{
    const g=lab.game
    const t=performance.now()
    lab.render()
    const canvas=renderer.domElement
    ctx.drawImage(canvas,0,0,64,36)
    const pixels=ctx.getImageData(0,0,64,36).data
    const y=new Float32Array(64*36)
    let min=255,max=0,sum=0,sq=0,delta=0
    for(let j=0;j<y.length;j++){
      const i=j*4,value=(54*pixels[i]+183*pixels[i+1]+19*pixels[i+2])/256
      y[j]=value;sum+=value;sq+=value*value
      if(previous)delta+=Math.abs(value-previous[j])
      min=Math.min(value,min);max=Math.max(value,max)
    }
    const mean=sum/y.length,sd=Math.sqrt(Math.max(0,sq/y.length-mean*mean))
    const luma={mean:round(mean),sd:round(sd),min:round(min),max:round(max),mae:previous?round(delta/y.length):null}
    previous=y
    const stats=renderer.info.render,optics=view.optics
    const result={id:g.mission?.id||'title',t:round(leg/60),phase:g.mission?.phase,
      width:canvas.width,height:canvas.height,coarse:view.coarse,quality:view.quality,motion:g.motion,
      shaderMotion:shared.uMotion.value,fov:view.camera.fov,temporal:view.temporal.active,
      reuse:view.temporal.reuse,aperture:view.temporal.params.aperture.value,
      meter:optics.final.uniforms.uIris.value,msaa:optics.frame.samples,
      frameType:optics.frame.texture.type,earlierType:optics.earlier.texture.type,
      calls:stats.calls,triangles:stats.triangles,readbackMs:round(performance.now()-t),
      glError:gl.getError(),lost:gl.isContextLost(),luma}
    return {...result,image:canvas.toDataURL('image/jpeg',.89).split(',')[1]}
  }
  return {userAgent:navigator.userAgent,device:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),
    low:view.low,version:gl.getParameter(gl.VERSION),floatTarget:!!gl.getExtension('EXT_color_buffer_float'),
    motion:game.motion,requests:window.requests,webgpu:!!navigator.gpu,adapter:window.adapter??null,lens:lens.name,
    dimensions:[lens.image.width,lens.image.height],exponentErrors}
}

async function deniedWebGL(browser,label){
  const p=await browser.newPage({viewport:{width:640,height:360}})
  await p.addInitScript(()=>{
    const context=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(type,...args){
      return type==='webgl2'?null:context.call(this,type,...args)
    }
  })
  await p.goto(server.href,{waitUntil:'domcontentloaded'})
  const message=await p.locator('#boot.failure').innerText({timeout:30000})
  assert.match(message,/WebGL 2.*reload/i)
  assert.ok(await p.evaluate(()=>!window.lab&&document.querySelector('#hud').inert))
  await p.screenshot({path:join(out,label+'.png')})
  return {message}
}

async function run(name,cfg,browser,record){
  if(cfg.failure){Object.assign(record,await deniedWebGL(browser,name));return}
  const url=new URL('?fixed&preview=16',server)
  if(cfg.gpu){url.searchParams.set('webgpu','');url.searchParams.set('adapter',cfg.gpu)}
  if(cfg.byte)url.searchParams.set('bytes','')
  if(cfg.restricted)url.searchParams.set('restricted','')
  const {p,errors}=await openGame(browser,{viewport:{width:704,height:396},
    reducedMotion:cfg.reduced?'reduce':'no-preference'},url.href,limits)
  record.errors=errors
  // openGame watches errors during boot. Preserve initial warnings too.
  record.warnings=await p.evaluate(()=>window.bootWarnings)
  p.on('console',m=>{
    if(m.type()==='warning'&&record.warnings.length<20)record.warnings.push(m.text().slice(0,390))
  })
  if(cfg.reload){
    // Second launch in a live browser. The game's 450 ms deadline still applies.
    record.cold=await p.evaluate(()=>({lens:lab.shared.uGeodesic.value.name,requests:window.requests,adapter:window.adapter??null}))
    await p.reload({waitUntil:'domcontentloaded'})
    await p.waitForFunction(()=>!!window.lab||!!document.querySelector('#boot.failure'),{},{timeout:125000})
  }
  await p.addScriptTag({content:pilot})
  const device=record.device=await p.evaluate(start,cfg.quality)
  console.log(name,device.device,device.lens,'floatTarget',device.floatTarget)
  assert.equal(device.motion,cfg.reduced?0:1)
  assert.equal(device.exponentErrors,0)
  assert.deepEqual(device.dimensions,[1152,1024])
  if(cfg.byte)assert.equal(device.floatTarget,false)
  if(cfg.gpu&&cfg.gpu!=='request'){
    assert.match(device.lens,/CPU/)
    assert.equal(device.requests,cfg.gpu==='absent'?0:1)
  }
  if(cfg.gpu==='request')assert.equal(device.requests,Number(device.webgpu))
  if(cfg.reload&&process.env.REQUIRE_WEBGPU==='1')assert.match(device.lens,/WebGPU/)
  record.samples=[]
  const take=async(suffix='')=>{
    const {image,...s}=await p.evaluate(()=>window.picture())
    s.file=name+'-'+s.id+'-'+s.t+suffix+'.jpg'
    await writeFile(join(out,s.file),Buffer.from(image,'base64'))
    record.samples.push(s)
    console.log(s.file,s.width+'x'+s.height,'luma',s.luma.mean,'sd',s.luma.sd,'glError',s.glError)
    assert.equal(s.glError,0);assert.equal(s.lost,false)
    assert(s.calls&&s.triangles)
    assert(s.luma.sd>1.5&&s.luma.max-s.luma.min>14,'Flat image '+s.file)
    if((!suffix||suffix==='-final')&&s.luma.mae!==null)assert(s.luma.mae>1,'Stale image '+s.file)
    if(!device.floatTarget)assert.ok(s.frameType===1009&&s.earlierType===1009&&!s.temporal&&!s.meter)
    if(device.floatTarget&&cfg.quality==='cinematic')assert.ok(s.temporal&&s.meter===device.motion)
    if(cfg.quality==='performance')assert.ok(s.coarse&&!s.temporal)
    if(cfg.quality==='cinematic')assert.ok(!s.coarse&&s.width===704&&s.height===396)
    if(cfg.reduced)assert.ok(!s.motion&&!s.shaderMotion&&!s.meter&&!s.aperture&&s.fov===66)
    if(device.low&&cfg.quality!=='cinematic')assert.ok(s.coarse&&s.width*s.height<(cfg.quality==='auto'?257000:154600))
    assert.deepEqual(errors,[])
  }
  await take()
  await p.keyboard.press('Enter')
  await p.evaluate(()=>lab.controls.poll(1/60))
  while(!record.flight){
    const next=await p.evaluate(()=>window.nextPicture())
    if(next.draw)await take()
    if(next.completed){record.flight=next;await take('-final')}
  }
  assert.deepEqual(record.flight.completed,chapters)
  assert.deepEqual(record.flight.unlocked,['home-0'])
  assert.ok(record.flight.mortal&&record.flight.choice==='give')
  for(const flag of ['waved','aster','nursery','archiveEcho','brood'])assert.equal(record.flight.legacy[flag],true)
  assert.deepEqual(new Set(record.flight.ages),new Set([0,1,2]))
  assert.deepEqual(new Set(record.flight.modes),new Set([-1,0,1]))
  assert.deepEqual(new Set(record.flight.loans),new Set(['winder','aster','pump','nursery','Aster’s echo','escapement','brood','heart','beacon']))
  for(const id of chapters)assert.ok(record.samples.filter(s=>s.id===id).length>=2)
  if(name==='reduced'){
    // Consecutive frames make history usable. Keep the temporal resolve
    // active when available but eliminate the shutter, FOV kick and iris.
    await p.evaluate(()=>lab.tick(1/60,false))
    await take('-adjacent')
    if(device.floatTarget)assert(record.samples.at(-1).reuse)
  }
  if(name==='auto'){
    const available=await p.evaluate(()=>{
      window.loss=lab.renderer.getContext().getExtension('WEBGL_lose_context')
      loss?.loseContext()
      return !!loss
    })
    record.recovered=false
    if(available){
      await p.waitForSelector('.recovering')
      assert(await p.isDisabled('#previewGo'))
      await p.evaluate(()=>loss.restoreContext())
      await p.waitForSelector('.recovering',{state:'detached'})
      await p.keyboard.press('p')
      await p.evaluate(()=>lab.tick(.3,false))
      await take('-restored')
      record.recovered=await p.evaluate(()=>lab.game.active&&lab.game.mortal)
      assert(record.recovered)
    }
  }
  assert.deepEqual(errors,[])
}
async function bundleHash(){
  const script=await fetch(new URL('main.js',server))
  assert(script.ok,'No local test bundle')
  return createHash('sha256').update(new Uint8Array(await script.arrayBuffer())).digest('hex')
}

await mkdir(out,{recursive:true})
for(const name of names){
  const cfg=profiles[name]
  assert(cfg,'Choose from '+Object.keys(profiles).join(', '))
  const record={name,cfg,passed:false}
  let browser
  try{
    record.bundleSha256=await bundleHash()
    browser=await browserFor(cfg.engine)
    record.browser=browser.version()
    await run(name,cfg,browser,record)
    const finalHash=await bundleHash()
    if(finalHash!==record.bundleSha256){
      record.changedToSha256=finalHash
      console.warn(name,'Test server changed during the run. Repeat before attributing results to one bundle.')
    }
    record.passed=true
    console.log(name,'PASS')
  }catch(e){
    record.failure=String(e.message).slice(0,1500)
    console.error(name,'FAIL',record.failure);process.exitCode=1
  }finally{
    await browser?.close()
    await writeFile(join(out,name+'.json'),JSON.stringify(record,null,2)+'\n')
  }
}
