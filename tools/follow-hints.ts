// This deliberately naive pilot reads visible control tokens. It does not
// use mission coordinates, phase solutions or optional quest knowledge.
import assert from 'node:assert/strict'
import {Game} from '../src/game'
import {preview} from '../src/chapters'
import {extended} from '../src/voyage/route'
import {actions} from '../src/flight'

const fps=45,dt=1/fps,pressed:Record<string,string>={E:'KeyE',F:'KeyF',Grip:'Mouse2',Fire:'Mouse0',G:'KeyG',R:'KeyR',Boost:'ShiftLeft'}
export function attempt(id:string,reaction:number,alwaysFollow:boolean,boost:boolean,assist:boolean,log=false){
 const g=new Game(extended)
 preview(g,id)
 g.aimAssist=assist
 const m=g.mission!
 let prior='',latest='',next=0,held=new Set<string>(),printed=-999,at=-1,phase=-1,lastTap=-999
 const details=()=>[m.phase,g.now.toFixed(1),m.hint,g.distance.toFixed(1),g.mode,g.age,g.pos.toArray().map(x=>x.toFixed(1)).join(','),m.progress?.toFixed(2),g.freezeCharge.toFixed(2),g.reverseSeconds.toFixed(2),g.objective.clone().sub(g.pos).normalize().dot(g.forward).toFixed(2)]
 for(let i=0;i<180*fps&&!m.complete;i++){
   const t=i*dt
   if(m.phase!==phase){phase=m.phase;at=t}
   if(t-at>50){if(log)console.log("stuck",details());break}
   if(m.hint!==prior){
     if(log)console.log(t.toFixed(2),...details())
     prior=m.hint
     next=t+reaction
   }
   if(t>=next){
     latest=m.hint
     if(t-printed>5&&log)console.log('holding', t.toFixed(1),[...held],...details()),printed=t
   }
   const keys=Array.from(latest.matchAll(/\[(\w+)\]/g),q=>q[1])
   const key=keys[0]||''
   const want=new Set<string>()
   if(alwaysFollow||keys.includes('G')&&!latest.match(/Leave|Return.*\[Fire\]/))want.add('G')
   if(keys.includes('Boost')||boost&&want.has('G'))want.add('Boost')
   if(!latest.match(/Release \[/)){
     if(['E','Grip','F','R','Fire'].includes(key))want.add(key)
     if(['1','2','3'].includes(key))want.add(key)
   }
   Object.assign(g.input,actions(),{focus:want.has('G'),boost:want.has('Boost'),absorb:want.has('E'),fire:want.has('Fire'),grab:want.has('Grip'),rewind:want.has('R')})
   for(const k of want){
      let tap=!held.has(k)||prior===latest&&t-lastTap>Math.max(.56,reaction)
      if(!tap||!['E','F','Grip','Fire','1','2','3'].includes(k))continue
      const once=(k==='E'||k==='F'||k==='Grip'||k==='Fire')&&held.has(k)&&(!latest||latest.match(/Hold/))
      if(once)continue
      if(k==='1'||k==='2'||k==='3')g.press(assist?'KeyQ':'Digit'+k)
      else g.press(pressed[k])
      lastTap=t
   }
   held=want
   g.advance(dt)
   g.cues.length=0
 }
 return {id,reaction,alwaysFollow,boost,assist,done:m.complete,d:details()}
}
if(process.argv[2])console.log(attempt(process.argv[2],+process.argv[3]||.27,process.argv[4]==='1',process.argv[5]==='1',process.argv[6]==='1',true))
else {
  const runs=[]
  for(const id of ['second','ocean','archive','eater','morning']){
    for(const reaction of [.17,.47,.9]){
      for(const [follow,boost,assist] of [[false,false,false],[true,false,true],[true,true,false]]){
        const attemptResult=attempt(id,reaction,follow,boost,assist)
        runs.push(attemptResult)
        console.log(JSON.stringify(attemptResult))
      }
    }
  }
  assert.equal(runs.length,45)
  assert.deepEqual(runs.filter(r=>!r.done),[])
}
