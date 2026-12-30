import type {FlightPlan} from '../../src/voyage/types'
import type {Eater} from '../../src/voyage/eater/sim'
import {sun} from '../../src/voyage/eater/assist'
import {egg,heart,lips,bypass,root} from '../../src/voyage/eater/anatomy'
import {V,smooth} from '../../src/math'
import {Helm,passage} from './continuation-flight'

// Come down the left bank of the tongue, underneath the moon's orbital
// plane. Looking across the gill keeps the arc of the assist in profile.
const bank=passage([
  [0,-387,127,925, -31,-3,-629],
  [2.7,-417,184,874, -1340,574,-1214],
  [5.3,-458,207,742, -1376,505,-1583],
  [7.5,-492,131,536, -332,114,-934],
  [10.22,-491,-45,320, 0,-61,-760],
  [12,-438,-54,147, 17,86,-394],
  [14,-376,-15,-7, -124,45,-34],
  [15.6,-343,28,-61, -164,25,0],
  [17.15,-311,22,-124, -164,25,0],
  [18.7,-278,8,-166, -133,35,-55]
])
const transit=passage([
  [0,-285.3,10.8,-158.5],
  [1.53,-235,25,-212],
  [3.44,-172,52,-261],
  [5.62,-131,38,-363],
  [7.43,-75,-11,-455],
  [9.84,32,-57,-517],
  [11.95,61,-49,-630],
  [14.4,63,-25,-797],
  [16.24,85,-52,-920],
  [18.45,63,-65,-1047]
],[22,-11,-25])
// Fire into both gravity wells and coast across the changing current.
const vent=passage([
  [0,59.81,-24,-774, 33,-52,-1152],
  [1.5,89,-42,-869, -34,-52,-1142],
  [3.94,26,-60,-1046, -68,-27,-1190],
  [5.81,-19,-22,-1191, 27,4,-1326],
  [7.26,-27,16,-1327, 89,0,-1562],
  [9.46,-56,-2,-1493, 89,0,-1562],
  [11.65,-53,-23,-1612, 123,4,-1610],
  [13.83,-86,-18,-1661, 78,-37,-1775],
  [16.5,-39,-48,-1742, 51,-30,-1848],
  [18.2,16,-57,-1780, 51,-30,-1848],
  [20.55,80,-26,-1774, 51,-30,-1848],
  [22.4,130,3,-1800, 51,-30,-1848]
],[3,3,-66])
// Come around the clutch, look past the hatchlings and let the heart
// slide from a silhouette against the ribs to full frame.
const vitals=passage([
  [0,54.81,-42.23,-1773.17, 51,-30,-1848],
  [1.78,113,5,-1801, 51,-30,-1848],
  [3.91,126,56,-1877, 47,-37,-1894],
  [5.44,85,89,-1963, 6,4,-2086],
  [7.38,-16,74,-2048, -48,32,-2200],
  [9.87,-92,51,-2112, -48,32,-2200],
  [11.54,-87,9,-2141, -48,32,-2200],
  [13.52,-13,8,-2137, -48,32,-2200],
  [15.73,39,44,-2161, -48,32,-2200]
],[25,16,8])
const branch=passage([
  [0,5.58,16.55,-2140.36],
  [1.64,74,53,-2171],
  [3.23,124,97,-2233],
  [5.75,154,58,-2293],
  [8.9,139,-16,-2389],
  [11.68,118,-16,-2452],
  [13.24,105,-42,-2488]
],[35,21,-12])
const escape=passage([
  [0,131.71,-14.62,-2413, -12,-30,-2422],
  [1.68,103,-20,-2515, -11,-37,-2552],
  [3.93,19,-49,-2607, -42,8,-2780],
  [6.11,-76,1,-2681, -42,8,-2780],
  [7.7,-97,32,-2718, -42,8,-2780],
  [9.91,-43,56,-2753, -41,20,-3065],
  [12.33,-6,33,-2866, -14,56,-3416]
],[-7,6,-19])

export function eater(m:Eater):FlightPlan{
  const h=new Helm(),aim=V()
  let thrown=0,inward=0,rescue=0,outward=0
  return {tick(g,dt){
    const i=h.begin(g),a=h.age,t=h.time
    if(m.phase<2){
      h.fly(g,dt,bank,t,true,.814)
      i.grab=m.phase===1&&t>15.6&&m.speed<123
      thrown=t
    }else if(m.phase<5){
      if(m.fault){i.rewind=true;return}
      const f=t-thrown
      h.run(g,transit,f,true)
      if(m.phase===2){
        m.orbit.sample(m.orbit.time+.215,aim)
        aim.lerp(sun,.085*smooth(.45,2.3,a))
        h.look(g,dt,aim,.826)
      }else if(f<8.5)h.look(g,dt,sun,.764,lips,smooth(.43,3.2,m.ignition))
      else h.look(g,dt,lips,.764,aim.set(33,-52,-1152),smooth(9.64,12.33,f))
      inward=t
    }else if(m.phase<8){
      const f=t-inward
      h.fly(g,dt,vent,f,true,.863)
      if(m.phase===5&&f>3.62&&m.disabled[0]<g.world)i.fire=true
      if(m.phase===6&&f>8.67&&m.disabled[1]<g.world)i.fire=true
      if(m.phase===7&&f>17.94&&g.pos.distanceTo(egg)<125){
        if(!g.stopped)g.press('KeyF')
        else if(!g.loan.owner)g.press('KeyE')
      }
    }else if(m.phase===8){
      h.fly(g,dt,vitals,a,true,.812)
      if(a<2.8&&g.stopped)g.press('KeyF')
      if(a>6.4&&g.age!==0)g.press('Digit1')
      if(a>11.24&&g.pos.distanceTo(heart)<120){
        if(!g.stopped)g.press('KeyF')
        else if(!g.loan.owner)g.press('KeyE')
      }
      rescue=t
    }else if(m.phase<11){
      const f=t-rescue
      h.run(g,branch,f,true)
      h.look(g,dt,heart,.931,m.pulse,smooth(.19,1.93,f))
      if(g.stopped)g.press('KeyF')
      if(f>3.53&&g.age!==2)g.press('Digit3')
      if(m.phase===10&&g.pos.distanceTo(bypass)<157&&f>8.43)i.rewind=true
      outward=t
    }else{
      const f=t-outward
      h.fly(g,dt,escape,f,true,.97)
      if(m.phase===11){
        if(g.age!==1&&f>1.57)g.press('Digit2')
        if(f>6.28&&g.pos.distanceTo(root)<146)i.fire=true
      }
    }
  }}
}
