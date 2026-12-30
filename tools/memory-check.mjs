// Usage: LP_NUM_THREADS=1 OUT=/tmp/nd-memory.json node tools/memory-check.mjs
// Keep a single Chromium page and WebGL context through all switches.
import {strict as assert} from 'node:assert'
import {writeFile} from 'node:fs/promises'
import {launch,openGame} from './browser.mjs'

const env=process.env,rounds=Number(env.ROUNDS||5),width=Number(env.WIDTH||320)
const mode=env.MODE||'performance',url=env.TEST_URL||'http://127.0.0.1:4173/?fixed'
const bookmarks=env.BOOKMARKS==='1',swap=env.SWAP==='1',pilot=env.PILOT==='1'
assert.ok(Number.isInteger(rounds)&&rounds>=1)
assert.ok(['cinematic','performance'].includes(mode))
let ids=(env.CHAPTERS||'second,ocean,archive,eater,morning').split(',')
const toMB=n=>+(n/1048576).toFixed(2)
process.env.LP_NUM_THREADS??='1'

// Optional full-campaign pass. Build a test bookmark in the new browser's
// empty profile, then actually load each chapter from the guide.
let save
if(bookmarks){
  const {tsImport}=await import('tsx/esm/api')
  const {FlightLog}=await tsImport('../src/chapters.ts',import.meta.url)
  const {extended}=await tsImport('../src/voyage/route.ts',import.meta.url)
  const log=new FlightLog(extended)
  const entries=log.route.map(({id:at})=>({at,families:2048,bird:true}))
  save=[log.key,JSON.stringify({entries})]
  if(!env.CHAPTERS)ids=log.route.map(e=>e.id)
}
assert.equal(new Set(ids).size,ids.length,'Use ROUNDS to repeat a chapter')

function compare(rows){
  const counters=r=>({geometry:r.geometries,textures:r.textures,programs:r.programs,
    references:r.references,...r.handles})
  const drift=[]
  let heapGrowth=0,backingGrowth=0
  for(const id of ids){
    // The first trip lazily creates shared shapes and both history buffers.
    const [initial,...later]=rows.filter(r=>r.id===id&&r.cycle>=2)
    for(const r of later){
      heapGrowth=Math.max(heapGrowth,r.heapMiB-initial.heapMiB)
      backingGrowth=Math.max(backingGrowth,r.backingMiB-initial.backingMiB)
      const baseline=counters(initial)
      for(const [key,value] of Object.entries(counters(r)))if(value!==baseline[key])
        drift.push({id,cycle:r.cycle,key,initial:baseline[key],value})
      if(r.live.length>initial.live.length)drift.push({id,cycle:r.cycle,live:r.live})
    }
  }
  return {switches:ids.length*rounds,comparisons:ids.length*Math.max(0,rounds-2),
    heapGrowthMiB:+heapGrowth.toFixed(2),backingGrowthMiB:+backingGrowth.toFixed(2),drift}
}

// Count explicit native releases that Three's geometry counter cannot see,
// such as per-instance buffers and vertex arrays. Never retain an object.
function observe({mode,save}){
  if(save)localStorage.setItem(...save)
  localStorage.setItem('null-divinity.settings.v1',JSON.stringify({detail:mode,muted:true}))
  const counts=window.handles={}
  const api=WebGL2RenderingContext.prototype
  for(const name of ['Buffer','VertexArray','Program','Texture','Framebuffer','Renderbuffer']){
    const create=api['create'+name],remove=api['delete'+name],seen=new WeakSet()
    counts[name]=0
    api['create'+name]=function(...args){
      const obj=create.apply(this,args)
      if(obj){seen.add(obj);counts[name]++}
      return obj
    }
    api['delete'+name]=function(obj){
      if(seen.delete(obj))counts[name]--
      return remove.call(this,obj)
    }
  }
  window.retired=[]
}

const browser=await launch()
try{
  const init='('+observe+')('+JSON.stringify({mode,save})+')'
  const {p,errors}=await openGame(browser,{viewport:{width,height:Math.round(width*9/16)},hasTouch:true},url,init)
  if(pilot){
    const {build}=await import('esbuild')
    const bundle=await build({stdin:{contents:'import {ThroughFlight} from "./tools/whole-pilot";window.Pilot=ThroughFlight',resolveDir:process.cwd()},
      bundle:true,write:false,minify:true,target:'es2021'})
    await p.addScriptTag({content:bundle.outputFiles[0].text})
  }
  const cdp=await p.context().newCDPSession(p)
  const adapter=await p.evaluate(mode=>{
    const l=window.lab,gl=l.renderer.getContext()
    if(l.view.quality!==mode)throw Error('Expected detail '+mode)
    return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL||gl.RENDERER)
  },mode)
  const rows=[]
  async function sample(cycle,id){
    await cdp.send('HeapProfiler.collectGarbage')
    const heap=await cdp.send('Runtime.getHeapUsage')
    const data=await p.evaluate(()=>{
      const l=window.lab,{memory,render,programs}=l.renderer.info
      const gl=l.renderer.getContext()
      const live=window.retired=window.retired.filter(o=>o.ref.deref())
      return {geometries:memory.geometries,textures:memory.textures,programs:programs.length,
        references:programs.reduce((sum,p)=>sum+p.usedTimes,0),phase:l.game.mission?.phase,
        calls:render.calls,triangles:render.triangles,handles:{...window.handles},
        contextLost:gl.isContextLost(),error:gl.getError(),
        live:live.map(o=>o.tag),owner:l.view.interval.harbour.owner?.current?.id}
    })
    const row={cycle,id,...data,heapMiB:toMB(heap.usedSize),backingMiB:toMB(heap.backingStorageSize)}
    console.log(JSON.stringify(row))
    rows.push(row)
    assert.equal(row.contextLost,false)
    assert.equal(row.error,0)
    assert.ok(row.calls>0&&row.triangles>0)
    assert.deepEqual(errors,[])
  }
  console.log(adapter,mode)
  await sample(0,'opening')
  for(let cycle=1;cycle<=rounds;cycle++)for(const id of ids){
    await p.keyboard.press('KeyP')
    await p.locator(bookmarks?'#chapter':'#previewList').selectOption(id)
    await p.evaluate(()=>{
      const l=window.lab,m=l.game.mission
      for(const [name,o] of Object.entries({game:l.game,mission:m,scenery:l.view.excursion})){
        if(o)window.retired.push({tag:(m?.id??'home-'+l.game.stage)+'-'+name,ref:new WeakRef(o)})
      }
    })
    await p.locator(bookmarks?'#loadChapter':'#previewGo').click()
    await p.evaluate(({id,bookmarks,mode,swap,pilot})=>{
      const l=window.lab
      if(!l.game.active||(l.game.mission?.id??'home-'+l.game.stage)!==id||l.game.journey.preview===bookmarks)
        throw Error('Could not enter '+id)
      if(swap){
        l.view.setQuality(mode==='performance'?'cinematic':'performance')
        l.tick(1/60)
        l.tick(1/60)
        l.view.setQuality(mode)
      }
      l.tick(1/60)
      l.tick(1/60)
      if(pilot&&l.game.mission){
        // Visit deeper assets without replaying thousands of rendered frames.
        const seconds={pelagos:60,pellicle:78,shoal:49,vespers:68,parallax:50,umbra:73,
          second:22,ocean:55,archive:41,eater:72,morning:22}
        const m=l.game.mission,flight=new window.Pilot()
        for(let i=2;i<seconds[id]*60;i++){
          if(l.game.mission!==m)throw Error('Unexpected departure from '+id)
          flight.tick(l.game,1/60,l.controls)
          l.tick(1/60,false)
          l.dispatch()
        }
        l.render()
      }
      l.renderer.getContext().finish()
    },{id,bookmarks,mode,swap,pilot})
    await sample(cycle,id)
  }
  const summary=compare(rows)
  if(env.OUT)await writeFile(env.OUT,JSON.stringify({adapter,mode,bookmarks,swap,pilot,width,rounds,summary,rows},null,2)+'\n')
  console.log(JSON.stringify(summary))
  assert.deepEqual(summary.drift,[],'Resource counts changed after warm-up')
}finally{await browser.close()}
