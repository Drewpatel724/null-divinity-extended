import type {Mission,Realm} from './types'
export type Manifest=Partial<Record<Realm,()=>Mission>>
import {createMission as pelagos} from './pelagos/sim'
import {createMission as shoal} from './shoal/sim'
import {createMission as parallax} from './parallax/sim'
import {createMission as pellicle} from './pellicle/sim'
import {createMission as vespers} from './vespers/sim'
import {createMission as umbra} from './umbra/sim'
import {createMission as second} from './second/sim'
import {createMission as ocean} from './ocean/sim'
import {createMission as archive} from './archive/sim'
import {createMission as eater} from './eater/sim'
import {createMission as morning} from './morning/sim'
import {createMission as penumbra} from './penumbra/sim'
export const itinerary:Manifest={pelagos,pellicle,shoal,vespers,parallax,umbra}
export const extended:Manifest={...itinerary,second,ocean,archive,eater,morning}
// The side flight is addressable but never affects campaign history.
export const edition:Manifest={...extended,penumbra}
