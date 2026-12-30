// Only daily counts leave memory. No per-visit rows, timestamps of
// individual visitors, IP addresses, headers, IDs or free-text fields.
import {validNames,totals} from '../src/metrics.js'

export type Daily={counts:Record<string,number>,snapshots:number,slot:number}
export type Month={month:string,days:Record<string,Daily>}
type Storage={
  recent:(name:string)=>Promise<Month|null>
  remember:(name:string,value:Month)=>Promise<void>
  read:(path:string)=>Promise<{data:Month,etag:string}|null>
  save:(path:string,value:Month,etag?:string)=>Promise<void>
}
const live='https://null-divinity-extended.vercel.app'
const reply=(status:number)=>new Response(null,{status,headers:{'Cache-Control':'private, no-store'}})
const fresh=():Daily=>({counts:{},snapshots:0,slot:-1})

// Merge two cumulative checkpoints conservatively when an instance starts
// with a stale cache. Contended writes can undercount. Never sum two
// snapshots that may cover the same flights.
function combine(a:Month,b:Month){
  for(const [key,day] of Object.entries(b.days)){
    const d=a.days[key]??=fresh()
    d.slot=Math.max(d.slot,day.slot)
    d.snapshots=Math.max(d.snapshots,day.snapshots)
    for(const name of totals){
      const n=day.counts[name]
      if(n>0)d.counts[name]=Math.max(d.counts[name]??0,n)
    }
  }
}

// Serialise increments served by the same warm function instance. A
// conditional write prevents replacing a newer private file elsewhere.
export function collector(storage:Storage,now=()=>new Date(),log=(keys:string[])=>console.log('flight',...keys)){
  let tail=Promise.resolve()
  async function store(keys:string[],probe:boolean){
    const date=now(),iso=date.toISOString(),month=iso.slice(0,7),day=iso.slice(8,10)
    const path=probe?'diagnostics/'+month+'.json':'reports/'+month+'.json'
    const slot=Math.floor((date.getUTCHours()*60+date.getUTCMinutes())/45)
    const report=await storage.recent(path).catch(()=>null)??{month,days:{}}
    let row=report.days[day]??=fresh()
    let durable=false
    // Start a quiet day with a prompt snapshot. On a busy day, no more
    // than eight early saves plus one per 45-minute window (UTC).
    if(row.snapshots<(probe?1:8)||(!probe&&row.slot<slot)){
      const file=await storage.read(path).catch(()=>undefined)
      if(file?.data)combine(report,file.data)
      row=report.days[day]
      if(probe&&row.snapshots)return true
      for(const k of keys)row.counts[k]=(row.counts[k]??0)+1
      if(file!==undefined&&(row.snapshots<(probe?1:8)||(!probe&&row.slot<slot))){
        const snapshot={...row,slot,snapshots:row.snapshots+1}
        try{
          await storage.save(path,{...report,days:{...report.days,[day]:snapshot}},file?.etag)
          report.days[day]=snapshot
          durable=true
        }catch{/* Keep the counts for the next eligible write. */}
      }
    }else{
      if(probe)return true
      for(const k of keys)row.counts[k]=(row.counts[k]??0)+1
    }
    await storage.remember(path,report).catch(()=>{})
    return durable
  }
  return async(request:Request)=>{
    if(request.method!=='POST')return reply(405)
    const url=new URL(request.url)
    if(request.headers.get('origin')!==live||url.search||
      !['same-origin',null].includes(request.headers.get('sec-fetch-site')))return reply(403)
    if(request.headers.get('dnt')==='1'||request.headers.get('sec-gpc')==='1')return reply(204)
    if(request.headers.get('content-type')!=='application/json')return reply(415)
    const n=Number(request.headers.get('content-length'))
    if(!Number.isInteger(n)||n<1||n>512)return reply(413)
    let values:unknown
    try{values=await request.json()}catch{return reply(400)}
    const probe=Array.isArray(values)&&values.length===1&&values[0]==='check'
    if(!probe&&!validNames(values))return reply(400)
    const keys=probe?[]:values as string[]
    log(probe?['check']:keys)
    const result=tail.then(()=>store(keys,probe))
    tail=result.then(()=>{},()=>{})
    const saved=await result.catch(()=>false)
    // Only a probe reports store readiness. No public read path.
    return reply(probe&&!saved?503:204)
  }
}
