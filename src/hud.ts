import { icon,Icon,titleMark } from './icons'
import { AGES,V,clamp } from './math'
import { IDLE } from './flight'
import { Game } from './game'
import {PAD_GUIDE,PAD_HINTS} from './gamepad'
import { PerspectiveCamera } from 'three'
import {titleScreen} from './title'

export const byId=(id:string)=>document.getElementById(id)!
const put=(id:string,txt:string)=>{const e=byId(id);if(e.textContent!==txt)e.textContent=txt}
// Keep the touch hint and its button visually identical on platforms
// which render Unicode symbols as full-color emoji.
const hintIcons:Record<string,Icon>={'⚡':'fracture','◇':'energy','⊕':'focus',
  '◈':'grip','◉':'beam','⇈':'boost','Ⅱ':'stasis','⇤':'reverse','⇥':'accelerate','↑':'up','↓':'down'}
const desktopKeys:Record<string,string>={Fire:'LMB',Grip:'RMB',Boost:'Shift',Move:'WASD',Look:'Mouse',Ascend:'Space',Descend:'C'}
const touchKeys:Record<string,string>={E:'◇',Fire:'◉',Grip:'◈',G:'⊕',Boost:'⇈',F:'Ⅱ',R:'⇤',T:'⇥',Q:'⚡',1:'⚡',2:'⚡',3:'⚡',Move:'Stick',Look:'Drag',Ascend:'↑',Descend:'↓'}
const touchMap:Record<string,string>={E:'KeyE',Fire:'Mouse0',Grip:'Mouse2',G:'KeyG',Boost:'ShiftLeft',F:'KeyF',R:'KeyR',T:'KeyT',Q:'KeyQ',1:'KeyQ',2:'KeyQ',3:'KeyQ',Ascend:'Space',Descend:'KeyC'}
export function translateHint(text:string,touch:boolean,pad=false,age=1){
  const map=pad?PAD_HINTS:touch?touchKeys:desktopKeys
  return text.replace(/\[(\w+)\]/g,(_,k)=>
    touch&&!pad&&/^[123]$/.test(k)&&(+k+2-age)%3===2?'⚡ ×2':map[k]||k)
}
function showHint(text:string){
  const el=byId('prompt')
  if(el.dataset.hint===text)return
  el.dataset.hint=text
  el.replaceChildren()
  for(const part of text.split(/([⚡◇⊕◈◉⇈Ⅱ⇤⇥↑↓])/)){
    const name=hintIcons[part]
    if(name)el.insertAdjacentHTML('beforeend',icon(name))
    else el.append(part)
  }
}
const marker=V(),proj=V()
const objectives=['Absorb the stellar seed','Divert the city’s power','Break the exposed heart','Fly through the iris','Silence the wardens','Absorb the pocket universe','Destroy your future self','Cross the event horizon','Approach the last universe','']
function instruction(g:Game,d:number,isTouch:boolean,pad=false):string{
  if(g.stage===9&&!g.away||g.changingChapter)return ''
  if(g.mission?.id==='penumbra'&&g.mission.complete&&!g.mission.lastOrbit){
    const record=translateHint(g.mission.hint,isTouch,pad,g.age)
    const key=pad?'Start':isTouch?'Pause':'P'
    return record?record+'   ·   '+key+' Exit':key+'  ·  Exit preview'
  }
  if(pad){
    if(g.mission)return translateHint(g.mission.hint,false,true)
    const keys:Record<string,string>={LMB:'RT',RMB:'LT',F:'D-pad up',E:'X',G:'LB',Shift:'RB','1':'View + X','2':'View + A','3':'View + B'}
    return instruction(g,d,false).replace('W A S D','Left stick').replace('A D','Left stick').replace('Shift Boost','RB Boost')
      .replace(/\b(LMB|RMB|F|G|E|1|2|3)\b/g,k=>keys[k])
  }
  if(g.mission)return translateHint(g.mission.hint,isTouch,false,g.age)
  if(g.mode===1&&!g.earlyStasis&&g.readyShots&&(!g.reflecting||g.readyShots>=5))return isTouch?'Tap Ⅱ   ·   Release volley':'F   ·   Release volley'
  if(g.held>=0)return 'Release to throw'
  if(g.mode===1&&!g.earlyStasis&&g.inBattle)return isTouch?'Hold ◉   ·   Store volley':'Hold LMB   ·   Store volley'
  if(g.wrong)return (isTouch?'Tap '+translateHint('['+(g.desiredAge!+1)+']',true,false,g.age):String(g.desiredAge!+1))+'   ·   Shift to '+AGES[g.desiredAge!]
  if((g.stage<2||g.stage===5)&&d<=27)return isTouch?'Tap ◇ to absorb':'E   ·   Absorb'
  if(g.stage===8&&d<28)return g.input.absorb||g.input.fire||g.input.grab?'Open your hands  ·  Release':'Let it be'
  if(g.stage===2&&d<180)return isTouch?'Fire or throw wreckage':'LMB Fire   ·   RMB Grip and throw'
  if(g.inBattle&&d<205){
    if(g.shots.some(s=>!s.returned&&s.delay<=0&&s.life>0&&s.age===g.age&&s.p.distanceTo(g.pos)<38&&marker.subVectors(s.p,g.pos).normalize().dot(g.forward)>.69&&s.v.dot(marker)<0)){
      return isTouch?'Grip to reflect':'RMB   ·   Reflect incoming fire'
    }
    if(g.now<g.shieldUntil)return ''
    if(g.reflecting)return g.freezeCharge>=.3?(isTouch?'Tap Ⅱ then hold ◉   ·   Pierce mirror':'F   ·   Freeze, then hold LMB to pierce mirror'):(isTouch?'Reflect a bolt with ◈':'RMB   ·   Reflect a bolt at the mirror')
    if(g.stage===6&&!g.armor&&g.learned&&g.boss.charge>.04&&g.palms.every(p=>p.down<0))
      return isTouch?'Fire at either palm':'LMB   ·   Shoot a palm to silence it'
    if(g.copying&&g.boss.charge>.12)return isTouch?'Move off your last firing line':'A D   ·   It copies your shots'
    if(g.stage===4&&g.activeWing.length===3)return isTouch?'Hold fire   ·   Dodge left or right':'LMB Fire   ·   A D Evade'
    if(g.hp<54)return isTouch?'Freeze incoming fire':'F   ·   Freeze incoming fire'
    return ''
  }
  if(g.stage===3&&d<57){
    if(g.mode===1)return g.gateWidth>1.05?'Fly through':isTouch?'Resume time':'F   ·   Resume time'
    if(g.gateWidth<3)return 'Wait for the iris'
    return isTouch?'Freeze the iris when open':'F   ·   Freeze the iris when open'
  }
  if(g.input.focus)return ''
  if(g.stage===0)return isTouch?'Drag to fly   ·   Hold ⊕ to follow':'W A S D Fly   ·   Shift Boost   ·   Hold G to follow'
  if(g.now-g.stageStart>3.3&&d>30)return isTouch?'Hold ⊕ to follow':'Hold G   ·   Follow'
  return ''
}
const glyph=(iconName:Icon,action:string,key:string)=>'<div data-action="'+action+'"><span>'+icon(iconName)+'</span><small>'+key+'</small></div>'
export const touchDevice=()=>matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0
const button=(key:string,name:Icon,label:string)=>'<button type="button" id="'+key+'" title="'+label+'" aria-label="'+label+'">'+icon(name)+'</button>'
const rows=(list:string[][])=>list.map(([k,v])=>'<div class="row"><span>'+v+'</span><kbd>'+k+'</kbd></div>').join('')
const touchRow=(list:[Icon,string][])=>list.map(([id,label])=>'<div class="row"><span>'+label+'</span>'+icon(id)+'</div>').join('')
const touchBtn=(key:string,id:Icon,label:string)=>'<button aria-label="'+label+'" data-touch="'+key+'">'+icon(id)+'</button>'
const touchNote='Stick to fly. Drag to look. Add a second finger on the stick to coast, slide it to roll. Hold the age for your clock. Grip reflects bolts. Fire in stasis to store a volley.'
const keyboardNote='A / D strafe while following. Grip reflects bolts. Fire in stasis to store a volley. Hold B to coast and N / J to roll. Hold I for the clock. V hides the interface.'

export class HUD {
  root=byId('hud')
  slots:Record<string,HTMLElement>={}
  help=false
  browsing=false
  pad=false
  keyboard=false
  private keyboardGuide=''
  private touchGuide=''
  hidden=false
  isTouch=touchDevice()
  targetBars:HTMLElement[]=[]
  lastTutorial=''
  lastAge=-1
  constructor(){
    const touch=this.isTouch
    this.root.innerHTML=`
    <div class="shade"></div>
    ${titleScreen()}
    <div id="gesture" role="status" hidden>Press a key or click for sound</div>
    <div id="hudbar">
      ${button('enterXR','visor','Enter headset')}
      ${button('sound','audio','Sound · M')}
      <button type="button" id="help" aria-keyshortcuts="H P Escape" aria-haspopup="dialog" aria-label="Controls &amp; graphics" title="Controls &amp; graphics · H">
        <span class="helpLabel">${icon('settings')} Controls &amp; graphics <kbd id="helpKey" aria-hidden="true">H</kbd></span>
        ${icon(touch?'pause':'keys')}
      </button>
      ${button('fullscreen','fullscreen','Full screen')}
    </div>
    <div id="play">
      <div id="caption" aria-live="polite">You have already destroyed this universe<br><strong>7,429 times.</strong></div>
      <div class="reticle" id="reticle"><i></i><b id="confirm"></b></div>
      <div id="transmission" aria-live="polite"></div>
      <div id="epilogue" hidden>
        <div id="families"></div>
        <div id="coda">The next second</div>
        <button id="again">Begin again</button>
      </div>
      <div id="instruments">
        <div class="objective"><div id="quest"></div><div id="task"></div></div>
        <div id="target"><span></span><div id="distance"></div></div>
        <div id="bearing"></div>
        <div id="tips"><div id="alert" role="status"></div><div id="prompt"></div></div>
        <div id="timeline" title="Hold to inspect the wrist clock">
          <div class="clock">${icon('orbit')}</div>
          <div><div id="age">Present</div><div id="integrity"><div></div></div><div id="velocity"></div></div>
        </div>
        <div id="powers">
        ${glyph('beam','fire','LMB')}${glyph('grip','grip','RMB')}${glyph('stasis','time','F')}${glyph('fracture','shift','Q')}
        </div>
        <div id="chronos"><span></span><div id="timebar"><i></i></div></div>
        <div id="enemy" hidden><div id="enemyName"></div><div id="armor"><i></i><i></i><i></i></div></div>
        <div id="locks"></div>
        <div id="wait" hidden><i></i></div>
      </div>
      <div id="touch">
        <div id="glide"><div></div></div>
        <div id="aux">${touchBtn('Space','up','Ascend')}${touchBtn('KeyC','down','Descend')}${touchBtn('ShiftLeft','boost','Boost')}</div>
        <div id="chronoPad">${touchBtn('KeyR','reverse','Reverse')}${touchBtn('KeyF','stasis','Stasis')}${touchBtn('KeyT','accelerate','Accelerate')}</div>
        <div id="actPad">${touchBtn('KeyQ','fracture','Shift age')}${touchBtn('KeyE','energy','Absorb or lend time')}${touchBtn('Mouse2','grip','Grip and throw')}${touchBtn('KeyG','focus','Fly toward objective')}${touchBtn('Mouse0','beam','Fire')}</div>
      </div>
    </div>
    <div id="veil" hidden>
      <section id="guide" role="dialog" aria-modal="true" aria-labelledby="guideTitle">
        <header>${titleMark()}${button('close','close','Close')}</header>
        <div id="showcases" hidden>
          <h2 id="showcaseTitle">Showcases</h2>
          <p>Start at any of the five new chapters or fly Penumbra. Your campaign save stays intact.</p>
          <div id="flightList"></div>
        </div>
        <div id="guideBody">
        <h2 id="guideTitle">Controls &amp; graphics</h2>
        <div class="columns">
        <div>${rows([['W A S D','Fly'],['Mouse / arrows','Look'],['Space / C','Ascend / descend'],['Shift','Boost'],['Hold G','Follow objective'],['E','Absorb or lend time']])}</div>
        <div>${rows([['LMB / Z','Fire lance'],['RMB / X','Grip · release to throw'],['Q / 1 2 3','Reality fracture'],['F','Stasis · resume'],['Hold R / T','Reverse / accelerate'],['P / Esc','Pause']])}</div>
        </div>
        <p id="guideText"></p>
        <div class="preferences">
          <label>Graphics <select id="detail"><option value="auto">Auto</option><option value="cinematic">Cinematic</option><option value="performance">Performance</option></select></label>
          <label>Look speed<input id="sensitivity" min="0.35" max="2.25" type="range" step="0.05" value="1"></label>
          <label><input id="calm" type="checkbox"> Reduced motion</label>
          <label><input id="mute" type="checkbox"> Mute</label>
          <label id="rumbleOption" hidden><input id="rumble" type="checkbox" checked> Rumble</label>
        </div>
        <div id="bookmarks" hidden>
          <label for="chapter">Revisit</label>
          <select id="chapter" aria-label="Reached chapters"></select>
          <button type="button" id="loadChapter">Begin chapter</button>
        </div>
        <div id="previewBar" hidden><label for="previewList">Preview</label><select id="previewList" aria-label="Expansion preview"></select><button type="button" id="previewGo">Play preview</button></div>
        <p class="xrNotice" id="xrNotice" role="status" hidden></p>
        <footer><button id="restart">Restart cycle</button><button id="guideXR">Enter headset</button><button id="resume">Resume</button></footer>
        </div>
      </section>
    </div>`
    this.keyboardGuide=this.root.querySelector('.columns')!.innerHTML
    this.touchGuide='<div>'+touchRow([
      ['focus','Hold to follow'],['energy','Absorb or lend time'],['beam','Hold to fire'],['grip','Grip · release to throw'],['fracture','Change era']
    ])+'</div><div>'+touchRow([['up','Ascend'],['down','Descend'],['boost','Boost'],['stasis','Freeze · resume'],['reverse','Hold to reverse'],['accelerate','Hold to accelerate']])+'</div>'
    for(let i=0;i<3;i++){
      const bar=document.createElement('div')
      bar.innerHTML='<i></i>'
      byId('locks').append(bar)
      this.targetBars.push(bar)
    }
    this.root.querySelectorAll<HTMLElement>('[data-action]').forEach(el=>this.slots[el.dataset.action!]=el)
    byId('enterXR').hidden=byId('guideXR').hidden=true
    this.root.classList.add('intro')
    this.guideBindings()
    byId('calm').toggleAttribute('checked',matchMedia('(prefers-reduced-motion:reduce)').matches)
  }
  setKeyboard(using:boolean,touch=!using&&this.isTouch){
    const changed=touch!==this.isTouch
    if(this.keyboard===using&&!changed)return
    this.keyboard=using
    this.isTouch=touch
    this.root.classList.toggle('keyboard',using)
    // A tablet can have a physical keyboard. Use the most recent input
    // for prompts and let the next tap restore the on-screen controls.
    if(changed&&!this.pad)this.guideBindings()
    if(!this.pad)this.showBindings()
  }
  private showBindings(){
    this.titleKeys()
    const slots=['fire','grip','time','shift']
    const labels=this.pad?['RT','LT','R3','Y']:this.keyboard?['Z','X','F','Q']:['LMB','RMB','F','Q']
    slots.forEach((key,i)=>this.slots[key].querySelector('small')!.textContent=labels[i])
  }
  titleKeys(linked=byId('entry').classList.contains('linked')){
    byId('entry').classList.toggle('linked',linked)
    const start=this.pad?'Start':'Enter'
    put('campaignKey',start)
    put('previewKey',linked?start:'Y')
    put('browseKey',this.pad?'X':'O')
    put('penumbraKey',this.pad?'LB':'U')
    put('helpKey',this.pad?'B':'H')
    byId('preview').setAttribute('aria-keyshortcuts',linked?'Y Enter':'Y')
    if(linked)byId('enter').removeAttribute('aria-keyshortcuts')
    else byId('enter').setAttribute('aria-keyshortcuts','Enter')
  }
  setPad(using:boolean,connected:boolean){
    byId('rumbleOption').hidden=!connected
    if(this.pad===using)return
    this.pad=using
    this.root.classList.toggle('gamepad',using)
    this.guideBindings()
    this.showBindings()
  }
  private guideBindings(){
    this.root.classList.toggle('touchscreen',this.isTouch&&!this.pad)
    const guide=this.root.querySelector('.columns')!
    guide.innerHTML=this.pad?'<div>'+rows(PAD_GUIDE.slice(0,6))+'</div><div>'+rows(PAD_GUIDE.slice(6))+'</div>':
      this.isTouch?this.touchGuide:this.keyboardGuide
    this.updateNote()
  }
  private updateNote(){
    const pad='Strafe while following. Grip reflects bolts. Fire in stasis to store a volley. Hold View + LB to coast, then D-pad left or right to roll. View + D-pad down shows the clock.'
    const lesson=this.blackHole?
      'Lend time to the iris. Split the seed on gold. The watch shows local seconds per outside second. Six gold marks unlock the second signal.':
      this.expansion?'Freeze time, then lend it to one moving part. Resume to release it.':
      this.pad?'':'Shift between ages after absorbing the first seed.'
    const controls=this.pad?'D-pad ↑ / ↓ to navigate, ← / → to adjust. A selects.'+(!byId('previewBar').hidden?' Y plays a preview.':''):this.flightKey&&!this.isTouch?'U opens Penumbra from the title.':''
    put('guideText',[this.pad?pad:this.isTouch?touchNote:keyboardNote,lesson,controls].filter(Boolean).join(' '))
  }
  private expansion=false
  private blackHole=false
  private flightKey=false
  setSound(muted:boolean){
    byId('sound').innerHTML=icon(muted?'muted':'audio')
    byId('sound').setAttribute('aria-label',muted?'Enable sound':'Mute sound')
    ;(byId('mute') as HTMLInputElement).checked=muted
  }
  displayGuide(visible:boolean,g:Game,browsing=false){
    this.help=visible
    this.root.classList.toggle('paused',visible)
    this.browsing=visible&&browsing
    byId('veil').hidden=!visible
    byId('guideBody').hidden=this.browsing
    byId('showcases').hidden=!this.browsing
    byId('guide').setAttribute('aria-labelledby',this.browsing?'showcaseTitle':'guideTitle')
    for(const id of ['hudbar','play','entry','continue'])byId(id).inert=visible
    byId('restart').hidden=g.status===IDLE
    put('resume',g.status===IDLE?'Back to title':'Resume')
    if(visible){
      this.expansion=g.stage===9&&g.away
      this.blackHole=g.mission?.id==='penumbra'
      this.flightKey=g.status===IDLE&&!!g.journey.itinerary.penumbra
      this.updateNote()
      this.root.classList.toggle('previewing',g.journey.preview)
      byId('veil').scrollTop=0
      if(this.browsing)byId('flightList').querySelector('button')?.focus()
      else byId('resume').focus({preventScroll:true})
    }
  }
  update(g:Game,camera:PerspectiveCamera){
    const r=this.root,entry=g.status===IDLE,t=g.elapsed
    r.classList.toggle('intro',entry)
    r.classList.toggle('cinema',this.hidden)
    r.classList.toggle('paused',this.help)
    if(entry){
      if(this.lastAge!==-1){
        this.lastAge=-1
        delete r.dataset.age
        r.classList.remove('sunrise','mortal','beyond','inspecting','resolved','exploring','talking','coasting','opening','previewing')
      }
      return
    }
    if(this.lastAge!==g.age){
      r.dataset.age=String(g.age)
      this.lastAge=g.age
    }
    const opening=t<6.7
    r.classList.toggle('opening',opening)
    byId('caption').style.opacity=String(t>.24&&t<6.28?1:0)
    byId('caption').classList.toggle('whisper',t>2.65)
    if(this.hidden)return
    const done=g.stage===9&&!g.away||!!g.mission?.silence
    const ending=g.canReplay
    r.classList.toggle('beyond',g.beyond&&!g.away)
    r.classList.toggle('sunrise',!!g.mission?.silence)
    r.classList.toggle('mortal',g.mortal)
    r.classList.toggle('inspecting',g.raiseWrist>.32)
    r.classList.toggle('resolved',ending&&!g.quietCoda)
    r.classList.toggle('exploring',g.quietCoda)
    byId('epilogue').hidden=!ending
    if(ending){
      const key=this.pad?'View + A   ·   ':this.isTouch||!document.pointerLockElement?'':'Enter   ·   '
      put('families',g.journey.rescued?g.journey.rescued.toLocaleString('en-US')+' families safe':'')
      put('again',key+'Begin again')
    }
    const line=g.voiceLine
    put('transmission',line)
    byId('transmission').classList.toggle('speaking',!!line)
    r.classList.toggle('talking',!!line)
    const reveal=clamp(1.36-g.journey.warp*1.91)
    byId('instruments').style.opacity=t>5.95&&(!done||this.isTouch)?String(reveal):'0'
    byId('reticle').style.opacity=t>3.87&&(!g.beyond||g.extended)&&!g.mission?.hideBearing&&!done?String(.96*reveal):'0'
    put('age',g.mortal?'Mortal':g.beyond?'Clock':AGES[g.age])
    r.classList.toggle('coasting',!!g.drifting)
    if(g.drifting)put('velocity',Math.round(g.speed)+' m/s')
    const hp=byId('integrity').firstElementChild as HTMLElement
    hp.style.width=g.hp+'%'
    hp.style.background=g.hp<36?'#ff7965':''
    byId('confirm').style.opacity=String(g.confirmation)
    const clock=byId('chronos'),level=g.mode===-1?g.reverseSeconds/5.8:g.mode===1?g.stopped/(g.extended?g.capacity:4.57):g.freezeCharge
    const out=g.mode===-1&&g.reverseSeconds<=.01
    clock.hidden=g.beyond&&!g.away||g.mortal||(!g.mode&&g.freezeCharge>.999&&!g.volleyBank.length)
    clock.firstElementChild!.textContent=g.loan.owner?'Time lent':g.mode===1?(g.volleyBank.length?'Stored  '+g.volleyBank.length:'Stasis'):g.mode===2?'Accelerated':out?'Limit':g.mode===-1?'Reversing':g.volleyBank.length?'Stored  '+g.volleyBank.length+'   ·   '+AGES[g.volleyBank[0].age]:''
    byId('timebar').hidden=g.mode===2
    ;(byId('timebar').firstElementChild as HTMLElement).style.transform='scaleX('+clamp(level)+')'
    const objective=g.objective,d=g.distance
    const wait=g.stage===8&&d<28
    const progress=g.mission?.progress
    byId('wait').hidden=!wait&&progress==null
    ;(byId('wait').firstElementChild as HTMLElement).style.transform='scaleX('+clamp(progress??g.patience/6.6)+')'
    const changing=g.changingChapter
    put('quest',changing?'':g.title)
    put('task',changing?'':g.mission?.task??(wait?'Stay close':g.reflecting?'Pierce the mirror':objectives[g.stage]))
    const hint=instruction(g,d,this.isTouch,this.pad)
    showHint(this.keyboard&&!this.pad?hint.replace(/\bLMB\b/g,'Z').replace(/\bRMB\b/g,'X').replace(/\bMouse\b/g,'Arrows'):hint)
    put('alert',line?'':g.banner)
    const boss=g.stage===6&&!g.away&&!changing
    byId('enemy').hidden=!boss
    if(boss){
      const shield=g.now<g.shieldUntil?'Reforming':g.wrong?'Shielded':g.reflecting?'Mirror':g.copying&&g.boss.charge>.12?'Returning fire':'Exposed'
      put('enemyName','Custodian   /   '+AGES[g.bossAge]+'   ·   '+shield)
      const bars=byId('armor').children
      for(let i=0;i<3;i++){
        const b=bars[i] as HTMLElement
        b.classList.toggle('active',i===g.armor)
        b.style.setProperty('--remaining',String(i<g.armor?0:i===g.armor?g.boss.hp/g.boss.max:1))
      }
    }
    marker.copy(objective).project(camera)
    const visible=marker.z<1&&marker.z>0&&Math.abs(marker.x)<.88&&Math.abs(marker.y)<.76
    const hostile=g.mission?!!g.mission.hostile:g.inBattle||g.stage===2
    const lock=byId('target')
    lock.classList.toggle('attack',hostile)
    lock.hidden=changing||!!g.mission?.hideBearing||!visible||wait||(hostile&&d<154&&!g.away)
    byId('bearing').hidden=visible||wait||changing||!!g.mission?.hideBearing
    for(let i=0;i<3;i++){
      const bar=this.targetBars[i],a=g.actors[i]
      bar.hidden=g.stage!==4||g.away||changing||a.hp<=0
      if(bar.hidden)continue
      const v=proj.copy(a.p).project(camera)
      if(v.z>=1||v.z<0||Math.abs(v.x)>.98||Math.abs(v.y)>.86){bar.hidden=true;continue}
      const gap=clamp(6.6*camera.projectionMatrix.elements[5]/a.p.distanceTo(g.pos),.042,.51)
      bar.style.left=(v.x*50+50)+'%'
      bar.style.top=(50-(v.y+gap)*50)+'%'
      bar.style.setProperty('--remaining',String(a.hp/a.max))
      bar.classList.toggle('danger',a.charge>.26)
    }
    if(visible){
      const b=byId('target')
      b.style.left=(marker.x*50+50)+'%'
      b.style.top=(50-marker.y*50)+'%'
      // The diamond always marks the true bearing. Carry the range on
      // the upper side as it enters the instruction lane. Hysteresis
      // keeps it from fluttering with the pilot's breathing.
      if(marker.y<-.28)b.classList.add('range-above')
      else if(marker.y>-.17)b.classList.remove('range-above')
      put('distance',Math.round(d)+' m')
    }else{
      const dir=marker.copy(objective).sub(g.pos)
      const x=dir.dot(g.right),y=dir.dot(g.up)
      const radius=Math.min(innerHeight*.235,innerWidth*.305)
      byId('bearing').style.transform='rotate('+Math.atan2(x,y)+'rad) translateY(-'+radius+'px)'
    }
    const slot=(name:string)=>this.slots[name]
    slot('grip').classList.toggle('lit',g.grip>.12)
    slot('time').classList.toggle('lit',g.mode!==0)
    slot('fire').classList.toggle('lit',g.fire>.1)
    slot('shift').classList.toggle('locked',!g.stage)
    slot('shift').classList.toggle('lit',g.wave>=0)
    const hintKey=g.mission?.hint.match(/\[(\w+)\]/)?.[1]
    const lit=changing?'':hintKey?touchMap[hintKey]||'':g.wrong?'KeyQ':d<27&&(g.stage<2||g.stage===5)?'KeyE':''
    if(lit!==this.lastTutorial&&this.isTouch){
      document.querySelectorAll<HTMLElement>('[data-touch]').forEach(b=>b.classList.toggle('lit',b.dataset.touch===lit))
      this.lastTutorial=lit
    }
  }
}
