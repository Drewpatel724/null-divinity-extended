import type {Game} from '../../src/game'
import {angleDiff,V} from '../../src/math'
import {windowCentre} from '../../src/voyage/pelagos/signal'
import type {Pelagos} from '../../src/voyage/pelagos/sim'
import type {Exodus} from '../../src/voyage/shoal/sim'
import type {PhotonSea} from '../../src/voyage/umbra/sim'
import {onGlass} from '../../src/voyage/umbra/repeater'
import type {Key} from './controls'

// Three optional interactions from the original campaign. These need more
// precise steering than G alone. Step the arrow keys once per displayed tick.
export class Discoveries {
  private lampAt=0
  private chimeAt=0
  private perch=0
  private ray=V()
  private aim(g:Game,at:Game['pos'],dt:number){
    const keys:Key[]=[]
    const {x,y,z}=this.ray.subVectors(at,g.pos)
    const dx=angleDiff(g.yaw,Math.atan2(x,-z))
    const dy=Math.atan2(y,Math.hypot(x,z))-g.pitch
    if(Math.abs(dx)>.85*dt)keys.push(dx>0?'right':'left')
    if(Math.abs(dy)>.69*dt)keys.push(dy>0?'up':'down')
    return keys
  }
  keys(g:Game,dt:number):Key[]|undefined{
    const m=g.mission
    if(!m||m.complete)return
    if(m.id==='pelagos'&&m.phase===0){
      const age=g.now-this.lampAt
      if(this.lampAt){
        if(age<2.9)return age<.1||age>.4&&age<.5||age>1&&age<1.1?['e']:[]
        if(age<3.5)return ['s']
        return
      }
      const keys=this.aim(g,windowCentre,dt)
      if(g.pos.distanceTo(windowCentre)>8+.14*g.speed&&this.ray.normalize().dot(g.forward)>.88)keys.push('w')
      else if((m as Pelagos).signal.looking(g)&&g.speed<1)this.lampAt=g.now
      return keys
    }
    if(m.id==='umbra'&&m.phase===2){
      const sea=m as PhotonSea
      if(!this.chimeAt&&sea.dive>2&&onGlass(this.ray,g,sea.frame)){
        this.chimeAt=g.now
        return ['g','x','z']
      }
      if(this.chimeAt&&g.now-this.chimeAt>2.7&&g.now-this.chimeAt<5.4)return ['g','x','i']
    }
    if(m.id!=='shoal')return
    const fleet=m as Exodus,b=fleet.bird,t=g.now-fleet.since
    if(m.phase===0&&t<9.6)return t>1.76?['g']:[]
    if(m.phase===1)return -g.pos.z>592?['g','x']:['g']
    if(m.phase===2&&t<.5)return ['g','x']
    if(m.phase!==3)return
    if(b.returned){
      if(g.now-b.reachedAt<2.4)return []
      return
    }
    if(b.flying)return []
    if(b.held){
      if(!this.perch&&b.slot.distanceTo(g.pos)<8.15&&g.speed<6)this.perch=g.now
      if(!this.perch||g.now-this.perch<.36)return ['g','x']
      const keys=this.aim(g,b.toWorld(this.ray.set(1.28,0,0),this.ray),dt)
      if(g.now-this.perch>1.67&&b.ready)return []
      keys.push('x')
      return keys
    }
    if(t<3.69)return ['g']
    const keys=this.aim(g,b.position,dt)
    if(b.available)keys.push('x')
    return keys
  }
}
