// Input adapters for the fixed test clock. Every command goes through a
// browser event or the Gamepad API. The retail drivers run on a real clock.
import assert from 'node:assert/strict'

async function keyboard(p,mouse,bonus){
  const info={method:mouse?'Playwright mouse and keyboard':'Playwright keyboard',keys:0,mouse:0}
  await p.keyboard.press(bonus?'u':'Enter')
  if(mouse)await p.mouse.move(p.viewportSize().width/2,p.viewportSize().height/2)
  return {info,async send(edges){
    for(const [,code,down] of edges){
      if(mouse&&/^Mouse[02]$/.test(code)){
        const button=code==='Mouse0'?'left':'right'
        if(down)await p.mouse.down({button})
        else await p.mouse.up({button})
        info.mouse++
      }else{
        assert(/^(Key[A-Z]|Digit[123]|Arrow(Left|Right|Up|Down)|ShiftLeft)$/.test(code))
        if(down)await p.keyboard.down(code)
        else await p.keyboard.up(code)
        info.keys++
      }
    }
  }}
}

async function touchscreen(p,bonus){
  const session=await p.context().newCDPSession(p)
  const info={method:'Chromium emulated touchscreen',starts:0,ends:0,maxContacts:0,targets:{}}
  const pressed=new Map()
  if(bonus){
    await p.tap('#browse')
    await p.tap('#flightList [data-flight="penumbra"]')
  }else await p.tap('#enter')
  async function dispatch(type){
    await session.send('Input.dispatchTouchEvent',{type,touchPoints:[...pressed.values()]})
  }
  return {info,async send(edges){
    const targets=edges.filter(e=>e[2]).map(e=>e[1])
    const release=edges.filter(e=>!e[2]).map(e=>e[1])
    if(release.length){
      // A single touchEnd releases the whole set. A simultaneous chord has no finger order.
      assert.deepEqual([...release].sort(),[...pressed.keys()].sort())
      pressed.clear()
      await dispatch('touchEnd')
      info.ends++
    }
    if(!targets.length)return
    const positions=await p.evaluate(codes=>{
      const {hud,game,camera}=window.lab
      // Refresh the overlay at the actual input time even if the current
      // tick is between two of the selected WebGL readbacks.
      hud.update(game,camera)
      return codes.map(code=>{
        const b=code==='KeyI'?document.querySelector('#timeline'):
          [...document.querySelectorAll('[data-touch]')].find(b=>b.dataset.touch===code)
        const r=b.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2
        if(!r.width||!r.height||!b.contains(document.elementFromPoint(x,y)))
          throw Error('Touch target unavailable for '+game.title+' / '+game.mission?.task+' / '+code)
        return {x,y}
      })
    },targets)
    for(const [index,code] of targets.entries()){
      assert(!pressed.has(code))
      info.targets[code]??=positions[index]
      pressed.set(code,{...positions[index],id:pressed.size+1})
    }
    await dispatch('touchStart')
    info.starts++
    info.maxContacts=Math.max(info.maxContacts,pressed.size)
    const held=await p.evaluate(()=>[...window.lab.controls.held].sort())
    assert.deepEqual(held,[...pressed.keys()].sort(),'The expected fingers did not reach the suit')
  }}
}

async function controller(p){
  const info={method:'Synthetic standard Gamepad API and Revisit menu',restored:[]}
  const held=new Set()
  await p.evaluate(()=>{
    const log={polls:0,effects:0}
    const pad={index:0,id:'Virtual standard pad',connected:true,mapping:'standard',axes:[0,0,0,0],
      buttons:Array.from({length:17},()=>({value:0,pressed:false,touched:false})),
      vibrationActuator:{
        playEffect:async()=>{log.effects++;return 'complete'},
        reset:async()=>'complete'
      }}
    Object.defineProperty(navigator,'getGamepads',{value:()=>{log.polls++;return [pad,null,null,null]}})
    window.virtualPad={log,set(pressed){
      for(const [index,button] of pad.buttons.entries()){
        button.pressed=button.touched=pressed.includes(index)
        button.value=Number(button.pressed)
      }
    }}
  })
  const start=()=>p.evaluate(()=>{
    for(const keys of [[],[9],[]]){
      window.virtualPad.set(keys)
      window.lab.controls.poll(0)
    }
  })
  await start()
  return {info,async send(edges){
    for(const [,code,down] of edges){
      assert(/^Button\d+$/.test(code))
      const index=Number(code.slice(6))
      if(down)held.add(index)
      else held.delete(index)
    }
    await p.evaluate(pressed=>window.virtualPad.set(pressed),[...held])
  },async restore(id){
    // Start pauses the flight. The newest Revisit entry must be selected
    // already. This loads the earned chapter through the live menu.
    await start()
    assert.equal(await p.locator('#chapter').inputValue(),id)
    await p.locator('#loadChapter').click()
    assert.equal(await p.evaluate(()=>{
      const {game}=window.lab
      return game.active&&(game.mission?.id??'home-'+game.stage)
    }),id)
    info.restored.push(id)
  },async finish(){
    Object.assign(info,await p.evaluate(()=>window.virtualPad.log))
    assert(info.polls>0&&info.effects>0)
  }}
}

export async function deviceFor(p,tape){
  switch(tape.config.device){
    case 'keyboard':return keyboard(p,false,!!tape.bonus)
    case 'mouse':return keyboard(p,true,false)
    case 'touch':return touchscreen(p,!!tape.bonus)
    case 'pad':return controller(p)
    default:throw Error('Unsupported device')
  }
}
