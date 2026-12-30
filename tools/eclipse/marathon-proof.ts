// Read-only checks against two independently rehearsed 60 Hz games. In
// particular this observer never calls visit(), restore() or recall() on
// the flying game. Every save must have come through the real draw loop.
import type {Game} from '../../src/game'
import type {FlightLog} from '../../src/chapters'
import type {Cut,mark} from './takes'

type Decisions=Game['journey']['legacy']
type Entry={id:string,bird:boolean,families:number,legacy:Decisions}
export type Reference={
  cut:Cut,keys:ReturnType<typeof mark>[],
  chapters:(Entry&{frame:number,title:string})[],visited:Entry[],
  legs:{frame:number,id:string,position:number[]}[],
  final:{done:string[],minimumHP:number,peakSpeed:number,largestReverseWindow:number},
  events:Record<string,number>,holds:(keyof Game['input'])[],
  samples:[number,number,number,string,number,string,number|null,number,number][]
}

export function check(ok:unknown,why:string):asserts ok{
  if(!ok)throw Error(why)
}
function same(a:unknown,b:unknown,why:string){
  const actual=JSON.stringify(a),wanted=JSON.stringify(b)
  if(actual!==wanted)throw Error(why+' got '+actual+' expected '+wanted)
}
function entry(g:Game,id:string):Entry{
  const j=g.journey
  return {id,bird:j.paperBird,families:j.rescued,legacy:{...j.legacy}}
}
function saved(){
  const keys=Object.keys(localStorage).filter(k=>k.startsWith('null-divinity.chapters.'))
  if(!keys.length)return
  check(keys.length===1&&keys[0].includes('.v2.'),'Unexpected campaign storage')
  return JSON.parse(localStorage.getItem(keys[0])!)
}

export class Witness{
  private chapter=0
  private leg=0
  private phase=''
  private minHP=100
  private peak=0
  private rewind=0
  private max={world:0,speed:0,dial:0,position:0}
  private events:Record<string,number>={}
  private ids:string[]=[]
  constructor(private g:Game,private log:FlightLog,private ref:Reference){
    check(!g.active&&!g.journey.preview&&!saved(),'Expected a fresh title screen and origin')
    same(log.route.map(c=>c.id),ref.chapters.map(c=>c.id),'Route')
    same(log.unlocked.map(c=>c.id),['home-0'],'Initial unlocks')
  }
  // The dispatcher empties this queue in normal play.
  count(){
    for(const {kind} of this.g.cues)this.events[kind]=(this.events[kind]??0)+1
  }
  examine(i:number){
    const {g,ref,log}=this
    const mission=g.mission,j=g.journey,speed=g.vel.length()
    const [world,mode,age,owner,velocity,dial,dialTime,held,mortal]=ref.samples[i]
    check(g.active&&!j.preview&&!g.deaths&&!this.events.respawn,'Paused, preview, death or respawn')
    check(Number.isFinite(g.now+g.world+speed+g.pos.lengthSq()+g.distance+g.hp+
      g.yaw+g.pitch+g.bank+g.roll),'Nonfinite flight')
    check(Math.abs(g.now-(i+1)/60)<1e-6,'Simulation clock drift')
    let mask=0
    for(let k=0;k<ref.holds.length;k++)if(g.input[ref.holds[k]])mask|=1<<k
    check(g.mode===mode&&g.age===age&&g.loan.owner===owner&&+g.mortal===mortal&&mask===held,
      'Era, clock, loan, ending or held input mismatch')
    const d=this.max
    d.world=Math.max(d.world,Math.abs(g.world-world))
    d.speed=Math.max(d.speed,Math.abs(speed-velocity))
    if(dial&&dialTime!==null)d.dial=Math.max(d.dial,Math.abs(g.loan.clock(dial)-dialTime))
    check(d.world<.001&&d.speed<.02&&d.dial<.001,'Divergence from flight telemetry')
    this.minHP=Math.min(this.minHP,g.hp)
    this.peak=Math.max(this.peak,speed)
    this.rewind=Math.max(this.rewind,j.rewind)
    const key=mission?mission.id+'-'+mission.phase:j.crossing?'fold':'home-'+g.stage
    const expected=ref.legs[this.leg]
    if(key!==this.phase||expected?.frame===i){
      check(expected?.frame===i&&expected.id===key,'Phase '+key+' expected '+expected?.id+' at '+expected?.frame)
      const p=expected.position
      d.position=Math.max(d.position,Math.hypot(g.pos.x-p[0],g.pos.y-p[1],g.pos.z-p[2]))
      check(d.position<.035,'Phase position mismatch')
      this.phase=key
      this.leg++
    }
    if(i===0||i===ref.cut.still||i===ref.cut.end-1){
      const r=ref.keys[i===0?0:i===ref.cut.still?1:2]
      check(Math.hypot(g.yaw-r.aim[0],g.pitch-r.aim[1],g.roll-r.aim[2],g.bank-r.aim[3])<.004&&
        Math.hypot(g.pos.x-r.xyz[0],g.pos.y-r.xyz[1],g.pos.z-r.xyz[2])<.035,'Camera key mismatch')
    }
    const current=ref.chapters[this.chapter]
    if(current?.frame===i){
      const {id,bird,families,legacy}=current
      same(entry(g,id),{id,bird,families,legacy},'Carried history '+id)
      this.ids.push(id)
      same(log.unlocked.map(c=>c.id),this.ids,'Unlocks at '+id)
      const ledger=saved()
      if(this.chapter||ledger){
        same(ledger?.entries.map((c:{at:string})=>c.at),this.ids,'Saved sequence')
        same(ledger.last,id,'Continue point')
      }
      this.chapter++
    }
    check(log.cursor===this.ids[this.chapter-1],'Unexpected checkpoint '+log.cursor)
  }
  finish(full:boolean){
    const {g,log,ref,events}=this
    const restored:Entry[]=[]
    if(full){
      check(this.chapter===20&&this.leg===ref.legs.length,'Incomplete campaign')
      check(g.stage===9&&g.mission?.id==='morning'&&g.mission.complete&&g.mortal,'Ending incomplete')
      check(g.journey.rescued===2048&&g.journey.paperBird&&
        Object.values(g.journey.legacy).every(Boolean),'Incomplete rescue')
      same([...g.journey.done],ref.final.done,'Completed missions')
      check(Math.abs(this.minHP-ref.final.minimumHP)<.01&&Math.abs(this.peak-ref.final.peakSpeed)<.01&&
        Math.abs(this.rewind-ref.final.largestReverseWindow)<.001,'Flight extrema differ')
      same(events,ref.events,'Event counts')
      // Reconstruct from actual browser storage. Fresh game instances
      // exercise every entrance, outside the measured render interval.
      const newLog=log.constructor as typeof FlightLog,newGame=g.constructor as typeof Game
      const reload=new newLog(g.journey.itinerary,localStorage)
      same(reload.resume?.id,'morning','Stored Continue point')
      for(const chapter of reload.unlocked){
        const candidate=new newGame(g.journey.itinerary)
        check(reload.restore(candidate,chapter.id),'Cannot restore '+chapter.id)
        if(!chapter.stage)candidate.start()
        const before=candidate.mission
        candidate.advance(1/60)
        check(candidate.mission===before&&candidate.stage===chapter.stage&&before?.id===chapter.away&&
          Number.isFinite(candidate.distance+candidate.world),'Broken entrance '+chapter.id)
        restored.push(entry(candidate,chapter.id))
      }
      same(restored,ref.visited,'Restored families and decisions')
    }
    return {complete:full,through:this.ids,phases:this.leg,restored,events,drift:this.max,
      minHP:this.minHP,maxSpeed:this.peak,rewind:this.rewind,deaths:g.deaths,world:g.world,
      seconds:g.now,mortal:g.mortal,done:[...g.journey.done],...entry(g,log.cursor)}
  }
}
