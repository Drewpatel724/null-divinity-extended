import type {Game} from '../../src/game'
import type {Penumbra} from '../../src/voyage/penumbra/sim'
import {angleDiff} from '../../src/math'
import type {Device,Key} from './controls'

// Observe the live simulation. The pilot can only ask for button holds.
// Most excursions can be flown by following the suit's prompts with G.
export type Route='rescue'|'loss'|'penumbra'
export class Pilot {
  private fallen=new Set<number>()
  private firstWave=0
  private greeted=false
  private sampled=false
  private spectated=false
  private foregone=false
  private delayed=false
  private start=0
  constructor(readonly route:Route,private device:Device,private risk:boolean){}
  private home(g:Game):Key[]{
    const keys:Key[]=['g']
    if(g.stage===0){
      // On a phone the wrist dial accepts taps after the opening line.
      if(g.elapsed<7.8){
        const [from,to]=this.device==='touch'?[6.9,7.6]:[4.5,5.9]
        return g.elapsed>from&&g.elapsed<to?['i']:[]
      }
      if(g.elapsed<8.8)return ['r']
      if(g.elapsed<9.6)return ['t']
    }
    if(g.inBattle){
      if(g.now-g.respawnTime<1)this.fallen.add(g.stage)
      if(this.risk&&!this.fallen.has(g.stage)){
        // Keep a broken collar through death in the second encounter.
        // Enemies can land consecutive hits if the suit stays still.
        if(g.stage===4||g.armor===1)return g.distance<105?[]:keys
      }
      if(g.stopped>0&&!g.reflecting)keys.push('f')
    }
    if(g.wrong)keys.push(String(g.desiredAge!+1) as Key)
    else if([0,1,5].includes(g.stage)&&g.distance<24)keys.push('e')
    else if(g.stage===3&&!g.stopped&&g.distance<60&&g.gateWidth>9)keys.push('f')
    else if(g.stage===2||g.inBattle){
      if(g.reflecting){
        if(!g.stopped&&!g.readyShots&&g.freezeCharge>.55&&g.now>g.shieldUntil||g.stopped&&g.readyShots>=5)keys.push('f')
      }
      keys.push('z')
    }
    return keys
  }
  keys(g:Game):Key[]{
    if(g.changingChapter)return []
    const m=g.mission
    if(!m)return this.home(g)
    if(m.id==='penumbra')return this.bonus(g,m as Penumbra)
    if(m.complete)return []
    const h=m.hint,t=m.task,loss=this.route==='loss'
    const age=h.match(/^\[([123])\]/)
    if(age)return ['g',age[1] as Key]
    const keys:Key[]=['g']
    const hold=(code:Key,yes:boolean)=>{if(yes)keys.push(code)}
    const tap=(code:Key)=>hold(code,true)
    const resume=()=>{if(g.stopped)tap('f')}
    switch(m.id){
      case 'pelagos':
        hold('x',/tether|clear the rim/.test(h)||/Tow the mirror|Spin the habitat/.test(t))
        hold('z',h.includes('Cut the cable'))
        if(h.includes('Freeze the dock'))tap('f')
        if(t.startsWith('Spin'))resume()
        hold('boost',h.includes('[Boost]'))
        hold('e',h.includes('Refract'))
        break
      case 'pellicle':
        hold('x',/Catch the reflected|Draw the nerve|Ease the tension/.test(t)||h.includes('take the nerve'))
        hold('e',/Send a sound|Call again/.test(h))
        hold('boost',h.includes('[Boost]'))
        break
      case 'shoal':
        hold('x',t.startsWith('Split')||/Take the bow|Keep \[Grip\]/.test(h))
        hold('e',h.includes('[E]'))
        hold('r',h.includes('Hold [R]'))
        hold('z',h.includes('[Fire]'))
        hold('f',h.startsWith('[F]'))
        hold('boost',h.includes('[Boost]')||t==='Cross the pressure wave')
        break
      case 'vespers':
        hold('e',h.includes('[E]'))
        hold('r',h.includes('Hold [R]'))
        hold('x',h.includes('Raise the orbit'))
        hold('z',h.includes('Tap [Fire]'))
        hold('f',h.startsWith('[F]'))
        hold('boost',h.includes('[Boost]'))
        hold('t',h.includes('[T]'))
        break
      case 'parallax':
        hold('x',h.startsWith('[Grip]'))
        hold('q',h.startsWith('[Q]'))
        hold('e',h.startsWith('[E]'))
        hold('f',/Resume|Freeze them now/.test(h))
        hold('r',h.startsWith('Hold [R]')||h.includes('Catch the weight')&&g.input.rewind)
        break
      case 'umbra':
        hold('boost',h.includes('[Boost]'))
        hold('e',h.startsWith('[E]'))
        hold('f',h.startsWith('[F]'))
        hold('x',h.startsWith('Hold [Grip]'))
        hold('z',h.startsWith('[Fire]'))
        break
      case 'second':
        if(m.phase===1&&!t){
          if(!this.firstWave)this.firstWave=g.now
          if(!loss&&g.now-this.firstWave>1.7)return ['e']
          return []
        }
        if(t==='Aster fell silent'){
          this.delayed=true
          return loss?['x']:['r']
        }
        if(t==='Carry Aster through the shock'){
          if(loss||this.risk&&!this.delayed)return keys
        }
        hold('x',h.includes('Catch the spring'))
        hold('e',h.startsWith('[E]'))
        hold('f',h.startsWith('[F]')&&!g.input.rewind)
        break
      case 'ocean':
        if(loss&&t==='A nursery in the flood'&&h.includes('[Fire]'))return ['g','z']
        if(h.startsWith('Hold [R]'))return ['r']
        hold('z',h.startsWith('[Fire]'))
        hold('boost',h.includes('[Boost]'))
        hold('x',h.startsWith('[Grip]')||h.includes('Face the blue'))
        hold('e',h.startsWith('[E]'))
        hold('f',h.startsWith('[F]'))
        break
      case 'archive':
        if(h.includes('Keep her echo'))return loss?keys:[g.stopped?'e':'f']
        if(h.includes('Hold still'))return []
        if(h.includes('Fly through the watch'))resume()
        hold('x',h.includes('Hold [Grip]'))
        hold('z',h.includes('Hold [Fire]'))
        hold('r',h.startsWith('Hold [R]'))
        hold('f',h.startsWith('[F]')&&!g.input.rewind)
        hold('e',h.startsWith('[E]'))
        break
      case 'eater':
        if(loss&&t==='The brood is trapped'&&h.includes('[Fire]'))return ['g','z']
        hold('x',h.startsWith('Hold [Grip]'))
        hold('r',h.startsWith('Hold [R]'))
        hold('z',h.includes('Weaken the well')||h.startsWith('[Fire]'))
        hold('f',h.startsWith('[F]'))
        hold('e',h.startsWith('[E]'))
        break
      case 'morning':
        if(m.phase===7)return []
        if(t==='One life, or all of time'){
          hold('x',loss&&/keep time/i.test(h))
          hold('e',!loss&&/give up immortality/i.test(h))
        }else if(h.includes('Take the')){
          if(!this.greeted&&!loss){tap('e');this.greeted=true}
          else tap('x')
        }else{
          hold('f',h.startsWith('[F]'))
          hold('e',h.startsWith('[E]'))
        }
        break
    }
    return keys
  }
  private bonus(g:Game,m:Penumbra):Key[]{
    const h=m.hint,loop=m.last
    if(this.device==='keyboard'){
      if(!this.start)this.start=g.now
      const t=g.now-this.start
      if(!this.sampled){
        if(t<.25)return []
        if(!m.sounding.active)return ['e']
        if(!m.sounding.matched)return ['i']
        this.sampled=true
      }
      if(!this.spectated){
        const s=m.sextant
        if(!s.active)return ['x']
        if(!s.observed){
          if(s.aligned)return ['x','z']
          const v=s.bearing
          const yaw=angleDiff(g.yaw,Math.atan2(v.x,-v.z))
          const pitch=Math.asin(v.y)-g.pitch
          return ['x',Math.abs(yaw)>Math.abs(pitch)?yaw<0?'left':'right':pitch<0?'down':'up']
        }
        if(!m.task.includes('Far Shore'))return ['x','t']
        this.spectated=true
      }
    }
    if(m.complete){
      if(!loop.active)return ['e']
      if(loop.step===1)return loop.exposureTime<1.4?['i']:['z']
      if(loop.done)return []
      if(h.includes('Lend time')||h.includes('Join the images'))return ['g','e']
    }
    if(m.fault)this.foregone=true
    if(h.includes('Split')&&this.risk&&!this.foregone)return ['g']
    const keys:Key[]=['g']
    const era=h.match(/^\[([123])\]/)
    if(era)keys.push(era[1] as Key)
    else if(h.startsWith('[F]'))keys.push('f')
    else if(h.startsWith('[E]'))keys.push('e')
    else if(h.startsWith('[T]'))keys.push('t')
    else if(h.startsWith('[Grip]'))keys.push('x')
    else if(h.includes('Split')&&(this.risk||h.includes('Two pulses')))keys.push('z')
    else if(h.includes('Hold [R]')&&(!this.risk||this.foregone))keys.push('r')
    if(h.includes('[Boost]'))keys.push('boost')
    return keys
  }
}
