// Standalone companion for the instrumented build. Nothing here is linked
// into the game. There is one pilot tick, two physics steps and at most
// one presentation per numbered frame. A slow encoder cannot advance time.
import {ThroughFlight} from '../whole-pilot'
import {Witness,check,type Reference} from './marathon-proof'
import type {Game} from '../../src/game'
import type {Controls} from '../../src/input'
import type {View} from '../../src/view'

type Lab={game:Game,controls:Controls,view:View,hud:{hidden:boolean},sound:{muted:boolean,prime:()=>void},
  dispatch:()=>void,render:()=>void}
type Settings={plan:'soak'|'film'|'audit',pace:'raf'|'queue',width:number,height:number,
  quality:'cinematic'|'performance'|'auto',software:boolean,limit:number,requireTimer:boolean}
type Timer={TIME_ELAPSED_EXT:number,GPU_DISJOINT_EXT:number}
const wait=(ms=0)=>new Promise<void>(resolve=>setTimeout(resolve,ms))
const vsync=()=>new Promise(requestAnimationFrame)
// A task boundary lets query results become visible without imposing
// the 4 ms clamped timeout on every batch of submitted frames.
const channel=new MessageChannel()
function yieldTask(){
  return new Promise<void>(resolve=>{
    channel.port1.onmessage=()=>resolve()
    channel.port2.postMessage(0)
  })
}
const heap=()=>((performance as any).memory?.usedJSHeapSize as number)??null
let current=-1
const errors:string[]=[]
const fail=(message:unknown)=>{if(errors.length<5)errors.push(String(message).slice(0,1700))}
window.addEventListener('error',e=>fail(e.message))
window.addEventListener('unhandledrejection',e=>fail(e.reason))
const original=console.error
console.error=(...args)=>{fail(args.join(' '));original(...args)}
async function send(path:string,body:BodyInit){
  const r=await fetch(path,{method:'POST',body})
  if(!r.ok)throw Error(path+' failed with HTTP '+r.status)
}

// Poll asynchronously. Disjoint work is left unmeasured, never assigned a
// misleading zero or filled in from CPU timings. Issued queries and fences
// are bounded even on drivers that defer results until a compositor tick.
class Clock{
  readonly timer:Timer|null
  private outstanding:{n:number,q:WebGLQuery}[]=[]
  readonly times:Float32Array
  private fences:WebGLSync[]=[]
  private stats={issued:0,valid:0,disjoint:0,discarded:0,unavailable:0,invalid:0,skipped:0}
  constructor(private gl:WebGL2RenderingContext,n:number,enabled:boolean){
    this.timer=enabled?gl.getExtension('EXT_disjoint_timer_query_webgl2'):null
    this.times=new Float32Array(n).fill(-1)
    if(this.timer)gl.getParameter(this.timer.GPU_DISJOINT_EXT)
  }
  start(n:number){
    if(!this.timer)return
    const q=this.outstanding.length<64?this.gl.createQuery():null
    if(!q){this.stats.skipped++;return}
    this.gl.beginQuery(this.timer.TIME_ELAPSED_EXT,q)
    this.outstanding.push({n,q})
    this.stats.issued++
    return true
  }
  stop(){this.gl.endQuery(this.timer!.TIME_ELAPSED_EXT)}
  collect(){
    if(!this.timer||!this.outstanding.length)return
    const {gl,stats}=this
    const disjoint=gl.getParameter(this.timer.GPU_DISJOINT_EXT)
    if(disjoint)stats.disjoint++
    while(this.outstanding.length){
      const {n,q}=this.outstanding[0]
      if(!disjoint&&!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE))break
      this.outstanding.shift()
      if(disjoint)stats.discarded++
      else{
        const ms=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6
        if(Number.isFinite(ms)&&ms>0){this.times[n]=ms;stats.valid++}
        else stats.invalid++
      }
      gl.deleteQuery(q)
    }
  }
  async fence(final=false){
    const {gl}=this
    const sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
    check(sync,'Cannot insert GPU completion fence')
    this.fences.push(sync)
    gl.flush()
    const start=performance.now()
    while(this.fences.length>(final?0:2)){
      const s=this.fences.shift()!
      for(;;){
        const r=gl.clientWaitSync(s,0,0)
        if(r===gl.CONDITION_SATISFIED||r===gl.ALREADY_SIGNALED)break
        check(r!==gl.WAIT_FAILED&&performance.now()-start<150000,'GPU fence failed or stalled')
        await wait(1)
      }
      gl.deleteSync(s)
    }
  }
  async finish(){
    for(let i=0;i<120&&this.outstanding.length;i++){
      await wait(4)
      this.collect()
    }
    this.stats.unavailable=this.outstanding.length
    for(const {q} of this.outstanding)this.gl.deleteQuery(q)
    return {available:!!this.timer,...this.stats}
  }
}

async function run(lab:Lab,ref:Reference,o:Settings){
  const {game:g,controls,view}=lab
  const renderer=view.renderer,gl=renderer.getContext() as WebGL2RenderingContext
  const audit=o.plan==='audit',film=o.plan==='film',paced=o.plan==='soak'&&o.pace==='raf'
  const n=o.limit||ref.cut.end
  check(n>0&&n<=ref.cut.end,'Frame limit outside campaign')
  const pilot=new ThroughFlight(),proof=new Witness(g,controls.log,ref)
  renderer.domElement.addEventListener('webglcontextlost',()=>fail('WebGL context lost'))
  const inspect=()=>{
    const code=gl.getError()
    if(code||gl.isContextLost())throw Error('WebGL failure '+code)
    if(errors.length)throw Error(errors.join('\n'))
  }
  lab.sound.muted=true
  lab.sound.prime=()=>{}
  lab.hud.hidden=film
  view.setQuality(o.quality)
  const debug=gl.getExtension('WEBGL_debug_renderer_info')
  const timer=new Clock(gl,n,o.plan==='soak')
  const device={browser:navigator.userAgent,isolated:crossOriginIsolated,api:gl.getParameter(gl.VERSION),
    card:String(gl.getParameter(debug?debug.UNMASKED_RENDERER_WEBGL:gl.RENDERER)),
    vendor:gl.getParameter(debug?debug.UNMASKED_VENDOR_WEBGL:gl.VENDOR),timer:!!timer.timer,
    fp16:!!gl.getExtension('EXT_color_buffer_float'),samples:view.optics.frame.samples,
    css:[innerWidth,innerHeight],drawing:[gl.drawingBufferWidth,gl.drawingBufferHeight]}
  await send('/device',JSON.stringify(device))
  check(o.software||/NVIDIA|AMD|Radeon|Intel|Apple/i.test(device.card)&&
    !/swiftshader|llvmpipe|software|lavapipe/i.test(device.card),'Missing hardware WebGL')
  check(!o.requireTimer||device.timer,'No disjoint timer query extension')
  check(o.width===innerWidth&&o.height===innerHeight,'Wrong viewport')
  const pixels=film?new Uint8Array(o.width*o.height*4):null
  const cpu=new Float32Array(n),submit=new Float32Array(n),wall=new Float32Array(n)
  const calls=new Uint32Array(n),tris=new Uint32Array(n),memory:number[][]=[]
  let transfer:Promise<void>|undefined,readbacks=0
  const beginning=view.rendered
  const headers=['interval_ms','cpu_ms','render_submit_ms','gpu_ms','draws','triangles']
  inspect()
  g.start()
  if(!audit)await timer.fence(true)
  if(paced)await vsync()
  let start=performance.now(),prev=start,heartbeat=start
  for(let i=0;i<n;i++){
    current=i
    if(i&&paced)await vsync()
    const at=performance.now()
    if(i)wall[i-1]=at-prev
    prev=at
    if(i%4===0)timer.collect()
    const tick=performance.now()
    pilot.tick(g,1/60,controls)
    g.advance(1/120)
    g.advance(1/120)
    proof.count()
    if(o.quality==='auto'&&paced&&i)view.adapt(wall[i-1]/1000,true)
    const measured=timer.start(i)
    const draw=performance.now()
    if(audit)lab.dispatch()
    else lab.render()
    const end=performance.now()
    if(measured)timer.stop()
    cpu[i]=end-tick
    submit[i]=end-draw
    proof.examine(i)
    check(g===lab.game&&controls.game===g,'Flight replaced')
    if(!audit){
      calls[i]=renderer.info.render.calls
      tris[i]=renderer.info.render.triangles
      check(view.rendered===beginning+i+1&&calls[i]>0&&tris[i]>0,'Skipped draw or additional frame')
      if(o.quality==='cinematic')check(view.width===o.width&&view.height===o.height,'Changed cinematic resolution')
      if(pixels){
        // The only readback path. Fetch snapshots the bytes on submission.
        // Keep one upload in flight while Chrome renders the following frame.
        gl.readPixels(0,0,o.width,o.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
        readbacks++
        if(transfer)await transfer
        transfer=send('/raw/'+i,pixels)
      }else if(!paced&&i%4===3){
        await timer.fence()
        // WebGL forbids observing same-task query completions.
        await yieldTask()
      }
    }else if(i%600===599)await wait()
    if(i%120===0||i===n-1){
      inspect()
      memory.push([i,heap()??-1,renderer.info.memory.geometries,renderer.info.memory.textures,
        renderer.info.programs?.length??-1,view.width,view.height,+view.coarse,+view.temporal.active])
    }
    if(at-heartbeat>5000){
      heartbeat=at
      performance.clearResourceTimings()
      void send('/progress',JSON.stringify({frame:i,seconds:(at-start)/1000,chapter:controls.log.cursor})).catch(fail)
    }
  }
  if(transfer)await transfer
  if(!audit)await timer.fence(true)
  const end=performance.now()
  wall[n-1]=end-prev
  const gpu=await timer.finish()
  inspect()
  check(!o.requireTimer||gpu.valid>0,'GPU timing was requested but returned no samples')
  const result=proof.finish(n===ref.cut.end)
  const round=(ms:number)=>Math.round(ms*1000)/1000
  return {device,settings:o,frames:n,drawn:view.rendered-beginning,readbacks,elapsedMs:end-start,
    gpu,proof:result,headers,memoryColumns:['frame','heap','geometries','textures','programs','width','height','coarse','temporal'],
    memory,rows:Array.from(wall,(ms,i)=>[round(ms),round(cpu[i]),round(submit[i]),round(timer.times[i]),calls[i],tris[i]])}
}

async function main(){
  try{
    const [reference,settings]=await Promise.all(['/marathon-ref.json','/settings.json'].map(async p=>(await fetch(p)).json()))
    for(let i=0;!(window as any).lab&&i<2400&&!errors.length;i++)await wait(50)
    check((window as any).lab,'No test build '+errors.join(' '))
    const result=await run((window as any).lab,reference,settings)
    await send('/finish',JSON.stringify(result))
  }catch(e){
    await send('/fail',JSON.stringify({frame:current,error:String(e),stack:(e as Error).stack,errors}))
  }
}
void main()
