import type {FrameContext, Mission, Realm, Scenery} from './types'
export type SceneryFactory=(ctx:FrameContext,mission:Mission)=>Scenery
// Chapters are independent of the renderer. Only the current set is instantiated.
import {createScenery as pelagos} from './pelagos/view'
import {createScenery as shoal} from './shoal/view'
import {createScenery as parallax} from './parallax/view'
import {createScenery as pellicle} from './pellicle/view'
import {createScenery as vespers} from './vespers/view'
import {createScenery as umbra} from './umbra/view'
import {createScenery as second} from './second/view'
import {createScenery as ocean} from './ocean/view'
import {createScenery as archive} from './archive/view'
import {createScenery as morning} from './morning/view'
import {createScenery as eater} from './eater/view'
import {createScenery as penumbra} from './penumbra/view'
export const scenes:Partial<Record<Realm,SceneryFactory>>={pelagos,pellicle,shoal,vespers,parallax,umbra,second,ocean,archive,eater,morning,penumbra}
