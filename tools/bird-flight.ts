import type {Game} from '../src/game'
import {AIM_RATE,actions} from '../src/flight'
import {V,angleDiff,clamp,smooth} from '../src/math'
import type {Exodus} from '../src/voyage/shoal/sim'

// Optional detour for a recorded flight. Call before the ordinary Exodus
// pilot. This only moves the pointer and holds flight and grip controls.
export function birdFlight(m:Exodus):(g:Game,dt:number)=>boolean{
  const b=m.bird,ray=V(),target=V()
  let seen=Infinity,braked=Infinity,steady=Infinity
  return (g,dt)=>{
    const t=g.now-m.since
    if(m.phase!==3||t>18||g.now-b.reachedAt>2.68)return false
    const input=g.input
    Object.assign(input,actions())
    const aim=(at:typeof target,rate:number)=>{
      ray.subVectors(at,g.pos).normalize()
      const x=angleDiff(g.yaw,Math.atan2(ray.x,-ray.z))
      const y=Math.asin(clamp(ray.y,-1,1))-g.pitch
      const step=Math.min(1,rate*dt/Math.max(.0001,Math.hypot(x,y)))
      const scale=step/(AIM_RATE*g.sensitivity)
      g.look(x*scale,-y*scale)
    }
    if(b.returned||b.flying){
      const k=smooth(.087,.721,g.now-b.looseAt)
      b.toWorld(target.set(.207,1.137*k,0),target)
      aim(target,.96)
      // Coast in just as the glove meets the other side of the pane.
      const approach=clamp((g.pos.distanceTo(target)-1.965)*.142,0,.316)
      const age=g.now-b.reachedAt
      // Clear the rotating deck before the ordinary pilot mends the hull.
      input.forward=age>1.74?-smooth(1.74,2.12,age):approach*smooth(.181,.54,g.now-b.looseAt)
    }else if(b.held){
      input.grab=true
      const gap=g.pos.distanceTo(b.slot)
      if(gap<8.15&&g.speed<6)braked=Math.min(braked,t)
      if(t<braked+.37)input.focus=true
      else{
        const right=smooth(.074,.841,t-braked-.37)*(g.aimAssist?.64:1.28)
        aim(b.toWorld(target.set(right,0,0),target),.73)
        steady=b.ready?Math.min(steady,t):Infinity
        if(t>braked+1.47&&t>steady+.523)input.grab=false
      }
    }else if(t>3.69){
      aim(b.position,.91)
      if(b.available)seen=Math.min(seen,t)
      if(t>seen+.327)input.grab=true
    }else input.focus=true
    return true
  }
}
