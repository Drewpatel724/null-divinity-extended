import type {Game} from '../src/game'
import {AIM_RATE,actions} from '../src/flight'
import {V,angleDiff,clamp,ease} from '../src/math'
import type {FlightPlan,Mission} from '../src/voyage/types'
import {ASTER,BRANCH,ECHO,KEEPER,SPINE} from '../src/voyage/archive/fold'
import type {Archive} from '../src/voyage/archive/sim'

type Choices={echo?:boolean,detour?:boolean,miss?:boolean}

/** The camera route is an input recording recipe. Each edit point is tied
 * to an observed event so it survives variable frame rates and pausing. */
export function createPilot(mission:Mission,choices:Choices={}):FlightPlan{
  const m=mission as Archive
  const idle=actions(),look=V()
  let phase=-1,since=0,x=0,y=0,station=0,first=0,missed=false,echoAt=0
  let side=choices.detour?1:0
  return {
    tick(g:Game,dt:number){
      const i=g.input;Object.assign(i,idle)
      if(m.phase!==phase){
        phase=m.phase;since=g.now;station=x=y=0
      }
      const t=g.now-since
      const aim=(at=m.objective,maximum=1.02)=>{
        const p=look.subVectors(at,g.pos)
        const yaw=Math.atan2(p.x,-p.z),pitch=Math.atan2(p.y,Math.hypot(p.x,p.z))
        const k=ease(9.3,dt)
        x+=k*(clamp(angleDiff(g.yaw,yaw)*3.15,-maximum,maximum)-x)
        y+=k*(clamp((pitch-g.pitch)*3.29,-maximum,maximum)-y)
        g.look(x*dt/AIM_RATE/g.sensitivity,-y*dt/AIM_RATE/g.sensitivity)
      }
      const focus=(delay=0)=>{
        if(t>delay)i.focus=true
        else aim()
      }
      const press=(key:string)=>g.press(key)
      const near=(d:number)=>{
        if(g.distance<d&&!station)station=g.now
        return station?g.now-station:0
      }
      if(side===1){
        aim(BRANCH.position)
        if(t>1.89)i.forward=1
        if(m.offCourse){side=2;since=g.now;x=y=0}
        return
      }
      if(side===2){
        focus(.64)
        if(t>2.14&&m.offCourse&&!m.decoded)press('Mouse0')
        if(!m.offCourse){side=0;since=g.now;x=y=0}
        return
      }
      if(phase===0){
        if(t<2.91){
          aim(look.set(-71,-16,-361),.23)
          i.forward=.58;i.strafe=.34
        }else{
          focus(4.1)
          if(t>5.8&&t<7.25)i.boost=true
        }
      }else if(phase===1){
        const settled=near(39)
        if(t<1.76)aim(ASTER,.5)
        else focus(2.49)
        if(t>2.87&&t<4.07)i.strafe=-.48
        if(settled>.71&&g.age!==0)press('Digit1')
        if(settled>2.74){
          if(!i.grab&&m.mend===0)press('Mouse2')
          i.grab=true
        }
      }else if(phase===2){
        if(choices.echo!==false&&!m.heard){
          aim(ECHO,.36)
          if(t>.83&&!g.stopped)press('KeyF')
          if(g.stopped&&t>1.74&&!g.loan.owner)press('KeyE')
        }else{
          if(!echoAt)echoAt=g.now
          const elapsed=g.now-echoAt
          if(elapsed>.75&&g.stopped)press('KeyF')
          if(elapsed<.97)aim(ASTER,.26)
          else if(elapsed<2.79)aim(SPINE.position,.85)
          else i.focus=true
        }
      }else if(phase===3){
        const settled=near(42)
        if(t<2.86){
          aim(look.set(96,94,-342),.35)
          i.forward=.79
        }else focus(4.29)
        if(settled>1.08&&g.age!==1)press('Digit2')
        if(settled>2.93)i.rewind=true
      }else if(phase===4){
        i.focus=true
        if(t>1.2&&!g.stopped&&g.freezeCharge>.5)press('KeyF')
        if(t>2.48&&g.stopped&&!g.loan.owner)press('KeyE')
        if(choices.miss&&!missed&&m.wind>.42){press('KeyF');missed=true}
      }else if(phase===5){
        i.focus=true
        if(t>.92&&g.stopped)press('KeyF')
        if(t>2.1&&g.now-m.lastShot>.52)press('Mouse0')
      }else if(phase===6){
        if(t<2.5)aim(look.set(-7,101,-356),.43)
        else if(t<4.34)aim(SPINE.position,.49)
        else i.focus=true
        if(t>4.86&&g.age!==2)press('Digit3')
      }else if(phase===7){
        const settled=near(99)
        if(t<2.2){aim(KEEPER,.79);i.forward=.7}
        else i.focus=true
        if(t>2.9&&t<4.1)i.strafe=.44
        if(settled>1.7){
          if(!m.squeeze)press('Mouse2')
          i.grab=true
        }
      }else if(phase===8){
        i.focus=true
        if(m.imprint>=1){
          if(!first)first=g.now
          if(g.now-first>.76)press('KeyE')
        }
      }else if(phase===9)aim(KEEPER,.44)
    }
  }
}
