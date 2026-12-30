// Every reachable prefix of the v1 log, six family and bird scenarios,
// every available restoration and each new preview in isolation.
import {Game} from '../src/game'
import {FlightLog,preview} from '../src/chapters'
import {extended,itinerary} from '../src/voyage/route'
import {strict as a} from 'node:assert'
const source=new FlightLog(itinerary)
const legacy='null-divinity.chapters.v1.pelpelshovesparumb'
a.equal(source['key'],legacy)
let restored=0,previews=0
for(const size of [1434,1949,2048])for(const bird of [false,true])for(const prefix of source.route.keys()){
 const entries=source.route.slice(0,prefix+1).map((c,i)=>({at:c.id,families:i>6?size:0,...(i>6&&bird?{bird:true}:{})}))
 const original=JSON.stringify({last:entries.at(-1)!.at,entries})
 const map=new Map([[legacy,original]])
 const store={getItem:(k:string)=>map.get(k)??null,setItem:(k:string,v:string)=>{map.set(k,v)}}
 const opened=new FlightLog(extended,store)
 a.equal(opened.unlocked.length,prefix+1)
 a.equal(opened.resume?.id,prefix?entries.at(-1)!.at:undefined)
 for(const [j,e] of entries.entries()){
  const g=new Game(extended);a(opened.restore(g,e.at))
  a.equal(g.journey.rescued,e.families);a.equal(g.journey.paperBird,!!e.bird)
  const expected=g.mission?.id??'home-'+g.stage
  a.equal(expected,e.at)
  g.advance(.18);opened.visit(g)
  a.equal(map.get(legacy),original)
  const back=new FlightLog(extended,store);a.equal(back.unlocked.length,prefix+1)
  restored++
 }
 const data=JSON.stringify([...map])
 for(const id of ['second','ocean','archive','eater','morning']){
   const g=new Game(extended)
   a(preview(g,id))
   g.advance(.4);opened.visit(g)
   a.equal(JSON.stringify([...map]),data);previews++
 }
}
a.equal(restored,720);a.equal(previews,450)
console.log({restored,previews})
