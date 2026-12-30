import type {FlightPlan} from '../../src/voyage/types'
import type {Morning} from '../../src/voyage/morning/sim'
import {witnessMark} from '../../src/voyage/morning/coast'
import {V,Y,smooth} from '../../src/math'
import {Helm,passage} from './continuation-flight'

// Approach underneath the lamp and rise with it as the families arrive.
const harbour=passage([
  [0,36.34,16.7,24.8, 22,8,-24],
  [2.6,32.67,9.34,2.34, 17,4,-33],
  [4.4,28.23,4.4,-13.61, 22,8,-24],
  [5.94,23.58,6.05,-18.67, 22,8,-24],
  [7.49,19.34,8.37,-20.13, 22,8,-24],
  [8.98,16.19,11.19,-22.92, 22,8,-24],
  [10.77,12.35,12.09,-26.77, 21,-4,-61],
  [13.5,7.24,7.6,-39.71, -33,-13,-136]
])
const visitor=passage([
  [0,8.87,9.44,-34.88],
  [1.87,-3.65,-4.65,-65.76],
  [3.24,-16.52,-10.04,-88.09],
  [5.19,-19.31,-8.16,-108.42],
  [6.83,-16.12,-10.45,-115.42],
  [8.21,-15.39,-10.88,-117.41],
  [9.31,-14.86,-10.8,-117.81],
  [10.91,-14.31,-10.67,-117.64],
  [12.62,-13.04,-10.52,-116.97],
  [14.27,-11.54,-10.29,-117.33]
],[-2,-2,-6])
const escort=passage([
  [0,-11.62,-10.3,-117.34, -14.12,-10.9,-119.22],
  [1.62,-9.54,-10.1,-118.97, -15.13,-11.32,-122.31],
  [3.1,-4.21,-10.65,-124.99, -8.71,-13.54,-141.12],
  [4.87,5.15,-10.6,-137.58, 5.34,-14.58,-157.69],
  [6.7,5.98,-14.74,-149.62, 5.34,-14.58,-157.69],
  [7.88,6.13,-14.01,-154.26, 5.34,-14.52,-157.69],
  [9.73,5.01,-13.81,-155.33, 5.34,-14.52,-157.69]
])
// The launch passes between the pier and the fledglings with the last
// seconds of the watch in the foreground. Hold the horizon very steady.
const homecoming=passage([
  [0,5.01,-13.81,-155.33],
  [2,4.3,-13.94,-154.53],
  [5.6,.52,-12.04,-143.23],
  [8.7,.22,-10.29,-126.68],
  [11.4,5.81,-10.18,-125.66],
  [14.91,13.58,-9.17,-132.21],
  [18.51,17.92,-10.75,-137.48],
  [22.29,23.4,-12.43,-150.91],
  [26.6,19.86,-13.78,-165.77]
])
export function first(m:Morning):FlightPlan{
  const h=new Helm(),face=V(),view=V()
  let crossing=0
  return {tick(g,dt){
    const i=h.begin(g),a=h.age,t=h.time
    if(m.phase<=1){
      h.fly(g,dt,harbour,t,false,.69)
      if(m.phase===0&&t>5.61&&g.distance<11.12){
        if(!g.stopped)g.press('KeyF')
        else if(!g.loan.owner)g.press('KeyE')
      }
      if(m.phase===1&&a>1.16&&g.stopped)g.press('KeyF')
    }else if(m.phase===2){
      face.set(.073,.191,.257).multiplyScalar(m.asterPose.scale)
        .applyQuaternion(m.asterPose.quaternion).add(m.asterPose.position)
      h.run(g,visitor,a)
      if(a<4.5)h.look(g,dt,view.set(-33,-13,-136),.616,face,smooth(.24,4.47,a))
      else h.look(g,dt,face,.66,m.bird,smooth(10.9,13.29,a))
      if(a>10.06&&!m.greeted&&g.distance<6.72)g.press('KeyE')
      if(a>13.88&&g.distance<6.72)g.press('Mouse2')
      crossing=t
    }else if(m.phase<=4){
      h.fly(g,dt,escort,t-crossing,false,.721)
      if(m.phase===4&&a>2.62)g.press('KeyE')
    }else if(m.phase<=6){
      h.look(g,dt,m.watchPlace,.44,witnessMark,m.phase===5?smooth(.76,2.15,a):1)
      h.run(g,escort,10)
      if(m.phase===6&&a>1.95)i.absorb=true
    }else{
      h.run(g,homecoming,a)
      const watch=smooth(15.62,19.83,a)*(1-smooth(22.55,26.29,a))
      view.copy(m.sun).applyAxisAngle(Y,.709*watch).multiplyScalar(220).add(g.pos)
      view.x+=22*smooth(10.3,15.52,a)*(1-smooth(18.7,24.55,a))
      view.y+=6.5*(1-smooth(12.4,20,a))
      h.look(g,dt,m.bird,.441,view,.413+.587*smooth(.05,3.62,a))
      i.inspect=a>19.41&&a<22.47
    }
  }}
}
