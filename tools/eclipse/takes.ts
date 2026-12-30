import type {Game} from '../../src/game'
import type {Controls} from '../../src/input'
import {preview} from '../../src/chapters'
import {region} from '../../src/voyage/crossing'
import type {FlightPlan} from '../../src/voyage/types'
import {startLegacy} from './legacy'
import {startContinuation} from './continuation'
import {startOther} from './other'
import {createPilot} from './transit'
import {createPilot as returningPilot} from './mirrors'
import {createPilot as oldTransit} from '../penumbra-pilot'
import {openGate} from './sounding'
import {ThroughFlight} from '../whole-pilot'

export type Cut={shot:number,id:string,title:string,start:number,end:number,still:number,offset:number}

export function operate(g:Game,id:string,controls:Controls):FlightPlan{
  if(id==='campaign'){
    const through=new ThroughFlight()
    g.start()
    return {tick(g,dt){through.tick(g,dt,controls)}}
  }
  if(id==='scan'||id==='transit'||id==='carrier'||id==='mirrors'){
    if(!preview(g,'penumbra'))throw Error('No free sightline')
    if(id==='scan')return openGate()
    return id==='mirrors'?returningPilot(g.mission!):id==='carrier'?oldTransit(g.mission!):createPilot(g.mission!)
  }
  if(id.startsWith('new-'))return startContinuation(g,id)
  if(id.startsWith('more-'))return startOther(g,id)
  return startLegacy(g,id)
}

export function mark(g:Game){
  const m=g.mission
  return {chapter:m?.id??('home-'+g.stage),phase:m?.phase??g.stage,
    xyz:g.pos.toArray().map(n=>+n.toFixed(5)),aim:[g.yaw,g.pitch,g.roll,g.bank].map(n=>+n.toFixed(6)),
    age:g.age,mode:g.mode,owner:g.loan.owner,world:+g.world.toFixed(5),task:m?.task||g.title,
    area:m?region[m.id]:0}
}
