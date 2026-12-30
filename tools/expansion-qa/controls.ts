// Discrete input edges for the Node flight. Use the same mappings as
// src/input.ts and src/gamepad.ts, without a DOM, audio or a WebGL context.
import {Controls} from '../../src/input'
import {GamepadPilot} from '../../src/gamepad'
import type {Game} from '../../src/game'

export type Device='keyboard'|'mouse'|'touch'|'pad'
export type Edge=[frame:number,code:string,down:0|1]
export type Key='g'|'e'|'x'|'z'|'r'|'t'|'f'|'q'|'i'|'1'|'2'|'3'|'w'|'s'|'boost'|'left'|'right'|'up'|'down'
const codes:Record<Key,string>={
  w:'KeyW',s:'KeyS',g:'KeyG',e:'KeyE',x:'KeyX',z:'KeyZ',r:'KeyR',t:'KeyT',f:'KeyF',q:'KeyQ',i:'KeyI',
  '1':'Digit1','2':'Digit2','3':'Digit3',boost:'ShiftLeft',
  left:'ArrowLeft',right:'ArrowRight',up:'ArrowUp',down:'ArrowDown'
}
const padButtons:Partial<Record<Key,number[]>>={
  g:[4],e:[2],x:[6],z:[7],r:[14],t:[15],f:[12],q:[3],i:[8,13],
  '1':[8,2],'2':[8,0],'3':[8,1],boost:[5]
}

export class Input {
  private active=new Set<string>()
  private controls:Controls
  private buttons=Array.from({length:17},()=>({pressed:false,value:0}))
  private pad={mapping:'standard',index:0,buttons:this.buttons,axes:[0,0,0,0]}

  constructor(private g:Game,private device:Device,readonly edges:Edge[]=[]){
    // The browser constructor would register listeners and query the DOM.
    // These are the fields read by down(), release() and refresh().
    this.controls=Object.assign(Object.create(Controls.prototype),{
      game:g,held:new Set<string>(),stick:{x:0,y:0},twist:0,pad:new GamepadPilot()
    })
    g.aimAssist=device==='touch'||device==='pad'
  }
  private map(keys:Key[]){
    const want=new Set<string>()
    for(const key of keys){
      if(this.device==='pad'){
        const buttons=padButtons[key]
        if(!buttons)throw Error('No gamepad binding for '+key)
        for(const index of buttons)want.add('Button'+index)
      }else if(this.device==='touch'&&/^[123]$/.test(key)){
        // Touch uses a single, cyclic shift. Lift between consecutive taps.
        if(!this.active.has('KeyQ'))want.add('KeyQ')
      }else if(this.device!=='keyboard'&&(key==='z'||key==='x')){
        want.add(key==='z'?'Mouse0':'Mouse2')
      }else want.add(codes[key])
    }
    return want
  }
  apply(frame:number,keys:Key[]){
    const want=this.map(keys),c=this.controls
    const edge=(code:string,down:0|1)=>{
      this.edges.push([frame,code,down])
      if(this.device==='pad'){
        const button=this.buttons[Number(code.slice(6))]
        button.pressed=!!down
        button.value=down
      }else if(down)c.down(code)
      else c.release(code)
    }
    // Chromium lifts the whole touch group when a contact is released.
    // Record the replacement contacts too, including continued holds.
    if(this.device==='touch'&&[...this.active].some(code=>!want.has(code))){
      for(const code of this.active)edge(code,0)
      this.active.clear()
    }
    for(const code of this.active)if(!want.has(code))edge(code,0)
    for(const code of want)if(!this.active.has(code))edge(code,1)
    this.active=want
    if(this.device==='pad'){
      const pressed=c.pad.poll([this.pad])
      c.refresh()
      for(const code of pressed)this.g.press(code)
    }
  }
}
