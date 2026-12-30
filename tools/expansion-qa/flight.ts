import {strict as assert} from 'node:assert'
import {ShaderMaterial} from 'three'
import {Cosmos} from '../../src/cosmos'
import {Game} from '../../src/game'
import {FlightLog,preview} from '../../src/chapters'
import {edition} from '../../src/voyage/route'
import type {Realm} from '../../src/voyage/types'
import type {Morning} from '../../src/voyage/morning/sim'
import type {Penumbra} from '../../src/voyage/penumbra/sim'
import {minimumGain,pairedGain} from '../../src/voyage/penumbra/orbit'
import {Discoveries} from './discoveries'
import {Input,type Device,type Edge} from './controls'
import {Pilot,type Route} from './pilot'

// The required order and phase counts are independent of the live route.
// A missing chapter, duplicate checkpoint or skipped objective must fail.
const route=['home-0','home-1','pelagos','home-2','pellicle','home-3','shoal','home-4',
  'vespers','home-5','parallax','home-6','umbra','home-7','home-8',
  'second','ocean','archive','eater','morning']
const counts:Record<Realm,number>={
  pelagos:5,pellicle:8,shoal:9,vespers:12,parallax:11,umbra:8,second:8,ocean:14,
  archive:10,eater:13,morning:8,penumbra:7
}
type Profile={route:Route,device:Device,hz:number,risk?:boolean,reload?:boolean,discover?:boolean}
export const profiles={
  complete:{route:'rescue',device:'keyboard',hz:60,discover:true},
  alternate:{route:'loss',device:'keyboard',hz:60,risk:true},
  continue:{route:'loss',device:'pad',hz:30,risk:true,reload:true},
  assist:{route:'rescue',device:'touch',hz:30,risk:true},
  pointer:{route:'rescue',device:'mouse',hz:45},
  penumbra:{route:'penumbra',device:'keyboard',hz:60},
  retry:{route:'penumbra',device:'touch',hz:30,risk:true}
} satisfies Record<string,Profile>
export type ProfileName=keyof typeof profiles

// Only FlightLog writes this store. Entries always originate in gameplay.
export class Save {
  private records=new Map<string,string>()
  writes=0
  getItem(key:string){return this.records.get(key)??null}
  setItem(key:string,value:string){this.records.set(key,value);this.writes++}
  get raw(){return [...this.records.values()][0]}
  get ledger(){
    assert.equal(this.records.size,1)
    return JSON.parse(this.raw) as {last:string,entries:{at:string,families:number,bird?:boolean}[]}
  }
}

const round=(v:number)=>+v.toFixed(5)
function entry(g:Game){
  const j=g.journey
  return {families:j.rescued,bird:j.paperBird,legacy:{...j.legacy}}
}
function location(g:Game){
  return {id:g.mission?.id??'home-'+g.stage,stage:g.stage,...entry(g)}
}
function reload(store:Save,field:Game['field'],id:string){
  const raw=store.raw,log=new FlightLog(edition,store),game=new Game(edition)
  game.field=field
  assert.equal(log.resume?.id,id,'Wrong Continue chapter')
  assert(log.restore(game,id),'Cannot load '+id)
  assert.equal(location(game).id,id)
  assert(game.active&&!game.journey.preview)
  assert.equal(store.raw,raw,'Continue rewrote its save')
  return {game,log}
}
function ending(g:Game,loss:boolean){
  assert.equal(g.mission?.id,'morning')
  const m=g.mission as Morning,j=g.journey,alive=!loss
  const expected={aster:alive,nursery:alive,archiveEcho:alive,brood:alive,waved:alive}
  assert.deepEqual(j.legacy,expected,'Unexpected decisions in the campaign')
  assert.deepEqual({aster:m.vessel,nursery:m.nursery,archiveEcho:m.echo,brood:m.brood,waved:m.replied},
    expected,'The coast did not receive earlier decisions')
  assert.equal(m.rescued,j.rescued)
  assert.equal(m.hasBird,j.paperBird)
  assert.equal(m.choice,loss?'keep':'give')
  assert.equal(g.mortal,!loss)
  assert(m.complete&&m.rise>26.36)
  const beacon=(m.rescued/2048)*(.64+.09*Number(m.hasBird)+.13*Number(m.nursery)+.14*Number(m.brood))
  assert(Math.abs(m.beacon-beacon)<1e-6,'Beacon disagrees with the rescue')
  return {choice:m.choice,mortal:g.mortal,beacon:round(m.beacon),...entry(g)}
}

export function fly(name:ProfileName,store=new Save(),observe?:(game:Game,time:number)=>void){
  const config:Profile=profiles[name]
  const {route:branch,hz,device,risk=false,discover=false}=config
  const dt=1/hz,stride=Math.max(1,Math.round(hz/10)),bonus=branch==='penumbra',loss=branch==='loss'
  const initial=store.raw,initialWrites=store.writes
  const probe=!bonus&&(device!=='touch'||loss)
  const field=bonus?undefined:new Cosmos(new ShaderMaterial()).field
  const pilot=new Pilot(branch,device,risk),secrets=discover?new Discoveries():undefined
  let g=new Game(edition),log=new FlightLog(edition,store)
  g.field=field
  assert.deepEqual(log.route.map(c=>c.id),route)
  if(bonus)assert(preview(g,'penumbra'))
  else{
    assert.equal(initial,undefined,'Campaign needs a fresh store')
    g.start()
  }
  const edges:Edge[]=[]
  let input=new Input(g,device,edges)
  const chapters:{frame:number,id:string,title:string,history:ReturnType<typeof entry>}[]=[]
  const phases:{frame:number,id:Realm,phase:number,task:string}[]=[]
  const transitions:{frame:number,kind:string,to:number}[]=[]
  const respawns:{frame:number,id:string,health:number,armor:number,position:number[]}[]=[]
  const discoveries:{frame:number,id:string,value:number}[]=[]
  const restored:{frame:number,id:string}[]=[]
  const orbits:{frame:number,step:number,task:string}[]=[]
  const loans:Record<string,number>={},events:Record<string,number>={}
  const modes=new Set<number>(),ages=new Set<number>()
  let terminal=-1,frame=0,at='',since=0,progress='',hp=100,peak=0,bank=0
  let missed=false,wreck=false,received=false,escaped=false,clockAfterChoice=0
  let before=0,clockHeld=false,priorDeaths=0
  const limit=hz*(bonus?390:1600)
  for(;frame<limit;frame++){
    assert(g.active&&g.journey.preview===bonus,'Unexpected session change at '+frame)
    const oldArmor=g.armor,oldStage=g.stage
    const special=secrets?.keys(g,dt)
    if(terminal>=0){
      const elapsed=frame-terminal
      if(!bonus&&elapsed===0)before=g.world
      // Press F after the decision to test the ability itself. Press again
      // half a second later to release stasis in the Keep branch.
      if(!bonus&&elapsed===Math.round(hz/2)){
        clockHeld=g.world===before
        assert.equal(clockHeld,loss,'Wrong power after the choice')
        assert.equal(g.mode===1,loss)
      }
      // Touch hides the stasis button once the suit becomes mortal.
      input.apply(frame,probe&&(elapsed===0||elapsed===Math.round(hz/2))?['f']:[])
    }else if(special||frame%stride===0)input.apply(frame,special??pilot.keys(g))
    g.advance(dt)
    observe?.(g,frame*dt*1000)
    log.visit(g)
    const m=g.mission,j=g.journey,id=m?.id??'home-'+g.stage
    const pen=m?.id==='penumbra'?m as Penumbra:null
    const step=m?m.id+'-'+m.phase+'-'+(pen?.last.step??0):g.changingChapter?'fold':id
    if(progress!==step){progress=step;since=frame}
    if(frame-since>hz*135)throw Error([name,'stalled',step,frame,m?.task,m?.hint,g.distance,g.age,g.mode].join(' / '))
    const speed=g.vel.length()
    assert(Number.isFinite(g.world+g.now+g.distance+speed+g.pos.lengthSq()+g.pitch+g.yaw+g.roll+g.hp+
      g.freezeCharge+g.reverseSeconds+g.input.roll),'Nonfinite state at '+step)
    assert(g.hp>0&&g.hp<=100&&g.freezeCharge>=0&&g.freezeCharge<=1)
    hp=Math.min(hp,g.hp);peak=Math.max(peak,speed);bank=Math.max(bank,g.readyShots)
    ages.add(g.age);modes.add(g.mode)
    if(g.loan.owner){
      assert.equal(g.mode,1,'Time lent outside stasis')
      loans[g.loan.owner]=(loans[g.loan.owner]??0)+1
    }
    if(m&&(m.id!==phases.at(-1)?.id||m.phase!==phases.at(-1)?.phase))
      phases.push({frame,id:m.id,phase:m.phase,task:m.task})
    if(m?.id==='second'&&m.task==='Aster fell silent')wreck=true
    if(pen){
      if(pen.last.step!==orbits.at(-1)?.step)orbits.push({frame,step:pen.last.step,task:m!.task})
      missed||=pen.fault
      received||=pen.sounding.matched
      escaped||=pen.task==='Blue reached the Far Shore'&&pen.sextant.companion?.path.outcome==='captured'
    }
    let returned=false
    for(const cue of g.cues){
      events[cue.kind]=(events[cue.kind]??0)+1
      if(cue.kind==='fold'||cue.kind==='arrive')transitions.push({frame,kind:cue.kind,to:cue.value!})
      if(cue.kind==='watch'&&cue.value!>=10&&m&&['pelagos','shoal','umbra'].includes(m.id))
        discoveries.push({frame,id:m.id,value:cue.value!})
      if(cue.kind==='respawn'){
        assert.equal(g.stage,oldStage)
        assert.equal(g.armor,oldArmor)
        assert.equal(g.hp,100)
        assert(g.invuln>g.now&&g.held===-1&&!g.volleyBank.length)
        assert.equal(g.sealHP,0)
        assert(g.cues.some(c=>c.kind==='hurt'))
        respawns.push({frame,id,armor:g.armor,health:g.hp,position:cue.at!.toArray().map(round)})
        returned=true
      }
    }
    assert.equal(g.deaths-priorDeaths,Number(returned),'A death and a respawn must be paired')
    priorDeaths=g.deaths
    // Consume dispatched events, just as the front end does each tick.
    g.cues.length=0
    if(bonus){
      assert.equal(store.writes,initialWrites,'Preview wrote to the campaign')
    }else if(log.cursor!==at){
      assert.equal(log.cursor,id)
      assert.equal(id,route[chapters.length],'Chapter progression changed')
      at=id
      const prefix=route.slice(0,chapters.length+1)
      assert.deepEqual(log.unlocked.map(c=>c.id),prefix)
      if(prefix.length>1){
        const ledger=store.ledger
        assert.equal(ledger.last,id)
        assert.deepEqual(ledger.entries.map(e=>e.at),prefix)
        const row=ledger.entries.at(-1)!
        assert.equal(row.families,j.rescued)
        assert.equal(!!row.bird,j.paperBird)
      }
      chapters.push({frame,id,title:g.title,history:entry(g)})
      if(config.reload&&chapters.length>1){
        // Reload only a bookmark that the current flight has already earned.
        const saved=reload(store,field,id)
        assert.deepEqual(location(saved.game),location(g))
        assert.deepEqual([...saved.game.journey.done],[...j.done])
        input.apply(frame+1,[])
        g=saved.game;log=saved.log
        priorDeaths=0
        input=new Input(g,device,edges)
        restored.push({frame:frame+1,id})
      }
    }
    if(terminal<0&&(pen?.last.done||m?.id==='morning'&&m.complete))terminal=frame+1
    if(terminal>=0&&frame+1>=terminal+(bonus?8:1)*hz){
      if(!bonus){clockAfterChoice=g.world-before;assert(g.world>before)}
      break
    }
  }
  assert(frame<limit&&terminal>=0,name+' did not finish')
  const missions=bonus?['penumbra']:route.filter(id=>!id.startsWith('home-'))
  const expected=missions.flatMap(id=>Array.from({length:counts[id as Realm]},(_,i)=>id+'-'+i))
    .filter(key=>!loss||key!=='ocean-11')
  assert.deepEqual([...new Set(phases.map(p=>p.id+'-'+p.phase))],expected,'Missing or reordered objectives')
  assert.deepEqual([...ages].sort(),[0,1,2])
  const confirmations=discoveries.map(e=>[e.id,e.value])
  if(discover){
    assert.equal(g.journey.rescued,2048)
    assert(g.journey.paperBird)
    assert.deepEqual(confirmations,[
      ['pelagos',13],['pelagos',13],['pelagos',13],['pelagos',14],['pelagos',14],['pelagos',14],
      ['shoal',16],['shoal',15],['shoal',15],['umbra',10],['umbra',11],['umbra',12]
    ])
  }
  const summary={name,config,frames:frame+1,seconds:round((frame+1)*dt),decisionStride:stride,
    terminal,chapters,phases,transitions,discoveries,respawns,restored,loans,events,
    modes:[...modes],ages:[...ages],minimumHp:round(hp),peakSpeed:round(peak),maxBankedShots:bank,
    writes:store.writes-initialWrites,edges}
  if(bonus){
    const m=g.mission as Penumbra
    assert(m.complete&&m.last.done&&m.last.quiet&&g.journey.done.has('penumbra'))
    assert.deepEqual(orbits.map(o=>o.step),[0,1,2,3,4,5,6])
    assert.equal(m.last.attempt,1)
    assert.equal(m.last.samples[0],m.last.samples[1])
    assert.equal(missed,risk)
    assert.equal(m.paired,!risk)
    assert.equal(Number.isFinite(m.heardAgain),m.paired)
    assert(m.gain>=(risk?minimumGain:pairedGain)&&Number.isFinite(m.heard)&&m.lift===1)
    if(!risk)assert(received&&escaped&&m.sextant.count===1)
    if(risk)assert(modes.has(-1))
    assert.equal(store.raw,initial)
    assert.equal(respawns.length,0)
    return {...summary,bonus:{orbits,missed,received,escaped,gain:round(m.gain),paired:m.paired,
      pulseGap:m.paired?round(m.heardAgain-m.heard):null,quiet:m.last.quiet},ending:null}
  }
  assert.deepEqual(chapters.map(c=>c.id),route)
  assert.deepEqual([...g.journey.done],missions)
  assert.deepEqual(respawns.map(r=>[r.id,r.armor]),risk?[['home-4',0],['home-6',1]]:[])
  assert.equal(restored.length,config.reload?19:0)
  assert.equal(wreck,risk)
  assert(g.journey.rescued>=1434&&g.journey.rescued<=2048)
  assert(bank>=5&&events.enemy>0&&events.horizon===1&&events.dawn===1)
  assert.deepEqual([...modes].sort(),[-1,0,1,2])
  const folds=[1,0,4,0,2,0,5,0,3,0,6,0,8,9,10,11]
  const arrivals=[...folds.slice(0,12),7,...folds.slice(12)]
  assert.deepEqual(transitions.filter(t=>t.kind==='fold').map(t=>t.to),folds)
  // Restoring an away mission also emits its ordinary arrival cue.
  assert.deepEqual(transitions.filter(t=>t.kind==='arrive').map(t=>t.to),
    arrivals.flatMap(v=>config.reload&&v?[v,v]:[v]))
  assert.deepEqual(Object.keys(loans),loss?
    ['winder','pump','escapement','heart','beacon']:
    ['winder','aster','pump','nursery','Aster’s echo','escapement','brood','heart','beacon'])
  assert.equal(summary.writes,19)
  const decision=ending(g,loss)
  // A saved Morning restores the live entrance. No final decision leaks in.
  const again=reload(store,field,'morning')
  assert.deepEqual(location(again.game),location(g))
  assert.equal((again.game.mission as Morning).choice,null)
  assert(!again.game.mortal&&!again.game.mission!.complete)
  assert.deepEqual(again.log.unlocked.map(c=>c.id),route)
  return {...summary,bonus:null,ending:{...decision,wreck,probe,clockHeld,clockAfterChoice:round(clockAfterChoice)}}
}
