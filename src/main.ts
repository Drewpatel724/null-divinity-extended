import * as THREE from 'three'
import './game.css'
import './preview.css'
import {textures} from './sky'
import {Game} from './game'
import {itinerary,edition} from './voyage/route'
import {Headset} from './headset'
import {View} from './view'
import {HUD} from './hud'
import {Controls} from './input'
import {Soundscape} from './audio'
import {PAUSED} from './flight'
import {traffic} from './traffic'
import {previewID,FlightLog} from './chapters'
import {prepareSwell} from './voyage/ocean/swell'

const metrics=__TRAFFIC__?traffic():undefined
let phase:'resources'|'renderer'|'start'='start'
let detach=()=>{}

async function launch(){
  const canvas=document.querySelector('canvas')!
  const boot=document.querySelector<HTMLElement>('#boot')!
  const stamp=(label:string)=>{if(__TEST__)performance.mark('null-'+label)}
  stamp('entry')
  const sound=new Soundscape(__TRAFFIC__),hud=new HUD()
  if(__TRAFFIC__&&location.origin==='https://null-divinity-extended.vercel.app'){
    const note=document.createElement('a')
    note.textContent='Privacy & analytics'
    note.href='./privacy.html'
    note.rel='noopener noreferrer'
    note.target='_blank'
    note.className='privacy'
    document.querySelector('#guideBody footer')!.after(note)
  }
  // Keep controls unreachable until their handlers are bound.
  hud.root.inert=true
  let intent=''
  const earlyHeld=new Set<string>()
  const earlyKey=(e:KeyboardEvent)=>{
    if(e.repeat||e.altKey||e.ctrlKey||e.metaKey)return
    if(['Space','Enter','KeyW','KeyG','ShiftLeft','ShiftRight','KeyY','KeyU','KeyO','KeyH'].includes(e.code)){
      if(!e.code.startsWith('Shift')){
        sound.prime()
        intent=e.code
        e.preventDefault()
      }
      earlyHeld.add(e.code)
    }
  }
  const earlyUp=(e:KeyboardEvent)=>earlyHeld.delete(e.code)
  const cancelEarly=()=>{intent='';earlyHeld.clear()}
  const unlock=()=>sound.prime()
  // A tap on the loading art is not a choice of flight.
  boot.addEventListener('pointerdown',unlock)
  window.addEventListener('keydown',earlyKey)
  window.addEventListener('keyup',earlyUp)
  window.addEventListener('blur',cancelEarly)
  detach=()=>{
    boot.removeEventListener('pointerdown',unlock)
    window.removeEventListener('keydown',earlyKey)
    window.removeEventListener('keyup',earlyUp)
    window.removeEventListener('blur',cancelEarly)
  }
  const bar=boot.querySelector<HTMLElement>('.waitline')!
  const label=boot.querySelector<HTMLElement>('.identity')!
  function progress(n:number){
    const stage=n<9?'Loading worlds':n===9?'Preparing flight':'First light'
    bar.setAttribute('aria-valuenow',String(n))
    bar.setAttribute('aria-valuetext',stage+', '+n+' of 11')
    bar.style.setProperty('--progress',String(n/11))
    label.dataset.stage=stage+'  ·  '+n+' / 11'
  }
  const fullRoute=!new URLSearchParams(location.search).has('core')
  const classic=new URLSearchParams(location.search).has('original')
  const createGame=()=>new Game(fullRoute?(classic?itinerary:edition):{})
  let game=createGame()
  stamp('suit')
  // Let the opening image paint before texture synthesis and program compilation
  // can occupy the graphics queue. Still initialize in a hidden tab.
  phase='resources'
  // The 128-layer caustic field is only used in Chapter 17. A direct
  // start or an Ocean bookmark gets it immediately. A full playthrough
  // starts the transfer in the preceding harbour. Keep the offline and
  // capture routes completely preloaded.
  const oceanFirst=!__TRAFFIC__||previewID(location.search)==='ocean'||
    new FlightLog(game.journey.itinerary).resume?.id==='ocean'
  const sky=textures(progress,oceanFirst)
  const painted=document.hidden?undefined:new Promise<void>(resolve=>{
    const ready=()=>resolve()
    requestAnimationFrame(()=>requestAnimationFrame(ready))
    setTimeout(ready,125)
  })
  const [shared]=await Promise.all([sky,painted])
  if(!oceanFirst)progress(9)
  phase='renderer'
  stamp('sky')
  const view=new View(canvas,shared)
  stamp('world')
  progress(10)
  game.field=view.cosmos.field
  const controls=new Controls(canvas,game,hud,sound,(saved?:Game)=>{
    sound.stop()
    view.fx.clear(true)
    view.cachedFracture=-1
    view.temporal.invalidate()
    game=saved??createGame()
    game.field=view.cosmos.field
    controls.game=game
    controls.clear()
    last=0
  })
  const {renderer,camera,scene}=view
  let scheduled=oceanFirst
  function prepareOcean(){
    if(scheduled)return
    scheduled=true
    void prepareSwell()
  }
  if(!scheduled){
    const row=document.querySelector('[data-flight="ocean"]')
    row?.addEventListener('pointerenter',prepareOcean,{once:true})
    row?.addEventListener('focus',prepareOcean,{once:true})
    document.querySelector('#previewList')?.addEventListener('change',e=>{
      if((e.target as HTMLSelectElement).value==='ocean')prepareOcean()
    })
  }
  const fixed=__TEST__&&(location.search.includes('fixed')||!!(window as any).__FIXED__)
  let last=0,dirty=true,stopped=false
  const headset=new Headset(controls,view,dispatch,()=>{last=0;dirty=true})
  const quality=document.querySelector<HTMLSelectElement>('#detail')!
  if(quality.value!=='auto')view.setQuality(quality.value)
  if(intent&&!fixed)view.adapt(0,true)
  quality.onchange=()=>{view.setQuality(quality.value);dirty=true;if(fixed&&!stopped)draw()}
  function dispatch(){
    if(!scheduled&&(game.mission?.id==='second'||game.mission?.id==='ocean'))prepareOcean()
    controls.log.visit(game)
    metrics?.observe(game,performance.now())
    for(const cue of game.cues){
      if(cue.kind==='awaken')continue
      const pan=cue.pan??0
      controls.pad.cue(cue.kind)
      headset.cue(cue.kind)
      sound.signal(cue,pan)
      view.fx.cue(cue,game)
    }
    game.cues.length=0
    sound.penumbra(game)
  }
  function draw(){
    dispatch()
    view.frame(game)
    hud.update(game,view.camera)
    dirty=false
  }
  function frame(ms:number){
    if(stopped||document.hidden||headset.presenting)return
    const real=last?(ms-last)/1000:0
    last=ms
    controls.poll(real)
    if(game.status!==PAUSED){
      const dt=Math.min(game.active?.48:.31,Math.max(0,real))
      game.advance(dt)
      view.adapt(dt,game.active)
      draw()
    }else{
      if(dirty)draw()
      if(metrics)metrics.observe(game,performance.now())
    }
  }
  window.addEventListener('resize',()=>{if(headset.presenting)return;view.resize();dirty=true;if(fixed&&!stopped)draw()})
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault()
    stopped=true
    headset.leave()
    controls.guide(true)
    view.loseContext()
    controls.recovering(true)
  })
  canvas.addEventListener('webglcontextrestored',()=>{
    stopped=false;dirty=true;last=0
    view.resize()
    controls.recovering(false)
  })
  window.addEventListener('visibilitychange',()=>{last=0;metrics?.suspend()})
  draw()
  stamp('first')
  progress(11)
  detach()
  boot.remove()
  hud.root.inert=false
  metrics?.once('ready')
  if(intent&&!document.hidden){
    hud.setKeyboard(true)
    if(['KeyY','KeyU','KeyO','KeyH'].includes(intent)){
      controls.keyDown(new KeyboardEvent('keydown',{code:intent}))
    }else{
      controls.start(false)
      for(const key of earlyHeld)controls.down(key)
    }
    hud.update(game,view.camera)
  }
  if(__TEST__){
    ;(window as any).lab={
      get game(){return game},view,controls,sound,hud,shared,renderer,camera,scene,headset,
      render:draw,dispatch,
      tick(dt:number,show=true){game.advance(dt);if(show)draw()},
      pick(x:number,y:number){const r=new THREE.Raycaster();r.setFromCamera(new THREE.Vector2(x*2-1,1-y*2),camera);console.log(JSON.stringify(r.intersectObjects(scene.children,true).filter(a=>a.object.name).slice(0,5).map(h=>[h.point,h.object.name,h.instanceId])))}
    }
  }
  if(!fixed)renderer.setAnimationLoop(frame)
}
launch().catch(e=>{
  detach()
  metrics?.once('failed')
  console.error(e)
  const el=document.querySelector<HTMLElement>('#boot')
  if(!el)return
  el.classList.add('failure')
  el.setAttribute('role','alert')
  el.removeAttribute('aria-label')
  const title=document.createElement('strong'),reason=document.createElement('p'),again=document.createElement('button')
  title.textContent='NULL//DIVINITY — EXTENDED'
  reason.textContent=phase==='resources'?'The world files didn’t finish loading. Check your connection and reload.':
    'This flight requires WebGL 2. Enable hardware acceleration, then reload or try another browser.'
  again.textContent='Reload'
  again.onclick=()=>location.reload()
  el.replaceChildren(title,reason,again)
})
