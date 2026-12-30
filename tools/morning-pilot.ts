import type {Game} from '../src/game'
import type {FlightPlan,Mission} from '../src/voyage/types'
import type {Morning} from '../src/voyage/morning/sim'
import {actions} from '../src/flight'
import {V,angleDiff,clamp} from '../src/math'

const toward=V()
export class MorningPilot implements FlightPlan{
  private phase=-1
  private since=0
  private glance=false
  constructor(readonly retain=false){}
  tick(g:Game,dt:number){
    const m=g.mission as Morning
    if(!m||m.id!=='morning')return
    const i=g.input
    Object.assign(i,actions())
    if(m.phase!==this.phase){this.phase=m.phase;this.since=g.now}
    const t=g.now-this.since
    const look=(pace=1)=>{
      const d=toward.subVectors(m.objective,g.pos).normalize()
      const h=angleDiff(g.yaw,Math.atan2(d.x,-d.z)),v=Math.asin(clamp(d.y,-1,1))-g.pitch
      g.look(clamp(3*h,-1,1)*pace*dt/.00235,-clamp(3*v,-1,1)*pace*dt/.00235)
    }
    if(m.phase===0){
      i.focus=t>2.31
      if(g.distance<9&&!g.stopped)g.press('KeyF')
      if(g.mode===1&&!g.loan.owner&&g.stopped<9)g.press('KeyE')
    }else if(m.phase===1){
      look()
      if(t>.91&&g.stopped)g.press('KeyF')
    }else if(m.phase===2){
      i.focus=t>1.68&&g.distance>4.24
      if(g.distance<5){
        look()
        if(t>9&&!this.glance){g.press('KeyE');this.glance=true}
        if(t>11.61){i.grab=true;g.press('Mouse2')}
      }
    }else if(m.phase===3){
      i.focus=t>1.4
    }else if(m.phase===4){
      i.focus=true
      if(t>1.36)g.press('KeyE')
    }else if(m.phase===5)look(.62)
    else if(m.phase===6){
      i.focus=true
      if(t>2.2){if(this.retain)i.grab=true;else i.absorb=true}
    }else if(m.phase===7){
      look(.33)
      if(this.retain&&m.rise>15.4&&m.rise<15.5&&!g.stopped&&!this.glance){this.glance=true;g.press('KeyF')}
    }
  }
}
export function createPilot(_m:Mission):FlightPlan{return new MorningPilot()}
