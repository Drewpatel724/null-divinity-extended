import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Game} from '../src/game'
import {GamepadPilot} from '../src/gamepad'
import {AIM_RATE,actions} from '../src/flight'
import {instrument} from '../src/dial'
import {FlightLog,chaptersFor,preview,previewFlights,previewID} from '../src/chapters'
import {V,Y,angleDiff,clamp,tau} from '../src/math'
import {createMission,type Penumbra,station,front,right,up,injector,barrel,forkPoint} from '../src/voyage/penumbra/sim'
import {receiverContact,driverContact,boatContact,bounds,railContact} from '../src/voyage/penumbra/course'
import {railRibs} from '../src/voyage/penumbra/driver-course'
import {MASS,SPIN,LIGHT,Penrose,decay,horizon,minimumGain,pairedGain,payload,
  periapsis,properInterval,radial,second,seed} from '../src/voyage/penumbra/orbit'
import {createPilot} from '../tools/penumbra-pilot'

function near(a:number,b:number,tolerance=1e-7){
  assert.ok(Math.abs(a-b)<tolerance,a+' differs from '+b)
}
const route={penumbra:createMission}
function enter(){
  const g=new Game(route)
  assert.ok(preview(g,'penumbra'))
  const m=g.mission as Penumbra
  const advance=(t:number)=>{g.advance(t);g.cues.length=0}
  function until(done:()=>boolean,limit=45){
    const deadline=g.now+limit
    while(!done()&&g.now<deadline)advance(1/30)
    assert.ok(done(),'Stalled on '+m.task+' / '+m.hint+' at '+g.pos.toArray())
  }
  return {g,m,advance,until}
}
function dive(){
  const flight=enter(),{g,m,until}=flight
  g.input.focus=g.input.boost=true
  until(()=>g.distance<90)
  g.press('Digit1');g.press('KeyF');g.press('KeyE')
  until(()=>m.phase===1)
  g.press('KeyF')
  until(()=>m.leg===2&&g.distance<93)
  g.press('Digit2');g.press('KeyX')
  assert.equal(m.phase,2)
  return flight
}

test('The seed turns inside the equatorial ergosphere. Decay conserves the full equatorial four-momentum',()=>{
  const flight=new Penrose()
  const p=flight.approach.sample(flight.closest)
  const start=flight.approach.at(0,V())
  near(start.distanceTo(injector),0)
  near(flight.approach.velocity(0,V()).normalize().angleTo(barrel),0)
  assert.ok(horizon<periapsis&&periapsis<2)
  near(p.r,periapsis);near(p.u,0)
  const best=decay(p,0)
  near(-best.dark.body.E,.5*(1-payload*payload)*(Math.sqrt(2/periapsis)-1))
  assert.ok(best.dark.body.E<0&&decay(flight.approach.sample(0),0).dark.body.E>0)
  for(const t of [0,5,15,flight.closest-2,flight.closest,flight.closest+1.8]){
    const q=flight.approach.sample(t)
    for(const tilt of [-.85,0,.14,.34,1.2]){
      const {light,dark}=decay(q,tilt)
      near(light.body.E+dark.body.E,seed.E)
      near(light.body.L+dark.body.L,seed.L)
      near(light.origin.u+dark.origin.u,q.u)
      for(const {body,origin} of [light,dark]){
        near(origin.u*origin.u,radial(body,q.r))
        const r=q.r,a=SPIN
        const spin=2*a*r/((r*r+a*a)**2-a*a*(r*r-2*r+a*a))
        // A locally nonrotating observer always measures positive energy.
        assert.ok(body.E-spin*body.L>0)
      }
    }
  }
})

test('Kerr shooting sends two different light paths to the same receiver and negative energy into the hole',()=>{
  const f=new Penrose()
  let low=Infinity,high=0
  for(let i=-24;i<=24;i+=3){
    const t=f.closest+i*.1
    const predicted=f.predict(t),estimate=f.gain
    assert.equal(f.predict(t,true),predicted)
    near(f.gain,estimate,1e-6)
    if(!predicted)continue
    const {capture,escape,signal}=f
    assert.ok(capture.body.E<0&&capture.body.L<0)
    assert.ok(capture.body.E-SPIN/(2*horizon)*capture.body.L>=0)
    assert.ok(f.gain>=minimumGain&&escape.body.E>1)
    near(capture.end.r,horizon+.001)
    near(escape.end.phi+2*tau,signal.end.phi)
    near(escape.at(escape.duration,V()).distanceTo(station),0,1e-5)
    near(signal.at(signal.duration,V()).distanceTo(station),0,1e-5)
    assert.ok(signal.duration>escape.duration+20)
    for(const arc of [capture,escape,signal]){
      near(arc.at(0,V()).distanceTo(f.approach.at(t,V())),0,1e-6)
      let last=-1
      for(let k=0;k<=90;k++){
        const p=arc.sample(k/90*arc.duration)
        near(p.u*p.u,radial(arc.body,p.r),2e-6)
        assert.ok(p.r>horizon&&p.phi>=last)
        last=p.phi
      }
    }
    low=Math.min(low,f.gain);high=Math.max(high,f.gain)
  }
  assert.ok(low<.03&&high>.066)
})

test('Extra power unlocks a second pulse. Its departure is timed on the escaping carrier, its arrival is solved independently',()=>{
  const f=new Penrose(),delays:number[]=[]
  for(const t of [-1.6,-.22,.5,1.13,1.6]){
    assert.ok(f.predict(f.closest+t,true))
    if(f.gain<pairedGain){
      assert.equal(f.beat,Infinity);assert.equal(f.replyRay.duration,0)
      continue
    }
    const launch=f.escape.sample(0),next=f.escape.sample(f.beat)
    near((next.proper-launch.proper)*second,properInterval)
    near(f.replyRay.at(0,V()).distanceTo(f.escape.at(f.beat,V())),0)
    near(f.replyRay.at(f.replyRay.duration,V()).distanceTo(station),0,1e-5)
    assert.ok(f.beat>5&&f.beat<6&&f.replyRay.body.L>f.signal.body.L)
    const delay=f.beat+f.replyRay.duration-f.signal.duration
    assert.ok(delay>1.4&&delay<1.85)
    delays.push(delay)
  }
  assert.equal(delays.length,3)
  assert.ok(delays[2]-delays[0]>.32)
})

test('Solid cryostat, deploying leaves, injector prongs and moving capsule leave the intended gaps open',()=>{
  const {g}=enter()
  g.pos.copy(station);receiverContact(g,0)
  near(g.pos.clone().sub(station).dot(front),1.5)
  const leaf=(a:number)=>station.clone().addScaledVector(right,194*Math.cos(a))
    .addScaledVector(up,194*Math.sin(a)).addScaledVector(front,48.5)
  const centre=leaf(Math.PI/8),edge=leaf(Math.PI/8+.21),gap=leaf(Math.PI/4)
  g.pos.copy(centre);receiverContact(g,0);assert.ok(g.pos.distanceTo(centre)>4)
  g.pos.copy(edge);receiverContact(g,0);near(g.pos.distanceTo(edge),0)
  receiverContact(g,1);assert.ok(g.pos.distanceTo(edge)>4)
  g.pos.copy(gap);receiverContact(g,1);near(g.pos.distanceTo(gap),0)
  for(let i=0;i<3;i++){
    const p=forkPoint(i,.41)
    g.pos.copy(p);driverContact(g);assert.ok(g.pos.distanceTo(p)>8)
  }
  const bore=injector.clone().addScaledVector(barrel,46)
  g.pos.copy(bore);driverContact(g);near(g.pos.distanceTo(bore),0)
  g.pos.copy(bore).addScaledVector(Y,6);boatContact(g,bore,barrel)
  near(g.pos.distanceTo(bore),13.3)
  for(const p of [V(),V(0,37,0),V(1,5000,2),V(9300,-14300,-200),V(43,-55,77)]){
    g.pos.copy(p);g.vel.copy(p).negate()
    bounds(g)
    assert.ok(g.pos.length()>=MASS*1.15-1e-6&&g.pos.length()<=MASS*21+1e-6)
    assert.ok(Math.abs(g.pos.y/g.pos.length())<=.6800001)
  }
})

test('The iris needs a real loan in the Past and keeps partial progress across a cancelled freeze',()=>{
  const {g,m,advance,until}=enter()
  g.press('KeyX');g.press('KeyE')
  assert.equal(m.phase,0);assert.equal(g.loan.owner,'')
  g.input.focus=g.input.boost=true
  until(()=>g.distance<93)
  g.press('KeyE');g.press('KeyF');g.press('KeyE')
  assert.equal(g.loan.owner,'')
  g.press('Digit1');g.press('KeyE')
  const time=g.world
  advance(.71)
  assert.ok(m.iris>.3&&m.iris<.5);assert.equal(g.loan.owner,'alcyone')
  near(g.world,time);near(instrument(g).near!,g.loan.clock('alcyone'))
  const iris=m.iris
  g.press('KeyF');advance(.55)
  near(m.iris,iris);assert.equal(g.loan.owner,'')
  g.press('KeyF');g.press('KeyE');until(()=>m.phase===1)
  assert.equal(m.iris,1)
  g.press('KeyF');until(()=>m.leg===2&&g.distance<94)
  g.press('KeyX');assert.equal(m.phase,1)
  g.press('Digit2');g.press('KeyX');assert.equal(m.phase,2)
})

test('The fifteen broken rail arcs resolve both faces, bevels and cut ends while leaving gaps and bores open',()=>{
  const {g}=enter()
  for(const rib of railRibs){
    const {center,normal,x,y,start,end,radius}=rib
    const point=(angle:number,r=radius,d=0)=>center.clone().addScaledVector(x,r*Math.cos(angle))
      .addScaledVector(y,r*Math.sin(angle)).addScaledVector(normal,d)
    const mid=(start+end)*.5
    for(const p of [center,point(start-.09),point(end+.09),point(mid,radius-10)]){
      g.pos.copy(p);railContact(g,railRibs)
      near(g.pos.distanceTo(p),0)
    }
    for(const p of [point(mid,radius,6.4),point(mid,radius,-6.4),point(mid,radius+5.1),
      point(mid,radius-5.1),point(mid,radius+4.8,5.8),point(start),point(end)]){
      g.pos.copy(p);railContact(g,railRibs)
      assert.ok(g.pos.distanceTo(p)>1.29)
    }
  }
})

test('An off-axis cut fails, stasis holds both fragments and rewind across the split allows a different energy return',()=>{
  const {g,m,advance,until}=dive()
  until(()=>m.plunge>=m.flight.closest+.45)
  g.press('KeyF');advance(.16)
  const pose=m.seed.clone(),tau=m.watchTime
  g.look(Math.PI/AIM_RATE,0);g.press('KeyZ')
  assert.equal(m.phase,2)
  advance(1.56)
  near(m.seed.distanceTo(pose),0);near(m.watchTime!,tau!)
  g.press('KeyZ');assert.equal(m.phase,3)
  assert.ok(m.paired&&m.gain>.066)
  g.press('KeyF');advance(.51);g.press('KeyF');advance(.04)
  const light=m.light.clone(),dark=m.dark.clone(),signal=m.echo.clone()
  assert.ok(light.distanceTo(dark)>42)
  advance(.66)
  near(m.dark.distanceTo(dark),0);near(m.light.distanceTo(light),0)
  near(m.echo.distanceTo(signal),0)
  g.input.rewind=true;advance(.97);g.input.rewind=false
  assert.ok(m.ready&&!m.divided&&!m.paired&&m.plunge<m.flight.closest)
  advance(.11);g.press('KeyZ')
  assert.ok(m.divided&&!m.paired&&m.gain<pairedGain)
})

test('Premature and missed splits and late sail deployment all retain a recoverable instant beyond the history limit',()=>{
  const {g,m,advance,until}=dive()
  until(()=>m.plunge>m.flight.closest-3.02)
  g.press('KeyZ');assert.ok(m.fault&&m.divided)
  advance(8.1)
  g.input.rewind=true;advance(1.24);g.input.rewind=false
  assert.ok(!m.fault&&!m.divided)
  until(()=>m.fault);assert.ok(!m.divided)
  advance(8.1);g.input.rewind=true;advance(2.2);g.input.rewind=false
  assert.ok(!m.fault&&m.ready)
  advance(.19);g.press('KeyZ')
  assert.equal(m.phase,3)
  until(()=>m.spilled)
  advance(8.1)
  assert.equal(m.arrival,Infinity);assert.equal(m.charge,0)
  g.input.rewind=true;until(()=>!m.spilled,3)
  g.input.rewind=false;g.press('Digit3')
  until(()=>m.charge===1,8)
  assert.ok(m.sail===1&&m.arrival<=g.now)
})

test('The delayed pair stops in flight, retracts on reverse and can be delivered again',()=>{
  const {g,m,advance,until}=dive()
  until(()=>m.plunge>=m.flight.closest+.42)
  g.press('KeyZ');g.press('Digit3')
  assert.ok(m.paired)
  until(()=>m.after>m.signal.duration-1)
  g.press('KeyF')
  const before=m.secondEcho.clone()
  advance(1.2)
  near(before.distanceTo(m.secondEcho),0)
  assert.equal(m.heard,Infinity);assert.equal(m.call,0)
  g.press('KeyF');until(()=>m.answer>.95)
  assert.ok(m.heardAgain>m.heard&&m.call===0)
  g.input.rewind=true;advance(1.4);g.input.rewind=false
  assert.equal(m.heard,Infinity);assert.equal(m.heardAgain,Infinity)
  assert.ok(m.echo.distanceTo(station)>50)
  until(()=>m.call>.95);until(()=>m.answer>.95)
  near(m.heardAgain-m.heard,m.beat+m.replyRay.duration-m.signal.duration,.02)
})

test('A late pilot sees the buffered pair at the glass, with the received interval unchanged',()=>{
  const {g,m,advance,until}=dive()
  until(()=>m.plunge>=m.flight.closest+.42)
  g.press('KeyZ');g.press('Digit3')
  g.input.focus=g.input.boost=false
  until(()=>m.heardAgain<Infinity,48)
  const a=m.heard,b=m.heardAgain
  advance(3)
  assert.equal(m.call+m.answer,0)
  assert.ok(g.pos.distanceTo(station)>1100)
  g.input.focus=g.input.boost=true
  until(()=>m.recorded&&m.call>.95)
  const first=g.now
  until(()=>m.answer>.95)
  near(g.now-first,b-a,.048)
  near(m.heard,a);near(m.heardAgain,b)
  until(()=>m.phase===5)
  g.press('KeyE')
  until(()=>m.complete,10)
})

test('HUD prompts support manual flight, G, touch cycling, standard pad chords and an approach behind the receiver',()=>{
  const keys:Record<string,string>={F:'KeyF',E:'KeyE',Grip:'KeyX',Fire:'KeyZ','1':'Digit1','2':'Digit2','3':'Digit3'}
  for(const mode of ['mouse','G','touch','pad','back','spatial']){
    const {g,m}=enter(),start=g.now,pad=new GamepadPilot(),v=V()
    const buttons=Array.from({length:17},()=>({pressed:false,value:0}))
    const dt=mode==='touch'?1/12:1/30
    if(mode==='back')g.pos.copy(station).addScaledVector(front,-134)
    if(mode==='touch'||mode==='spatial')g.motion=0
    g.aimAssist=mode!=='mouse'
    if(mode==='spatial')g.spatial={front:g.forward,right:g.right,fire:V(.42,-.2,.4),grip:V(-.4,-.2,.4)}
    let last='',read='',next=0,tap=0
    while(!m.complete&&g.now-start<340){
      if(m.hint!==last){last=m.hint;next=g.now+.39}
      if(g.now>=next)read=last
      const key=read.includes('Release [')?'':read.match(/\[(\w+)\]/)?.[1]??''
      const press=g.now>=tap&&read===last&&key in keys
      if(press)tap=g.now+.53
      Object.assign(g.input,actions())
      if(mode==='pad'){
        for(const button of buttons){button.pressed=false;button.value=0}
        const hit=(n:number)=>{buttons[n].pressed=true;buttons[n].value=1}
        hit(4)
        if(press){
          const chord:Record<string,number>={'1':2,'2':0,'3':1,E:2,Grip:6,Fire:7,F:12}
          if(/[123]/.test(key))hit(8)
          hit(chord[key])
        }
        if(key==='R')hit(14)
        const edges=pad.poll([{mapping:'standard',index:0,buttons,axes:[0,0,0,0]}])
        pad.merge(g.input)
        for(const code of edges)g.press(code)
      }else{
        if(mode==='mouse'){
          const {x,y,z}=v.subVectors(m.objective,g.pos)
          const yaw=angleDiff(g.yaw,Math.atan2(x,-z)),pitch=Math.atan2(y,Math.hypot(x,z))-g.pitch
          g.look(clamp(5*yaw,-1.7,1.7)*dt/AIM_RATE,-clamp(5*pitch,-1.41,1.41)*dt/AIM_RATE)
          if(!m.riding&&Math.abs(yaw)<.32&&g.distance>Math.max(38,m.targetRadius+2))g.input.forward=1
        }else{
          g.input.focus=mode!=='touch'||key==='G'
          g.input.boost=mode==='back'||read.includes('[Boost]')
        }
        g.input.rewind=key==='R';g.input.fast=key==='T'
        if(press)g.press(mode==='touch'&&/[123]/.test(key)?'KeyQ':keys[key])
      }
      g.advance(dt);g.cues.length=0
    }
    assert.ok(m.complete,mode+' stalled on '+m.task+' / '+m.hint)
  }
})

test('The optional film flight leaves progress untouched, holds both fragments in view and carries Alcyone clear',()=>{
  const {g,m}=enter()
  assert.equal(previewID('?chapter=penumbra'),'penumbra')
  assert.ok(previewFlights(route).some(c=>c.id==='penumbra'))
  assert.deepEqual(chaptersFor(route),chaptersFor({}))
  const log=new FlightLog(route,{getItem:()=>null,setItem:()=>assert.fail('Preview wrote a save')})
  const pilot=createPilot(m),start=g.now,legacy={...g.journey.legacy}
  const visited=new Set<number>()
  let gain=0,call=0,answer=0,response=0,frames=0,top=0
  let vx=0,vy=0,ax=0,ay=0
  const ray=V(),prev=V()
  for(let i=0;i<145*60&&!m.complete;i++){
    visited.add(m.phase)
    const yaw=g.yaw,pitch=g.pitch
    prev.copy(g.pos)
    pilot.tick(g,1/60)
    assert.ok(g.pos.equals(prev))
    g.advance(1/60);log.visit(g)
    const x=60*angleDiff(yaw,g.yaw),y=60*(g.pitch-pitch)
    const dx=60*(x-vx),dy=60*(y-vy)
    top=Math.max(top,Math.hypot(x,y))
    assert.ok(Math.hypot(dx,dy)<3.201)
    assert.ok(60*Math.hypot(dx-ax,dy-ay)<25.001)
    vx=x;vy=y;ax=dx;ay=dy
    if(m.phase===3&&g.stopped>0&&m.after>.25&&
      [m.dark,m.light,m.echo].every(p=>ray.subVectors(p,g.pos).normalize().dot(g.forward)>.9))frames++
    call=Math.max(call,m.call);answer=Math.max(answer,m.answer)
    gain=Math.max(gain,m.gain);response=Math.max(response,m.response)
    assert.ok(g.pos.length()>MASS*1.15&&g.pos.distanceTo(prev)<5)
    assert.ok(g.cues.every(c=>c.kind!=='impact'))
    g.cues.length=0
  }
  assert.deepEqual([...visited],[0,1,2,3,4,5,6])
  assert.ok(m.complete&&g.now-start>110&&g.now-start<137)
  assert.ok(frames>25&&top<1.22&&gain>.066&&response>.98)
  assert.ok(call>.98&&answer>.98&&m.heardAgain-m.heard>1.55)
  assert.ok(m.heard-m.arrival>22&&m.boat.distanceTo(station)>725)
  const boat=m.boat.clone()
  g.advance(1)
  assert.ok(boat.distanceTo(m.boat)>120&&boat.distanceTo(m.boat)<LIGHT)
  assert.equal(g.mission,m);assert.ok(g.journey.done.has('penumbra'))
  assert.deepEqual(g.journey.legacy,legacy);assert.equal(log.resume,undefined)
})
