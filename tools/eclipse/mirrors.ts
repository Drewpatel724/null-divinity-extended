import type {Game} from '../../src/game'
import {actions,AIM_RATE} from '../../src/flight'
import {V,angleDiff,clamp,smooth} from '../../src/math'
import type {FlightPlan,Mission} from '../../src/voyage/types'
import type {Penumbra} from '../../src/voyage/penumbra/sim'
import {station,front,up,right} from '../../src/voyage/penumbra/course'
import {projection,exposure} from '../../src/voyage/penumbra/circuit'
import {Helm,passage} from './continuation-flight'
import {createPilot as transit} from './transit'

// The first 134 seconds are the complete Alcyone flight, including the
// outward pan after the launch. Frame zero follows the first advance.
export const transitFrames=8040
export const mirrorsFrames=11100
const send=5.4

// Sightings in the receiver's frame, in metres. Climb over a leaf to send
// a view of the hole, follow the two rays above the crown of the sail, then
// bank down in front of the first glass before crossing to the second.
const marks:[number,number,number,number][]=[
  [0,61,22,88],[1.25,96,59,108],[2.85,195,130,133],[4.6,271,183,151],
  [5.6,275,200,156],[7.5,252,234,149],[8.4,235,249,144],
  [9.6,192,296,143],[12.1,31,345,154],[14.3,-115,307,151],
  [15.8,-177,240,142],[17.8,-140,102,165],[19.35,-53,39,158],
  [20.2,-42,24,139],[21.1,-35,18,127],[22.8,-25,10,124],
  [24.4,-14,8,129],[26.1,8,10,139],[27.6,24,13,139],
  [29.4,24,16,140],[30.4,17,16,142],[32.9,-5,12,142],
  [35.4,-12,8,140],[36.2,-10,8,139],[38.2,-4,10,138],
  [40.7,0,14,140],[43.2,4,18,148],[45.5,4,21,157],
  [47,12,23,147],[48,28,24,129],[49.7,53,32,96],
  [51,71,38,77],[53,124,48,74]
]
const route=passage(marks.map(([t,x,y,z])=>[t,station.x+x,station.y+y*up.y+z*front.y,station.z+y*up.z+z*front.z]))

export function createPilot(mission:Mission):FlightPlan{
  const m=mission as Penumbra,flight=transit(mission),loop=m.last
  const helm=new Helm(),idle=actions()
  const origin=V(),target=V(),ray=V(),direction=V()
  let n=0,began=-1,previousYaw=0,previousPitch=0,vx=0,vy=0,ax=0,ay=0
  let fired=0,hold=-1,replayed=false,lend=-1,retry=-1,locked=-1

  return {tick(g:Game,dt:number){
    if(n++<transitFrames||!m.complete){
      previousYaw=g.yaw;previousPitch=g.pitch
      flight.tick(g,dt)
      return
    }
    if(began<0){
      began=g.now
      vx=angleDiff(previousYaw,g.yaw)/dt;vy=(g.pitch-previousPitch)/dt
    }
    const t=g.now-began,i=g.input
    Object.assign(i,idle)

    if(!loop.active&&t>=send-1e-7)g.press('KeyE')
    if(loop.step===1){
      // The wrist and the second discharge will later occupy opposite
      // panes. Each edge precedes a 25 Hz camera sample by a few ms.
      const u=loop.exposureTime
      i.inspect=u>.13&&u<1.28
      if(fired===0&&u>=1.58||fired===1&&u>=2.46){
        i.fire=true;g.press('Mouse0');fired++
      }
    }else if(loop.step===2){
      const [a,b]=loop.times!
      i.fast=t>send+exposure+.3&&loop.time<a-1.12||loop.time>a+3.4&&loop.time<b-1.07
    }else if(loop.tuning){
      const gold=loop.samples[1],flash=gold>=2.48-dt*loop.rate*.5
      if(hold<0){
        if(flash){g.press('KeyF');hold=g.now}
      }else if(!replayed){
        // Walk both recordings backwards through the launch of each
        // lance. Repeat the stop on the same event, now in the Past.
        if(g.now-hold>.92){
          if(gold>.15)i.rewind=true
          else replayed=true
        }
      }else{
        if(g.age!==0&&gold>.29)g.press('Digit1')
        if(flash&&!g.stopped){g.press('KeyF');lend=g.now+.78}
        if(g.stopped&&g.now>=lend&&g.now>=retry&&!g.loan.owner){
          g.press('KeyE');retry=g.now+.31
        }
      }
    }else if(loop.step===4){
      if(locked<0)locked=g.now
      const age=g.now-locked
      if(age>.47&&g.age!==1)g.press('Digit2')
      if(age>1.26&&g.stopped)g.press('KeyF')
      if(age>1.8&&!g.stopped&&loop.samples[1]<.22&&g.now>=retry){
        g.press('KeyE');retry=g.now+.26
      }
    }else if(!loop.active&&t>2.33&&g.age!==1)g.press('Digit2')

    // Interpolate bearings, not points. The departing boat, near glass
    // and distant shadow differ in range by two orders of magnitude.
    let yaw=0,pitch=0
    function look(at:Game['pos'],fraction=1){
      const d=direction.subVectors(at,g.pos)
      yaw+=angleDiff(yaw,Math.atan2(d.x,-d.z))*fraction
      pitch+=(Math.atan2(d.y,Math.hypot(d.x,d.z))-pitch)*fraction
    }
    look(origin)
    const sweep=smooth(send-.51,send+exposure+.65,t)
    yaw+=-.19+.34*sweep
    pitch+=.085-.15*sweep+.14*smooth(send+.8,send+2.28,t)*smooth(send+4.33,send+2.53,t)
    if(t<send){
      const h=yaw,v=pitch
      look(m.boat)
      yaw+=angleDiff(yaw,h)*smooth(0,send,t)
      pitch+=(v-pitch)*smooth(0,3.68,t)-.26*smooth(0,2,t)*smooth(4.85,2,t)
    }
    if(loop.paths&&t<20.6){
      const q=loop.time,f=smooth(1.1,4.6,q)
      look(loop.paths[0].at(q,ray),f)
      look(loop.paths[1].at(q,ray),.5*f*smooth(27,17,q))
    }
    const centre=smooth(23.4,27.4,t)
    target.copy(projection).addScaledVector(up,-3.7*smooth(40.35,38.2,t))
    target.x+=-30*(1-centre)+.4*centre*(g.pos.x-projection.x)*smooth(40.35,38.2,t)
    if(loop.step>=5){
      // Lead the ascent by the response time of the suit. Aim above
      // the fold as the near wing opens, then fly between two leaves.
      const age=loop.lensAge+.21,flight=clamp((age-6.54)/11)
      const wing=flight*flight*(1.46-.46*flight)
      const lift=4*smooth(.1,1,age)+4*smooth(4.8,7.3,age)*smooth(9.9,7.7,age)
      target.addScaledVector(front,14*smooth(1,4,age)-42*wing)
        .addScaledVector(up,16*smooth(1.6,7,age)+979*wing+lift)
        .addScaledVector(right,-863*wing)
    }
    look(target,smooth(14.85,20.6,t))
    // Preserve the angular velocity from transit. Bound the slew, its
    // acceleration and its jerk even during the turn around the sail.
    const dx=angleDiff(g.yaw,yaw),dy=pitch-g.pitch
    const gain=4.6/Math.pow(1+(4.6*Math.hypot(dx,dy)/.96)**4,.25)
    const x=gain*dx-vx,y=gain*dy-vy
    const k=9/Math.sqrt(1+(9*Math.hypot(x,y)/2.24)**2)
    const jx=k*x-ax,jy=k*y-ay
    const s=Math.min(1,12*dt/Math.max(.0001,Math.hypot(jx,jy)))
    ax+=jx*s;ay+=jy*s
    vx+=ax*dt;vy+=ay*dt
    g.look(vx*dt/AIM_RATE/g.sensitivity,-vy*dt/AIM_RATE/g.sensitivity)
    helm.run(g,route,t,t<4.13||t>8.45&&t<20.3)
  }}
}
