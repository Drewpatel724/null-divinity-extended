// Let go of automatic guidance as the wheel fires. From the same berth
// follow the launched weight through the spokes toward the far lock.
import {HarbourPilot} from './second-pilot'
import {V,clamp,angleDiff,smooth} from '../src/math'
import type {Game} from '../src/game'
import type {Second} from '../src/voyage/second/sim'
import type {FlightPlan,Mission} from '../src/voyage/types'

export function createPilot(_mission:Mission):FlightPlan{
  const nav=new HarbourPilot(),target=V()
  let at=-1
  return {tick(g:Game,dt:number){
    nav.tick(g,dt)
    const m=g.mission as Second
    if(m?.id!=='second'||m.phase!==3||!m.rotor.fired)return
    if(at<0)at=g.now
    const t=g.now-at
    if(t>3.78)return
    g.input.focus=false
    target.copy(m.weight).sub(g.pos).normalize()
    const x=angleDiff(g.yaw,Math.atan2(target.x,-target.z))
    const y=Math.asin(clamp(target.y,-1,1))-g.pitch
    const speed=.15+1.25*smooth(0,.48,t)
    g.look(clamp(x*5.7,-speed,speed)*dt/.00235,-clamp(y*5.7,-.63,.63)*dt/.00235)
  }}
}
