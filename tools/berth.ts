// Follow Aster's launch by flying the suit. Landmarks in this file are
// targets for steering. The simulation owns the camera velocity, collision
// and position, the same as for each other flight.
import {AIM_RATE,actions} from '../src/flight'
import type {Game} from '../src/game'
import {V,angleDiff,clamp,smooth} from '../src/math'
const line=V(),aim=V(),velocity=V(),idle=actions()
const shots=[
 // At, disposition of the suit, point of interest
 [4.8,0,4.097,-51.985, 0,4,-66],
 [6.5,-.13,4.1,-52.14, -3.85,5.71,-62.82],
 [8.75,-1.8,4.25,-54.59, -4.42,4.89,-58.64],
 [10.47,-2.61,4.46,-55.56, -4.386,4.778,-58.51],
 [11.93,-2.76,4.58,-55.78, -4.35,4.61,-58.39],
 [12.87,-2.865,4.6,-55.7, -4.37,4.56,-58.344],
 [14.3,-3.976,4.24,-55.38, -5.33,4.77,-59.56],
 [15.63,-6.15,3.935,-57.16, -6.382,3.316,-63.92],
 [16.97,-7.68,3.42,-61.68, -7.7,2.19,-69.57],
 [18.54,-8.61,2.36,-68.21, -9.94,1.47,-75.76],
 [20.13,-10.35,1.18,-76.92, -13.37,-.184,-85.21],
 [21.88,-13.68,-1.18,-88.15, -19.92,-4.52,-104.14],
 [23.67,-18.52,-4.61,-100.08, -29.15,-12.07,-122.977],
 [25.7,-21.61,-7.07,-106.84, -33,-11.5,-136],
 [28.27,-21.66,-7.07,-106.87, -33,-10,-136],
 [36.1,-22.72,-6.9,-108.43, -33,-10,-136],
 [38.1,-22.72,-6.9,-108.43, -33,-10,-136]
]
const slope=(i:number,j:number)=>{
  if(!i||i===shots.length-1)return 0
  const a=shots[i-1],b=shots[i],c=shots[i+1]
  const l=(b[j]-a[j])/(b[0]-a[0]),r=(c[j]-b[j])/(c[0]-b[0])
  return l*r<=0?0:2*l*r/(l+r)
}
const tangents=shots.map((s,i)=>s.map((_,j)=>slope(i,j)))
function curve(t:number,j:number){
  let i=0
  while(i<shots.length-2&&shots[i+1][0]<t)i++
  const a=shots[i],b=shots[i+1],dt=b[0]-a[0],x=clamp((t-a[0])/dt)
  const drift=((1-x)*tangents[i][j]-x*tangents[i+1][j])*dt
  return a[j]+(b[j]-a[j])*smooth(0,1,x)+x*(1-x)*drift
}
export function harbourFlight(g:Game,dt:number){
  const t=g.now-g.ended
  const i=g.input
  Object.assign(i,idle)
  if(t<4.6)return
  const to=t+.084
  aim.set(curve(to,4),curve(to,5),curve(to,6)).sub(g.pos)
  const yaw=angleDiff(g.yaw,Math.atan2(aim.x,-aim.z))
  const pitch=Math.atan2(aim.y,Math.hypot(aim.x,aim.z))-g.pitch
  const slew=clamp(.76*dt/Math.max(.0001,Math.hypot(yaw,pitch)),0,1-Math.exp(-9.3*dt))
  g.look(slew*yaw/(AIM_RATE*g.sensitivity),-slew*pitch/(AIM_RATE*g.sensitivity))
  const at=t+.17
  line.set(curve(at,1),curve(at,2),curve(at,3))
  velocity.set(curve(at+.013,1),curve(at+.013,2),curve(at+.013,3)).sub(line).multiplyScalar(1/.013)
  velocity.addScaledVector(line.sub(g.pos),2.8).multiplyScalar(1/34)
  const forward=g.forward
  i.forward=clamp((forward.x*velocity.x+forward.z*velocity.z)/(1-forward.y*forward.y),-1,1)
  i.strafe=clamp(g.right.dot(velocity),-1,1)
  i.lift=clamp(velocity.y-forward.y*i.forward,-1,1)
  i.inspect=t>25.22&&t<27.71
}
