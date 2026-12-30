import type {Vector3} from 'three'
import {FlightLog,chaptersFor} from '../../src/chapters'
import {actions,AIM_RATE,IDLE} from '../../src/flight'
import type {Game} from '../../src/game'
import {V,angleDiff,ease,smooth} from '../../src/math'
import type {FlightPlan} from '../../src/voyage/types'
import {createPilot as pelagos} from '../pelagos-pilot'
import {createPilot as parallax} from '../parallax-pilot'
import {createPilot as pellicle} from '../pellicle-pilot'
import {createPilot as umbra} from '../umbra-pilot'

// Frame zero follows the first input and 1/60 s of simulation. Each cut
// includes start and excludes end. Repeated IDs share the same flight.
export const otherCuts:{id:string,title:string,start:number,end:number,still:number}[]=[
  {id:'more-pelagos',title:'Skim the Pelagos tug',start:450,end:594,still:577},
  {id:'more-pelagos',title:'Spin the habitat',start:2878,end:3022,still:2987},
  {id:'more-pellicle',title:'Wake the Hollow Saint',start:4990,end:5134,still:5097},
  {id:'more-pellicle',title:'Fly through its pupil',start:6142,end:6292,still:6227},
  {id:'more-orrery',title:'A galaxy in the Orrery',start:24,end:156,still:93},
  {id:'more-orrery',title:'Absorb the galaxy',start:156,end:292,still:242},
  {id:'more-parallax',title:'Freeze both echoes together',start:3509,end:3632,still:3581},
  {id:'more-parallax',title:'Touch your reflection',start:4654,end:4798,still:4746},
  {id:'more-umbra',title:'Compare the clocks',start:3418,end:3562,still:3548},
  {id:'more-umbra',title:'Ride the blue current',start:3997,end:4141,still:4106},
  {id:'more-interval',title:'Pass between the keepers',start:208,end:352,still:270},
  {id:'more-interval',title:'Let the universe go',start:688,end:832,still:719}
]

const entrance:Record<string,string>={
  'more-pelagos':'pelagos','more-pellicle':'pellicle','more-orrery':'home-5',
  'more-parallax':'parallax','more-umbra':'umbra','more-interval':'home-8'
}

export function startOther(g:Game,id:string):FlightPlan{
  const manifest=g.journey.itinerary,key=entrance[id]
  const route=chaptersFor(manifest),index=route.findIndex(c=>c.id===key)
  if(index<0||g.status!==IDLE)throw Error('Invalid campaign take '+id)
  // The recorder gets its own contiguous chapter history.
  const entries=route.slice(0,index+1).map(c=>({
    at:c.id,families:c.stage>=4&&c.id!=='shoal'?2048:0
  }))
  const save=JSON.stringify({entries})
  const log=new FlightLog(manifest,{getItem:()=>save,setItem:()=>{}})
  if(!log.restore(g,key))throw Error('Unavailable entrance '+key)
  if(!g.active)g.start()
  const m=g.mission
  if(m){
    if(key==='pelagos')return pelagos(m)
    const pilot=key==='pellicle'?pellicle(m):key==='parallax'?parallax(m):umbra(m)
    let f=-1
    const idle=actions(),aim=framing()
    return {tick(g,dt){
      ++f
      const i=g.input
      if(key==='parallax'&&m.phase===9&&g.distance<163){
        // Match our reflection's hand with a slow, unassisted approach.
        Object.assign(i,idle)
        i.forward=.15+.82*smooth(37,145,g.distance)
        i.strafe=.14*(1-smooth(53,135,g.distance))
        i.lift=-.056
        if(g.distance<23)g.press('KeyE')
        return
      }
      pilot.tick(g,dt)
      if(key==='parallax'&&m.phase===7){
        // Drift across the crossing as the two recorded pilots converge.
        i.strafe=.112*smooth(3405,3460,f)*(1-smooth(3560,3605,f))
        i.lift=-.55*i.strafe
        if(f>=3465){
          i.focus=false
          i.forward=.075*smooth(3465,3530,f)*(1-smooth(3565,3620,f))
          const k=smooth(3465,3540,f)*(1-smooth(3575,3650,f))
          aim(g,dt,m.objective,.105*k,-.212*k)
        }
      }
      if(key==='pellicle'&&m.phase===6){
        // Strafe toward the pupil's axis while the Future opens it.
        i.strafe=-.45*smooth(4980,5100,f)*(1-smooth(5400,5500,f))
        i.lift=-.6*i.strafe
      }
      if(key==='umbra'&&m.phase===2&&f>=3340){
        // Offset the skiff to compare the two clocks.
        const k=smooth(3380,3490,f)*(1-smooth(3580,3680,f))
        i.inspect=f>=3460&&f<3608
        i.focus=false
        i.forward=-.756*smooth(3340,3430,f)*(1-smooth(3590,3660,f))
        aim(g,dt,m.objective,.47*k,-.254*k)
      }
    }}
  }
  // Follow the same object through absorption, when the mission's
  // objective has already changed to the next encounter.
  return passage(g.objective,key==='home-5')
}

// Smooth both look axes together, capped at 0.82 rad/s, 2.4 rad/s²
// and 15 rad/s³. The offsets leave room for the hands in the foreground.
function framing(){
  const aim=V()
  let vx=0,vy=0,ax=0,ay=0
  return (g:Game,dt:number,target:Vector3,yaw=0,pitch=0)=>{
    aim.subVectors(target,g.pos)
    const d=aim.length()
    const dx=angleDiff(g.yaw,Math.atan2(aim.x,-aim.z)+yaw)
    const dy=Math.atan2(aim.y,Math.hypot(aim.x,aim.z))+pitch-g.pitch
    const speed=Math.min(4.6,.82/Math.max(.0001,Math.hypot(dx,dy)))
    const x=dx*speed-vx,y=dy*speed-vy
    const gain=Math.min(ease(9.5,dt)/dt,2.4/Math.max(.00001,Math.hypot(x,y)))
    const jx=x*gain-ax,jy=y*gain-ay
    const step=Math.min(1,15*dt/Math.max(.00001,Math.hypot(jx,jy)))
    ax+=jx*step;ay+=jy*step;vx+=ax*dt;vy+=ay*dt
    g.look(vx*dt/AIM_RATE/g.sensitivity,-vy*dt/AIM_RATE/g.sensitivity)
    return d
  }
}

function passage(target:Vector3,orrery:boolean):FlightPlan{
  const idle=actions(),aim=framing()
  let f=-1
  return {tick(g,dt){
    ++f
    const i=g.input
    Object.assign(i,idle)
    const d=aim(g,dt,target)
    if(orrery){
      i.forward=.73*smooth(22,42,d)
      i.strafe=-.28*(1-smooth(70,145,f))+.36*smooth(126,193,f)
      i.lift=.12*(1-smooth(52,129,f))-.11*smooth(136,182,f)
      if(f===221)g.press('KeyE')
    }else{
      i.forward=.64*smooth(17,42,d)
      i.strafe=.06*(1-smooth(100,210,f))-.12*smooth(230,336,f)+.22*smooth(422,535,f)
      i.lift=.04-.11*smooth(188,341,f)+.109*smooth(469,576,f)
    }
  }}
}
