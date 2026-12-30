import * as T from 'three'
import type {Effects} from './fx'
import type {Game} from './game'
import type {Shared} from './sky'
import {clamp,smooth} from './math'
import {Launch} from './launch'
import {Refuge} from './refuge'

export class Harbour {
  readonly root=new T.Group()
  launch?:Launch
  refuge?:Refuge
  active=0
  private started=-1
  private owner?:Game['journey']
  constructor(private readonly u:Shared){
    this.root.name='Interval • held in trust'
    this.root.visible=false
  }
  update(g:Game,fx:Effects){
    const dawn=g.stage===9?g.harbourTime:0
    const count=clamp(Math.floor(g.journey.rescued),0,2048)
    if(g.beyond&&count&&!this.launch){
      this.launch=new Launch(this.u)
      this.refuge=new Refuge(this.u)
      this.root.add(this.launch,this.refuge)
    }
    if(g.stage!==9||!count)this.started=-1
    else if(g.ended!==this.started||g.journey!==this.owner){
      this.owner=g.journey
      this.started=g.ended
      this.launch!.arrive(g,this.u.uFocal.value)
    }
    this.active=0
    this.root.visible=dawn>2.42&&count>0
    if(!this.root.visible)return 1
    const coarse=this.u.uCoarse.value>.5
    this.launch!.update(g.asterTime,this.u.uMotion.value,fx,g.pos,coarse,g.mission?.asterPose,g.mission?.greeting,g.mission?.response)
    this.active=this.refuge!.update(dawn,count,fx,g.pos,coarse)
    return 1-.912*smooth(4.54,11.06,dawn)
  }
}

