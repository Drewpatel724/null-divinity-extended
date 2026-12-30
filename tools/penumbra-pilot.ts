import type {Vector3} from 'three'
import type {Game} from '../src/game'
import {AIM_RATE,actions} from '../src/flight'
import {V,angleDiff,clamp,ease,smooth} from '../src/math'
import type {Mission,FlightPlan} from '../src/voyage/types'
import {type Penumbra,station,injector,front,rail,home} from '../src/voyage/penumbra/sim'

// A single, continuous first-person flight. The camera is always the suit
// camera. The pilot can strafe along the rail while looking past its rim.
export function createPilot(mission:Mission):FlightPlan{
  const m=mission as Penumbra,neutral=actions()
  const aim=V(),track=V(),normal=V(),far=V(),goal=V(),origin=V()
  const berth=station.clone().addScaledVector(front,74)
  let ax=0,ay=0,vx=0,vy=0,held=-1,ignition=false,entry=-1,phase=-1,separated=-1
  return {tick(g:Game,dt:number){
    const i=g.input
    Object.assign(i,neutral)
    if(m.phase!==phase){phase=m.phase;entry=g.now}
    const t=g.now-entry
    const look=(target:Vector3,other=target,weight=0,limit=1.18)=>{
      aim.subVectors(target,g.pos).normalize()
      if(weight)aim.lerp(normal.subVectors(other,g.pos).normalize(),weight).normalize()
      const yaw=Math.atan2(aim.x,-aim.z),pitch=Math.atan2(aim.y,Math.hypot(aim.x,aim.z))
      const dx=angleDiff(g.yaw,yaw),dy=pitch-g.pitch
      const speed=Math.min(5.1,limit/Math.max(.0001,Math.hypot(dx,dy)))
      // Slew the turn acceleration itself as a new objective takes
      // over. Bound the two axes together, in rad/s² and rad/s³.
      const x=dx*speed-vx,y=dy*speed-vy
      const gain=Math.min(ease(10.2,dt)/dt,3.2/Math.max(.00001,Math.hypot(x,y)))
      const jx=x*gain-ax,jy=y*gain-ay
      const change=Math.min(1,25*dt/Math.max(.00001,Math.hypot(jx,jy)))
      ax+=jx*change;ay+=jy*change
      vx+=ax*dt;vy+=ay*dt
      g.look(vx*dt/AIM_RATE/g.sensitivity,-vy*dt/AIM_RATE/g.sensitivity)
    }
    // Manual thrust uses the current horizontal starboard axis, forward
    // vector and world vertical. Solve for the three stick components.
    const fly=(target:Vector3,stop=0,next?:Vector3)=>{
      const d=track.subVectors(target,g.pos).length()
      if(d<=stop)return
      i.boost=!stop||d>stop+54
      track.normalize()
      if(next&&d<138){
        normal.subVectors(next,target).normalize()
        track.lerp(normal,.61*(1-smooth(51,138,d))).normalize()
      }
      const a=track.dot(g.right)
      const b=(track.x*g.forward.x+track.z*g.forward.z)/Math.max(.06,1-g.forward.y**2)
      const c=track.y-b*g.forward.y
      const s=clamp((d-stop)/14)/Math.max(1,Math.abs(a),Math.abs(b),Math.abs(c))
      i.strafe=a*s;i.forward=b*s;i.lift=c*s
    }
    if(phase===0){
      const d=g.pos.distanceTo(station)
      look(station,origin,.69*(1-smooth(1.1,13,t)),.49)
      fly(station,76)
      if(d<348&&g.age!==0)g.press('Digit1')
      if(d<126&&!g.stopped)g.press('KeyF')
      if(d<83&&g.stopped>0&&!g.loan.owner)g.press('KeyE')
    }else if(phase===1){
      if(g.stopped&&t>.24)g.press('KeyF')
      const d=g.pos.distanceTo(m.objective)
      if(m.leg===0)look(rail[0],rail[1],1-.56*smooth(59,258,d),.88)
      else if(m.leg===1)look(rail[1],injector,.26+.74*(1-smooth(67,363,d)),.99)
      else look(injector,origin,.37*smooth(184,616,d),.74)
      fly(m.objective,m.leg===2?83:0,rail[m.leg+1])
      if(m.leg===2){
        if(g.age!==1&&d<407)g.press('Digit2')
        if(d<91){i.grab=true;g.press('Mouse2')}
      }
    }else if(phase===2){
      const p=m.plunge
      const remaining=m.flight.closest+.5-p
      const align=smooth(1.8,6.7,p)*(1-smooth(15,21,p))
      look(m.seed,origin,.39*align,1.08)
      if(m.fault){i.rewind=true;held=-1;ignition=false;return}
      if(p<8.5&&p>6.8)i.inspect=true
      if(m.ready&&remaining<.061){
        if(held<0){g.press('KeyF');held=g.now}
        if(g.now-held>.73){
          if(g.stopped)g.press('KeyF')
          if(remaining<=dt*.64&&!ignition){i.fire=true;g.press('Mouse0');ignition=true}
        }
      }
    }else if(phase===3){
      const u=m.after
      // Stop just after separation, while the photon and the carrier
      // still fit in the same field of view. Fly across their fan.
      if(separated<0&&u>=.331){g.press('KeyF');separated=g.now}
      const frozen=separated<0?0:g.now-separated
      if(frozen>=1.68&&g.stopped)g.press('KeyF')
      if(g.stopped)i.strafe=.59*(1-smooth(.7,1.48,frozen))
      const both=smooth(.03,.34,u)*(1-smooth(.82,1.84,frozen))
      look(m.light,m.dark,.52*both,.9)
      if(u>3.62&&g.age!==2)g.press('Digit3')
    }else if(phase===4){
      const remaining=m.signal.duration-m.after
      fly(home[m.leg],m.leg===home.length-1?76:0,home[m.leg+1])
      if(m.leg===0){
        // Watch the carrier hit the receiver. Bank past the outer rim
        // under full thrust, turning back to see the slower signal.
        if(t<9.8)look(m.light,home[0],.32*smooth(1,7,t)*(1-smooth(8,9.8,t)),1.06)
        else{
          const u=smooth(10,17,t)
          goal.copy(origin).sub(g.pos).normalize()
          far.copy(station).sub(g.pos).normalize()
          const a=Math.atan2(far.x,-far.z)
          const b=Math.atan2(goal.x,-goal.z)
          const yaw=a+u*angleDiff(a,b)
          const pitch=far.y*(1-u)+goal.y*u
          goal.set(Math.sin(yaw),pitch,-Math.cos(yaw)).add(g.pos)
          look(goal,goal,0,.69)
        }
      }else if(m.leg===1)look(origin,station,.65*(1-smooth(60,406,g.distance)),.74)
      else if(m.leg===2)look(station,origin,.35*smooth(2,5,remaining),1.19)
      else look(berth.distanceTo(g.pos)>47?station:m.boat)
    }else if(phase===5){
      look(m.boat)
      if(t>.86)g.press('KeyE')
    }else{
      look(m.boat,m.boat,0,1.85)
      i.forward=-.44*smooth(.15,1,t)*(1-smooth(2.2,3.1,t))
    }
  }}
}
