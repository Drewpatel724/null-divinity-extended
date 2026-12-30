import { actions,AIM_RATE } from '../src/flight'
import { V,angleDiff,clamp,ease } from '../src/math'
import type { FlightPlan,Mission } from '../src/voyage/types'
import type { Pelagos } from '../src/voyage/pelagos/sim'

export function createPilot(mission:Mission):FlightPlan{
  const m=mission as Pelagos
  let phase=-1,t=0,frozen=false,stable=0,focusTime=0
  let lateral=0,vertical=0
  const offset=V(),idle=actions()
  return {tick(g,dt){
    if(m.phase!==phase){t=0;phase=m.phase}
    t+=dt
    const i=g.input
    Object.assign(i,idle)
    if(m.complete)return
    const look=(cap:number,rate=2.75)=>{
      const d=offset.subVectors(m.objective,g.pos)
      const x=angleDiff(g.yaw,Math.atan2(d.x,-d.z))
      const y=Math.atan2(d.y,Math.hypot(d.x,d.z))-g.pitch
      const k=ease(8,dt)
      lateral+=k*(clamp(x*rate,-cap,cap)-lateral)
      vertical+=k*(clamp(y*rate,-cap,cap)-vertical)
      g.look(lateral*dt/AIM_RATE,-vertical*dt/AIM_RATE)
    }
    if(phase===0){
      if(t>.95&&t<3.96)look(.41)
      i.forward=t>1.91?1:0
      i.focus=t>3.95
      if(g.distance<229&&g.age!==0)g.press('Digit1')
      if(g.distance<60)i.fire=true
    }else if(phase===1){
      i.focus=true
      if(t>.78&&g.age!==1)g.press('Digit2')
      if(t>1.86&&g.distance<87)i.grab=true
    }else if(phase===2){
      if(t<2.46)look(.77,2.41)
      else i.focus=true
      if(!frozen&&g.distance<94&&g.mode===0){g.press('KeyF');frozen=true}
      stable=m.ready?stable+dt:0
      i.grab=stable<.73
    }else if(phase===3){
      if(g.mode===1&&t>.35)g.press('KeyF')
      if(t>.55&&t<1.9)look(.96)
      if(t>1.79)i.grab=i.focus=true
    }else if(phase===4){
      if(g.age!==2&&t>1.72)g.press('Digit3')
      if(t>.66&&t<3.4)look(.83)
      if(m.focusing){
        focusTime+=dt
        if(focusTime<3.35)look(1.14,2.37)
        else i.focus=true
        if(focusTime>4.66)g.press('KeyE')
      }else if(t>=3.4)i.focus=true
    }
  }}
}
