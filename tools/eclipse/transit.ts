import {CatmullRomCurve3,type Vector3} from 'three'
import type {Game} from '../../src/game'
import {AIM_RATE,actions} from '../../src/flight'
import {V,Y,angleDiff,clamp,smooth} from '../../src/math'
import type {FlightPlan,Mission} from '../../src/voyage/types'
import {station,front,right,up,rail,home,barrel,injector} from '../../src/voyage/penumbra/course'
import {railRibs} from '../../src/voyage/penumbra/driver-course'
import type {Penumbra} from '../../src/voyage/penumbra/sim'

// One continuous take at 60 Hz. Frame zero is the first image after a
// tick and advance. Each excerpt includes start and excludes end.
export const transitCuts:{id:string,title:string,start:number,end:number,still:number}[]=[
  {id:'transit',title:'Above the disk',start:108,end:348,still:213},
  {id:'transit',title:'Find Alcyone in the Past',start:969,end:1197,still:1073},
  {id:'transit',title:'Skim the folded sail',start:1197,end:1377,still:1317},
  {id:'transit',title:'Lend time to the iris',start:1377,end:1599,still:1491},
  {id:'transit',title:'Clear the rim',start:1621,end:1859,still:1758},
  {id:'transit',title:'Race the fractured rings',start:1974,end:2208,still:2130},
  {id:'transit',title:'Return to the Present',start:2431,end:2667,still:2559},
  {id:'transit',title:'Enter the mass driver',start:2742,end:2935,still:2870},
  {id:'transit',title:'Latch onto the seed',start:2935,end:3140,still:3005},
  {id:'transit',title:'Three clocks drift apart',start:3313,end:3552,still:3400},
  {id:'transit',title:'Round the ergosphere',start:3910,end:4149,still:3985},
  {id:'transit',title:'Fire at periapsis',start:4357,end:4523,still:4518},
  {id:'transit',title:'Two fragments in stasis',start:4523,end:4754,still:4647},
  {id:'transit',title:'Release the light',start:4754,end:4904,still:4820},
  {id:'transit',title:'Unfurl the sail in the Future',start:4904,end:5138,still:5010},
  {id:'transit',title:'Let go of the carrier',start:5353,end:5586,still:5510},
  {id:'transit',title:'Turn back to the hole',start:6210,end:6450,still:6418},
  {id:'transit',title:'The lower image of the disk',start:6599,end:6824,still:6702},
  {id:'transit',title:'Sweep across the open sail',start:6860,end:7100,still:6959},
  {id:'transit',title:'Aster calls twice',start:7213,end:7440,still:7388},
  {id:'transit',title:'Wave back',start:7440,end:7583,still:7532},
  {id:'transit',title:'Alcyone is clear',start:7583,end:7812,still:7644}
]

const berth=(x:number,y:number,z:number)=>station.clone().addScaledVector(right,x).addScaledVector(up,y).addScaledVector(front,z)
function hoop(i:number,angle:number,gap:number){
  const {center,radius,x,y}=railRibs[3*i],r=radius-gap
  return center.clone().addScaledVector(x,r*Math.cos(angle)).addScaledVector(y,r*Math.sin(angle))
}

// A pencil line through free space. The suit tracks a point ahead of
// the nearest point on the line using its three ordinary thrust inputs.
class Route{
  private distance=0
  private point=V()
  private axis=V()
  private offset=V()
  private path:CatmullRomCurve3
  private length:number
  remaining:number
  constructor(from:Vector3,marks:Vector3[]){
    this.path=new CatmullRomCurve3([from.clone(),...marks])
    this.path.arcLengthDivisions=1800
    this.remaining=this.length=this.path.getLength()
  }
  ahead(d:number,out:Vector3){
    return this.path.getPointAt(clamp((this.distance+d)/this.length),out)
  }
  locate(p:Vector3){
    this.ahead(0,this.point)
    this.path.getTangentAt(this.distance/this.length,this.axis)
    this.distance=clamp(this.distance+this.offset.subVectors(p,this.point).dot(this.axis),0,this.length)
    this.remaining=this.length-this.distance
  }
}

const approach=()=>[
  berth(1080,851,1490),berth(706,464,601),berth(401,228,204),
  berth(278,126,104),berth(175,78,68),berth(25,12,74)
]
const run=()=>[
  berth(142,62,57),berth(275,111,102),berth(398,59,186),rail[0],
  hoop(0,3.73,33),hoop(1,3.44,32),hoop(2,1.83,49),rail[1],
  hoop(4,2.86,42),injector.clone().addScaledVector(barrel,-162).addScaledVector(Y,105),
  injector.clone().addScaledVector(barrel,-73).addScaledVector(Y,27)
]
const back=()=>[
  berth(496,802,-1387),berth(232,510,-574),home[0],berth(0,306,52),home[1],
  berth(-112,260,124),berth(-74,126,117),home[2],berth(11,9,78)
]

// One unbroken chapter flight. All movement, including the pan across
// the two suspended fragments, comes from the pilot's hands and jets.
export function createPilot(mission:Mission):FlightPlan{
  const m=mission as Penumbra,idle=actions()
  const target=V(),alt=V(),aim=V(),work=V(),origin=V(),drive=V()
  let vx=0,vy=0,ax=0,ay=0,phase=-1,entry=0
  let paused=-1,frozen=-1,shot=false
  let path:Route
  return {tick(g:Game,dt:number){
    const i=g.input
    Object.assign(i,idle)
    if(phase!==m.phase){
      phase=m.phase;entry=g.now
      if(phase===0)path=new Route(g.pos,approach())
      if(phase===1)path=new Route(g.pos,run())
      if(phase===4)path=new Route(g.pos,back())
    }
    const t=g.now-entry
    // Use the shortest arc in yaw even when the observer is nearly
    // between two subjects. Limit the combined slew, acceleration and
    // jerk so transitions between bearings keep the horizon readable.
    function pan(subject:Vector3,other=subject,mix=0,cap=.91){
      aim.subVectors(subject,g.pos).normalize()
      work.subVectors(other,g.pos).normalize()
      const a=Math.atan2(aim.x,-aim.z),b=Math.atan2(work.x,-work.z)
      const u=Math.atan2(aim.y,Math.hypot(aim.x,aim.z)),v=Math.atan2(work.y,Math.hypot(work.x,work.z))
      const dx=angleDiff(g.yaw,a+angleDiff(a,b)*mix)
      const dy=u+(v-u)*mix-g.pitch
      const gain=3.86/Math.pow(1+(3.86*Math.hypot(dx,dy)/cap)**4,.25)
      const x=gain*dx-vx,y=gain*dy-vy
      const k=8.1/Math.sqrt(1+(8.1*Math.hypot(x,y)/2.1)**2)
      const jx=k*x-ax,jy=k*y-ay
      const l=Math.min(1,10*dt/Math.max(.0001,Math.hypot(jx,jy)))
      ax+=jx*l;ay+=jy*l
      vx+=ax*dt;vy+=ay*dt
      g.look(vx*dt/AIM_RATE/g.sensitivity,-vy*dt/AIM_RATE/g.sensitivity)
    }
    function follow(){
      const d=path.remaining
      path.ahead(54,drive).sub(g.pos)
      const gap=drive.length()
      drive.normalize()
      const b=(drive.x*g.forward.x+drive.z*g.forward.z)/Math.max(.04,1-g.forward.y**2)
      const a=drive.dot(g.right),c=drive.y-b*g.forward.y
      i.boost=d>42
      const throttle=clamp(gap/14)*(.32+.68*smooth(42,112,d))
      const s=throttle/Math.max(1,Math.abs(a),Math.abs(b),Math.abs(c))
      i.strafe=a*s;i.forward=b*s;i.lift=c*s
    }
    if(phase===0){
      path.locate(g.pos)
      const d=g.pos.distanceTo(station)
      pan(station,origin,.84*(1-smooth(1.2,16.8,t)),.57)
      follow()
      if(d<725&&g.age!==0)g.press('Digit1')
      if(d<152&&!g.stopped)g.press('KeyF')
      if(d<93&&g.stopped&&!g.loan.owner)g.press('KeyE')
    }else if(phase===1){
      if(t>.47&&g.stopped)g.press('KeyF')
      path.locate(g.pos)
      const d=g.pos.distanceTo(injector)
      path.ahead(264,target)
      if(t<4)pan(target,rail[1],.46,.75)
      else{
        alt.copy(rail[1]).lerp(injector,smooth(4,9,t))
        pan(target,alt,.46+.54*(1-smooth(180,460,d)),.82)
      }
      follow()
      if(m.leg===2){
        if(g.age!==1&&d<635)g.press('Digit2')
        if(d<92){i.grab=true;g.press('Mouse2')}
      }
    }else if(phase===2){
      const p=m.plunge,remaining=m.flight.closest+.5-p
      const open=smooth(.1,4.9,p)*(1-smooth(12.4,21.1,p))
      // Leave space below the seed for the infalling fragment. Stay
      // inside the firing cone even with aim assist disabled.
      const settle=paused<0?0:smooth(.03,.55,g.now-paused)
      target.copy(m.seed).addScaledVector(g.right,-20*settle).addScaledVector(Y,-17*settle)
      pan(target,origin,.61*open,.96)
      if(m.fault){i.rewind=true;paused=-1;shot=false;return}
      const thrust=smooth(.51,1.8,p)*(1-smooth(15.2,19.9,p))*(1-smooth(4.8,6.04,p)+smooth(9.38,10.63,p))
      i.boost=thrust>.02
      i.forward=.49*thrust;i.strafe=-.33*Math.cos(p*.39)*thrust
      i.inspect=p>6.3&&p<9.2
      if(m.ready&&remaining<.055){
        if(paused<0){g.press('KeyF');paused=g.now}
        if(g.now-paused>.63){
          if(g.stopped)g.press('KeyF')
          if(remaining<=dt*.64&&!shot){i.fire=true;g.press('Mouse0');shot=true}
        }
      }
    }else if(phase===3){
      const u=m.after
      if(frozen<0&&u>=.35){g.press('KeyF');frozen=g.now}
      const f=frozen<0?0:g.now-frozen
      if(f>=3.84&&g.stopped)g.press('KeyF')
      // Arc across the two fragments under jet power. Aim back
      // toward the escaping one before letting its clock run.
      const hold=smooth(0,.6,u+f)*(1-smooth(3.01,3.78,f))
      i.boost=f<3.8
      i.strafe=(.34*Math.cos(f*.97)-.14*smooth(1,3.08,f))*hold
      i.forward=-.135*hold
      i.lift=(-.06+.28*smooth(1,3.3,f))*hold
      const anticipation=1-smooth(.03,.31,u)
      target.copy(m.light).addScaledVector(g.right,-20*anticipation).addScaledVector(Y,-17*anticipation)
      pan(target,m.dark,.595*(1-anticipation)*(1-smooth(3.17,3.9,f)),.87)
      if(u>4.43&&g.age!==2)g.press('Digit3')
    }else if(phase===4){
      path.locate(g.pos)
      if(t<8.5)pan(m.light,station,smooth(3.4,8.5,t),.8)
      else if(t<18)pan(station,origin,smooth(9.5,17,t),.79)
      else{
        target.subVectors(origin,g.pos).normalize()
        alt.subVectors(station,g.pos).normalize()
        target.lerp(alt,smooth(20.7,26.54,t)).add(g.pos)
        pan(target,m.boat,smooth(29.2,31.9,t),.79)
      }
      follow()
    }else if(phase===5){
      pan(m.boat)
      if(t>1.24)g.press('KeyE')
    }else{
      pan(m.boat,m.boat,0,1.18)
      i.strafe=.49*smooth(.44,2,t)*(1-smooth(3,5.2,t))
      i.forward=-.49*smooth(.4,1.56,t)*(1-smooth(2,3.8,t))
    }
  }}
}
