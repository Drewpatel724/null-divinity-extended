import {actions,AIM_RATE} from '../src/flight'
import type {Game} from '../src/game'
import {angleDiff,clamp,ease,V} from '../src/math'
import type {Mission,FlightPlan} from '../src/voyage/types'
import type {PhotonSea} from '../src/voyage/umbra/sim'

// Only normal flight inputs. Turn into each new bearing before committing
// thrust, allowing the changing location of the skiff to set the timing.
export function createPilot(mission:Mission):FlightPlan{
  const m=mission as PhotonSea
  const neutral=actions(),direction=V(),look=V()
  let phase=-1,since=0,close=0,speedX=0,speedY=0
  return {
    tick(g:Game,dt:number){
      const i=g.input
      Object.assign(i,neutral)
      if(phase!==m.phase){
        phase=m.phase;since=g.now
        close=speedX=speedY=0
      }
      const t=g.now-since
      if(!close&&(phase===4?m.lock>.93:g.distance<45))close=g.now
      const settled=close?g.now-close:0
      const aim=(p=m.objective,max=1.12)=>{
        const {x,y,z}=direction.subVectors(p,g.pos)
        const yaw=Math.atan2(x,-z),pitch=Math.atan2(y,Math.hypot(x,z))
        const k=ease(7,dt)
        speedX+=k*(clamp(angleDiff(g.yaw,yaw)*2.9,-max,max)-speedX)
        speedY+=k*(clamp((pitch-g.pitch)*2.88,-max,max)-speedY)
        g.look(speedX*dt/AIM_RATE,-speedY*dt/AIM_RATE)
      }
      if(phase===0){
        if(t<2.06)aim(m.objective,.41)
        else i.focus=true
        if(settled>1.13)g.press('KeyE')
      }else if(phase===1){
        if(t<.68)aim(look.set(0,72,0),.55)
        else if(t<2.66)aim()
        else i.focus=true
        if(settled>.73){i.grab=true;g.press('Mouse2')}
      }else if(phase===2){
        i.grab=!m.wound
        i.focus=true
      }else if(phase===3){
        if(t<1.5)aim()
        else i.focus=true
        if(m.coverage>.19&&m.coverage<.29)i.boost=true
      }else if(phase===4){
        if(t<4)aim(m.objective,.84)
        else i.focus=true
        if(settled>2.2){g.press('Mouse0');i.fire=true}
      }else if(phase===5){
        if(t<1.66)aim(m.packet,.73)
        else if(t<4.48)aim()
        else i.focus=true
        if(t>7.3&&t<11.8)i.boost=true
      }else i.focus=true
    }
  }
}
