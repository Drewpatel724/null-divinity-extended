// Optional camera flight. Call before the regular Pelagos pilot and skip
// that pilot only on frames consumed here. All motion is normal thrust
// and look input. The three taps are edges, as on a physical controller.
import type {Game} from '../src/game'
import {actions,AIM_RATE} from '../src/flight'
import {V,angleDiff,clamp,ease,mix,smooth} from '../src/math'
import type {Mission} from '../src/voyage/types'
import {mount} from '../src/voyage/pelagos/frame'
import {windowCentre} from '../src/voyage/pelagos/signal'

export function lampFlight(m:Mission):(g:Game,dt:number)=>boolean{
  const idle=actions(),steer=V(),target=V()
  const phrase=[19.25,19+16/24,20+7/24]
  let t=0,index=0,pan=0,tilt=0,done=false
  return (g,dt)=>{
    if(done||m.id!=='pelagos'||m.phase!==0||m.complete||g.mission!==m)return false
    const i=g.input
    Object.assign(i,idle)
    const near=1-smooth(2.1,14,g.pos.distanceTo(windowCentre))
    const inspect=smooth(12.1,15.62,t)*(1-smooth(22.87,25.02,t))
    const model=smooth(22.97,24.81,t)
    const retreat=smooth(25.18,26.83,t)
    const rejoin=smooth(26.03,28.48,t)
    const location=(x:number,y:number,z:number)=>target.set(x,y,z).applyQuaternion(mount).add(windowCentre)
    const aim=location(-.061+.487*model+.097*inspect,.169*near-.046*model-.078*inspect,-.62+.357*inspect)
      .lerp(m.objective,rejoin).sub(g.pos)
    const yaw=angleDiff(g.yaw,Math.atan2(aim.x,-aim.z))
    const pitch=Math.atan2(aim.y,Math.hypot(aim.x,aim.z))-g.pitch
    const cap=mix(.45,1.31,retreat)*smooth(.91,1.63,t)
    const k=ease(9,dt)
    pan+=k*(clamp(yaw*4.31,-cap,cap)-pan)
    tilt+=k*(clamp(pitch*4.31,-cap,cap)-tilt)
    g.look(pan*dt/(AIM_RATE*g.sensitivity),-tilt*dt/(AIM_RATE*g.sensitivity))

    // A slow dolly across the window, then back out along its normal.
    // The lateral traverse only begins once the tug's hull is clear.
    const traverse=smooth(26.29,28.39,t)
    steer.copy(location(-.082-.382*inspect+.398*model+38.1*traverse,.093+.312*inspect-3.15*traverse,
      1.47+14.1*retreat+17.4*traverse)).sub(g.pos)
    steer.multiplyScalar(mix(.91,3.4,retreat)*smooth(1.77,2.29,t)/34).clampLength(0,1)
    i.forward=clamp((steer.x*g.forward.x+steer.z*g.forward.z)/(1-g.forward.y*g.forward.y),-1,1)
    i.strafe=steer.dot(g.right)
    i.lift=clamp(steer.y-i.forward*g.forward.y,-1,1)

    const age=t<15.18?1:t<18.16?0:t<20.57?1:t<26.34?2:0
    if(g.age!==age)g.press('Digit'+(age+1))
    if(index<phrase.length&&t+1e-7>=phrase[index]){
      i.absorb=true
      g.press('KeyE')
      index++
    }
    t+=dt
    if((t>28.6&&g.distance<57&&Math.hypot(yaw,pitch)<.031)||t>31){
      Object.assign(i,idle)
      done=true
      return false
    }
    return true
  }
}
