import {rail} from './course'
import {V,Y,tau} from '../../math'

// The guideway is built from five broken magnets. Distances are metres
// along the two navigation legs. Give every magnet a slight cant so its
// opening reads separately on the long approach. Render and contact both
// use this frame. The curved casting spans ±5.5 radially and ±6.5 axially.
const elbow=rail[1].distanceTo(rail[0])
const bearings=[.241,.816,1.342,1.545,1.94]
export const railRibs=[200,503,839,1120,1410].flatMap((distance,i)=>{
  const leg=Number(distance>elbow)
  const normal=V().subVectors(rail[leg+1],rail[leg]).normalize()
  const center=rail[leg].clone().addScaledVector(normal,distance-leg*elbow)
  normal.applyAxisAngle(Y,.121*Math.sin(i*1.58+.52))
  const x=V().crossVectors(Y,normal).normalize()
  normal.applyAxisAngle(x,.109*Math.cos(i*1.84))
  const y=V().crossVectors(normal,x)
  const radius=[174,158,167,157,146][i]
  return [0,1,2].map(k=>{
    const start=bearings[i]+k*tau/3
    const end=start+[1.51,1.071,1.683,1.326,1.813][(i+2*k)%5]
    return {center,normal,x,y,radius,start,end}
  })
})
export type RailRib=typeof railRibs[number]
