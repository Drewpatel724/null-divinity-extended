import {AIM_RATE,actions} from '../src/flight'
import {angleDiff,clamp,ease,V} from '../src/math'
import type {Game} from '../src/game'
import type {Mission,FlightPlan} from '../src/voyage/types'
import {LENS,Palimpsest} from '../src/voyage/parallax/sim'

// Flies through normal controls. All staging is relative to the actual
// catch, seating or arrival, so a longer or shorter flight stays in sync.
export function createPilot(mission:Mission):FlightPlan{
  const m=mission as Palimpsest
  let phase=-1,since=0,close=0,speedX=0,speedY=0
  const idle=actions()
  return {
    tick(g:Game,dt:number){
      const i=g.input
      Object.assign(i,idle)
      if(phase!==m.phase){
        phase=m.phase
        since=g.now
        close=speedX=speedY=0
      }
      const t=g.now-since,dist=g.distance
      const near=dist<30||m.seated
      if(near&&!close)close=g.now
      const settled=close?g.now-close:0
      const aim=(p=m.objective,max=1.24)=>{
        const {x,y,z}=p.clone().sub(g.pos)
        const yaw=Math.atan2(x,-z),pitch=Math.atan2(y,Math.hypot(x,z))
        const k=ease(9,dt)
        speedX+=k*(clamp(angleDiff(g.yaw,yaw)*3.37,-max,max)-speedX)
        speedY+=k*(clamp((pitch-g.pitch)*3.22,-max,max)-speedY)
        g.look(speedX*dt/AIM_RATE,-speedY*dt/AIM_RATE)
      }
      const follow=(delay:number,cap=1.24)=>{
        if(t<delay)aim(m.objective,cap)
        else i.focus=true
      }
      if(!phase){
        if(t>1.31&&g.age!==0)g.press('Digit1')
        if(t>.46)follow(2.51,.52)
        if(t>4.55&&t<6.7)i.boost=true
        if(settled>.67)g.press('Mouse2')
      }else if(phase===1||phase===4){
        if(t>.29)follow(1.83,.97)
        if(t>2.79&&t<3.48)i.strafe=phase===1?.52:-.46
      }else if(phase===2||phase===5){
        i.focus=true
        if(m.seated&&settled>.84)g.press('KeyQ')
      }else if(phase===3){
        if(t>1.66)follow(3.97)
        if(t>4.74&&t<5.93)i.boost=true
        if(settled>.54){
          i.rewind=true
          if(m.shutter>.99&&settled>2.76)g.press('Mouse2')
        }
      }else if(phase===6){
        if(t>1.38)follow(3.74)
      }else if(phase===7){
        i.focus=true
        if(m.aligned&&Math.abs(m.playback)<.001&&g.stopped<=0)g.press('KeyF')
        if(m.aligned&&g.stopped>0&&g.stopped<3.33)g.press('KeyE')
      }else if(phase===8){
        if(t<.53)aim(LENS)
        else if(t<3.14)aim(V(0,27,-505),1.39)
        else i.focus=true
        if(t>5.63&&dist>160)i.boost=true
      }else if(phase===9){
        i.focus=true
        if(t>1.12&&dist>410)i.boost=true
        if(dist<33&&t>3.35)g.press('KeyE')
      }
    }
  }
}
