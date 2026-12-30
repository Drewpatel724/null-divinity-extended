// Camera pilot for the continuous campaign. No inventory, stage or transform
// is set here. Each pilot only operates the same actions available in the game.
import {Pilot} from './pilot.mjs'
import {createPilot as pelagos} from './pelagos-pilot'
import {createPilot as shoal} from './shoal-pilot'
import {createPilot as parallax} from './parallax-pilot'
import {createPilot as pellicle} from './pellicle-pilot'
import {createPilot as vespers} from './vespers-pilot'
import {createPilot as umbra} from './umbra-pilot'
import {actions} from '../src/flight'
import type {Game} from '../src/game'
import type {FlightPlan, Mission, Realm} from '../src/voyage/types'
import type {Controls} from '../src/input'

const builders:Partial<Record<Realm,(m:Mission)=>FlightPlan>>={pelagos,pellicle,shoal,vespers,parallax,umbra}
export class CampaignPilot {
  core=new Pilot()
  excursion?:FlightPlan
  mission?:Mission
  protected fly(g:Game,dt:number){this.excursion!.tick(g,dt)}
  tick(g:Game,dt:number,controls:Controls){
    if(g.mission){
      if(g.mission!==this.mission){
        this.mission=g.mission
        const build=builders[g.mission.id]
        if(!build)throw new Error('A continuation requires ThroughFlight')
        this.excursion=build(g.mission)
        for(const key of this.core.keyset)controls.release(key)
        this.core.keyset.clear()
      }
      this.fly(g,dt)
      return
    }
    if(this.mission||g.journey.crossing){
      this.mission=undefined;this.excursion=undefined
      for(const key of this.core.keyset)controls.release(key)
      this.core.keyset.clear()
      Object.assign(g.input,actions())
      this.core.stage=-1
      if(g.journey.crossing)return
    }
    this.core.steer(g,dt,controls)
  }
}
