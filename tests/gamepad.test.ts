import test from 'node:test'
import assert from 'node:assert/strict'
import {actions} from '../src/flight'
import {Game} from '../src/game'
import {GamepadPilot,PAD_GUIDE,PAD_HINTS,type PadSnapshot} from '../src/gamepad'
import {createMission} from '../src/voyage/parallax/sim'

function controller(index=0){
  const axes=[0,0,0,0]
  const buttons=Array.from({length:17},()=>({pressed:false,value:0}))
  const pad:PadSnapshot={index,id:'Synthetic '+index,mapping:'standard',connected:true,buttons,axes}
  return {
    axes,buttons,pad,
    hold(...indices:number[]){
      buttons.forEach((b,i)=>{b.pressed=indices.includes(i);b.value=Number(b.pressed)})
      return [pad]
    }
  }
}
function merged(pilot:GamepadPilot,base:Partial<ReturnType<typeof actions>>={}){
  const a={...actions(),...base}
  pilot.merge(a)
  return a
}

test('Standard buttons cover flight, time and age actions with one edge per press',()=>{
  const p=new GamepadPilot(),c=controller()
  const codes=['Space','KeyC','KeyE','KeyQ','KeyG','ShiftLeft','Mouse2','Mouse0',
    '','Start','KeyG','KeyF','KeyF','KeyV','KeyR','KeyT','']
  for(const [i,key] of codes.entries()){
    assert.deepEqual(p.poll(c.hold(i)),key?[key]:[])
    assert.deepEqual(p.poll(c.hold(i)),[])
    const got=merged(p)
    assert.equal(got.lift,i===0?1:i===1?-1:0)
    assert.equal(got.absorb,i===2)
    assert.equal(got.focus,i===4||i===10)
    assert.equal(got.boost,i===5)
    assert.equal(got.grab,i===6)
    assert.equal(got.fire,i===7)
    assert.equal(got.rewind,i===14)
    assert.equal(got.fast,i===15)
    p.poll(c.hold())
    assert.deepEqual(merged(p),actions())
  }
  assert.deepEqual(p.poll(c.hold(11,12)),['KeyF'])
  assert.deepEqual(p.poll(c.hold(11)),[])
  assert.deepEqual(p.poll(c.hold(12)),[])
  assert.deepEqual(p.poll(c.hold(4,10)),['KeyG'])
  assert.equal(merged(p).focus,true)
  assert.deepEqual(p.poll(c.hold(4)),[])
  assert.equal(merged(p).focus,true)
})

test('View chords stay latched until the face button releases, with no secondary movement',()=>{
  const p=new GamepadPilot(),c=controller()
  for(const [key,code] of [[2,'Digit1'],[0,'Digit2'],[1,'Digit3'],[3,'KeyM'],[5,'KeyL']] as const){
    p.poll(c.hold(8))
    assert.deepEqual(p.poll(c.hold(key,8)),[code])
    assert.deepEqual(merged(p),actions())
    assert.deepEqual(p.poll(c.hold(key)),[])
    assert.deepEqual(merged(p),actions())
    p.poll(c.hold())
  }
  assert.deepEqual(p.poll(c.hold(8,2)),['Digit1'])
  p.poll(c.hold())
  assert.deepEqual(p.poll(c.hold(2)),['KeyE'])
  assert.deepEqual(p.poll(c.hold(2,8)),[])
  assert.equal(merged(p).absorb,true)
})

test('Start suppresses simultaneous edges and clear requires held controls to return to rest',()=>{
  const p=new GamepadPilot(),c=controller()
  c.axes[1]=-1;c.axes[2]=.8
  assert.deepEqual(p.poll(c.hold(0,7,9)),['Start'])
  p.clear()
  assert.equal(p.active,true)
  assert.deepEqual(p.poll(c.hold(0,7)),[])
  assert.deepEqual(merged(p),actions())
  p.look({look(){assert.fail('held aim moved after pause')}},.014)
  c.axes.fill(0)
  p.poll(c.hold())
  c.axes[1]=-1
  assert.deepEqual(p.poll(c.hold(7)),['Mouse0'])
  assert.equal(merged(p).forward,1)
  assert.equal(merged(p).fire,true)
  p.clear()
  assert.deepEqual(merged(p),actions())
  assert.deepEqual(p.poll(c.hold(7)),[])
  assert.deepEqual(merged(p),actions())
})

test('Circular dead zones, diagonal scaling and right stick sensitivity are frame independent',()=>{
  const p=new GamepadPilot(),c=controller()
  c.axes.splice(0,4,.087,.09,.07,-.05)
  p.poll([c.pad])
  assert.equal(p.active,false)
  assert.deepEqual(merged(p),actions())
  c.axes.splice(0,4,-1,1,1,0)
  p.poll([c.pad])
  const a=merged(p)
  assert.ok(Math.abs(a.strafe+Math.SQRT1_2)<1e-6)
  assert.ok(Math.abs(a.forward+Math.SQRT1_2)<1e-6)
  for(const hz of [30,60,144]){
    const g=new Game();g.start();g.advance(9)
    g.sensitivity=.7
    const y=g.yaw
    for(let i=0;i<hz;i++)p.look(g,1/hz)
    assert.ok(Math.abs(g.yaw-y-2.74*.7)<1e-6)
    c.axes[2]=0;c.axes[3]=-1;p.poll([c.pad])
    const pitch=g.pitch
    p.look(g,.05)
    assert.ok(Math.abs(g.pitch-pitch-2.23*.7*.05)<1e-6)
    c.axes[2]=1;c.axes[3]=0;p.poll([c.pad])
  }
  c.axes.splice(0,4,NaN,Infinity,-Infinity,NaN)
  p.poll([c.pad])
  assert.deepEqual(merged(p),actions())
  p.look({look(){assert.fail('invalid axis propagated')}},1)
})

test('Trigger hysteresis prevents chatter and disconnect only releases pad-owned input',()=>{
  const p=new GamepadPilot(),c=controller(2)
  c.buttons[7].value=.54
  assert.deepEqual(p.poll([null,null,c.pad]),['Mouse0'])
  c.buttons[7].value=.36
  assert.deepEqual(p.poll([null,null,c.pad]),[])
  assert.equal(merged(p).fire,true)
  c.buttons[7].value=.24
  p.poll([null,null,c.pad])
  assert.equal(merged(p).fire,false)
  c.axes[0]=.85;c.axes[1]=-1
  p.poll(c.hold(0,4,5,6,7,14))
  const keyboard={forward:1,turn:-1,strafe:.84,fire:true,absorb:true}
  const active=merged(p,keyboard)
  assert.equal(active.strafe,1)
  assert.equal(active.forward,1)
  assert.equal(active.turn,-1)
  assert.ok(active.focus&&active.boost&&active.grab&&active.fire&&active.absorb&&active.rewind)
  p.otherInput()
  assert.equal(p.active,false)
  p.poll([c.pad])
  assert.equal(p.active,false)
  c.pad.connected=false
  assert.deepEqual(p.poll([c.pad]),[])
  assert.equal(p.connected,false)
  assert.equal(p.active,false)
  assert.deepEqual(merged(p,keyboard),{...actions(),...keyboard})
  c.pad.connected=true
  assert.deepEqual(p.poll([c.pad]),[])
  assert.deepEqual(merged(p),actions())
  c.axes.fill(0);p.poll(c.hold())
  assert.deepEqual(p.poll(c.hold(7)),['Mouse0'])
  assert.equal(p.active,true)
  p.poll([null])
  assert.deepEqual(merged(p),actions())
})

test('A standard pad is selected among sparse slots, nonstandard and XR devices',()=>{
  const p=new GamepadPilot(),xr=controller(),other=controller(1),c=controller(3)
  xr.pad.mapping='xr-standard';other.pad.mapping=''
  xr.hold(4);other.hold(7)
  assert.deepEqual(p.poll([xr.pad,other.pad]),[])
  assert.equal(p.connected,false)
  c.hold(2)
  assert.deepEqual(p.poll([xr.pad,other.pad,null,c.pad]),['KeyE'])
  assert.ok(p.connected&&p.active)
  // An embedding page may deny navigator.getGamepads altogether.
  const existing=Object.getOwnPropertyDescriptor(globalThis,'navigator')
  try{
    Object.defineProperty(globalThis,'navigator',{configurable:true,value:{
      getGamepads(){throw new Error('Gamepad access denied')}
    }})
    assert.deepEqual(p.poll(),[])
    assert.equal(p.connected,false)
    assert.deepEqual(merged(p),actions())
  }finally{
    if(existing)Object.defineProperty(globalThis,'navigator',existing)
    else Reflect.deleteProperty(globalThis,'navigator')
  }
})

test('A spare controller can take over an idle slot, with no action theft during flight',()=>{
  const p=new GamepadPilot(),first=controller(),spare=controller(1)
  const both=[first.pad,spare.pad]
  p.poll(both)
  spare.hold(7)
  assert.deepEqual(p.poll(both),['Mouse0'])
  first.hold(6)
  assert.deepEqual(p.poll(both),[])
  assert.ok(merged(p).fire&&!merged(p).grab)
  spare.hold()
  assert.deepEqual(p.poll(both),['Mouse2'])
  assert.ok(!merged(p).fire&&merged(p).grab)
  first.pad.connected=false
  spare.hold(5)
  assert.deepEqual(p.poll(both),['ShiftLeft'])
  assert.ok(merged(p).boost&&!merged(p).grab)
})

test('Haptics are optional, prioritize impacts, and stop on source changes and disconnects',async()=>{
  let now=0,resets=0
  const p=new GamepadPilot(()=>now),c=controller()
  const calls:GamepadEffectParameters[]=[]
  c.pad.vibrationActuator={
    playEffect(type,options){
      assert.equal(type,'dual-rumble')
      calls.push(options)
    },
    reset(){resets++}
  }
  p.poll(c.hold());p.cue('fire')
  assert.equal(calls.length,0)
  p.poll(c.hold(7))
  p.cue('fire');p.cue('hurt');p.cue('fire');p.cue('voice')
  assert.equal(calls.length,2)
  assert.ok(calls[1].strongMagnitude!>calls[0].strongMagnitude!)
  now+=200;p.cue('fire');p.otherInput();p.cue('fire')
  assert.equal(calls.length,3)
  assert.equal(resets,1)
  p.poll(c.hold(6));p.cue('grip');p.rumble=false;p.cue('hurt')
  assert.equal(calls.length,4)
  assert.equal(resets,2)
  p.rumble=true;p.cue('break');p.poll([])
  assert.equal(resets,3)
  c.pad.vibrationActuator={playEffect(){throw new Error('Unavailable')}}
  p.poll(c.hold());p.poll(c.hold(7));p.cue('fire')
  c.pad.vibrationActuator={playEffect(){return Promise.reject(new Error('Unsupported'))}}
  p.cue('hurt');p.clear()
  await Promise.resolve()
  let pulse=0
  c.pad.vibrationActuator=null
  c.pad.hapticActuators=[{pulse(v){pulse=v}}]
  p.cue('grip');assert.ok(pulse>0)
  p.clear();assert.equal(pulse,0)
})

test('The pause guide fits its rows and every mission hint has a controller binding',()=>{
  assert.equal(PAD_GUIDE.length,12)
  for(const [key,action] of PAD_GUIDE){
    assert.ok(key.length<=12,key)
    assert.ok(action.length<=23,action)
  }
  for(const key of ['E','Fire','Grip','G','Boost','F','R','T','Q','1','2','3','Move','Look','Ascend','Descend'])
    assert.ok(PAD_HINTS[key])
})

test('A synthetic controller can complete both recordings and the final touch without keyboard input',()=>{
  const g=new Game(),m=createMission(),p=new GamepadPilot(),c=controller()
  g.start();g.advance(9);g.stage=6;g.unlocked=true;g.journey.enter(g,m,true)
  g.aimAssist=true
  const visited=new Set<number>()
  for(let i=0;i<100*30&&g.mission;i++){
    visited.add(m.phase)
    const hold=[4]
    if(m.phase===0&&g.age!==0)hold.push(8,2)
    else if(m.phase===0&&g.distance<43)hold.push(6)
    else if(m.seated)hold.push(3)
    else if(m.phase===3&&g.distance<44)hold.push(14,6)
    else if(m.phase===7&&m.aligned&&g.distance<67){
      if(!g.stopped)hold.push(12)
      else hold.push(2)
    }else if(m.phase===9&&g.distance<41)hold.push(2)
    const edges=p.poll(c.hold(...hold))
    Object.assign(g.input,actions());p.merge(g.input)
    for(const code of edges)g.press(code)
    p.look(g,1/30)
    g.advance(1/30)
    g.cues.length=0
  }
  assert.deepEqual([...visited],[0,1,2,3,4,5,6,7,8,9,10])
  assert.ok(m.complete&&g.mission===null)
})

test('View + D-pad Down raises the wrist without cycling the HUD or disrupting follow',()=>{
  const p=new GamepadPilot(),c=controller()
  p.poll(c.hold(8))
  assert.deepEqual(p.poll(c.hold(8,13)),['KeyI'])
  assert.equal(merged(p).inspect,true)
  assert.equal(merged(p).focus,false)
  assert.deepEqual(p.poll(c.hold(13)),[])
  assert.equal(merged(p).inspect,true)
  assert.equal(merged(p).focus,false)
  p.poll(c.hold())
  assert.equal(merged(p).inspect,false)
  p.poll(c.hold(4))
  assert.equal(merged(p).focus,true)
})

