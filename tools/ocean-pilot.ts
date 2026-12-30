import type {Mission,FlightPlan} from '../src/voyage/types'
import type {Ocean} from '../src/voyage/ocean/sim'
import {actions} from '../src/flight'
import {V} from '../src/math'

// Only physical controls. Float beside the bell, let the breaker curl down
// to eye level and stay with the nursery through the city on the return.
export function createPilot(mission:Mission,save=true):FlightPlan{
  const m=mission as Ocean,ray=V()
  return {tick(g){
    const keys=g.input
    Object.assign(keys,actions())
    const t=g.now-m.since,d=g.pos.distanceTo(m.objective)
    const dot=ray.subVectors(m.objective,g.pos).normalize().dot(g.forward)
    keys.focus=true
    if(m.fault){keys.rewind=true;keys.focus=false;return}
    switch(m.phase){
      case 0:
        keys.focus=t>1.46
        keys.boost=t>2.42&&d>635
        break
      case 1:
        keys.fire=t>2.36&&dot>.985&&d<159&&m.sight>.78
        break
      case 3:
        if(g.mode!==1&&m.fall>=9.23&&g.freezeCharge>.64)g.press('KeyF')
        break
      case 4:
        keys.boost=t>1.14&&d>122
        if(dot>.97&&d<81)g.press('KeyE')
        break
      case 6:case 8:
        if(g.stopped&&t>1.36)g.press('KeyF')
        if(m.requiredAge===0&&g.age!==0&&t>1.88)g.press('Digit1')
        keys.grab=g.mode===0&&t>1.83&&dot>.975&&d<144&&m.split>.82
        break
      case 7:case 9:
        keys.grab=!m.lock
        break
      case 10:
        if(!save){keys.fire=d<79;break}
        if(dot>.96&&d<80){
          if(g.mode===1)g.press('KeyE')
          else if(g.freezeCharge>.69)g.press('KeyF')
        }
        break
      case 11:
        if(m.nurserySaved&&g.stopped)g.press('KeyF')
        break
      case 12:
        if(g.age!==1)g.press('Digit2')
        break
    }
  }}
}
