// An alternate Chapter 17 camera operator using the suit's own controls.
// The marks below are navigation references and points of interest.
// The current, the pilot's inertia, collisions and local clocks stay live.
import {actions,AIM_RATE} from '../src/flight'
import {V,angleDiff,clamp,ease,smooth} from '../src/math'
import type {Game} from '../src/game'
import type {Mission,FlightPlan} from '../src/voyage/types'
import type {Ocean} from '../src/voyage/ocean/sim'
import {createPilot as regular} from './ocean-pilot'

type Mark=[number,number,number,number,number,number,number]
function route(marks:Mark[]){
  // Monotone Hermite interpolation keeps the passage between bell houses
  // inside the clear path. Thrust and aim are independently rate-limited.
  const slopes=marks.map((p,i)=>p.map((v,k)=>{
    if(!i||i===marks.length-1)return 0
    const l=marks[i-1],r=marks[i+1]
    const a=(v-l[k])/(p[0]-l[0]),b=(r[k]-v)/(r[0]-p[0])
    return a*b>0?2*a*b/(a+b):0
  }))
  return (t:number,k:number)=>{
    let i=0
    while(i+2<marks.length&&t>marks[i+1][0])i++
    const a=marks[i],b=marks[i+1],d=b[0]-a[0],x=clamp((t-a[0])/d)
    const v=slopes[i][k]*(1-x)-slopes[i+1][k]*x
    return a[k]+smooth(0,1,x)*(b[k]-a[k])+x*(1-x)*d*v
  }
}

// Descend through the meniscus, trail the first adult at eye level,
// then look through the hanging mantle at the ring of booms.
const dive=route([
  [11,-54,65,-329, -92,16,-1325],
  [13,-62,55,-536, -92,16,-1325],
  [15,-44,53,-748, -106,108,-1377],
  [17,-5,83,-958, -130,175,-1405],
  [18.5,22,131,-1110, -72,189,-1388],
  [19.85,50,168,-1244, 8,195,-1378],
  [20.75,57,183,-1300, 53,198,-1378],
  [21.65,55,184,-1318, 102,198,-1391],
  [22.9,47,157,-1315, 136,205,-1435],
  [24.8,17,97,-1308, 139,197,-1499],
  [26.8,-64,50,-1302, 22,126,-1495],
  [28.9,-110,29,-1346, -131,25,-1485],
  [30.5,-118,25,-1380, -131,25,-1485]
])

// Drop through the last hundred metres of sea, then bank round a district
// at street level. The lookout above the spire starts the wave.
const streets=route([
  [0,-118,24,-1382, -131,25,-1485],
  [1.25,-86,5,-1447, -76,-86,-1680],
  [2.9,-90,-45,-1583, -42,-260,-1850],
  [4.5,-68,-137,-1677, 30,-302,-1817],
  [6.4,-49,-260,-1706, 78,-310,-1758],
  [7.87,-37,-324,-1733, 83,-337,-1750],
  [9.39,-28,-356,-1793, 104,-348,-1802],
  [11.4,-51,-364,-1901, 100,-376,-1985],
  [13.27,-80,-384,-1970, 27,-398,-2062],
  [15.72,-110,-408,-2052, -56,-443,-2161],
  [17.3,-120,-355,-2043, -157,-396,-2217],
  [19.4,-117,-282,-2017, -195,-330,-2198],
  [21.9,-83,-227,-1957, -116,-204,-2239],
  [24.7,-39,-165,-1927, -51,42,-2238]
])

const surge=route([
  [0,-64,-200,-1942, -81,-113,-2235],
  [2,-78,-186,-1918, -75,49,-2231],
  [5,-156,-163,-1928, -91,73,-2246],
  [7.6,-207,-172,-1952, -113,-4,-2252],
  [9.2,-211,-193,-1990, -117,-104,-2225],
  [10.5,-198,-219,-2038, -96,-163,-2239]
])
const curl=route([
  [0,-198,-219,-2038, -96,-163,-2239],
  [1.2,-181,-239,-2075, -93,-179,-2226],
  [2.53,-137,-257,-2131, -56,-167,-2234],
  [3.95,-75,-270,-2199, -24,-144,-2262],
  [5.38,-23,-208,-2217, 0,-103,-2270],
  [6.6,-6,-143,-2216, 0,-103,-2270],
  [7.9,12,-112,-2210, 0,-103,-2270],
  [9.25,9,-98,-2206, -16,-109,-2273]
])

// Back off the pump and sweep the first jet high, so both the water and
// the tether cross the view before they reach the western socket.
const west=route([
  [0,11,-102,-2207, -9,-108,-2271],
  [1.32,-16,-116,-2212, -89,-137,-2303],
  [2.91,-61,-141,-2228, -157,-144,-2337],
  [4.43,-85,-175,-2251, -157,-144,-2337]
])
const swing=route([
  [0,-85,-175,-2251, -157,-144,-2337],
  [1.6,-118,-197,-2268, -321,-132,-2544],
  [3.9,-173,-211,-2288, -496,-155,-2508],
  [7.5,-240,-198,-2327, -496,-155,-2508]
])
// The near adult comes between the two streams as the pilot turns.
// Let the crossing read clearly before shifting the second basin's age.
const pan=route([
  [0,-154,-208,-2283, -496,-155,-2508],
  [1.7,-146,-209,-2310, -324,-106,-2669],
  [3.49,-106,-190,-2345, 120,-37,-2839],
  [5.26,-48,-167,-2358, 191,-23,-2822],
  [6.9,17,-153,-2345, 225,-92,-2529],
  [8.56,78,-166,-2326, 178,-122,-2384],
  [10,82,-186,-2315, 178,-122,-2384]
])
const cast=route([
  [0,81,-178,-2318, 178,-122,-2384],
  [1.6,115,-202,-2336, 316,-43,-2545],
  [3.36,141,-219,-2365, 481,-89,-2670],
  [6,171,-201,-2416, 481,-89,-2670]
])
const rescue=route([
  [0,141,-218,-2367, 481,-89,-2670],
  [1.54,171,-236,-2439, 311,-109,-2716],
  [3.36,202,-258,-2531, 168,-249,-2641],
  [4.94,188,-266,-2584, 161,-253,-2640],
  [6.17,171,-260,-2597, 152,-251,-2640],
  [7.62,155,-254,-2597, 168,-255,-2640]
])
const swim=route([
  [0,156,-254,-2597, 168,-255,-2640],
  [.83,150,-255,-2627, 161,-248,-2680],
  [1.51,143,-251,-2678, 128,-222,-2750],
  [2.44,110,-239,-2763, 91,-194,-2892],
  [3.51,83,-227,-2866, 124,-182,-3095],
  [5.17,60,-215,-2954, 89,-217,-3303],
  [6.11,31,-211,-2981, 65,-237,-3354]
])
const pier=route([
  [0,31,-211,-2981, 65,-237,-3354],
  [2.75,-42,-242,-3020, 107,-245,-3346],
  [4.9,-88,-293,-3101, 146,-249,-3348]
])
const reunion=route([
  [0,-79,-282,-3081, 146,-248,-3348],
  [2.27,-108,-271,-3090, 66,-234,-3351],
  [4.26,-123,-253,-3070, -81,-207,-3329],
  [6.79,-108,-243,-3006, -188,-152,-3326],
  [9.9,-97,-201,-2951, -321,-128,-3379]
])

export function createPilot(mission:Mission):FlightPlan{
  const m=mission as Ocean,standard=regular(mission)
  const gaze=V(),mark=V(),thrust=V()
  let start=-1,frozen=-1,yawRate=0,pitchRate=0
  function fly(g:Game,dt:number,path:ReturnType<typeof route>,t:number,boost=true,cap=.92){
    Object.assign(g.input,actions())
    const look=t+.216
    gaze.set(path(look,4),path(look,5),path(look,6)).sub(g.pos)
    const yaw=angleDiff(g.yaw,Math.atan2(gaze.x,-gaze.z))
    const pitch=Math.atan2(gaze.y,Math.hypot(gaze.x,gaze.z))-g.pitch
    const k=Math.min(4.88,cap/Math.max(.0001,Math.hypot(yaw,pitch)))
    yawRate+=(k*yaw-yawRate)*ease(11.2,dt)
    pitchRate+=(k*pitch-pitchRate)*ease(11.2,dt)
    g.look(yawRate*dt/(AIM_RATE*g.sensitivity),-pitchRate*dt/(AIM_RATE*g.sensitivity))
    const at=t+.126
    mark.set(path(at,1),path(at,2),path(at,3))
    thrust.set(path(at+.014,1),path(at+.014,2),path(at+.014,3))
    thrust.sub(mark).multiplyScalar(1/.014).addScaledVector(mark.sub(g.pos),2.55)
    g.input.boost=boost
    thrust.multiplyScalar(1/(boost?113:34))
    const a=g.forward
    g.input.forward=clamp((thrust.x*a.x+thrust.z*a.z)/Math.max(.01,1-a.y*a.y),-1,1)
    g.input.strafe=clamp(thrust.dot(g.right),-1,1)
    g.input.lift=clamp(thrust.y-a.y*g.input.forward,-1,1)
  }
  return {tick(g,dt){
    if(start<0)start=g.now
    const elapsed=g.now-start,t=g.now-m.since
    if(m.fault){standard.tick(g,dt);return}
    if(elapsed<1.46){
      Object.assign(g.input,actions())
      gaze.subVectors(m.objective,g.pos)
      const step=smooth(.0,1.43,elapsed+dt)-smooth(.0,1.43,elapsed)
      const share=Math.min(1,step/Math.max(1e-8,1-smooth(.0,1.43,elapsed)))
      const yaw=angleDiff(g.yaw,Math.atan2(gaze.x,-gaze.z))
      const pitch=Math.atan2(gaze.y,Math.hypot(gaze.x,gaze.z))-g.pitch
      g.look(share*yaw/(AIM_RATE*g.sensitivity),-share*pitch/(AIM_RATE*g.sensitivity))
      return
    }
    if(m.phase<=1&&elapsed>13&&elapsed<30.8){
      fly(g,dt,dive,elapsed,elapsed<28)
      g.input.fire=elapsed>=30.3&&m.phase===1
      return
    }
    if(m.phase===2&&t<25){fly(g,dt,streets,t,true,.65);return}
    if(m.phase===3&&frozen<0){
      fly(g,dt,surge,m.fall,true,.56)
      if(m.fall>=10.47&&g.freezeCharge>.86){g.press('KeyF');frozen=g.now}
      return
    }
    if((m.phase===4||m.phase===5)&&frozen>=0&&g.now-frozen<8.92){
      const a=g.now-frozen
      fly(g,dt,curl,a,a<6.35,.74)
      if(m.phase===4&&a>=6.72)g.press('KeyE')
      return
    }
    if(m.phase===6&&t<4.5){
      fly(g,dt,west,t,false,.63)
      if(g.stopped&&t>.79)g.press('KeyF')
      g.input.grab=t>4.14
      return
    }
    if(m.phase===7||m.phase===9){
      fly(g,dt,m.phase===7?swing:cast,t,false,.57)
      g.input.grab=!m.lock
      return
    }
    if(m.phase===8&&t<10){
      fly(g,dt,pan,t,true,.59)
      if(t>5.8&&g.age!==0)g.press('Digit1')
      g.input.grab=t>9.21
      return
    }
    if(m.phase===10&&t<8.3){
      fly(g,dt,rescue,t,t<4.2,.68)
      if(t>6.8&&g.mode!==1)g.press('KeyF')
      if(t>7.49&&g.mode===1)g.press('KeyE')
      return
    }
    if(m.phase===11){
      fly(g,dt,swim,t,true,.69)
      if(m.nurserySaved&&g.stopped)g.press('KeyF')
      return
    }
    if(m.phase===12&&t<5.3){
      fly(g,dt,pier,t,false,.68)
      if(g.age!==1&&t>1.78)g.press('Digit2')
      return
    }
    if(m.phase===13){
      fly(g,dt,reunion,t,false,.53)
      return
    }
    yawRate=pitchRate=0
    standard.tick(g,dt)
  }}
}
