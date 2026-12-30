// The server only receives names from a finite vocabulary. Do not send
// an identifier, save content, counters supplied by the player or timings.
export const route=['home-0','home-1','pelagos','home-2','pellicle','home-3','shoal','home-4',
  'vespers','home-5','parallax','home-6','umbra','home-7','home-8','second','ocean','archive','eater','morning','penumbra']
export const milestones=[10,30,60,180,300,600,900,1200,1800,2700,3600]
export const totals=[
  'ready','failed','started','new_campaign','continued','extended','showcase','campaign_complete','return_play',
  ...milestones.map(n=>'played_'+n+'s'),
  ...route.flatMap((id,i)=>[
    ...(i<20?['enter_'+id,'clear_'+id]:[]),
    ...(i>=15?['visit_'+id,'finish_'+id]:[])
  ])
]
const allowed=new Set(totals)
export function validNames(input:unknown):input is string[]{
  return Array.isArray(input)&&input.length>0&&input.length<=12&&
    new Set(input).size===input.length&&input.every(item=>typeof item==='string'&&allowed.has(item))
}
type Flight={
  readonly active:boolean,readonly changingChapter:boolean,readonly stage:number,
  readonly journey:{preview:boolean},readonly mission:{id:string,complete:boolean}|null
}
type MinimalStorage=Pick<Storage,'getItem'|'setItem'>
export function get(storage:MinimalStorage|undefined,key:string){
  try{return storage?.getItem(key)??''}catch{return ''}
}
export function set(storage:MinimalStorage|undefined,key:string,value:string){
  try{storage?.setItem(key,value)}catch{/* A storage restriction cannot block play. */}
}

export function permit(origin:string,search:string,auto:boolean,privateSignal:boolean,local?:MinimalStorage){
  if(origin!=='https://null-divinity-extended.vercel.app'||auto)return false
  const params=new URLSearchParams(search)
  if(['qa','test','fixed','capture','core','original','screenshot','bench','take'].some(k=>params.has(k)))return false
  const choice=params.get('analytics')
  if(choice==='off'||choice==='on')set(local,'nd.extended.exclude',choice==='off'?'1':'0')
  return !privateSignal&&choice!=='off'&&get(local,'nd.extended.exclude')!=='1'
}

// Suppress near-immediate reloads while counting a fresh navigation.
export function countPage(tab:MinimalStorage|undefined,kind:string,now:number){
  const key='nd.extended.lastView'
  const prior=Number(get(tab,key))
  if(kind==='reload'&&prior>0&&now>=prior&&now-prior<30000)return false
  set(tab,key,String(now))
  return true
}
// One tab can contain several flights. Restarts and previews replace the
// Game object. They must never finish the abandoned chapter. Restoring
// a suspended campaign returns its previous history, with no new entry.
export class Counters{
  private seen=new Set<string>()
  private journey=new WeakMap<Flight,number>()
  private played=0
  private active=false
  private time?:number
  private step=0
  private key='nd.extended.tab.v1'
  constructor(private send:(name:string)=>void,private tab?:MinimalStorage,private local?:MinimalStorage){
    try{
      const data=JSON.parse(get(tab,this.key))
      for(const name of data.seen)if(allowed.has(name))this.seen.add(name)
      if(Number.isFinite(data.played)&&data.played>0)this.played=Math.min(data.played,3600)
      while(this.played>=milestones[this.step])this.step++
    }catch{/* First visit or unavailable storage. */}
  }
  private remember(){
    set(this.tab,this.key,JSON.stringify({seen:[...this.seen],played:Math.floor(this.played)}))
  }
  once(name:string){
    if(this.seen.has(name)||!allowed.has(name))return
    this.seen.add(name)
    this.remember()
    this.send(name)
  }
  suspend(){
    this.time=undefined
    this.remember()
  }
  observe(g:Flight,now:number){
    if(this.active&&g.active&&this.time!==undefined){
      this.played+=Math.max(0,Math.min(5000,now-this.time))/1000
      while(this.played>=milestones[this.step])this.once('played_'+milestones[this.step++]+'s')
    }
    this.time=now
    this.active=g.active
    if(!g.active)return
    const demo=g.journey.preview,mission=g.mission
    const old=this.journey.get(g)
    if(mission?.complete&&old!==undefined&&mission.id===route[old]){
      this.once((demo?'finish_':'clear_')+mission.id)
      if(!demo&&mission.id==='morning')this.once('campaign_complete')
    }
    if(g.changingChapter||(!mission&&g.stage===9))return
    const key=mission?.id??'home-'+g.stage
    if(old!==undefined&&route[old]===key)return
    const next=route.indexOf(key)
    if(next<0)return
    if(!this.seen.has('started')){
      if(get(this.local,'nd.extended.played')==='1')this.once('return_play')
      set(this.local,'nd.extended.played','1')
      this.once('started')
    }
    if(old===undefined)this.once(demo?'showcase':next===0?'new_campaign':'continued')
    if(next>=15)this.once('extended')
    if(old!==undefined&&next===old+1)this.once((demo?'finish_':'clear_')+route[old])
    this.once((demo?'visit_':'enter_')+key)
    this.journey.set(g,next)
  }
}
