import type { Game } from './game'
import { continuation, type Continuation, type Realm } from './voyage/types'
import { legacy, type Legacy } from './voyage/loan'
import type { Manifest } from './voyage/route'
import { arrival,region } from './voyage/crossing'

// Keep the archive tiny and independent of value types used by the renderer.
// Only canonical chapter entrances are recoverable. Never serialize arbitrary
// transforms, an old GPU resource, or a partly wound transfer.
export type Chapter={id:string,title:string,stage:number,away?:Realm}
const named:Record<Realm,string>={
  pelagos:'The Tidal Refuge',pellicle:'The Hollow Saint',shoal:'The Exodus',
  vespers:'A World in a Drop',parallax:'The Palimpsest',umbra:'The Photon Sea',
  second:'The Second Hand',ocean:'The Ocean Above',archive:'The Archive of Dead Gods',
  eater:'The Eater of Light',morning:'The First Morning',penumbra:'Penumbra'
}
const home=['The Molt','Vesper','The Armada','The Iris','The Wardens','The Orrery','The Recursion','The Last Surface','The Interval']
export function chaptersFor(manifest:Manifest){
  const chapters:Chapter[]=[]
  home.forEach((title,stage)=>{
    const mission=arrival[stage]
    if(mission&&manifest[mission])chapters.push({id:mission,title:named[mission],stage,away:mission})
    chapters.push({id:'home-'+stage,title,stage})
  })
  for(const id of continuation)if(manifest[id])chapters.push({id,title:named[id],stage:9,away:id})
  return chapters
}
const count=(n:unknown)=>typeof n==='number'&&Number.isInteger(n)&&n>=1434&&n<=2048?n:0
type Save={at:string,families:number,bird?:boolean,legacy?:Partial<Legacy>}
function readLegacy(at:string,from?:Partial<Legacy>):Legacy{
  const index=continuation.indexOf(at as Continuation)
  return {waved:index>=1&&from?.waved===true,aster:index<1||from?.aster!==false,nursery:index>=2&&from?.nursery===true,
    archiveEcho:index>=3&&from?.archiveEcho===true,brood:index>=4&&from?.brood===true}
}

// Optional flights appear on the preview rail only. Even the order of
// chaptersFor() participates in the storage key for an existing campaign.
export function previewFlights(manifest:Manifest){
  const flights=chaptersFor(manifest).filter(c=>c.stage===9)
  if(manifest.penumbra)flights.push({id:'penumbra',title:named.penumbra,away:'penumbra',stage:9})
  return flights
}

// A preview exists solely on the new Game instance. It cannot authorize
// a campaign entrance, even after the preview player completes a chapter.
export function preview(g:Game,id:string){
  const route=chaptersFor(g.journey.itinerary)
  const target=previewFlights(g.journey.itinerary).find(c=>c.id===id)
  if(!target||!target.away||g.active)return false
  g.recall(8)
  const j=g.journey
  j.preview=true
  j.rescued=2048;j.paperBird=true
  j.legacy=readLegacy(id,{aster:true,nursery:true,archiveEcho:true,brood:true,waved:true})
  for(const c of route){
    if(c.id===target.id)break
    if(c.away)j.done.add(c.away)
  }
  j.enter(g,j.itinerary[target.away]!(),true)
  return true
}
export function previewID(query:string){
  const q=new URLSearchParams(query)
  if(!q.has('preview')&&!q.has('chapter'))return
  const value=q.get('chapter')||q.get('preview')||'16'
  if(value==='penumbra')return 'penumbra'
  return continuation.find((id,i)=>value===id||value===String(i+16))
}
type StorageInterface=Pick<Storage,'getItem'|'setItem'>
function persistence(){
  try{return window.localStorage}catch{return undefined}
}

export class FlightLog{
  readonly route:Chapter[]
  private entries=new Map<string,number>()
  private birds=new Set<string>()
  private decisions=new Map<string,Legacy>()
  private latest='home-0'
  private recent=''
  private key:string
  private current?:Game
  get resume(){return this.entries.size>1?this.route.find(c=>c.id===this.latest):undefined}
  get unlocked(){return this.route.filter(c=>this.entries.has(c.id))}
  get cursor(){return this.recent||this.latest}
  constructor(manifest:Manifest,private storage:StorageInterface|undefined=persistence()){
    this.route=chaptersFor(manifest)
    const v1='null-divinity.chapters.v1.'+this.route.filter(r=>r.stage<9).map(r=>r.away?.slice(0,3)).join('')
    this.key=manifest.second?'null-divinity.chapters.v2.'+this.route.map(r=>r.away?.slice(0,3)).join(''):v1
    this.entries.set('home-0',0)
    try{
      const text=storage?.getItem(this.key)??(manifest.second?storage?.getItem(v1):null)
      if(!text||text.length>4096)return
      const raw:unknown=JSON.parse(text)
      if(!raw||typeof raw!=='object'||!('entries' in raw)||!Array.isArray(raw.entries))return
      const rows=raw.entries as Save[]
      for(const chap of this.route){
        const found=rows.find(s=>s&&s.at===chap.id)
        if(!found)break
        const families=count(found.families)
        if(manifest.shoal&&chap.stage>=4&&chap.away!=='shoal'&&!families)break
        this.entries.set(chap.id,families)
        if(chap.stage===9)this.decisions.set(chap.id,readLegacy(chap.id,found.legacy))
        if(families&&found.bird===true&&(chap.stage>4||chap.id==='home-4'))this.birds.add(chap.id)
        this.latest=chap.id
      }
      if('last' in raw&&typeof raw.last==='string'&&this.entries.has(raw.last))this.latest=raw.last
    }catch{/* Bookmarks remain available for this tab if storage is disabled. */}
  }
  private save(){
    const entries=Array.from(this.entries,([at,families])=>({at,families,bird:this.birds.has(at)||undefined,legacy:this.decisions.get(at)}))
    try{this.storage?.setItem(this.key,JSON.stringify({last:this.latest,entries}))}
    catch{this.storage=undefined}
  }
  visit(g:Game){
    if(this.current!==g){this.current=g;this.recent=''}
    if(!g.active||g.journey.preview||g.changingChapter||g.stage===9&&!g.away)return
    const key=g.mission?.id??'home-'+g.stage
    if(key===this.recent)return
    this.recent=key
    if(g.stage===0)return
    const families=count(g.journey.rescued)
    const bird=families>0&&g.journey.paperBird
    const record=g.stage===9?readLegacy(key,g.journey.legacy):undefined
    if(this.entries.get(key)===families&&this.latest===key&&this.birds.has(key)===bird&&
      JSON.stringify(record)===JSON.stringify(this.decisions.get(key)))return
    if(record)this.decisions.set(key,record)
    if(bird)this.birds.add(key)
    else this.birds.delete(key)
    this.entries.set(key,families)
    this.latest=key
    this.save()
  }
  restore(g:Game,key:string){
    const at=this.route.find(c=>c.id===key)
    if(!at||!this.entries.has(at.id))return false
    if(at.stage===0)return true
    g.recall(Math.min(8,at.stage))
    const {journey}=g
    journey.rescued=this.entries.get(key)!
    journey.paperBird=this.birds.has(key)
    journey.legacy={...(this.decisions.get(key)??legacy())}
    for(const c of this.route){
      if(c===at)break
      if(c.away)journey.done.add(c.away)
    }
    if(at.away){
      const mission=journey.itinerary[at.away]
      if(!mission)return false
      journey.enter(g,mission(),true)
    }
    return true
  }
}
export function scoreEntry(g:Game){
  return {area:g.mission?region[g.mission.id]:0,movement:g.stage,opening:g.stage===0}
}
