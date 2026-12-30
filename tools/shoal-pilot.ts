import type {Game} from '../src/game'
import type {FlightPlan,Mission} from '../src/voyage/types'
import type {Exodus} from '../src/voyage/shoal/sim'
import {JET} from '../src/voyage/shoal/course'
import {actions} from '../src/flight'

// Uses only ordinary flight controls. It deliberately watches the two
// formations fold back together and follows the hospital ship into its lift.
export function createPilot(mission:Mission):FlightPlan{
  const m=mission as Exodus
  return {
    tick(g:Game){
      const a=g.input,oldGrip=a.grab
      const t=g.now-m.since
      Object.assign(a,actions())
      a.focus=true
      const d=g.pos.distanceTo(m.objective)
      if(m.regroup){a.absorb=d<44;return}
      switch(m.phase){
        case 0:
          a.focus=t>1.76
          a.absorb=d<46&&t>9.6
          break
        case 1:
          a.grab=-g.pos.z>JET-254
          break
        case 2:
          a.grab=oldGrip&&t<.5
          break
        case 3:
          a.rewind=d<120&&t>4.15
          break
        case 4:
          a.grab=d<91&&t>1.49
          break
        case 5:
          a.grab=m.attached&&m.tension<.92
          break
        case 6:
          a.fire=m.inRange&&d<243
          break
        case 7:
          // Touch can keep one finger on follow, tap stasis with the
          // second, and return that finger to boost after clearing the wave.
          if(!m.shielded&&m.hint.startsWith('[F]')&&m.shockDistance<(g.aimAssist?178:147))
            g.press('KeyF')
          if(m.shielded&&g.mode===1&&g.now-m.shatteredAt>.56)g.press('KeyF')
          a.boost=t>2.04&&(!g.aimAssist||g.stopped===0)
          break
        default:
          a.focus=false
      }
    }
  }
}
