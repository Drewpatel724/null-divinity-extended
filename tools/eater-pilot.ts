import {actions} from '../src/flight'
import type {Mission,FlightPlan} from '../src/voyage/types'
import type {Eater} from '../src/voyage/eater/sim'
import {V} from '../src/math'

export function createPilot(mission:Mission,save=true):FlightPlan{
  const m=mission as Eater,ray=V()
  return {tick(g){
    const i=g.input,d=g.pos.distanceTo(m.objective)
    const facing=ray.subVectors(m.objective,g.pos).normalize().dot(g.forward)
    Object.assign(i,actions())
    i.focus=true
    switch(m.phase){
      case 1:i.grab=d<180&&facing>.95&&m.speed<125;break
      case 2:if(m.fault)i.rewind=true;else if(g.mode===1)g.press('KeyF');break
      case 7:case 8:
        if(m.phase===8&&g.stopped&&g.age!==0)g.press('KeyF')
        else if(d<114&&facing>.95){
          if(m.phase===7&&!save)i.fire=true
          else if(m.phase===8&&g.age!==0)g.press('Digit1')
          else if(!g.stopped&&g.freezeCharge>.4)g.press('KeyF')
          else if(g.stopped&&!g.loan.owner)g.press('KeyE')
        }
        break
      case 9:case 10:
        if(g.stopped)g.press('KeyF')
        else if(g.age!==2)g.press('Digit3')
        else if(m.phase===10&&d<166&&m.flux>.36)i.rewind=true
        break
      case 11:
        if(g.age!==1)g.press('Digit2')
        else if(d<163&&facing>.969)i.fire=true
        break
      case 12:if(g.stopped)g.press('KeyF');break
    }
  }}
}
