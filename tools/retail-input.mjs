/** Adapter for real-time input checks. Abstract action labels are the equivalent
 * keyboard bindings. No access to game objects. The touch path uses only the
 * on-screen buttons. The gamepad path supplies a standard virtual device. */
import assert from 'node:assert/strict'

export async function controls(p,input){
  assert(['keyboard','touch','pad'].includes(input))
  if(input==='keyboard')return {
    tap:key=>p.keyboard.press(key),
    sync:(_,key,want)=>want?p.keyboard.down(key):p.keyboard.up(key),
    summary:async()=>({physical:false,method:'Playwright keyboard events'})
  }
  if(input==='pad'){
    // Mapping prescribed by the Gamepad standard. The y binding here is
    // the title shortcut. 1, 2 and 3 are the game's View button chords.
    const codes={y:[3],g:[4],Shift:[5],x:[6],z:[7],e:[2],f:[12],r:[14],
      1:[8,2],2:[8,0],3:[8,1]}
    await p.addInitScript(()=>{
      const pad={index:0,id:'Virtual standard pad',connected:true,mapping:'standard',axes:[0,0,0,0],
        buttons:Array.from({length:17},()=>({value:0,pressed:false,touched:false}))}
      const log={polls:0,rumble:0,pulses:[],samples:[]}
      pad.vibrationActuator={
        playEffect:(effect,info)=>{
          ++log.rumble
          if(log.pulses.length<12)log.pulses.push({effect,...info})
          return Promise.resolve('complete')
        },reset:()=>Promise.resolve('complete')
      }
      Object.defineProperty(navigator,'getGamepads',{value:()=>{++log.polls;return [pad,null,null,null]}})
      window.virtualPad={log,set:async pressed=>{
        const at=log.polls
        for(let i=0;i<17;i++){
          const down=pressed.includes(i)
          Object.assign(pad.buttons[i],{pressed:down,touched:down,value:Number(down)})
        }
        log.samples.push({pressed,at})
        for(let i=0;i<4&&at===log.polls;i++)await new Promise(r=>requestAnimationFrame(r))
        if(at===log.polls)throw Error('No active pad polling')
      }}
    })
    const down=new Set()
    async function send(keys){
      const buttons=[...new Set(keys.flatMap(k=>{assert(codes[k]);return codes[k]}))]
      await p.evaluate(pressed=>window.virtualPad.set(pressed),buttons)
    }
    return {
      tap:async key=>{await send([...down,key]);await send([...down])},
      sync:async keys=>{down.clear();for(const k of keys)down.add(k);await send([...down])},
      summary:async()=>({physical:false,method:'Synthetic Gamepad API',...await p.evaluate(()=>window.virtualPad.log)})
    }
  }
  const codes={g:'KeyG',Shift:'ShiftLeft',x:'Mouse2',z:'Mouse0',e:'KeyE',f:'KeyF',r:'KeyR',q:'KeyQ'}
  const targets={},buttons=[]
  const session=await p.context().newCDPSession(p)
  const active=new Set()
  async function send(keys){
    for(const key of keys)assert(codes[key],key)
    if(active.size&&[...active].some(k=>!keys.includes(k))){
      // CDP lifts the whole contact group on touchEnd. Replace the group
      // immediately, as when readjusting one's thumb on the crosshair.
      await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
      active.clear()
    }
    if(keys.some(k=>!active.has(k))){
      if(keys.some(k=>!targets[k])){
        Object.assign(targets,await p.evaluate(codes=>Object.fromEntries(Object.entries(codes).map(([key,c])=>{
          const btn=document.querySelector('[data-touch="'+c+'"]')
          const r=btn.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2
          return [key,{x,y,id:Object.keys(codes).indexOf(key)+1,
            hot:r.width>0&&r.height>0&&btn.contains(document.elementFromPoint(x,y))}]
        })),codes))
      }
      const touchPoints=keys.map(k=>{
        assert(targets[k]?.hot,'Touch target unavailable '+k)
        active.add(k)
        const {x,y,id}=targets[k]
        return {x,y,id}
      })
      await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints})
    }
    buttons.push([...keys])
  }
  return {
    tap:async key=>{
      if(key==='y'){await p.tap('#preview');return}
      // Touch has a single cyclic switch. Read the era label after each tap.
      if(/^[123]$/.test(key))key='q'
      const held=[...active]
      await send([...held,key])
      await send(held)
    },
    sync:async keys=>send([...keys]),
    summary:async()=>({physical:false,method:'Chromium emulated touchscreen',targets,buttons})
  }
}
