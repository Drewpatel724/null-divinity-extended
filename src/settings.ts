/** Preferences apply to the suit, regardless of chapter or save slot.
 * Only store explicit changes. An unset motion preference follows the OS.
 */
type Detail='auto'|'cinematic'|'performance'
export type Settings={muted:boolean,rumble:boolean,calm:boolean,sensitivity:number,detail:Detail}
type Store=Pick<Storage,'getItem'|'setItem'>
const key='null-divinity.settings.v1'
function storage():Store|undefined{try{return window.localStorage}catch{return undefined}}
export class Preferences{
  values:Partial<Settings>={}
  constructor(private store:Store|undefined=storage()){
    try{
      const raw=store?.getItem(key)
      if(!raw||raw.length>1000)return
      const data=JSON.parse(raw)
      if(!data||typeof data!=='object'||Array.isArray(data))return
      for(const id of ['muted','rumble','calm'] as const)
        if(typeof data[id]==='boolean')this.values[id]=data[id]
      const {sensitivity,detail}=data
      if(typeof sensitivity==='number'&&sensitivity>=.35&&sensitivity<=2.25)
        this.values.sensitivity=Math.round(20*sensitivity)/20
      if(detail==='performance'||detail==='auto'||detail==='cinematic')this.values.detail=detail
    }catch{/* Storage is optional in private and embedded browsing. */}
  }
  set(changes:Partial<Settings>){
    Object.assign(this.values,changes)
    try{this.store?.setItem(key,JSON.stringify(this.values))}
    catch{this.store=undefined}
  }
}
