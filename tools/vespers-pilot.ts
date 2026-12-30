import {actions} from '../src/flight'
import type {Mission,FlightPlan} from '../src/voyage/types'
import type {Vespers} from '../src/voyage/vespers/sim'
import {V} from '../src/math'

export function createPilot(mission:Mission):FlightPlan{
  const m=mission as Vespers,direction=V()
  return {
    tick(g){
      const keys=g.input,d=g.pos.distanceTo(m.objective)
      const facing=direction.subVectors(m.objective,g.pos).normalize().dot(g.forward)
      Object.assign(keys,actions())
      keys.focus=true
      if(m.fault!=='none'){
        if(m.phase===7)keys.boost=true
        else keys.rewind=true
        return
      }
      switch(m.phase){
        case 0:keys.absorb=d<153;break
        case 3:keys.fire=m.open>.76&&d<204&&facing>.986;break
        case 6:keys.grab=facing>.92&&m.orbit.high<460;break
        case 7:
          if(m.course.eta<2.8&&g.stopped<=0)g.press('KeyF')
          keys.boost=m.course.eta<11
          break
        case 8:
          if(g.mode===1&&m.course.eta>3.4)g.press('KeyF')
          keys.fast=m.course.eta>5.7
          keys.fire=m.course.eta<3&&facing>.986
          break
        case 10:keys.absorb=d<65;break
        case 11:keys.focus=false;break
      }
    }
  }
}
