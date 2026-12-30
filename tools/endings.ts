// Read a v1-format fixture at the last original chapter and play through
// the expansion. MATRIX=1 checks every combination of seven decisions,
// with and without a fresh checkpoint load at each expansion crossing.
import {writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import { Game } from '../src/game'
import { extended,itinerary } from '../src/voyage/route'
import { FlightLog } from '../src/chapters'
import { HarbourPilot } from './second-pilot'
import { createPilot as ocean } from './ocean-pilot'
import { createPilot as archive } from './archive-pilot'
import { createPilot as eater } from './eater-pilot'
import { MorningPilot } from './morning-pilot'
import {strict as a} from 'node:assert'
const route=new FlightLog(itinerary)
function run(flag:number,cadence:number,reload:boolean,sensitivity:number=1,calm=0,wave=true,count=1434+flag*7,portrait=''){
  const rescue=!!(flag&1),nursery=!!(flag&2),echo=!!(flag&4),brood=!!(flag&8),bird=!!(flag&16),keep=!!(flag&32)
  a(count>=1434&&count<=2048)
  const original=JSON.stringify({last:'home-8',entries:route.route.map(x=>({at:x.id,families:x.stage>=4?count:0,bird:x.stage>=4&&bird}))})
  const storage=new Map([[route['key'],original]])
  const store={getItem:(k:string)=>storage.get(k)??null,setItem:(k:string,v:string)=>{storage.set(k,v)}}
  let g=new Game(extended),l=new FlightLog(extended,store)
  function restore(id:string){
    g=new Game(extended);l=new FlightLog(extended,store)
    a(l.restore(g,id),id);g.sensitivity=sensitivity;g.motion=calm?0:1
  }
  restore('home-8')
  let pilot:any=null,m:any=null,n=0
  const dt=1/cadence,stages=[]
  const controls=(m:any)=>({second:()=>new HarbourPilot(rescue?'rescue':'loss',wave),ocean:()=>ocean(m,nursery),archive:()=>archive(m,{echo}),eater:()=>eater(m,brood),morning:()=>new MorningPilot(keep)} as any)[m.id]()
  g.input.focus=true
  for(let i=0;i<cadence*740;i++){
    if(m!==g.mission){
      const id=g.mission!.id
      if(reload){restore(id)}
      m=g.mission;pilot=controls(m);n=i
      stages.push(id)
      a.equal(g.journey.rescued,count)
      a.equal(g.journey.paperBird,bird)
    }
    if(m){
      pilot.tick(g,dt)
      if(i-n>180*cadence){throw new Error([flag,m.id,m.phase,m.task,m.hint,g.distance,g.mode,g.loan.owner].join('/'))}
    }
    g.advance(dt);g.cues.length=0
    l.visit(g)
    if(m?.id==='morning'&&m.complete){
      a.deepEqual(stages,['second','ocean','archive','eater','morning'])
      a.deepEqual([m.vessel,m.nursery,m.echo,m.brood,m.hasBird,m.choice,m.rescued,g.mortal],[rescue,nursery,echo,brood,bird,keep?'keep':'give',count,!keep])
      a.equal(storage.get(route['key']),original)
      const later=new FlightLog(extended,store);a.equal(later.unlocked.length,20)
      a.equal(m.replied,wave)
      a.equal(g.deaths,0)
      const expected={aster:rescue,nursery,archiveEcho:echo,brood,waved:wave}
      a.deepEqual(g.journey.legacy,expected)
      const beacon=(count/2048)*(.64+.09*Number(bird)+.13*Number(nursery)+.14*Number(brood))
      a(Math.abs(m.beacon-beacon)<1e-6)
      const restored=new Game(extended)
      a(later.restore(restored,'morning'))
      a.equal(restored.journey.paperBird,bird)
      a.equal(restored.journey.rescued,count)
      a.deepEqual(restored.journey.legacy,expected)
      a.equal(restored.mortal,false)
      // Do not infer the last choice from a flag. Try to stop the sun.
      const before=g.world
      g.press('KeyF')
      g.advance(.2)
      a.equal(g.mode===1,keep)
      a.equal(g.world===before,keep)
      if(keep){
        g.press('KeyF')
        g.advance(.2)
        a(g.world>before)
      }else{
        g.input.rewind=true
        g.advance(.2)
        a(Math.abs(g.world-before-.4)<1e-7)
      }
      const bytes=storage.get(later['key'])!.length
      if(portrait){
        const key=later['key']
        writeFileSync(join(process.env.PORTRAITS!,portrait+'.json'),JSON.stringify({key,log:JSON.parse(storage.get(key)!),keep})+'\n')
      }
      console.log('ok',flag,cadence,!!reload,Math.round(i/cadence),m.choice,m.beacon.toFixed(2),m.replied,g.deaths,bytes)
      return {mask:flag|(+wave<<6),hz:cadence,reload,calm:!!calm,legacy:expected,bird,count,bytes,
        choice:m.choice,seconds:+(i/cadence).toFixed(3),beacon:m.beacon,deaths:g.deaths,stasis:keep}
    }
  }
  throw Error('stalled')
}
if(process.env.PORTRAITS){
  mkdirSync(process.env.PORTRAITS,{recursive:true})
  for(const [i,id] of ['aster','nursery','echo','brood','bird','keep','reply','population','home'].entries()){
    const mask=i<6?31^(1<<i):31
    run(mask,60,false,1,0,id!=='reply',id==='population'?1434:2048,id)
  }
}else if(process.env.MATRIX==='1'){
  const rows:ReturnType<typeof run>[]=[]
  for(let bits=0;bits<128;bits++){
    for(const reload of [false,true]){
      // A matched pair shares decisions and a population. Vary cadence, restarts
      // and motion. Half of the 128 pairs use each population boundary.
      const parity=bits.toString(2).split('1').length%2
      const count=parity?1434:2048
      const item:ReturnType<typeof run>=run(bits&63,reload?30:60,reload,1,Number(reload),!!(bits&64),count)
      if(reload){
        const twin:ReturnType<typeof run>=rows.at(-1)!
        for(const key of ['choice','beacon','count','bird','mask','stasis','legacy'] as const)
          a.deepEqual(twin[key],item[key])
      }
      rows.push(item)
    }
  }
  a.equal(new Set(rows.map(x=>x.mask)).size,128)
  a.equal(rows.length,256)
  if(process.env.OUT)writeFileSync(process.env.OUT,JSON.stringify(rows,null,2)+'\n')
  console.log('Verified 128 decision combinations across 256 flights')
}else for(const [flag,hz,reload,sensitivity,calm] of [[0,60,false],[63,60,true],[16,15,true],[37,31,false],[56,60,true],[6,20,true],[19,42,false,1,1],[45,14,false,1,1]] as const){
  run(flag,hz,reload,sensitivity,calm)
}
