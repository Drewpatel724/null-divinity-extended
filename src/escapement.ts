import {tau} from './math'

// 12.7 mm pitch diameter, 20° pressure angle. Angular phases are expressed
// in turns of the driver. A branch ends at exactly one pinion tooth off
// the vertical, so both paths can share the same initial phase.
export const toothModule=12.7/32
const pressure=tau/18
const R=16*toothModule,r=R*.5,center=11.92
const elbow=R*Math.sin(tau/16),drop=R*Math.cos(tau/16)
export const axes=[
  [0,center,R],[-R-r,center,r],[R+r,center,r],
  [-R-r-elbow,center-drop,r],[R+r+elbow,center-drop,r]
]
const inv=(phi:number)=>Math.tan(phi)-phi
const reference=inv(pressure)
export const depth=toothModule*1.25
export const backlash=.031
// Outline of one tooth, walked counterclockwise. Below the base circle
// the involute is undefined. Join the dedendum there with a radial flank.
// Each flank is inset half a backlash allowance at the pitch circle.
export function toothProfile(radius:number){
  const tip=radius+toothModule,base=radius*Math.cos(pressure)
  const half=(Math.PI*toothModule/4-backlash*.5)/radius
  const limit=Math.acos(base/tip)
  const side=[[radius-depth,half+reference]]
  for(let i=0;i<=4;i++){
    const angle=limit*i/4
    side.push([base/Math.cos(angle),half+reference-inv(angle)])
  }
  return [...side.map(([r,a])=>[r,-a]),...side.reverse()]
}

