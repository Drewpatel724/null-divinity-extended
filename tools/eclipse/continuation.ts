import {FlightLog,chaptersFor} from '../../src/chapters'
import {IDLE} from '../../src/flight'
import type {Game} from '../../src/game'
import type {FlightPlan} from '../../src/voyage/types'
import type {Second} from '../../src/voyage/second/sim'
import {second} from './continuation-second'
import type {Archive} from '../../src/voyage/archive/sim'
import {archive} from './continuation-archive'
import type {Eater} from '../../src/voyage/eater/sim'
import {eater} from './continuation-eater'
import type {Morning} from '../../src/voyage/morning/sim'
import {first} from './continuation-first'
import type {Ocean} from '../../src/voyage/ocean/sim'
import {ocean} from './continuation-ocean'

// Optional excerpts from six uninterrupted playthroughs. At 60 Hz frame
// zero follows the first tick and advance. The end frame is exclusive.
// Adjacent ranges are safe to join without resetting the pilot.
export const continuationCuts:{id:string,title:string,start:number,end:number,still:number}[]=[
  {id:'new-second',title:'A wave through frozen time',start:103,end:343,still:246},
  {id:'new-second',title:'Wind and release the counterweight',start:652,end:892,still:840},
  {id:'new-second',title:'Break the lock',start:966,end:1194,still:1138},
  {id:'new-second',title:'Carry Aster through the blast',start:1384,end:1624,still:1473},
  {id:'new-second',title:'Pass above the witnesses',start:2040,end:2271,still:2188},

  {id:'new-ocean',title:'Face to face with a glass kite',start:1100,end:1340,still:1279},
  {id:'new-ocean',title:'Sweep over its dorsal sail',start:1340,end:1576,still:1446},
  {id:'new-ocean',title:'Weave between the bells',start:2458,end:2698,still:2617},
  {id:'new-ocean',title:'Fly through suspended spray',start:3590,end:3830,still:3759},
  {id:'new-ocean',title:'Deflect the western tide',start:4334,end:4574,still:4440},
  {id:'new-ocean',title:'A giant crosses the eastern jet',start:5006,end:5246,still:5210},
  {id:'new-ocean',title:'Turn the eastern tide',start:5246,end:5486,still:5317},
  {id:'new-ocean',title:'Lend the young a second',start:5760,end:6000,still:5908},
  {id:'new-ocean',title:'The tide lifts',start:6772,end:7012,still:6811},
  {id:'new-ocean',title:'Swim alongside the young',start:7826,end:8066,still:7985},

  {id:'new-breaker',title:'The breaker falls over the city',start:3428,end:3668,still:3582},
  {id:'new-breaker',title:'Catch the falling wave',start:3668,end:3817,still:3813},
  {id:'new-breaker',title:'Pull the wave back into the sky',start:3817,end:3968,still:3860},
  {id:'new-breaker',title:'The water comes down again',start:3968,end:4208,still:4129},

  {id:'new-archive',title:'Through the first blue gate',start:352,end:592,still:450},
  {id:'new-archive',title:'Skip to the second universe',start:790,end:1017,still:921},
  {id:'new-archive',title:'The third gate',start:1017,end:1249,still:1114},
  {id:'new-archive',title:'Under a dead god',start:1318,end:1558,still:1493},
  {id:'new-archive',title:'Dive into the fourth universe',start:1902,end:2142,still:1991},
  {id:'new-archive',title:'Enter the broken world',start:2142,end:2382,still:2245},
  {id:'new-archive',title:'Mend the memory of Aster',start:4186,end:4416,still:4256},
  {id:'new-archive',title:'The ship remembers',start:4416,end:4656,still:4528},
  {id:'new-archive',title:'Reverse the escapement',start:5601,end:5841,still:5787},
  {id:'new-archive',title:'Pass into the last red sky',start:6745,end:6985,still:6815},
  {id:'new-archive',title:'Take hold of the breach',start:7198,end:7438,still:7414},
  {id:'new-archive',title:'Close the breach',start:7438,end:7678,still:7526},

  {id:'new-eater',title:'The Eater and its captive worlds',start:36,end:276,still:132},
  {id:'new-eater',title:'Skim the tongue',start:560,end:800,still:685},
  {id:'new-eater',title:'Draw and release the shard',start:927,end:1119,still:1049},
  {id:'new-eater',title:'Slingshot around the moon',start:1119,end:1359,still:1208},
  {id:'new-eater',title:'Starlight opens the gill',start:1359,end:1599,still:1416},
  {id:'new-eater',title:'Dive inside',start:1735,end:1975,still:1868},
  {id:'new-eater',title:'Weaken the first gravity well',start:1994,end:2234,still:2146},
  {id:'new-eater',title:'Fire on the second well',start:2290,end:2530,still:2396},
  {id:'new-eater',title:'The brood takes flight',start:2993,end:3233,still:3165},
  {id:'new-eater',title:'Restart the first heart',start:3780,end:4020,still:3951},
  {id:'new-eater',title:'Reverse the pulse',start:4402,end:4642,still:4547},
  {id:'new-eater',title:'Cut the tether',start:4860,end:5100,still:4937},

  {id:'new-first',title:'Light the beacon',start:314,end:554,still:419},
  {id:'new-first',title:'Aster at the harbour',start:940,end:1180,still:1111},
  {id:'new-first',title:'A second greeting',start:1180,end:1420,still:1287},
  {id:'new-first',title:'Take the paper bird',start:1420,end:1660,still:1584},
  {id:'new-first',title:'Carry it to the pier',start:1721,end:1961,still:1881},
  {id:'new-first',title:'Set the bird on the clock',start:2048,end:2288,still:2188},
  {id:'new-first',title:'Return the key',start:2424,end:2664,still:2496},
  {id:'new-first',title:'The family waves at dawn',start:3040,end:3280,still:3151},
  {id:'new-first',title:'Aster reveals the sun',start:3448,end:3688,still:3579},
  {id:'new-first',title:'One last look at the watch',start:3688,end:3872,still:3794},
  {id:'new-first',title:'The first morning',start:3872,end:4112,still:4077}
]

const entrance:Record<string,string>={
  'new-second':'second','new-ocean':'ocean','new-breaker':'ocean','new-archive':'archive',
  'new-eater':'eater','new-first':'morning'
}

export function startContinuation(g:Game,id:string):FlightPlan{
  const key=entrance[id],manifest=g.journey.itinerary
  if(g.status===IDLE){
    // Each take starts from a canonical chapter entrance with the rescue
    // branch intact. The operator never touches the player's progress.
    const route=chaptersFor(manifest),at=route.findIndex(c=>c.id===key)
    if(at<0)throw Error('Invalid continuation take '+id)
    const entries=route.slice(0,at+1).map(c=>({at:c.id,
      families:c.stage>=4&&c.id!=='shoal'?2048:0,bird:true,
      legacy:{waved:true,aster:true,nursery:true,archiveEcho:true,brood:true}
    }))
    const save=JSON.stringify({entries})
    const log=new FlightLog(manifest,{getItem:()=>save,setItem:()=>{}})
    if(!log.restore(g,key))throw Error('Unavailable entrance '+key)
    if(!g.active)g.start()
  }
  const m=g.mission
  if(!m||m.id!==key)throw Error('Wrong chapter for '+id)
  if(m.id==='second')return second(m as Second)
  if(m.id==='archive')return archive(m as Archive)
  if(m.id==='eater')return eater(m as Eater)
  if(m.id==='morning')return first(m as Morning)
  if(m.id==='ocean')return ocean(m as Ocean,id==='new-breaker')
  throw Error('Missing pilot for '+id)
}
