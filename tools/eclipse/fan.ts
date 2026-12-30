import {AIM_RATE,actions} from '../../src/flight'
import {V,smooth,angleDiff} from '../../src/math'
import type {Mission,FlightPlan} from '../../src/voyage/types'
import type {Penumbra} from '../../src/voyage/penumbra/sim'

// Enter with U, arc towards the point where the rim dips through the
// disk. The projectiles themselves are the only moving camera targets.
export function createPilot(mission:Mission):FlightPlan{
  const m=mission as Penumbra,idle=actions(),target=V()
  let j=0
  return {tick(g,dt){
    const t=j*dt
    const i=g.input
    Object.assign(i,idle)
    i.grab=t>.4&&t<3.52
    const x=smooth(0,2.18,t),y=smooth(5.2,9.24,t)
    const yaw=-.106+.309*x-.212*y,pitch=-.435+.042*x+.094*y
    g.look(angleDiff(g.yaw,yaw)/AIM_RATE/g.sensitivity,(g.pitch-pitch)/AIM_RATE/g.sensitivity)
    if(j===143){
      i.fire=true
      g.press('Mouse0')
    }
    if(t>3.51&&t<17.21){
      i.strafe=-.92
      i.lift=.316
      i.boost=true
    }
    if(t>3.52&&t<29.11)i.fast=true
    j++
  }}
}
