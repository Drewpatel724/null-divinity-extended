import type {Game} from '../src/game'
import type {FlightPlan,Mission} from '../src/voyage/types'
import type {Archive} from '../src/voyage/archive/sim'
import {actions,AIM_RATE} from '../src/flight'
import {angleDiff,clamp,ease,V} from '../src/math'
import {ASTER,ECHO,KEEPER,MOVEMENT,SPINE,BRANCH} from '../src/voyage/archive/fold'

/** Alternate 60 Hz flight for the gameplay film. All marks are in the
 * current world's coordinate system. Each gate starts the next leg only
 * once the suit itself is through. Never set the camera or suit transform. */
type Mark=[number,number,number,number,number,number,number]
type Leg=Mark[]
const gold=SPINE.position,blue=BRANCH.position
function mark(t:number,x:number,y:number,z:number,look:{x:number,y:number,z:number}):Mark{
  return [t,x,y,z,look.x,look.y,look.z]
}
function branch(time:number):Mark{
  return mark(time,blue.x,blue.y,blue.z,V(377,45,-418))
}
const outbound:Leg=[
  mark(0,0,0,0,gold),
  mark(1.7,34,-5,-36,V(136,38,-263)),
  mark(3.3,86,17,-98,blue),
  mark(4.7,138,36,-155,blue),
  branch(5.88),mark(6.6,202,48,-226,V(415,43,-430))
]
const inverted:Leg=[
  mark(0,0,0,0,V(0,0,-392)),
  mark(1.7,7,3,-75,V(-31,-40,-390)),
  mark(3.3,35,11,-125,V(133,-56,-426)),
  mark(4.94,92,19,-154,V(224,18,-310)),
  mark(6.41,148,37,-172,blue),
  branch(7.32),mark(8.12,201,49,-221,V(435,49,-480))
]
const mirror:Leg=[
  mark(0,0,0,0,gold),
  mark(1.45,-9,4,-66,V(-108,68,-419)),
  mark(3.25,13,21,-102,V(36,119,-374)),
  mark(5.21,83,38,-122,V(185,68,-241)),
  mark(6.74,143,45,-163,blue),
  branch(7.5),mark(8.1,205,45,-225,V(410,45,-460))
]
const ruin:Leg=[
  mark(0,0,0,0,gold),
  mark(2,-45,12,-89,V(-217,89,-428)),
  mark(4.8,-93,29,-184,V(-106,18,-399)),
  mark(7.1,-77,40,-244,gold),
  mark(9.44,-45,17,-322,V(13,4,-440)),
  mark(11,0,0,-392,V(44,0,-611)),
  mark(12,23,-4,-443,V(45,0,-660))
]
const remains:Leg=[
  mark(0,0,0,0,V(44,0,-392)),
  mark(2,-24,-21,-124,V(-90,-43,-399)),
  mark(4.6,-122,-14,-268,V(-133,-21,-425)),
  mark(6.36,-154,18,-324,V(-136,37,-455)),
  mark(8.55,-146,42,-366,V(-131,40,-454)),
  mark(10.6,-104,50,-365,V(-132,41,-454)),
  mark(12.8,-82,45,-307,V(-88,100,-420)),
  mark(15.1,-51,51,-263,V(29,191,-406)),
  mark(17.83,-25,-12,-233,V(18,88,-382)),
  mark(19.97,-16,-34,-281,V(0,-23,-390)),
  mark(21.5,-5,-19,-337,V(4,-9,-469)),
  mark(22.83,0,0,-392,V(-17,26,-590)),
  mark(24,-3,9,-436,V(-35,37,-652))
]
const aster:Leg=[
  mark(0,0,0,0,V(-15,17,-390)),
  mark(1.74,-12,6,-62,V(-100,-5,-226)),
  mark(3.39,-32,-1,-91,V(-72,-10,-150)),
  mark(5.86,-68,-15,-91,V(-67,-15,-144)),
  mark(7.41,-82,-17,-95,V(-67,-16,-147)),
  mark(9.6,-73,-12,-102,V(-65,-14,-136)),
  mark(11.78,-59,-5,-107,ECHO),
  mark(13.7,-49,-6,-97,V(-66,-14,-141)),
  mark(15.61,-7,-22,-116,V(-64,-14,-162)),
  mark(17.99,34,-22,-191,V(-89,-9,-388)),
  mark(19.56,37,-9,-258,gold),
  mark(21.06,17,4,-323,V(8,3,-451)),
  mark(22.51,0,0,-392,V(-11,-8,-592)),
  mark(23.51,-4,-4,-441,V(-22,-15,-644))
]
const vesper:Leg=[
  mark(0,0,0,0,V(-11,-8,-392)),
  mark(2.1,28,21,-103,V(66,108,-333)),
  mark(4.3,48,28,-145,V(63,31,-194)),
  mark(6.3,66,31,-159,MOVEMENT),
  mark(8.9,52,25,-156,MOVEMENT),
  mark(11.94,42,23,-164,MOVEMENT),
  mark(14.1,44,27,-160,MOVEMENT),
  mark(16.38,58,30,-157,V(64,28,-191)),
  mark(18.8,81,45,-134,V(59,33,-196)),
  mark(21.6,40,69,-182,V(-46,116,-377)),
  mark(23.2,10,57,-235,V(-94,60,-410)),
  mark(25.3,-21,22,-305,V(-25,5,-490)),
  mark(27,0,0,-392,V(9,-5,-603)),
  mark(28,10,-4,-449,V(11,-8,-641))
]
const iris:Leg=[
  mark(0,0,0,0,KEEPER),
  mark(2.38,52,-5,-112,KEEPER),
  mark(4.6,45,9,-191,KEEPER),
  mark(6.8,23,12,-190,KEEPER),
  mark(8.94,-16,8,-184,KEEPER),
  mark(11.12,-36,-5,-202,KEEPER),
  mark(13.7,-23,-8,-223,KEEPER),
  mark(15.4,-3,-3,-240,KEEPER),
  mark(17.6,4,1,-253,KEEPER)
]
const legs=[outbound,inverted,mirror,ruin,remains,aster,vesper,iris]

/** Non-uniform cubic interpolation. Sample a short distance ahead for
 * velocity feed-forward. Stick correction then removes normal drive lag. */
function sample(path:Leg,t:number,at:number,out:ReturnType<typeof V>){
  let j=0
  while(j<path.length-2&&t>path[j+1][0])j++
  const a=path[j],b=path[j+1],p=path[Math.max(0,j-1)],q=path[Math.min(path.length-1,j+2)]
  const h=b[0]-a[0],u=clamp((t-a[0])/h),v=1-u
  const value=(k:number)=>a[k]*v*v*(1+2*u)+b[k]*u*u*(1+2*v)+
    h*u*v*((b[k]-p[k])/(b[0]-p[0])*v-(q[k]-a[k])/(q[0]-a[0])*u)
  return out.set(value(at),value(at+1),value(at+2))
}
export function createPilot(mission:Mission):FlightPlan{
  const m=mission as Archive,idle=actions(),point=V(),look=V(),motion=V()
  let leg=0,since=-1,yaw=0,pitch=0
  return {tick(g:Game,dt:number){
    if(g.mission!==m||m.complete)return
    const i=g.input
    Object.assign(i,idle)
    if(m.arrivals!==leg||since<0){leg=m.arrivals;since=g.now}
    const t=g.now-since,path=legs[leg]
    if(!path)return
    sample(path,t,4,look).sub(g.pos)
    const pan=angleDiff(g.yaw,Math.atan2(look.x,-look.z))
    const tilt=Math.atan2(look.y,Math.hypot(look.x,look.z))-g.pitch
    yaw+=ease(10,dt)*(clamp(3.6*pan,-.94,.94)-yaw)
    pitch+=ease(10,dt)*(clamp(3.6*tilt,-.69,.69)-pitch)
    g.look(yaw*dt/AIM_RATE/g.sensitivity,-pitch*dt/AIM_RATE/g.sensitivity)
    sample(path,t+.02,1,motion).sub(sample(path,t,1,point)).multiplyScalar(50)
    motion.addScaledVector(point.sub(g.pos),1.67)
    i.boost=leg!==7||t<3.9
    const cap=i.boost?113:34
    const axial=motion.x*Math.sin(g.yaw)-motion.z*Math.cos(g.yaw)
    i.strafe=clamp(motion.dot(g.right)/cap,-1,1)
    i.forward=clamp(axial/Math.cos(g.pitch)/cap,-1,1)
    i.lift=clamp(motion.y/cap-i.forward*Math.sin(g.pitch),-1,1)

    if(leg===3&&t>6.2&&!m.decoded&&g.now-m.lastShot>.42)g.press('Mouse0')
    if(leg===5){
      if(m.phase===1&&t>3.99&&g.age!==0)g.press('Digit1')
      if(m.phase===1&&t>6.8){
        if(m.mend===0)g.press('Mouse2')
        i.grab=true
      }
      if(m.phase===2&&!m.heard){
        if(t>9.42&&!g.stopped)g.press('KeyF')
        if(t>10.51&&g.stopped&&!g.loan.owner)g.press('KeyE')
      }
      if(t>13.26&&g.stopped)g.press('KeyF')
    }
    if(leg===6){
      if(m.phase===3&&t>3.6&&g.age!==1)g.press('Digit2')
      if(m.phase===3&&t>6.21)i.rewind=true
      if(m.phase===4&&t>9.24&&!g.stopped)g.press('KeyF')
      if(m.phase===4&&t>10.58&&g.stopped&&!g.loan.owner)g.press('KeyE')
      if(m.phase===5&&t>14.1&&g.stopped)g.press('KeyF')
      if(m.phase===5&&t>15.19&&g.now-m.lastShot>.52)g.press('Mouse0')
      if(m.phase===6&&t>21.47&&g.age!==2)g.press('Digit3')
    }
    if(leg===7){
      if(m.phase===7&&t>5.54){
        if(m.squeeze===0)g.press('Mouse2')
        i.grab=true
      }
      if(m.phase===8&&m.imprint>=1&&t>14.7)g.press('KeyE')
    }
  }}
}
