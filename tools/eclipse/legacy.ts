import type {Vector3} from 'three'
import {FlightLog,chaptersFor} from '../../src/chapters'
import {actions,AIM_RATE,IDLE} from '../../src/flight'
import type {Game} from '../../src/game'
import {V,angleDiff,ease,smooth,SEED,SOURCE,SEAL,IRIS,CHOIR,HOLE} from '../../src/math'
import type {FlightPlan} from '../../src/voyage/types'
import {createPilot as shoal} from '../shoal-pilot'
import {createPilot as vespers} from '../vespers-pilot'

// Half-open frame ranges at 60 Hz. Record frame zero immediately after
// the first input sample and advance. Repeated IDs share one flight.
export const legacyCuts:{id:string,title:string,start:number,end:number,still:number}[]=[
  {id:'old-molt',title:'The rupture stops',start:166,end:366,still:311},
  {id:'old-vesper',title:'Vesper before the fire',start:44,end:221,still:111},
  {id:'old-armada',title:'Throw the wreck through the seal',start:51,end:261,still:134},
  {id:'old-iris',title:'Race the iris',start:38,end:207,still:129},
  {id:'old-fleet',title:'Split the convoy',start:752,end:979,still:856},
  {id:'old-fleet',title:'The hospital ship rewinds',start:1916,end:2146,still:2014},
  {id:'old-wardens',title:'Rewind the attack',start:93,end:278,still:188},
  {id:'old-ione',title:'Raise Ione’s orbit',start:2456,end:2687,still:2519},
  {id:'old-custodian',title:'Open fire on the Custodian',start:50,end:184,still:167},
  {id:'old-custodian',title:'Stop time and bank nine lances',start:184,end:396,still:276},
  {id:'old-custodian',title:'Reflect a bolt through the mirror',start:396,end:600,still:515},
  {id:'old-horizon',title:'The last surface',start:24,end:171,still:143}
]

const entrance:Record<string,string>={
  'old-molt':'home-0','old-vesper':'home-1','old-armada':'home-2',
  'old-iris':'home-3','old-fleet':'shoal','old-wardens':'home-4','old-ione':'vespers',
  'old-custodian':'home-6','old-horizon':'home-7'
}

export function startLegacy(g:Game,id:string):FlightPlan{
  const key=entrance[id],manifest=g.journey.itinerary
  const route=chaptersFor(manifest),index=route.findIndex(c=>c.id===key)
  if(index<0||g.status!==IDLE)throw Error('Invalid campaign take '+id)
  // Read only an isolated chapter save. Never open the player's log.
  const entries=route.slice(0,index+1).map(c=>({
    at:c.id,families:c.stage>=4&&c.id!=='shoal'?2048:0
  }))
  const save=JSON.stringify({entries})
  const log=new FlightLog(manifest,{getItem:()=>save,setItem:()=>{}})
  if(!log.restore(g,key))throw Error('Unavailable entrance '+key)
  if(!g.active)g.start()
  if(g.mission){
    if(key==='shoal')return shoal(g.mission)
    if(key==='vespers'){
      const mission=g.mission,transfer=vespers(mission)
      let f=0,lastYaw=g.yaw,lastPitch=g.pitch
      return {tick(g,dt){
        transfer.tick(g,dt)
        // Advance the gravity pull. On release, carry the last sight
        // velocity through the turn as Ione overtakes the observer.
        if(f>=2474&&mission.phase===6)g.input.fast=true
        const yaw=g.yaw,pitch=g.pitch
        if(f>=2474&&!g.input.grab){
          g.input.focus=false
          const k=Math.exp(-5*dt)/AIM_RATE/g.sensitivity
          g.look(angleDiff(lastYaw,yaw)*k,(lastPitch-pitch)*k)
        }
        lastYaw=yaw;lastPitch=pitch
        ++f
      }}
    }
  }
  return throughSector(id,g)
}

function throughSector(id:string,entry:Game):FlightPlan{
  const neutral=actions(),aim=V(),next=V(),splinter=V(12,2,64)
  // Memorize the starting bearing of the large plate above Vesper.
  // Continuing to follow it during the grab would turn away from the seal.
  const plating=entry.bodies[81].p.clone()
  let f=-1,vx=0,vy=0,ax=0,ay=0
  return {tick(g,dt){
    ++f
    const i=g.input
    Object.assign(i,neutral)
    const t=f*dt
    // Bound both axes together when a target changes direction. The
    // limits are 3.2 rad/s² of acceleration and 25 rad/s³ of jerk.
    const look=(to:Vector3,blend=0,other=to)=>{
      aim.subVectors(to,g.pos).normalize()
      if(blend)aim.lerp(next.subVectors(other,g.pos).normalize(),blend).normalize()
      const dx=angleDiff(g.yaw,Math.atan2(aim.x,-aim.z))
      const dy=Math.atan2(aim.y,Math.hypot(aim.x,aim.z))-g.pitch
      const speed=Math.min(5.1,1.07/Math.max(.0001,Math.hypot(dx,dy)))
      const x=dx*speed-vx,y=dy*speed-vy
      const gain=Math.min(ease(10.2,dt)/dt,3.2/Math.max(.00001,Math.hypot(x,y)))
      const jx=x*gain-ax,jy=y*gain-ay
      const step=Math.min(1,25*dt/Math.max(.00001,Math.hypot(jx,jy)))
      ax+=jx*step;ay+=jy*step;vx+=ax*dt;vy+=ay*dt
      g.look(vx*dt/AIM_RATE/g.sensitivity,-vy*dt/AIM_RATE/g.sensitivity)
    }
    switch(id){
      case 'old-molt':
        look(SEED,.61*smooth(1.01,3.27,t)+.39*smooth(4.05,5.59,t),splinter)
        i.strafe=.3*smooth(3.88,4.61,t)
        i.forward=.41*smooth(3.92,5,t)
        break
      case 'old-vesper':
        look(SOURCE)
        i.forward=smooth(17,40,g.distance);i.strafe=.54*(1-smooth(2,4,t))
        if(f===96)g.press('Digit1')
        break
      case 'old-armada':
        look(SEAL,.86*smooth(8,48,f)*(1-smooth(66,136,f)),plating)
        i.forward=smooth(42,67,g.pos.distanceTo(SEAL));i.strafe=-.29+.75*smooth(85,166,f)
        if(f===19)g.press('Digit2')
        i.grab=f>=63&&f<184
        break
      case 'old-iris':
        // Climb over the open lock, then dive through the rotating iris.
        // Fast-forward brings the next opening round during the boost.
        look(IRIS,smooth(1,1.85,t),CHOIR)
        if(f===42)g.press('Digit3')
        i.forward=1;i.boost=f>73;i.fast=f>=54&&f<143
        i.lift=.14*smooth(0,32,f)*(1-smooth(66,104,f))-.2*smooth(80,112,f)*(1-smooth(116,140,f))
        break
      case 'old-wardens':
        look(g.actors[1].p)
        i.forward=smooth(36,68,g.pos.distanceTo(g.actors[1].p))
        i.strafe=-.47*(1-smooth(.3,1.5,t))
        i.fire=f>=74&&f<=139
        i.rewind=f>=192&&f<259
        break
      case 'old-custodian':
        // Stop time as the first volley approaches. Ease backward as the
        // lances spool up so the fan of all nine remains in view.
        look(g.boss.p)
        if(f===58)g.press('Digit1')
        i.forward=smooth(65,100,g.distance)
        i.strafe=.37*(1-smooth(2.5,3,t))
        if(f===191||f===326)g.press('KeyF')
        i.fire=f>=113&&f<191||f>=212&&f<280||f>555
        if(f>=185&&f<342){
          i.forward=-.054*smooth(204,257,f)
          i.strafe=.092*smooth(239,312,f)
        }
        // The second shell is a mirror. Catch its salvo with a fresh grip.
        if(f===416)g.press('Digit3')
        i.grab=f===506
        if(f>=350)i.strafe=-.49
        break
      case 'old-horizon':
        look(HOLE)
        i.forward=1;i.boost=f>44
        break
    }
  }}
}
