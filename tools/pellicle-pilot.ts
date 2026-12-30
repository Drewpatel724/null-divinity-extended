import {actions,AIM_RATE} from '../src/flight'
import {V,angleDiff,clamp,ease} from '../src/math'
import type {FlightPlan,Mission} from '../src/voyage/types'
import type {Pellicle} from '../src/voyage/pellicle/sim'

export function createPilot(mission:Mission):FlightPlan{
  const m=mission as Pellicle
  let phase=-1,t=0,lateral=0,vertical=0,steady=0,frozen=false
  const offset=V(),idle=actions()
  return {tick(g,dt){
    if(m.phase!==phase){t=0;phase=m.phase}
    t+=dt
    const i=g.input
    Object.assign(i,idle)
    if(m.complete)return
    const look=(cap:number,rate=2.4)=>{
      const d=offset.subVectors(m.objective,g.pos)
      const x=angleDiff(g.yaw,Math.atan2(d.x,-d.z))
      const y=Math.atan2(d.y,Math.hypot(d.x,d.z))-g.pitch
      const k=ease(7,dt)
      lateral+=k*(clamp(x*rate,-cap,cap)-lateral)
      vertical+=k*(clamp(y*rate,-cap,cap)-vertical)
      g.look(lateral*dt/AIM_RATE,-vertical*dt/AIM_RATE)
    }
    if(phase===0){
      if(t>1.1&&t<4.3)look(.34)
      i.forward=t>.68?1:0
      i.focus=t>=4.3
      i.boost=t>6.65&&t<12.98
    }else if(phase===1){
      look(.48)
      i.forward=1
      i.fire=t>.407&&t<.57
      if(t>1.48)g.press('KeyE')
    }else if(phase===2){
      i.focus=true
      if(!frozen&&m.echo>0&&m.offset<143){
        g.press('KeyF')
        frozen=true
      }
      if(m.missed)g.press('KeyE')
      i.grab=m.offset<90
    }else if(phase===3){
      if(g.mode===1&&t>.32)g.press('KeyF')
      if(t<2.1)look(.94)
      else i.focus=true
      i.boost=t>5.88&&t<10.19
      if(g.distance<59)i.grab=true
    }else if(phase===4){
      i.focus=true
      steady=m.tuned?steady+dt:0
      i.grab=steady<.79
    }else if(phase===5){
      if(t<2.61)look(.89)
      else i.focus=true
    }else if(phase===6){
      i.focus=true
      if(g.age!==2&&t>6.27)g.press('Digit3')
    }else{
      i.focus=true
      i.boost=m.passage>.304&&m.passage<.606
    }
  }}
}
