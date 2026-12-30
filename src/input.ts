import {Game} from './game'
import {Soundscape} from './audio'
import {byId,HUD,touchDevice} from './hud'
import {actions,IDLE,PAUSED} from './flight'
import {clamp} from './math'
import {FlightLog,scoreEntry,preview} from './chapters'
import {showcaseRows,titleFlights} from './title'
import {GamepadPilot} from './gamepad'
import {Preferences,type Settings} from './settings'

const menuItems=(selector:string)=>Array.from(document.querySelectorAll<HTMLElement>(selector))
  .filter(item=>item.tabIndex>=0&&!item.matches(':disabled')&&item.getClientRects().length)
function moveFocus(items:HTMLElement[],direction:number){
  if(!items.length)return
  const index=items.indexOf(document.activeElement as HTMLElement)
  const i=index<0?(direction>0?0:items.length-1):(index+direction+items.length)%items.length
  items[i].focus()
  items[i].scrollIntoView({block:'nearest'})
}
function adjust(el:Element|null,direction:number){
  if(el instanceof HTMLInputElement&&el.type==='checkbox'){
    if(el.checked!==(direction>0))el.click()
    return true
  }
  if(el instanceof HTMLSelectElement&&el.length){
    el.selectedIndex=(el.selectedIndex+direction+el.length)%el.length
  }else if(el instanceof HTMLInputElement&&el.type==='range'){
    if(direction>0)el.stepUp()
    else el.stepDown()
    el.dispatchEvent(new Event('input'))
  }else return false
  el.dispatchEvent(new Event('change'))
  return true
}

export class Controls{
  held=new Set<string>()
  pad=new GamepadPilot()
  immersive=false
  readonly log:FlightLog
  readonly settings=new Preferences()
  stick={x:0,y:0}
  touchLook=-1
  twist=0
  lockRequested=false
  lockSuppressed=false
  unlockedFallback=false
  drag=false
  constructor(public canvas:HTMLCanvasElement,public game:Game,public hud:HUD,public sound:Soundscape,public reset:(saved?:Game)=>void){
    game.aimAssist=touchDevice()
    this.log=new FlightLog(game.journey.itinerary)
    byId('campaignLength').textContent='All '+this.log.route.length+' chapters'
    const {flights,linked}=titleFlights(game.journey.itinerary,location.search)
    if(flights.length){
      const list=byId('previewList') as HTMLSelectElement
      this.sampler=linked
      for(const flight of flights)list.add(new Option(flight.number?flight.number+'  '+flight.title:'✧  Penumbra · Special flight',flight.id))
      list.value=linked||flights[0].id
      byId('preview').hidden=byId('previewBar').hidden=false
      byId('shortcuts').hidden=byId('saveNotice').hidden=false
      const hasPenumbra=!!game.journey.itinerary.penumbra
      const title=()=>{
        // Pausing a flight preselects its own chapter in the guide. It
        // must not silently replace the title's quick launch on return.
        if(this.game.status!==IDLE)return
        const flight=flights[list.selectedIndex]
        if(!flight)return
        this.titleFlight=flight.id
        byId('previewTitle').textContent=flight.title
        byId('previewNumber').textContent=flight.number?flight.number+' · ':'Special flight · '
        byId('previewAction').textContent=flight.number?'Play extended':'Play showcase'
        byId('penumbra').hidden=flight.id==='penumbra'||!hasPenumbra
        byId('from16').hidden=flight.id!=='penumbra'
        if(this.sampler)this.sampler=list.value
      }
      title()
      list.onchange=title
      byId('previewGo').onclick=()=>this.replay(list.value,true)
      byId('preview').onclick=()=>this.replay(this.titleFlight,true)
      byId('browse').onclick=()=>this.guide(true,true)
      byId('penumbra').onclick=()=>this.replay('penumbra',true)
      byId('from16').onclick=()=>this.replay('second',true)
      byId('flightList').innerHTML=showcaseRows(flights)
      for(const row of byId('flightList').querySelectorAll<HTMLButtonElement>('button'))
        row.onclick=()=>this.replay(row.dataset.flight,true)
    }
    this.hud.titleKeys(!!linked)
    this.bookmarks()
    byId('continue').onclick=()=>this.replay(this.log.resume?.id)
    byId('loadChapter').onclick=()=>this.replay((byId('chapter') as HTMLSelectElement).value)
    // An explicit campaign choice always wins over a shared showcase link.
    // Unfocused Enter, Start and tapping the world still follow the link.
    byId('enter').onclick=()=>{this.sampler=undefined;this.start(!this.pad.active&&!touchDevice())}
    byId('sound').onclick=()=>this.toggleMusic()
    byId('fullscreen').onclick=()=>this.screen()
    byId('help').onclick=()=>this.guide(true)
    byId('resume').onclick=()=>this.guide(false)
    byId('close').onclick=()=>this.guide(false)
    byId('mute').onchange=()=>this.toggleMusic()
    const rumble=byId('rumble') as HTMLInputElement
    const preferences=this.settings.values
    this.sound.muted=preferences.muted??false
    this.hud.setSound(this.sound.muted)
    this.pad.rumble=rumble.checked=preferences.rumble??true
    rumble.onchange=()=>{this.pad.rumble=rumble.checked;this.settings.set({rumble:rumble.checked})}
    const detail=byId('detail') as HTMLSelectElement
    detail.value=preferences.detail??'auto'
    detail.addEventListener('change',()=>this.settings.set({detail:detail.value as Settings['detail']}))
    // Some browsers require a key or pointer gesture before starting audio,
    // even when a controller has successfully started the game.
    const wake=(e:Event)=>{
      if(e instanceof KeyboardEvent){
        if(e.code!=='Escape'&&(!this.game.active||this.hud.isTouch||e.code==='KeyZ'||e.code==='KeyX'||e.code.startsWith('Arrow')))this.hud.setKeyboard(true)
      }else{
        const touch=e instanceof PointerEvent&&e.pointerType==='touch'
        // Do not move a touch guide's settings out from under a mouse click.
        this.hud.setKeyboard(false,touch||this.hud.help&&this.hud.isTouch)
        // Touch has no hardware HUD shortcut. Tapping the world must
        // recover the flight controls, even if the pad is still paired.
        if(touch&&this.game.active)this.hud.hidden=false
      }
      this.pad.otherInput()
      if(this.game.active&&this.sound.context?.state==='suspended')this.sound.resume()
    }
    window.addEventListener('keydown',wake,true)
    window.addEventListener('pointerdown',wake,true)
    byId('again').onclick=()=>this.replay()
    byId('restart').onclick=()=>this.game.journey.preview?this.exitPreview():this.replay()
    const sensitivity=byId('sensitivity') as HTMLInputElement,calm=byId('calm') as HTMLInputElement
    if(preferences.sensitivity)sensitivity.value=String(preferences.sensitivity)
    if(preferences.calm!==undefined)calm.checked=preferences.calm
    const readSettings=()=>{this.game.sensitivity=+sensitivity.value;this.game.motion=calm.checked?0:1}
    readSettings()
    calm.oninput=()=>{readSettings();this.settings.set({calm:calm.checked})}
    sensitivity.oninput=readSettings
    sensitivity.onchange=()=>{readSettings();this.settings.set({sensitivity:+sensitivity.value})}
    matchMedia('(prefers-reduced-motion:reduce)').addEventListener?.('change',e=>{
      if(preferences.calm===undefined){calm.checked=e.matches;readSettings()}
    })
    if(!document.fullscreenEnabled)byId('fullscreen').hidden=true
    document.addEventListener('fullscreenchange',()=>importIcon(document.fullscreenElement!==null))
    document.addEventListener('pointerlockchange',()=>{
      const locked=document.pointerLockElement===canvas
      hud.root.classList.toggle('locked',locked)
      this.lockRequested=false
      if(locked){
        this.unlockedFallback=false
        if(hud.help){document.exitPointerLock();return}
      }else if(this.game.active&&!this.lockSuppressed&&!this.unlockedFallback){
        this.guide(true)
      }
      this.lockSuppressed=false
    })
    document.addEventListener('pointerlockerror',()=>{
      this.unlockedFallback=true;this.lockRequested=false
    })
    window.addEventListener('keydown',e=>this.keyDown(e))
    window.addEventListener('keyup',e=>{this.release(e.code)})
    window.addEventListener('blur',()=>{if(this.immersive)return;this.clear();if(this.game.active)this.guide(true)})
    document.addEventListener('visibilitychange',()=>{
      if(!this.immersive&&document.hidden){this.clear();if(this.game.active)this.guide(true)}
    })
    canvas.addEventListener('pointerdown',e=>{
      e.preventDefault()
      if(hud.help)return
      const touch=e.pointerType==='touch'
      if(!this.game.active){
        // Capture the drag before requesting pointer lock. A browser may
        // grant the lock synchronously and reject a subsequent capture.
        if(!document.pointerLockElement)canvas.setPointerCapture(e.pointerId)
        this.start(!touch)
        if(touch)this.touchLook=e.pointerId
        else this.drag=true
        return
      }
      if(touch){this.touchLook=e.pointerId;canvas.setPointerCapture(e.pointerId);return}
      if(!document.pointerLockElement){
        this.drag=true
        canvas.setPointerCapture(e.pointerId)
        if(!this.unlockedFallback)this.capture()
      }
      this.down('Mouse'+e.button)
    })
    // Pointer Events only deliver pointerdown for the first mouse button
    // and pointerup for the last. Intermediate edges are pointermove events.
    // Treat each button as an independent control, even while captured.
    const buttons=[1,4,2]
    const edge=(e:MouseEvent)=>{
      if(e.button<0||e.button>2||!this.game.active||hud.help)return
      const key='Mouse'+e.button
      if(e.buttons&buttons[e.button]){
        if(!this.held.has(key))this.down(key)
      }else if(this.held.has(key))this.release(key)
    }
    canvas.addEventListener('pointermove',e=>{
      if(e.pointerType==='mouse'&&e.button!==-1)edge(e)
    })
    canvas.addEventListener('mousedown',e=>{
      if((e.buttons&(e.buttons-1))!==0)edge(e)
    })
    window.addEventListener('mouseup',edge)
    window.addEventListener('pointerup',e=>{
      if(e.pointerType==='touch'){if(e.pointerId===this.touchLook)this.touchLook=-1;return}
      this.drag=false
      for(let i=0;i<buttons.length;i++)if(!(e.buttons&buttons[i]))this.release('Mouse'+i)
    })
    canvas.addEventListener('pointercancel',()=>this.clear())
    window.addEventListener('mousemove',e=>{
      if(document.pointerLockElement&&!this.hud.help)
        this.game.look(e.movementX,e.movementY)
    })
    let tx=0,ty=0
    canvas.addEventListener('pointerdown',e=>{tx=e.clientX;ty=e.clientY})
    canvas.addEventListener('pointermove',e=>{
      if(!document.pointerLockElement&&this.drag&&e.buttons&&e.pointerType!=='touch'){
        this.game.look(e.clientX-tx,e.clientY-ty)
        tx=e.clientX;ty=e.clientY
      }
      if(e.pointerId===this.touchLook&&e.pointerType==='touch'){
        const scale=clamp(1700/innerWidth,1.8,4.2)
        this.game.look((e.clientX-tx)*scale,(e.clientY-ty)*scale)
        tx=e.clientX;ty=e.clientY
      }
    })
    canvas.addEventListener('contextmenu',e=>e.preventDefault())
    const dial=byId('timeline')
    dial.onpointerdown=e=>{
      if(!this.game.active||this.immersive||this.hud.help)return
      e.preventDefault()
      dial.setPointerCapture(e.pointerId)
      this.down('KeyI')
    }
    dial.onlostpointercapture=()=>this.release('KeyI')
    // A second finger releases the brakes and rolls without moving the
    // aiming finger. Touch the flight stick with a second finger to coast,
    // slide it along the horizontal axis to rotate, and lift to brake.
    const glide=byId('glide')
    let pilot=-1,coast=-1,neutral=0
    const steer=(e:PointerEvent)=>{
      let r=glide.getBoundingClientRect()
      let x=(e.clientX-r.left-r.width/2)/(r.width*.37),y=(e.clientY-r.top-r.height/2)/(r.height*.37),d=Math.max(1,Math.hypot(x,y))
      this.stick={x:x/d,y:-y/d}
      const handle=glide.firstElementChild as HTMLElement
      handle.style.transform='translate('+this.stick.x*32+'px,'+(-this.stick.y*32)+'px)'
      this.refresh()
    }
    glide.onpointerdown=e=>{
      if(!this.game.active||this.immersive||hud.help)return
      if(pilot<0||!glide.hasPointerCapture(pilot)){
        pilot=e.pointerId;glide.setPointerCapture(pilot);steer(e)
      }else if(coast<0){
        coast=e.pointerId;neutral=e.clientX;glide.setPointerCapture(coast);this.down('Coast')
      }
    }
    glide.onpointermove=e=>{
      if(!glide.hasPointerCapture(e.pointerId))return
      if(e.pointerId===pilot)steer(e)
      if(e.pointerId===coast){
        const delta=neutral-e.clientX
        this.twist=Math.sign(delta)*clamp((Math.abs(delta)-9)/32)
        this.refresh()
      }
    }
    glide.onlostpointercapture=e=>{
      if(e.pointerId===pilot){pilot=-1;this.resetStick();this.refresh()}
      if(e.pointerId===coast){coast=-1;this.twist=0;this.release('Coast')}
    }
    document.querySelectorAll<HTMLButtonElement>('[data-touch]').forEach(b=>{
      const key=b.dataset.touch!
      b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);this.down(key)}
      b.onlostpointercapture=()=>this.release(key)
    })
  }
  bookmarks(){
    const chapters=this.log.unlocked
    const archive=byId('bookmarks')
    archive.hidden=chapters.length<2
    const resume=this.log.resume,button=byId('continue')
    button.hidden=!resume
    if(resume)button.textContent='Continue  ·  '+resume.title
    const select=byId('chapter') as HTMLSelectElement
    select.replaceChildren(...chapters.map((chapter,i)=>{
      const option=document.createElement('option')
      option.textContent=String(i+1).padStart(2,'0')+'   '+chapter.title
      option.value=chapter.id
      return option
    }))
    select.value=this.log.cursor
  }
  private sampler?:string
  private titleFlight?:string
  // A sampler can be launched from a paused flight, even before the
  // first bookmark. Keep that exact simulation while sampling chapters.
  private suspended?:Game
  private replace(saved?:Game){
    const prev=this.game
    this.reset(saved)
    this.hud.hidden=false
    this.game.aimAssist=prev.aimAssist
    this.game.motion=prev.motion;this.game.sensitivity=prev.sensitivity
    this.sampler=undefined
    this.hud.titleKeys(false)
  }
  private exitPreview(){
    if(this.lost)return
    const saved=this.suspended
    this.suspended=undefined
    this.replace(saved)
    this.sound.entry=scoreEntry(this.game)
    if(saved){
      saved.acoustics.invalidate()
      this.sound.entry.opening=false
      this.start(!this.immersive&&!this.pad.active&&!touchDevice())
      if(saved.mode)this.sound.timeMode(saved.mode)
    }else{
      if(this.titleFlight)(byId('previewList') as HTMLSelectElement).value=this.titleFlight
      this.bookmarks()
      this.canvas.inert=false
      this.hud.displayGuide(false,this.game)
      this.canvas.focus({preventScroll:true})
    }
  }
  private replay(id?:string,demo=false){
    if(this.lost)return
    const prev=this.game
    if(!demo&&id&&!this.log.unlocked.some(c=>c.id===id))return
    if(!demo)this.suspended=undefined
    else if(prev.status===PAUSED&&!prev.journey.preview)this.suspended=prev
    this.replace()
    if(demo&&id)preview(this.game,id)
    else if(id)this.log.restore(this.game,id)
    this.sound.entry=scoreEntry(this.game)
    this.start(!this.immersive&&!this.pad.active&&!touchDevice())
  }
  resetStick(){
    this.stick={x:0,y:0}
    ;(byId('glide').firstElementChild as HTMLElement).style.transform=''
  }
  clear(){
    this.pad.clear()
    this.held.clear();this.drag=false;this.touchLook=-1
    this.twist=0;this.resetStick();Object.assign(this.game.input,actions())
  }
  toggleMusic(){
    this.sound.toggle()
    this.settings.set({muted:this.sound.muted})
    this.hud.setSound(this.sound.muted)
    if(this.game.active&&!this.sound.muted)void this.sound.begin()
  }
  async screen(){
    try{
      if(document.fullscreenElement)await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    }catch{
      // Some browsers accept a click after rejecting a gamepad gesture.
      byId('fullscreen').hidden=!document.fullscreenEnabled
    }
  }
  capture(){
    if(this.immersive||!this.canvas.requestPointerLock||document.pointerLockElement||this.lockRequested)return
    this.lockRequested=true
    try{
      const p=this.canvas.requestPointerLock()
      if(p)p.catch(()=>{this.unlockedFallback=true;this.lockRequested=false})
    }catch{this.unlockedFallback=true;this.lockRequested=false}
  }
  private lost=false
  private returnFocus?:HTMLElement
  recovering(lost:boolean){
    this.lost=lost
    this.hud.root.classList.toggle('recovering',lost)
    for(const id of ['resume','restart','close','previewGo','previewList','chapter','loadChapter','guideXR'])
      byId(id).toggleAttribute('disabled',lost)
    if(!lost){
      this.hud.displayGuide(this.hud.help,this.game)
      if(this.game.status===IDLE)this.guide(false)
    }else{
      if(this.hud.browsing)this.hud.displayGuide(true,this.game)
      byId('resume').textContent='Restoring graphics…'
    }
  }
  guide(open:boolean,browsing=false){
    if(open===this.hud.help||this.lost)return
    this.clear()
    if(open){
      this.bookmarks()
      const list=byId('previewList') as HTMLSelectElement
      if(this.game.stage===9&&this.game.mission&&list.length){
        list.value=this.game.mission.id
        list.dispatchEvent(new Event('change'))
      }
      byId('restart').textContent=this.game.journey.preview?
        this.suspended?'Return to flight':'End preview':'Restart cycle'
      this.returnFocus=document.activeElement instanceof HTMLElement?document.activeElement:this.canvas
    }
    this.canvas.inert=open
    this.hud.displayGuide(open,this.game,browsing)
    if(open){
      this.hud.hidden=false
      if(this.game.active)this.game.pause()
      if(document.pointerLockElement){this.lockSuppressed=true;document.exitPointerLock()}
      this.sound.suspend()
    }else if(this.game.status===PAUSED){
      this.start(!this.pad.active&&!touchDevice())
    }else{
      this.returnFocus?.focus({preventScroll:true})
    }
  }
  start(lock:boolean){
    if(this.lost)return
    const g=this.game
    this.canvas.inert=false
    this.hud.displayGuide(false,g)
    this.canvas.focus({preventScroll:true})
    if(lock&&!this.immersive)this.capture()
    if(g.status===IDLE&&this.sampler){
      preview(g,this.sampler);this.sampler=undefined
      this.sound.entry=scoreEntry(g)
    }
    if(!this.sound.context)void this.sound.begin()
    else this.sound.resume()
    if(g.status===IDLE)g.start()
    else g.resume()
  }
  keyDown(e:KeyboardEvent){
    const key=e.code
    // Native keyboard activation must win over suit input. In particular
    // the click from Space is dispatched on keyup, after this returns.
    if(e.defaultPrevented)return
    if((key==='Enter'||key==='Space'||key==='NumpadEnter')&&e.target instanceof HTMLElement
      &&e.target.closest('button,input,select,a[href]'))return
    if(this.hud.help&&key==='Tab'){
      const items=menuItems('#guide :is(button,input,select,a[href])')
      const edge=items[e.shiftKey?0:items.length-1]
      if(edge&&(document.activeElement===edge||!byId('guide').contains(document.activeElement))){
        e.preventDefault()
        items[e.shiftKey?items.length-1:0].focus()
      }
      return
    }
    if(e.target instanceof HTMLSelectElement&&key!=='Escape')return
    if(e.metaKey||e.altKey||e.ctrlKey&&key!=='ControlLeft'&&key!=='ControlRight'&&!this.game.active)return
    if(key==='Escape'||key==='KeyH'||key==='KeyP'){
      if(!e.repeat&&!(document.pointerLockElement&&key==='Escape'))this.guide(!this.hud.help)
      return
    }
    if(key==='KeyM'){if(!e.repeat)this.toggleMusic();return}
    if(this.game.status===IDLE&&(!this.hud.help||this.hud.browsing)){
      if(key.startsWith('Arrow')){
        e.preventDefault()
        moveFocus(menuItems(this.hud.browsing?'#flightList button':'#entry button,#continue,#help'),key==='ArrowUp'||key==='ArrowLeft'?-1:1)
        return
      }
      if(!e.repeat&&key==='KeyU'&&this.game.journey.itinerary.penumbra){
        this.replay('penumbra',true);return
      }
    }
    if(this.hud.help)return
    if(!this.game.active&&/^(Shift|Control)(Left|Right)$/.test(key)){
      if(!e.repeat)this.held.add(key)
      return
    }
    if(key==='KeyL'){if(!e.repeat)this.screen();return}
    if(!e.repeat&&this.game.status===IDLE&&key==='KeyO'&&!byId('shortcuts').hidden){
      byId('browse').click();return
    }
    if(!e.repeat&&!this.game.active&&key==='KeyY'&&this.game.journey.itinerary.second){byId('preview').click();return}
    if(key==='KeyV'){if(!e.repeat&&this.game.active)this.hud.hidden=!this.hud.hidden;return}
    if(!/^(Key[WASDCGFRETQZXIBNJ]|Arrow(Left|Up|Right|Down)|Shift(Left|Right)|Control(Left|Right)|Space|Enter|Digit[123])$/.test(key))return
    e.preventDefault()
    if(e.repeat)return
    if(key==='Enter'&&this.game.canReplay){byId('again').click();return}
    if(!this.game.active)this.start(false)
    this.down(key)
  }
  down(code:string){
    if(this.held.has(code))return
    this.held.add(code)
    this.refresh()
    this.game.press(code)
  }
  release(code:string){
    this.held.delete(code)
    this.refresh()
  }
  refresh(){
    const h=(k:string)=>this.held.has(k),a=this.game.input
    a.strafe=clamp(+h('KeyD')-+h('KeyA')+this.stick.x,-1,1)
    a.forward=clamp(+h('KeyW')-+h('KeyS')+this.stick.y,-1,1)
    a.lift=+h('Space')-+(h('KeyC')||h('ControlLeft')||h('ControlRight'))
    a.turn=+h('ArrowRight')-+h('ArrowLeft')
    a.pitch=+h('ArrowUp')-+h('ArrowDown')
    a.boost=h('ShiftLeft')||h('ShiftRight')
    a.focus=h('KeyG')||h('Mouse1')
    a.rewind=h('KeyR')
    a.fast=h('KeyT')
    a.inspect=h('KeyI')
    a.coast=h('KeyB')||h('Coast')
    a.roll=+h('KeyN')-+h('KeyJ')+this.twist
    a.fire=h('Mouse0')||h('KeyZ')
    a.grab=h('Mouse2')||h('KeyX')
    a.absorb=h('KeyE')
    this.pad?.merge(a)
    a.roll=clamp(a.roll,-1,1)
  }
  // Menu navigation uses the edges from the same standard controller
  // mapping as flight. Never carry a menu press into the next simulation.
  private menuPad(keys:string[]){
    const has=(key:string)=>keys.includes(key)
    const focused=document.activeElement
    const vertical=Number(has('KeyV'))-Number(has('KeyF')) // D-pad down / up
    const horizontal=Number(has('KeyT'))-Number(has('KeyR')) // right / left
    const {help,browsing}=this.hud
    if(browsing){
      if(has('KeyC')||has('Start'))this.guide(false)
      else if(has('Space')||has('KeyQ')){
        if(focused instanceof HTMLButtonElement)focused.click()
      }else if(vertical||horizontal)moveFocus(menuItems('#flightList button'),vertical||horizontal)
      return
    }
    if(has('Start')){if(help)this.guide(false);else this.start(false);return}
    if(has('KeyC')){
      if(help&&this.game.journey.preview)this.exitPreview()
      else this.guide(!help)
      return
    }
    if(has('KeyM')){this.toggleMusic();return}
    if(has('KeyL')){void this.screen();return}
    if(has('KeyQ')&&!byId('previewBar').hidden){
      byId(help?'previewGo':'preview').click();return
    }
    if(!help){
      if(has('KeyE')&&!byId('shortcuts').hidden){byId('browse').click();return}
      if(has('KeyG')&&this.game.journey.itinerary.penumbra){this.replay('penumbra',true);return}
      if(has('ShiftLeft')&&this.log.resume){byId('continue').click();return}
    }
    if(vertical){
      moveFocus(menuItems(help?'#guideBody :is(button,input,select)':'#entry button,#continue,#help'),vertical)
    }else if(horizontal){
      if(help&&adjust(focused,horizontal))return
      const list=byId('previewList')
      if(adjust(list,horizontal)){
        const choice=help?list:byId('preview')
        choice.focus()
        choice.scrollIntoView({block:'nearest'})
      }
    }else if(has('Space')){
      if(focused instanceof HTMLButtonElement||focused instanceof HTMLInputElement&&focused.type==='checkbox')
        focused.click()
      else if(!adjust(focused,1))this.start(false)
    }
  }
  poll(dt:number){
    const known=this.pad.connected
    const before=this.pad.active
    const pending=this.pad.poll()
    const g=this.game
    if(known&&!this.pad.connected&&this.hud.isTouch)this.hud.hidden=false
    byId('gesture').hidden=!(this.pad.active&&g.active&&!this.sound.muted&&this.sound.context?.state==='suspended')
    if(known||this.pad.connected||this.hud.pad!==this.pad.active){
      this.hud.setPad(this.pad.active,this.pad.connected)
      if((before!==this.pad.active||g.aimAssist!==this.pad.active)&&!this.immersive)g.aimAssist=this.pad.active||touchDevice()
      this.refresh()
    }
    if(!this.pad.connected)return
    if(!this.pad.active)return
    if(!g.active&&!this.immersive){
      if(!this.lost&&pending.length){this.menuPad(pending);this.clear()}
      return
    }
    if(pending.includes('Start')||!g.active&&pending.includes('Space')){
      if(g.active)this.guide(true)
      else this.start(false)
      this.clear()
      return
    }
    if(this.hud.help||!g.active)return
    if(g.canReplay&&pending.includes('Digit2')){
      byId('again').click();return
    }
    this.pad.look(g,dt)
    for(const code of pending){
      if(code==='KeyV')this.hud.hidden=!this.hud.hidden
      else if(code==='KeyM')this.toggleMusic()
      else if(code==='KeyL')void this.screen()
      else g.press(code)
    }
  }
}
import {icon} from './icons'
function importIcon(full:boolean){
  const button=byId('fullscreen')
  button.innerHTML=icon(full?'minimize':'fullscreen')
  button.setAttribute('aria-label',button.title=full?'Exit full screen':'Full screen')
}
