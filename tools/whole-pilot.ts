// A continuous flight, including the six detours and the five new chapters.
// This module uses the players' controls only, with no teleports, scripted
// camera or state injection. It can run unchanged inside Chromium.
import {Director} from './director'
import {createPilot as second} from './second-pilot'
import {createPilot as ocean} from './ocean-pilot'
import {createPilot as archive} from './archive-pilot'
import {createPilot as eater} from './eater-pilot'
import {createPilot as morning} from './morning-pilot'
import type {Game} from '../src/game'
import type {Controls} from '../src/input'
import type {Mission,FlightPlan,Continuation} from '../src/voyage/types'

export const continuationPilots={second,ocean,archive,eater,morning}
export class ThroughFlight {
  private previous?:Mission
  private chapter?:FlightPlan
  private director=new Director()
  tick(g:Game,dt:number,c:Controls){
    const m=g.mission
    if(!m||g.stage<9){
      this.director.tick(g,dt,c)
      return
    }
    if(m!==this.previous){
      this.previous=m
      this.chapter=continuationPilots[m.id as Continuation](m)
    }
    this.chapter!.tick(g,dt)
  }
}
