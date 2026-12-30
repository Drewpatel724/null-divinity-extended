/** Camera negative. No camera or mission transform is written. This module
 * only exists on the local recorder's copy of the instrumented game. */
import {operate,mark,type Cut} from './takes'
import {Shutter} from './shutter'
import {exposure} from './exposure'
import type {Game} from '../../src/game'

const w=window as any
const next=()=>new Promise(resolve=>requestAnimationFrame(resolve))
const post=async(path:string,body:BodyInit)=>{
  const r=await fetch(path,{method:'POST',body})
  if(!r.ok)throw Error('Recorder refused '+path+' '+r.status)
}
function summary(values:number[]){
  if(!values.length)return null
  const s=[...values].sort((a,b)=>a-b),pick=(f:number)=>+s[Math.floor((s.length-1)*f)].toFixed(3)
  return {n:s.length,mean:+(s.reduce((a,b)=>a+b,0)/s.length).toFixed(3),p10:pick(.1),p50:pick(.5),p95:pick(.95),p99:pick(.99),worst:pick(1)}
}
export function board(mode='cinematic'){
  const l=w.lab
  l.sound.muted=true
  l.sound.prime=()=>{}
  const {view,renderer}=l,g:Game=l.game
  const id=new URLSearchParams(location.search).get('take')!
  if(!id)throw Error('Specify flight')
  l.hud.hidden=true
  view.setQuality(mode)
  const pilot=operate(g,id,l.controls)
  const shutter=id==='campaign'?null:new Shutter(g,pilot)
  const gl=renderer.getContext() as WebGL2RenderingContext,ext=gl.getExtension('WEBGL_debug_renderer_info')
  const reader=new Uint8Array(view.width*view.height*4)
  let frame=-1
  let pair:ReturnType<typeof exposure>|null=null
  const device={webgl:gl.getParameter(gl.VERSION),card:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),
    browser:navigator.userAgent,w:view.width,h:view.height,mode,fp:!!gl.getExtension('EXT_color_buffer_float'),
    msaa:view.optics.frame.samples,vendor:ext?gl.getParameter(ext.UNMASKED_VENDOR_WEBGL):'',id}
  // The flight plan issues 60 controls per second, with each mouse
  // sweep spread over two 120 Hz mouse reports. The game normally runs
  // two 1/120 s simulation steps between these samples. For the shutter,
  // draw after each of those same steps and integrate in linear light.
  function seek(n:number,draw=false,double=false){
    if(frame>n||draw&&frame===n)throw Error('Out of sequence '+n)
    while(frame<n){
      if(shutter)shutter.operate()
      else pilot.tick(g,1/60)
      frame++
      // A seek into the receiver must cross the original exposure with a
      // live camera. Otherwise the two mirrors have no flight to remember.
      const screen=draw&&frame===n||id==='mirrors'&&frame>=8363&&frame<=8546
      const early=screen&&double
      if(early)pair??=exposure(renderer,view.width,view.height)
      l.tick(1/120,early)
      if(early)pair!.open()
      shutter?.roll()
      l.tick(1/120,screen)
      if(early)pair!.close()
      if(!screen)l.dispatch()
    }
  }
  function check(){
    const err=gl.getError()
    if(err||gl.isContextLost()||l.game!==g)throw Error('Frame '+frame+', GL '+err+' or lost flight')
  }
  function pixels(){
    gl.readPixels(0,0,view.width,view.height,gl.RGBA,gl.UNSIGNED_BYTE,reader)
    check()
  }
  function info(){
    const a=renderer.info
    return {frame,phase:g.mission?.phase??g.stage,draws:a.render.calls,triangles:a.render.triangles,geometries:a.memory.geometries,textures:a.memory.textures,
      programs:a.programs?.length,temporal:view.temporal.active,w:view.width,h:view.height,coarse:view.coarse}
  }
  function color(){
    let sum=0,n=0,hi=0,lo=255,squares=0
    for(let y=4;y<view.height;y+=15)for(let x=3;x<view.width;x+=17){
      let i=(y*view.width+x)*4
      const k=reader[i]*.2126+reader[i+1]*.7152+reader[i+2]*.0722
      sum+=k;n++;hi=Math.max(hi,k);lo=Math.min(lo,k);squares+=k*k
    }
    return {frame,hi:Math.round(hi),lo:Math.round(lo),luma:+(sum/n).toFixed(2),contrast:Math.sqrt(Math.max(0,squares/n-(sum/n)**2))}
  }
  async function png(name:string){
    check()
    const buf=await new Promise<Blob|null>(cb=>renderer.domElement.toBlob(cb,'image/png'))
    if(!buf)throw Error('Empty canvas on frame '+frame)
    await post('/picture/'+name+'.png',buf)
  }
  async function take({shot,cut:c,plan,prime=30,stride=1,begin=0,limit=0,extra=[],double=false}:{
    shot:number,cut:Cut,plan:string,prime:number,stride:number,begin?:number,limit:number,extra:number[],double?:boolean}){
    if(!c||c.id!==id||shot!==c.shot)throw Error('Unknown shot '+shot)
    const start=performance.now()
    const first=plan==='stills'?c.still:Math.max(c.start,begin)
    let end=plan==='stills'?first+1:c.end
    if(limit>0)end=Math.min(first+limit,end)
    if(first<frame)throw Error('Bad frame '+frame)
    for(let i=Math.max(frame+1,first-prime);i<first;i++)seek(i,true,double)
    const traces:any[]=[],times:number[]=[],values:any[]=[],looks:any[]=[]
    let wrote=0,pending:Promise<void>|undefined
    const pad=String(shot).padStart(2,'0')
    // Each frame is rendered at its actual simulation time. Back pressure
    // only changes the time required to make the film.
    for(let i=first;i<end;i+=stride){
      const t=performance.now()
      seek(i,true,double)
      pixels()
      times.push(performance.now()-t)
      if(i===first||i===end-1||i===c.still){traces.push({frame,...mark(g)});looks.push(info())}
      const meter=color()
      values.push(meter)
      if(meter.hi-meter.lo<12)throw Error('Flat image at '+id+' '+frame)
      if(plan==='film'||plan==='test'){
        if(pending)await pending
        pending=post('/raw/'+shot+'/'+i,reader)
        wrote++
        // A single UHD take sends more than 340 GiB through loopback.
        // Bound snapshots retained by the browser between GC cycles.
        if(wrote%48===0){
          await pending
          pending=undefined
          performance.clearResourceTimings()
          w.gc?.()
        }
      }
      if(plan==='sheet'||i===c.still||extra.includes(i)||i===first&&plan==='test'){
        await png(pad+'-'+i)
      }
    }
    if(pending)await pending
    return {c,first,end,double,wrote,traces,statistics:summary(times),values,looks,seconds:(performance.now()-start)/1000}
  }
  async function run({at,steps=120,adapt=false,warmup=30}:{
     at:number,steps:number,adapt:boolean,warmup:number}){
    const sample=new Uint8Array(4),sync=()=>{gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,sample);check()}
    const timer=gl.getExtension('EXT_disjoint_timer_query_webgl2')
    const pending:WebGLQuery[]=[],gpu:number[]=[],cpu:number[]=[],wall:number[]=[],points:any[]=[]
    const collect=()=>{
      if(!timer)return
      const disjoint=gl.getParameter(timer.GPU_DISJOINT_EXT)
      while(pending.length&&(disjoint||gl.getQueryParameter(pending[0],gl.QUERY_RESULT_AVAILABLE))){
        const q=pending.shift()!
        if(!disjoint)gpu.push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6)
        gl.deleteQuery(q)
      }
    }
    seek(at)
    const first=performance.now()
    l.render();sync()
    const cold=performance.now()-first
    const heap=()=>w.performance.memory?.usedJSHeapSize??null
    for(let i=1;i<=warmup;i++){await next();seek(at+i);l.render()}
    sync()
    const before=heap()
    const start=performance.now()
    let prev=start
    const s=frame
    for(let i=0;i<steps;i++){
      await next()
      const t=performance.now(),dt=t-prev
      if(i)wall.push(dt)
      prev=t
      collect()
      const a=performance.now()
      const q=timer?gl.createQuery():null
      if(q)gl.beginQuery(timer.TIME_ELAPSED_EXT,q)
      seek(s+i+1)
      if(adapt&&i)view.adapt(dt/1000,true)
      l.render()
      if(q){gl.endQuery(timer.TIME_ELAPSED_EXT);pending.push(q)}
      cpu.push(performance.now()-a)
      if(i%10===0||i===steps-1)points.push(info())
    }
    sync()
    const elapsed=performance.now()-start
    wall.push(performance.now()-prev)
    const after=heap()
    await next();collect()
    if(pending.length){await next();collect()}
    for(const q of pending)gl.deleteQuery(q)
    return {device,at,steps,adapt,warmup,cold,elapsed,fps:1000*steps/elapsed,
      ms:summary(wall),submit:summary(cpu),gpu:summary(gpu),before,after,points,
      countOver20:wall.filter(n=>n>20).length,countOver33:wall.filter(n=>n>33.5).length}
  }
  w.cameraFlight={device,run,take}
  return device
}
w.board=board
