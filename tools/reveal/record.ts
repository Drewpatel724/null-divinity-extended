/** Camera negative. No camera or mission transform is written. This module
 * only exists on the local recorder's copy of the instrumented game. */
import {edit,operator,mark} from './flight'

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
  l.controls.start(false)
  const {view,renderer,game:g}=l,m=g.mission
  if(!m)throw Error('Launch requires expansion preview')
  l.hud.hidden=true
  view.setQuality(mode)
  const pilot=operator(g)
  const gl=renderer.getContext() as WebGL2RenderingContext,ext=gl.getExtension('WEBGL_debug_renderer_info')
  const reader=new Uint8Array(view.width*view.height*4)
  let frame=0
  const device={webgl:gl.getParameter(gl.VERSION),card:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),
    browser:navigator.userAgent,w:view.width,h:view.height,mode,fp:!!gl.getExtension('EXT_color_buffer_float'),
    msaa:view.optics.frame.samples,vendor:ext?gl.getParameter(ext.UNMASKED_VENDOR_WEBGL):'',id:m.id}
  function seek(n:number){
    if(frame>n)throw Error('Out of sequence '+n)
    while(frame<n){
      if(g.mission!==m)throw Error('Left '+m.id+' early, frame '+frame)
      pilot.tick(g,1/60)
      l.tick(1/60,false)
      l.dispatch()
      frame++
    }
  }
  function check(){
    const err=gl.getError()
    if(err||gl.isContextLost()||g.mission!==m)throw Error('Frame '+frame+', GL '+err+' or wrong chapter')
  }
  function pixels(){
    gl.readPixels(0,0,view.width,view.height,gl.RGBA,gl.UNSIGNED_BYTE,reader)
    check()
  }
  function info(){
    const a=renderer.info
    return {frame,phase:m.phase,draws:a.render.calls,triangles:a.render.triangles,geometries:a.memory.geometries,textures:a.memory.textures,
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
  async function take({shot,plan,prime=12,stride=1,begin=0,limit=0,extra=[]}:{
    shot:number,plan:string,prime:number,stride:number,begin?:number,limit:number,extra:number[]}){
    const c=edit[shot-1]
    if(!c||c.id!==m.id)throw Error('Unknown shot '+shot)
    const start=performance.now()
    const first=plan==='stills'?c.still:Math.max(c.start,begin)
    let end=plan==='stills'?first+1:c.end
    if(limit>0)end=Math.min(first+limit,end)
    if(first<frame)throw Error('Bad frame '+frame)
    for(let i=Math.max(frame,first-prime);i<first;i++){seek(i);l.render()}
    const traces:any[]=[],times:number[]=[],values:any[]=[],looks:any[]=[]
    let wrote=0,pending:Promise<void>|undefined
    const pad=String(shot).padStart(2,'0')
    // Each frame is rendered at its actual simulation time. Back pressure
    // only changes the time required to make the film.
    for(let i=first;i<end;i+=stride){
      const t=performance.now()
      seek(i)
      l.render()
      check()
      pixels()
      times.push(performance.now()-t)
      if(i===first||i===end-1||i===c.still){traces.push({frame,...mark(g)});looks.push(info())}
      const meter=color()
      values.push(meter)
      if(meter.hi-meter.lo<12)throw Error('Flat image at '+m.id+' '+frame)
      if(plan==='film'||plan==='test'){
        if(pending)await pending
        pending=post('/raw/'+shot+'/'+i,reader)
        wrote++
      }
      if(plan==='sheet'||i===c.still||extra.includes(i)||i===first&&plan==='test'){
        await png(pad+'-'+i)
      }
    }
    if(pending)await pending
    return {c,first,end,wrote,traces,statistics:summary(times),values,looks,seconds:(performance.now()-start)/1000}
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
