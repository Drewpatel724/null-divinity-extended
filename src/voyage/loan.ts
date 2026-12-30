import type {Vector3} from 'three'
import type {Game} from '../game'

export type Legacy={aster:boolean,nursery:boolean,archiveEcho:boolean,brood:boolean,waved:boolean}
export const legacy=():Legacy=>({aster:true,nursery:false,archiveEcho:false,brood:false,waved:false})
type Dial={seconds:number,delta:number,free?:boolean}

// The hands remain free to fly the suit. A single island of matter may
// receive its immunity. Changing islands must never reset either clock.
export class Loan{
  private readonly dials=new Map<string,Dial>()
  private subject=''
  private point?:Vector3
  get owner(){return this.subject}
  get target(){return this.point}
  get count(){return this.dials.size}
  has(id:string){return !!id&&this.subject===id}
  register(id:string,initialSeconds=0){
    if(!id||!Number.isFinite(initialSeconds))throw RangeError('Bad clock')
    if(!this.dials.has(id))this.dials.set(id,{seconds:initialSeconds,delta:0})
  }
  // The original anomaly owns a clock before the pilot can entrust one.
  autonomous(id:string,free:boolean){
    const clock=this.dials.get(id)
    if(clock)clock.free=free
  }
  clock(id:string){return this.dials.get(id)?.seconds??0}
  delta(id:string){return this.dials.get(id)?.delta??0}
  lend(g:Game,id:string,position?:Vector3){
    if(!g.active||!this.dials.has(id)||g.stopped<=0||g.input.rewind||g.input.fast||g.mortal)return false
    if(this.has(id))return true
    this.subject=id
    this.point=position
    g.grip=.83;g.power=.81;g.kick=.18
    g.cue('loan',position)
    if(position)g.ignite(position,g.pulseColor.set(.36,1.47,1.12),1)
    return true
  }
  recall(){this.subject='';this.point=undefined}
  clear(){this.recall();this.dials.clear()}
  step(dt:number,w:number,stasis:boolean){
    if(!stasis)this.recall()
    for(const [id,dial] of this.dials){
      dial.delta=(dial.free||this.has(id))?dt:w
      dial.seconds+=dial.delta
    }
  }
}
