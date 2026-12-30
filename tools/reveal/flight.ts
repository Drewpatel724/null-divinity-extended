import {createPilot as second} from '../second-reveal'
import {createPilot as ocean} from '../ocean-reveal'
import {createPilot as archive} from '../archive-reveal'
import {createPilot as eater} from '../eater-reveal'
import {createPilot as morning} from '../morning-pilot'
import type {Game} from '../../src/game'
import type {Continuation} from '../../src/voyage/types'
import cuts from './cuts.json'

export const cameras={second,ocean,archive,eater,morning}
export const edit=cuts.map(c=>({...c,id:c.id as Continuation}))
export const chapters=Object.keys(cameras) as Continuation[]
export type Shot=typeof edit[number]
export const frames=edit.reduce((a,c)=>a+c.end-c.start,0)
export function operator(g:Game){
  const m=g.mission!
  return cameras[m.id as Continuation](m)
}
export function mark(g:Game){
  const m=g.mission!
  return {phase:m.phase,xyz:g.pos.toArray().map(n=>+n.toFixed(3)),aim:[g.yaw,g.pitch].map(n=>+n.toFixed(4)),age:g.age,mode:g.mode,
    owner:g.loan.owner,world:+g.world.toFixed(3),task:m.task}
}
