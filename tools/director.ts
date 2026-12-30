// One continuous real campaign with all three optional discoveries.
// No special simulation commands, camera coordinates or skipped time.
import {harbourFlight} from './berth'
import {CampaignPilot} from './route-pilot'
import {birdFlight} from './bird-flight'
import {lampFlight} from './lamp-flight'
import type {Controls} from '../src/input'
import type {Mission} from '../src/voyage/types'
import type {Exodus} from '../src/voyage/shoal/sim'
import type {Game} from '../src/game'

export class Director extends CampaignPilot{
  private last?:Mission
  private start=0
  private visit?:(g:Game,dt:number)=>boolean
  private struck=false
  protected fly(g:Game,dt:number){
    const m=this.mission!
    if(this.last!==m){
      this.last=m
      this.visit=m.id==='pelagos'?lampFlight(m):m.id==='shoal'?birdFlight(m as Exodus):undefined
      this.start=g.now
      this.struck=false
    }
    if(this.visit?.(g,dt))return
    super.fly(g,dt)
    if(m.id!=='umbra')return
    const t=g.now-this.start
    if(m.phase===2&&t>=57.8&&t<57.92){
      g.input.fire=true
      if(!this.struck){g.press('Mouse0');this.struck=true}
    }
    g.input.inspect=t>60.94&&t<62.53
  }
  tick(g:Game,dt:number,c:Controls){
    if(g.stage===9&&g.journey.rescued){harbourFlight(g,dt);return}
    super.tick(g,dt,c)
    if(!g.mission){
      const t=g.elapsed
      g.input.inspect=g.stage===0&&t>5.12&&t<6.79
    }
  }
}
