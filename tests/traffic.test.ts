import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {Counters,countPage,permit,route,totals,validNames} from '../src/metrics'
import {chaptersFor,preview,previewFlights} from '../src/chapters'
import {edition} from '../src/voyage/route'
import {Game} from '../src/game'
import {collector,type Month} from '../server/aggregate'

const live='https://null-divinity-extended.vercel.app'
class Storage{
  items=new Map<string,string>()
  setItem(k:string,v:string){this.items.set(k,v)}
  getItem(k:string){return this.items.get(k)??null}
}
const frame=(mission:string|null=null,stage=0,demo=false)=>({
  mission:mission?{id:mission,complete:false}:null,stage,journey:{preview:demo},active:true,changingChapter:false
})
test('analytics is origin-bound, automation-free and respects local opt-out',()=>{
  const s=new Storage()
  for(const origin of ['https://null-divinity.vercel.app','http://localhost','https://example.org','null'])
    assert.equal(permit(origin,'',false,false,s),false)
  for(const q of ['qa','test','core','original','fixed','capture','take','bench'])
    assert.equal(permit(live,'?'+q,false,false,s),false)
  assert.equal(permit(live,'',true,false,s),false)
  assert.equal(permit(live,'',false,true,s),false)
  assert.equal(permit(live,'?analytics=off',false,false,s),false)
  assert.equal(permit(live,'',false,false,s),false)
  assert.equal(permit(live,'?analytics=on',false,false,s),true)
  assert.equal(permit(live,'?chapter=18',false,false,s),true)
  assert.equal(permit(live,'?analytics=off',false,false),false)
})
test('the allowlist matches all campaign chapters and selectable showcases',()=>{
  assert.deepEqual(route.slice(0,20),chaptersFor(edition).map(x=>x.id))
  assert.deepEqual(route.slice(15),previewFlights(edition).map(x=>x.id))
  for(const k of totals)assert(validNames([k]))
  assert.equal(totals.length,new Set(totals).size)
  for(const bad of [null,[],['started','started'],[null],['__proto__'],['a@b.test'],['123'],{key:'ready'},totals])
    assert(!validNames(bad))
})
test('no automatic starts on title, no double counting after reload, real return in another tab',()=>{
  const tab=new Storage(),local=new Storage(),list:string[]=[]
  const log=(k:string)=>list.push(k)
  let tally=new Counters(log,tab,local)
  const g=new Game(edition)
  tally.once('ready')
  tally.observe(g,0)
  assert.deepEqual(list,['ready'])
  g.start()
  for(let i=0;i<400;i++)tally.observe(g,i*10)
  tally=new Counters(log,tab,local)
  tally.once('ready')
  tally.observe(g,5000)
  assert.deepEqual(list,['ready','started','new_campaign','enter_home-0'])
  tally=new Counters(log,new Storage(),local)
  tally.observe(g,0)
  assert.deepEqual(list.slice(-4),['return_play','started','new_campaign','enter_home-0'])
  assert.deepEqual([...local.items],[['nd.extended.played','1']])
})
test('new games, aborted flights, restored sessions and a preview ending never clear the previous game',()=>{
  const seen:string[]=[]
  const count=new Counters(k=>seen.push(k)),g=frame()
  count.observe(g,0)
  count.observe(frame(null,1),1)
  const h=frame('morning',9,true)
  count.observe(h,2);h.mission!.complete=true
  count.observe(h,3);count.observe(h,4);count.observe(g,5)
  const bonus=new Game(edition)
  assert(preview(bonus,'penumbra'));count.observe(bonus,6)
  assert(!seen.includes('campaign_complete')&&!seen.includes('clear_home-0'))
  assert.deepEqual(seen,['started','new_campaign','enter_home-0','continued','enter_home-1',
    'showcase','extended','visit_morning','finish_morning','visit_penumbra'])
})
test('one event per chapter in one through-flight, including final choice and epilogue',()=>{
  const seen:string[]=[]
  const count=new Counters(k=>seen.push(k)),g=frame()
  for(const [i,id] of route.slice(0,20).entries()){
    Object.assign(g,id.startsWith('home-')?frame(null,+id.slice(5)):frame(id,9))
    g.changingChapter=true
    count.observe(g,i*100)
    g.changingChapter=false
    count.observe(g,i*100+1)
    if(g.mission){
      g.mission.complete=true
      count.observe(g,i*100+2)
    }
    count.observe(g,i*100+3)
  }
  const n=(part:string)=>seen.filter(k=>k.startsWith(part)).length
  assert.equal(n('enter_'),20);assert.equal(n('clear_'),20)
  assert.equal(n('campaign_complete'),1);assert.equal(n('extended'),1)
  assert.equal(n('visit_'),0);assert.equal(n('finish_'),0)
})
test('played seconds exclude paused, absent and background time, ignore restricted storage',()=>{
  const items:string[]=[]
  const blocked={getItem():string{throw Error()},setItem(){throw Error()}}
  const count=new Counters(k=>items.push(k),blocked,blocked),g=frame()
  count.observe(g,0);count.observe(g,4000)
  g.active=false;count.observe(g,5000);count.observe(g,160000)
  g.active=true;count.observe(g,180000);count.suspend()
  count.observe(g,400000);count.observe(g,405000)
  assert(!items.includes('played_10s'))
  count.observe(g,407500)
  assert.equal(items.at(-1),'played_10s')
  assert(!items.includes('played_30s'))
})
function example(){
  let ms=Date.parse('2026-12-02T00:00:00Z')
  const memory=new Map<string,Month>(),privateFiles=new Map<string,Month>(),logs:string[][]=[]
  let writes=0,offline=false
  const fetch=collector({
    async recent(p){return structuredClone(memory.get(p))??null},
    async remember(p,r){memory.set(p,structuredClone(r))},
    async read(p){
      if(offline)throw Error('unavailable')
      const data=privateFiles.get(p)
      return data?{data:structuredClone(data),etag:'v'+writes}:null
    },
    async save(p,r,tag){
      if(offline)throw Error('unavailable')
      assert.equal(tag,privateFiles.has(p)?'v'+writes:undefined)
      privateFiles.set(p,structuredClone(r))
      writes++
    }
  },()=>new Date(ms),ks=>logs.push(ks))
  function post(values:unknown,headers:Record<string,string>={},suffix=''){
    const body=JSON.stringify(values)
    return fetch(new Request(live+'/api/flight'+suffix,{method:'POST',body,headers:{
      origin:live,'content-type':'application/json','content-length':String(Buffer.byteLength(body)),...headers
    }}))
  }
  return {logs,memory,privateFiles,post,fetch,writes:()=>writes,advance:(minutes:number)=>{ms+=60000*minutes},
    fail:(b:boolean)=>{offline=b}}
}
test('server rejects unknown fields, oversized bodies, cross-origin and read requests before logging',async()=>{
  const s=example()
  assert.equal((await s.fetch(new Request(live+'/api/flight'))).status,405)
  assert.equal((await s.post(['started'],{origin:'https://bad.example'})).status,403)
  assert.equal((await s.post(['ready'],{},'?qa=1')).status,403)
  assert.equal((await s.post(['ready'],{'content-type':'text/plain'})).status,415)
  assert.equal((await s.post(['ready'],{'content-length':'513'})).status,413)
  for(const row of [['anything'],{email:'invalid'},['check','started'],['started','started']])assert.equal((await s.post(row)).status,400)
  assert.equal((await s.post(['started'],{dnt:'1'})).status,204)
  assert.equal((await s.post(['started'],{'sec-gpc':'1'})).status,204)
  assert.deepEqual(s.logs,[])
  assert.equal(s.writes(),0)
})
test('diagnostics cannot be counted as players and have their own write limit',async()=>{
  const s=example()
  for(let n=0;n<3;n++)assert.equal((await s.post(['check'])).status,204)
  assert.deepEqual([...s.privateFiles.keys()],['diagnostics/2026-12.json'])
  assert.equal(s.writes(),1)
  assert.deepEqual([...s.privateFiles.values()][0].days['02'].counts,{})
})
test('aggregate saves are bounded, concurrent calls serialize, no per-visit data survives',async()=>{
  const s=example()
  const key='reports/2026-12.json'
  await Promise.all(Array.from({length:50},()=>s.post(['started','ready'])))
  assert.equal(s.writes(),8)
  assert.deepEqual(s.memory.get(key)?.days['02'].counts,{started:50,ready:50})
  s.advance(46)
  const result=await s.post(['extended'])
  assert.equal(result.status,204);assert.equal(await result.text(),'')
  assert.equal(s.writes(),9)
  assert.deepEqual(s.privateFiles.get(key)?.days['02'].counts,{started:50,ready:50,extended:1})
  s.memory.clear()
  s.advance(24*60)
  await s.post(['started'])
  assert.equal(s.privateFiles.get(key)?.days['02'].counts.extended,1)
  assert.equal(s.privateFiles.get(key)?.days['03'].counts.started,1)
})
test('an outage preserves best-effort counters, never blocks a player, fails the storage diagnostic',async()=>{
  const s=example()
  s.fail(true)
  assert.equal((await s.post(['check'])).status,503)
  assert.equal((await s.post(['started'])).status,204)
  assert.equal(s.writes(),0)
  s.fail(false)
  await s.post(['extended'])
  assert.deepEqual(s.privateFiles.get('reports/2026-12.json')?.days['02'].counts,{started:1,extended:1})
})

test('a rapid refresh is not a second visit, or a second gameplay session',()=>{
  const s=new Storage()
  assert.equal(countPage(s,'navigate',50000),true)
  assert.equal(countPage(s,'reload',50001),false)
  assert.equal(countPage(s,'reload',79000),false)
  assert.equal(countPage(s,'reload',80000),true)
  assert.equal(countPage(s,'navigate',81000),true)
  assert.equal(countPage(undefined,'reload',101000),true)
})

test('a subsequent day persists the prior day’s cached tail within a UTC month',async()=>{
  const s=example()
  for(let n=0;n<22;n++)await s.post(['ready'])
  assert.equal(s.writes(),8)
  s.advance(1440)
  await s.post(['started','ready'])
  const days=s.privateFiles.get('reports/2026-12.json')!.days
  assert.deepEqual(days['02'].counts,{ready:22})
  assert.deepEqual(days['03'].counts,{ready:1,started:1})
  assert.equal(s.writes(),9)
})

test('real campaign and side flight send the correct final counts using the same observers as play',async()=>{
  const {fly}=await import('../tools/expansion-qa/flight')
  for(const name of ['complete','penumbra'] as const){
    const list:string[]=[],actual=new Counters(k=>list.push(k))
    fly(name,undefined,(g,t)=>actual.observe(g,t))
    assert.equal(list.length,new Set(list).size)
    const entries=(prefix:string)=>list.filter(k=>k.startsWith(prefix))
    assert.deepEqual(entries('enter_'),name==='complete'?route.slice(0,20).map(k=>'enter_'+k):[])
    assert.deepEqual(entries('clear_'),name==='complete'?route.slice(0,20).map(k=>'clear_'+k):[])
    assert.equal(list.includes('campaign_complete'),name==='complete')
    assert.equal(list.includes('finish_penumbra'),name==='penumbra')
    assert(list.includes('extended'))
    assert(list.includes('played_180s'))
  }
})
