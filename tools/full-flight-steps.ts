// Browser half of tools/full-flight.mjs. Only the pilot and the game's own
// fixed tick and dispatch functions touch gameplay. The flight log is allowed
// to write browser storage as usual, even on ticks with no picture.
import {ThroughFlight} from './whole-pilot'
import type {Game} from '../src/game'
import type {Controls} from '../src/input'
import type {View} from '../src/view'
import type {Morning} from '../src/voyage/morning/sim'

const lab=(window as any).lab as {
  readonly game:Game, controls:Controls, view:View, renderer:View['renderer'],
  tick(dt:number,draw:boolean):void, dispatch():void, render():void
}
const {renderer,view,controls}=lab
const {log}=controls
const gl=renderer.getContext()
const round=(v:number)=>+v.toFixed(4)
const fps=60
const dt=1/fps
const block=600
const screen=document.createElement('canvas')
screen.width=64;screen.height=36
const ctx=screen.getContext('2d',{willReadFrequently:true})!

function read(version:number){
  const key=Object.keys(localStorage).find(k=>k.startsWith('null-divinity.chapters.v'+version+'.'))
  if(!key)return null
  const raw=localStorage.getItem(key)!
  return {key,raw,...JSON.parse(raw)}
}
function state(){
  const g=lab.game,j=g.journey
  const m=g.mission?.id==='morning'?g.mission as Morning:null
  return {
    id:g.mission?.id??'home-'+g.stage,stage:g.stage,active:g.active,preview:j.preview,
    seconds:round(g.now),deaths:g.deaths,done:[...j.done],mortal:g.mortal,
    rescued:j.rescued,paperBird:j.paperBird,legacy:{...j.legacy},
    ending:m&&{choice:m.choice,complete:m.complete,beacon:m.beacon,rise:round(m.rise),
      rescued:m.rescued,paperBird:m.hasBird,aster:m.vessel,nursery:m.nursery,
      archiveEcho:m.echo,brood:m.brood,waved:m.replied},
    cursor:log.cursor,unlocked:log.unlocked.map(c=>c.id),resume:log.resume?.id,
    v1:read(1),v2:read(2)
  }
}
function resources(){
  const {memory,render,programs}=renderer.info
  return {calls:render.calls,triangles:render.triangles,points:render.points,
    programs:programs?.length,...memory,heapBytes:(performance as any).memory?.usedJSHeapSize??null,
    contextLost:gl.isContextLost(),glError:gl.getError()}
}
function capture(){
  const begin=performance.now()
  lab.render()
  const canvas=renderer.domElement
  // Synchronous readback makes this a test of the *finished* colour pass.
  ctx.drawImage(canvas,0,0,screen.width,screen.height)
  const pixels=ctx.getImageData(0,0,screen.width,screen.height).data
  let min=255,max=0,sum=0
  for(let i=0;i<pixels.length;i+=4){
    const value=(54*pixels[i]+183*pixels[i+1]+19*pixels[i+2])/256
    min=Math.min(min,value);max=Math.max(max,value);sum+=value
  }
  const image=canvas.toDataURL('image/jpeg',.88).split(',')[1]
  return {
    ...resources(),width:canvas.width,height:canvas.height,image,
    luma:{min:round(min),max:round(max),mean:round(sum*4/pixels.length)},
    drawAndReadbackMs:Math.round(performance.now()-begin)
  }
}
function prepare(mode:string,fast:boolean){
  // Use Soundscape's native no-Web-Audio path to avoid queuing eighteen
  // minutes of overlapping audio in seconds. Navigation restores the API.
  if(fast)Object.defineProperty(window,'AudioContext',{configurable:true,value:undefined})
  view.setQuality(mode)
  const ext=gl.getExtension('WEBGL_debug_renderer_info')
  return {route:log.route.map(c=>c.id),device:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):null,
    glVersion:gl.getParameter(gl.VERSION),width:view.width,height:view.height,
    quality:view.quality,coarse:view.coarse,...resources(),initial:state()}
}

function fly(plan:Record<string,number[]>,classic:boolean,stride:number){
  const g=lab.game,j=g.journey,pilot=new ThroughFlight()
  let frame=0,finish=Infinity,at='',entered=0,shot=0,leg='',since=0
  let minimumHP=g.hp,peakSpeed=0,largestReverseWindow=0,dead=0
  const events:Record<string,number>={}
  const drawn:Record<string,number>={}
  let renders=0
  return ()=>{
    const chapters=[],legs=[],incidents=[]
    let sample,ended=false
    for(let i=0;i<(stride?Math.min(block,30*stride):block);i++){
      if(!g.active||lab.game!==g||j.preview)throw Error('Lost the original active flight at '+frame)
      pilot.tick(g,dt,controls)
      lab.tick(dt,false)
      const m=g.mission,id=m?.id??(j.crossing?'fold':'home-'+g.stage)
      let respawns=0
      for(const cue of g.cues){
        events[cue.kind]=(events[cue.kind]??0)+1
        if(cue.kind==='respawn')respawns++
      }
      lab.dispatch()
      const step=id+(m?'-'+m.phase:'')
      const stamp={frame,t:round(frame*dt)}
      if(respawns||g.deaths!==dead){
        incidents.push({...stamp,step,deaths:g.deaths-dead,respawns,position:g.pos.toArray().map(round)})
        dead=g.deaths
      }
      if(leg!==step){
        leg=step;since=frame
        legs.push({...stamp,id:step,task:m?.task,position:g.pos.toArray().map(round)})
      }
      // The log guards against unlocking a home stage prematurely while
      // folding out to the preceding mission. Require the actual arrival too.
      if(at!==log.cursor&&id===log.cursor){
        at=id;entered=frame;shot=0
        const save=read(classic?1:2)
        chapters.push({...stamp,id,title:g.title,unlocked:log.unlocked.map(c=>c.id),
          saved:save?.entries.map((e:{at:string})=>e.at)??[],last:save?.last,bytes:save?.raw.length??0,
          rescued:j.rescued,paperBird:j.paperBird,legacy:{...j.legacy},deaths:g.deaths})
      }
      const speed=g.vel.length()
      if(!Number.isFinite(g.distance+speed+g.pos.length()+g.world+g.hp+g.pitch+g.yaw+g.now))
        throw Error('Non-finite flight state at '+step+' frame '+frame)
      minimumHP=Math.min(minimumHP,g.hp)
      peakSpeed=Math.max(peakSpeed,speed)
      largestReverseWindow=Math.max(largestReverseWindow,j.rewind)
      if(frame-since>147*fps||frame>1850*fps)
        throw Error('Stalled at '+step+' frame '+frame+' '+g.pos.toArray().map(round)+' '+g.distance+' '+m?.hint)
      if(m?.id==='morning'&&m.complete&&finish===Infinity)finish=frame+4*fps
      ended=classic?at==='home-8':frame>=finish
      const due=plan[at]?.[shot]
      const photograph=!classic&&(ended||due!=null&&id===at&&frame-entered>=Math.round(due*fps))
      if(photograph){
        sample={...stamp,id:at,leg:step,elapsed:round((frame-entered)*dt),task:m?.task,
          position:g.pos.toArray().map(round),hp:round(g.hp),speed:round(speed),
          loan:g.loan.owner,mode:g.mode,...capture()}
        shot++
      }else if(stride&&frame%stride===0)lab.render()
      if(photograph||stride&&frame%stride===0){
        renders++
        drawn[id]=(drawn[id]??0)+1
        if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error('WebGL at '+step+' frame '+frame)
      }
      frame++
      if(sample||ended||chapters.length)break
    }
    const final=ended?{...state(),frames:frame,renders,drawn,events,minimumHP:round(minimumHP),
      peakSpeed:round(peakSpeed),largestReverseWindow:round(largestReverseWindow),...resources()}:null
    return {chapters,legs,incidents,sample,final}
  }
}

let next:ReturnType<typeof fly>
;(window as any).flight={
  prepare,start(plan:Record<string,number[]>,classic:boolean,stride=0){next=fly(plan,classic,stride)},
  step:()=>next(),
  // Observe the actual game created by clicking Continue.
  resumed(){
    lab.tick(dt,false);lab.render()
    return {...state(),...resources()}
  },
  // Continue alone leaves a legacy save untouched. Let the player hold
  // Follow until the next entrance to trigger the first v2 write.
  unseal(){
    let frame=0
    while(!lab.game.mission&&frame<50*fps){
      lab.tick(dt,false);lab.dispatch();frame++
    }
    lab.render()
    return {...state(),...resources(),frames:frame}
  }
}
