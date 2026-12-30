import type {Game} from '../src/game'
import type {FlightPlan,Mission} from '../src/voyage/types'
import {mill,type Second} from '../src/voyage/second/sim'
import {actions} from '../src/flight'
import {clamp,angleDiff,V} from '../src/math'

const toward=V()
export class HarbourPilot implements FlightPlan {
  private phase=-1
  private start=0
  private release=0
  private tried=false
  private recovery=0
  constructor(readonly outcome:'rescue'|'loss'|'retry'='rescue',readonly waveBack=true){}
  tick(g:Game,dt:number){
    const m=g.mission as Second
    if(!m||m.id!=='second')return
    if(m.phase!==this.phase){this.phase=m.phase;this.start=g.now}
    const age=g.now-this.start
    const i=g.input
    Object.assign(i,actions())
    const focus=()=>{i.focus=true}
    const glance=()=>{
      toward.subVectors(m.objective,g.pos).normalize()
      const x=angleDiff(g.yaw,Math.atan2(toward.x,-toward.z)),y=Math.asin(clamp(toward.y,-1,1))-g.pitch
      g.look(clamp(x*4.5,-1.04,1.04)*dt/.00235,-clamp(y*4.5,-1,1)*dt/.00235)
    }
    if(m.phase<2){
      if(g.distance>4.7||!m.hideBearing)focus()
      else glance()
      if(m.phase===0&&age>1.47&&!g.stopped&&m.hideBearing)g.press('KeyF')
      if(this.waveBack&&m.phase===1&&m.waveAge>1.87&&!m.answered)g.press('KeyE')
      if(m.phase===1&&g.stopped<=0&&g.freezeCharge>.65)g.press('KeyF')
    }else if(m.phase===2){
      if(age>.39)focus()
      if(age>.39&&g.pos.distanceTo(mill)<12){
        if(!g.stopped&&g.freezeCharge>.48)g.press('KeyF')
        else if(g.mode===1&&!g.loan.owner)g.press('KeyE')
      }
    }else if(m.phase===3){
      if(!m.rotor.fired){
        focus()
        if(age>.31&&!m.rotor.armed){i.grab=true;g.press('Mouse2');this.release=g.now+.66}
        if(m.rotor.armed&&g.now<this.release)i.grab=true
        if(m.rotor.armed&&g.now>this.release+.37&&g.stopped)g.press('KeyF')
      }else if(age>2.21)focus()
    }else if(m.phase===4){
      if(age>1.14)focus()
    }else if(m.phase===5){
      if(m.committed){
        if(this.outcome==='loss')i.grab=true
        else if(age>4.48){i.rewind=true;this.tried=true;this.recovery=g.now+1.24}
      }else if(this.recovery>g.now)i.rewind=true
      else if(this.outcome==='rescue'||this.tried){
        if(g.distance>9)focus()
        else glance()
        if(age>1.89&&!g.stopped&&g.freezeCharge>.36)g.press('KeyF')
        if(age>2.56&&g.mode===1&&!g.loan.owner)g.press('KeyE')
      }else glance()
    }else if(m.phase===6){
      if(age>.84&&g.stopped)g.press('KeyF')
      if(age>1.93)focus()
    }
  }
}
export function createPilot(_mission:Mission):FlightPlan{return new HarbourPilot()}
