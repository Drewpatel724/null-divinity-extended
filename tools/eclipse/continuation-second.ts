import {V,smooth} from '../../src/math'
import {mill,lock,type Second} from '../../src/voyage/second/sim'
import type {FlightPlan} from '../../src/voyage/types'
import {Helm,passage} from './continuation-flight'

// Hold on the faces while the moving cabin comes the other way. Clear
// the lower edge of the window for the reply and the watch rising.
const windowPass=passage([
  [0,-6.45,4.88,-53.78],
  [.78,-6.77,5.08,-54.9],
  [1.61,-6.56,5.01,-55.85],
  [2.37,-6.056,4.795,-56.33],
  [3.18,-5.66,4.72,-56.405],
  [3.99,-5.397,4.76,-56.07],
  [5.22,-5.29,4.89,-55.53],
  [6.15,-5.59,5.02,-55.06],
  [6.9,-6.49,5.41,-54.75]
])
const wind=passage([
  [0,-6.49,5.41,-54.75],
  [1.4,-12.61,7.66,-55.25],
  [2.52,-22.8,10.63,-59.74],
  [3.76,-30.01,12.92,-63.32],
  [5.88,-34.06,12.31,-62.45]
])
const throwPass=passage([
  [0,-34.06,12.31,-62.45],
  [1.46,-31.58,11.7,-63.64],
  [2.76,-27.83,10.13,-69.48],
  [4.21,-28.42,8.86,-82.5],
  [5.51,-31.91,10.45,-100.28],
  [6.51,-30.07,12.37,-107.21]
])
const returnPass=passage([
  [0,-30.07,12.37,-107.21],
  [1.94,-19.55,15.04,-99.46],
  [3.84,-5.66,8.81,-74.82],
  [4.084,-4.46,7.87,-72.02],
  [4.54,-4.73,7.4,-68.4],
  [4.95,-5.03,6.42,-65.28],
  [5.44,-4.22,5.85,-62.72],
  [6.06,-2.83,5.12,-61.52],
  [6.51,-2.27,4.92,-61.15]
])
const escapePass=passage([
  [0,-2.27,4.92,-61.15],
  [2.51,-1.21,3.31,-60.76],
  [3.35,-1.54,3.61,-60.84],
  [4.44,-2.84,6.93,-61.16],
  [6.3,-8.21,11.51,-59.23],
  [8.66,-18.46,19,-71],
  [10.31,-23.6,23,-91],
  [12.13,-31.88,18.65,-112],
  [13.83,-38.7,11.15,-126]
])
export function second(m:Second):FlightPlan{
  const h=new Helm(),gaze=V()
  let escape=0
  return {tick(g,dt){
    const i=h.begin(g),t=h.time,a=h.age
    const face=gaze.set(.048+.035*smooth(1.37,3.79,t),.192,.254)
      .applyQuaternion(m.launch.quaternion).add(m.launch.position)
    if(m.phase<2){
      h.look(g,dt,face,.64)
      h.run(g,windowPass,t)
      if(m.phase===0&&t>1.46&&!g.stopped)g.press('KeyF')
      if(m.phase===1&&m.waveAge>=2.11&&!m.answered)g.press('KeyE')
    }else if(m.phase===2){
      h.look(g,dt,face,.98,mill,smooth(0,2.21,a))
      h.run(g,wind,a)
      if(g.pos.distanceTo(mill)<12.91){
        if(!g.stopped&&g.freezeCharge>.41)g.press('KeyF')
        if(g.mode===1&&!g.loan.owner)g.press('KeyE')
      }
    }else if(m.phase===3){
      h.look(g,dt,m.weight,1.19,lock,smooth(4.14,5.93,a))
      h.run(g,throwPass,a)
      if(a>.42&&!m.rotor.armed)g.press('Mouse2')
      i.grab=a>.42&&a<1.6
      if(a>1.87&&g.stopped)g.press('KeyF')
    }else if(m.phase===4){
      h.look(g,dt,lock,1.173,face,smooth(0,2.68,a))
      h.run(g,returnPass,a)
      escape=h.time
    }else if(m.phase===5){
      h.look(g,dt,m.launch.position,1.08)
      if(a<2.4)h.run(g,returnPass,a+4.12)
      else h.run(g,escapePass,a-2.4)
      if(a>2.31&&!g.stopped)g.press('KeyF')
      if(a>3.16&&g.mode===1&&!g.loan.owner)g.press('KeyE')
    }else if(m.phase===6){
      const k=h.time-escape-2.4
      h.look(g,dt,m.launch.position,1.14,lock,smooth(5.21,8.68,a))
      if(k<13.83)h.run(g,escapePass,k)
      else h.reach(g,lock,18)
      if(a>.92&&g.stopped)g.press('KeyF')
    }
  }}
}
