import {actions,AIM_RATE} from '../src/flight'
import {V,angleDiff,clamp,ease,smooth} from '../src/math'
import {cradle,sun} from '../src/voyage/eater/assist'
import {lips,thorn,bulb,egg,heart,bypass,root} from '../src/voyage/eater/anatomy'
import type {Mission,FlightPlan} from '../src/voyage/types'
import type {Eater} from '../src/voyage/eater/sim'
import type {Vector3} from 'three'

// Each point is a desired flight position. The pilot corrects course with
// strafe, lift and forward thrust. The suit is free to miss a mark.
const approach=[
  [0,-387,127,925],[3.8,-495,123,791],[8,-395,43,371],
  [11,-195,11,198],[13.4,-103,21,160],[16,-57,31,138],
  [19.33,-36,35,57],[22,-38,10,-124],[24,-42,3,-295],
  [26,-61,-22,-445],[28,-45,-55,-630],
  [29.62,-27,-82,-772],[32,27,-44,-981],[34.82,49,-15,-1218],
  [37.2,-35,44,-1432],[39.65,-26,18,-1610],[42.25,4,-19,-1740],
  [44.44,56,-24,-1751],[46.15,92,-12,-1755],[48.5,116,24,-1820],
  [50.4,95,31,-1932],
  [52.3,61,49,-2043],[54.25,17,18,-2093],[58,-62,18,-2090],
  [60.2,-132,-5,-2154],[64.5,-64,-27,-2377],[67.5,-38,-27,-2475],
  [71.15,-5,14,-2618],[75,-53,-11,-2672],[78,-91,-34,-2752]
]
function path(out:Vector3,points:number[][],t:number){
  let j=0
  const last=points.length-1
  while(j+1<last&&points[j+1][0]<t)j++
  const a=points[Math.max(0,j-1)],b=points[j],c=points[j+1],d=points[Math.min(last,j+2)]
  const h=c[0]-b[0],u=clamp((t-b[0])/h)
  for(let k=1;k<4;k++){
    const v0=j?(c[k]-a[k])/(c[0]-a[0]):0
    const v1=j+1<last?(d[k]-b[k])/(d[0]-b[0]):0
    const drift=h*u*(1-u)*((1-u)*v0-u*v1)
    out.setComponent(k-1,b[k]+(c[k]-b[k])*u*u*(3-2*u)+drift)
  }
  return out
}
export function createPilot(mission:Mission):FlightPlan{
  const m=mission as Eater,neutral=actions(),frame=V(),line=V(),course=V(),delta=V(),gaze=V()
  let clock=0,pan=0,tilt=0,shot=false
  return {tick(g,dt){
    clock+=dt
    const i=g.input
    Object.assign(i,neutral)
    if(m.complete)return
    const t=clock
    const look=(at:Vector3)=>{
      delta.subVectors(at,g.pos)
      const yaw=angleDiff(g.yaw,Math.atan2(delta.x,-delta.z))
      const pitch=Math.atan2(delta.y,Math.hypot(delta.x,delta.z))-g.pitch
      const k=ease(11,dt)
      pan+=k*(clamp(yaw*4,-.43,.43)-pan)
      tilt+=k*(clamp(pitch*4,-.32,.32)-tilt)
      g.look(pan*dt/(AIM_RATE*g.sensitivity),-tilt*dt/(AIM_RATE*g.sensitivity))
    }
    if(t<24){
      gaze.set(-31,-3,-629).lerp(frame.set(-538,452,-668),smooth(0,3.75,t))
      gaze.lerp(lips,smooth(3.18,8.68,t))
      gaze.lerp(cradle,smooth(7.6,12.6,t))
      if(m.phase===1&&t>13.08&&m.speed<125)i.grab=true
      gaze.lerp(sun,.161*smooth(13.35,15.8,t))
      if(m.phase>=2){
        m.orbit.sample(m.orbit.time+.48,frame).lerp(sun,.092)
        gaze.lerp(frame,smooth(15.45,16.99,t)).lerp(lips,smooth(19.28,22.19,t))
      }
      if(m.fault)i.rewind=true
    }else{
      gaze.copy(lips)
      gaze.lerp(thorn,smooth(27.83,30.77,t))
      if(m.phase===5&&t>31.41&&!shot){
        i.fire=true
        shot=true
      }
      gaze.lerp(bulb,smooth(32.2,35.35,t))
      gaze.lerp(egg,smooth(36.61,39.2,t))
      gaze.lerp(heart,smooth(45.13,48.13,t))
      gaze.lerp(bypass,smooth(57.13,60.29,t))
      gaze.lerp(root,smooth(64.51,68.65,t))
      if(m.phase===12)gaze.lerp(m.objective,smooth(71.3,73.65,t))
      if(m.phase===7&&t>42.32||m.phase===8&&t>54.19){
        if(!g.stopped)g.press('KeyF')
        else if(!g.loan.owner)g.press('KeyE')
      }else{
        if(g.stopped)g.press('KeyF')
        if(m.phase===8&&t>50.61&&g.age!==0)g.press('Digit1')
        if((m.phase===9||m.phase===10)&&t>59.38&&g.age!==2)g.press('Digit3')
        if(m.phase===10&&t>64.68)i.rewind=true
        if(m.phase===11&&g.age!==1)g.press('Digit2')
        else if(m.phase===11&&t>71.25)i.fire=true
      }
    }
    look(gaze)
    // Request the velocity of the curve slightly ahead of the suit. The
    // vertical control is in world space, independent of the look direction.
    path(line,approach,t)
    const lead=.137
    path(course,approach,t+lead+.012).sub(path(frame,approach,t+lead)).multiplyScalar(1/.012)
    course.addScaledVector(line.sub(g.pos),2.95)
    i.boost=t>4.18&&t<12.54||t>20.45&&t<41.94||t>48.6&&t<51.92||
      t>60&&t<64.56||t>67.6&&t<70.5
    course.multiplyScalar(1/(34+g.boost*79))
    i.forward=clamp((g.forward.x*course.x+g.forward.z*course.z)/(1-g.forward.y*g.forward.y),-1,1)
    i.strafe=clamp(g.right.dot(course),-1,1)
    i.lift=clamp(course.y-i.forward*g.forward.y,-1,1)
  }}
}
