import {AIM_RATE,type Actions,type Signal} from './flight'
import {clamp} from './math'
import type {Hotkey} from './voyage/types'

export const PAD_HINTS:Record<string,string>={
  E:'X',Fire:'RT',Grip:'LT',G:'LB',Boost:'RB',F:'D-pad up',R:'D-pad left',T:'D-pad right',
  Q:'Y','1':'View + X','2':'View + A','3':'View + B',
  Move:'L stick',Look:'R stick',Ascend:'A',Descend:'B'
} satisfies Record<Hotkey,string>

export const PAD_GUIDE:[string,string][]=[
  ['L / R stick','Fly / look'],
  ['A / B','Ascend / descend'],
  ['LB or L3','Follow target'],
  ['RB','Boost'],
  ['LT / RT','Grip / fire'],
  ['X / Y','Use or lend / shift age'],
  ['D-pad ← / →','Rewind / speed up'],
  ['D-pad ↑ / R3','Toggle stasis'],
  ['D-pad ↓','Toggle HUD'],
  ['View + X/A/B','Past / Present / Future'],
  ['View + Y/RB','Mute / fullscreen'],
  ['Start','Play / pause / resume']
]

// Standard Gamepad API order, independent of the artwork on the buttons.
// View is a modifier. Its chords are latched until the other button comes
// up, so releasing View first cannot turn a shift into movement or a grip.
const keys=[
  'Space','KeyC','KeyE','KeyQ','KeyG','ShiftLeft','Mouse2','Mouse0',
  '','Start','KeyG','KeyF','KeyF','KeyV','KeyR','KeyT'
]
const chords:Record<number,string>={0:'Digit2',1:'Digit3',2:'Digit1',3:'KeyM',5:'KeyL',13:'KeyI',4:'KeyB',14:'KeyN',15:'KeyJ'}
const view=1<<8,start=1<<9
const pulses:Partial<Record<Signal,[number,number,number]>>={
  loan:[92,.11,.31],unwind:[52,.09,.08],hinge:[119,.27,.29],membrane:[138,.24,.16],
  fire:[31,.036,.186],hit:[33,.064,.25],grip:[72,.19,.34],
  throw:[110,.39,.28],drain:[147,.24,.31],rush:[106,.31,.12],
  stasis:[105,.34,.15],shift:[86,.23,.29],ward:[83,.21,.24],
  burst:[119,.43,.56],break:[167,.63,.35],impact:[101,.53,.16],
  hurt:[154,.68,.54],fold:[209,.41,.22],arrive:[126,.26,.16],ending:[268,.45,.17]
}

type Motor={
  playEffect?:(type:'dual-rumble',params:GamepadEffectParameters)=>unknown
  reset?:()=>unknown
  pulse?:(strength:number,duration:number)=>unknown
}
// Accept the native Gamepad structure and synthetic snapshots in tests.
export interface PadSnapshot{
  index:number
  id?:string
  mapping:string
  connected?:boolean
  buttons:ArrayLike<Pick<GamepadButton,'pressed'|'value'>>
  axes:ArrayLike<number>
  vibrationActuator?:Motor|null
  hapticActuators?:ArrayLike<Motor>
}
type List=ArrayLike<PadSnapshot|null|undefined>
type Stick={x:number,y:number}
const idle=()=>({x:0,y:0})

function read():List{
  // Permissions Policy can deny Gamepad access inside an embedded player.
  try{return typeof navigator==='undefined'?[]:navigator.getGamepads?.()??[]}
  catch{return []}
}
function buttons(pad:PadSnapshot,held=0){
  let value=0
  for(let i=0;i<keys.length;i++){
    const b=pad.buttons[i],bit=1<<i
    const threshold=(held&bit) ? .29 : .51
    if(b&&(b.pressed||b.value>=threshold))value|=bit
  }
  return value
}
function axis(n:number){return Number.isFinite(n)?clamp(n,-1,1):0}
function stick(pad:PadSnapshot,i:number,out:Stick){
  const x=axis(pad.axes[i]),y=axis(pad.axes[i+1])
  const magnitude=Math.hypot(x,y)
  const dead=i ? .137 : .16
  if(magnitude<=dead){out.x=out.y=0;return false}
  // A circular dead zone preserves direction. Use a gentler curve near
  // the centre of the aim stick so a tiny target remains selectable.
  const r=clamp((magnitude-dead)/(.975-dead))
  const linear=i ? .26 : .71
  const gain=r*(linear+(1-linear)*r)/magnitude
  out.x=x*gain;out.y=y*gain
  return true
}
function same(a:PadSnapshot,b:PadSnapshot){return a.index===b.index&&a.id===b.id}
function select(pads:List,previous:PadSnapshot|undefined,held:number){
  let first:PadSnapshot|undefined,busy:PadSnapshot|undefined,owner:PadSnapshot|undefined
  for(let i=0;i<pads.length;i++){
    const p=pads[i]
    if(!p||p.connected===false||p.mapping!=='standard')continue
    if(previous&&same(p,previous))owner=p
    first??=p
    if(buttons(p,owner===p?held:0)||Math.hypot(axis(p.axes[0]),axis(p.axes[1]))>.24||
        Math.hypot(axis(p.axes[2]),axis(p.axes[3]))>.24){
      // A controller already flying retains control. A second pad can
      // take over once the first is idle, including after a hot plug.
      if(owner===p)return {pad:p,lost:false}
      busy??=p
    }
  }
  return {pad:busy??owner??first,lost:!owner}
}
function attempt(f:()=>unknown){
  // Some browsers expose an actuator that rejects every effect.
  try{void Promise.resolve(f()).catch(()=>{})}catch{}
}

export class GamepadPilot{
  private pad?:PadSnapshot
  private raw=0
  private blocked=0
  private modified=0
  private held=new Set<string>()
  private walk=idle()
  private aim=idle()
  private waitWalk=false
  private waitAim=false
  private enabled=true
  private until=-1
  private strength=0
  private motor?:Motor
  active=false
  constructor(private now=()=>performance.now()){}
  get connected(){return !!this.pad}
  get rumble(){return this.enabled}
  set rumble(on:boolean){this.enabled=on;if(!on)this.silence()}

  // Poll even on pause screens. This returns physical down edges only.
  // Held controls are added separately, after keyboard and touch refresh.
  poll(pads:List=read()):string[]{
    const {pad,lost}=select(pads,this.pad,this.raw)
    if(this.pad&&(!pad||!same(this.pad,pad))){
      this.clear()
      this.active=false
      this.raw=0
      // Only suppress controls still down when their device disappeared.
      // A fresh button on a replacement controller works immediately.
      if(!lost){this.blocked=0;this.waitWalk=this.waitAim=false}
    }
    this.pad=pad
    if(!pad)return []

    const raw=buttons(pad,this.raw)
    const before=this.raw
    this.raw=raw
    const x=this.walk.x,y=this.walk.y,u=this.aim.x,v=this.aim.y
    if(!stick(pad,0,this.walk))this.waitWalk=false
    if(!stick(pad,2,this.aim))this.waitAim=false
    if(this.waitWalk)this.walk.x=this.walk.y=0
    if(this.waitAim)this.aim.x=this.aim.y=0

    this.blocked&=raw
    this.modified&=raw
    const held=raw&~this.blocked
    const fresh=held&~before
    if(fresh&start){
      this.active=true
      this.clear()
      return ['Start']
    }
    const next=new Set<string>(),edges:string[]=[]
    for(let i=0;i<keys.length;i++){
      const bit=1<<i
      if(!(held&bit)||!keys[i]||bit===start)continue
      // A direct age selection is compatible with following. If View,
      // a face button and LB arrive together, the first two select the
      // age while the bumper still holds course. Roll needs coast too.
      if((held&view)&&(fresh&bit)&&chords[i]){
        const selecting=held&15
        const permitted=i===4?!selecting:i===14||i===15?!!(this.modified&16):true
        if(permitted)this.modified|=bit
      }
      const code=this.modified&bit?chords[i]:keys[i]
      if(!next.has(code)&&!this.held.has(code))edges.push(code)
      next.add(code)
    }
    this.held=next
    const moving=Math.hypot(this.walk.x,this.walk.y,this.aim.x,this.aim.y)
    const delta=Math.hypot(this.walk.x-x,this.walk.y-y,this.aim.x-u,this.aim.y-v)
    if(fresh||moving>.037&&delta>.009)this.active=true
    return edges
  }

  // Merge with a freshly rebuilt base. Disconnecting never releases a key
  // belonging to another source, including alternate mouse bindings.
  merge(a:Actions){
    if(!this.pad)return
    const h=this.held
    a.strafe=clamp(a.strafe+this.walk.x,-1,1)
    a.forward=clamp(a.forward-this.walk.y,-1,1)
    a.lift=clamp(a.lift+Number(h.has('Space'))-Number(h.has('KeyC')),-1,1)
    a.boost||=h.has('ShiftLeft')
    a.focus||=h.has('KeyG')
    a.grab||=h.has('Mouse2')
    a.fire||=h.has('Mouse0')
    a.absorb||=h.has('KeyE')
    a.rewind||=h.has('KeyR')
    a.fast||=h.has('KeyT')
    a.inspect||=h.has('KeyI')
    a.coast||=h.has('KeyB')
    a.roll=clamp(a.roll+Number(h.has('KeyN'))-Number(h.has('KeyJ')),-1,1)
  }
  look(game:{look(dx:number,dy:number):void},dt:number){
    if(!(this.aim.x||this.aim.y)||!(dt>0))return
    // Flight.look applies the player's sensitivity exactly once.
    const t=Math.min(.1,dt)/AIM_RATE
    game.look(this.aim.x*t*2.74,this.aim.y*t*2.23)
  }
  clear(){
    this.blocked=this.raw
    this.modified=0
    this.held.clear()
    this.waitWalk||=!!(this.walk.x||this.walk.y)
    this.waitAim||=!!(this.aim.x||this.aim.y)
    this.walk.x=this.walk.y=this.aim.x=this.aim.y=0
    this.silence()
  }
  otherInput(){this.active=false;this.silence()}

  cue(kind:Signal){
    const pulse=pulses[kind],pad=this.pad
    if(!this.active||!this.enabled||!pulse||!pad)return
    const [duration,strongMagnitude,weakMagnitude]=pulse
    const strength=strongMagnitude+weakMagnitude,time=this.now()
    if(time<this.until&&strength<=this.strength)return
    const motor=pad.vibrationActuator??pad.hapticActuators?.[0]
    if(!motor?.playEffect&&!motor?.pulse)return
    this.motor=motor
    this.until=time+duration
    this.strength=strength
    if(motor.playEffect){
      attempt(()=>motor.playEffect!('dual-rumble',{duration,startDelay:0,strongMagnitude,weakMagnitude}))
    }else attempt(()=>motor.pulse!(Math.max(strongMagnitude,weakMagnitude),duration))
  }
  private silence(){
    const motor=this.motor
    this.motor=undefined
    this.until=-1
    this.strength=0
    if(motor?.reset)attempt(()=>motor.reset!())
    else if(motor?.pulse)attempt(()=>motor.pulse!(0,1))
  }
}
