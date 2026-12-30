import * as T from 'three'
import { V,Z,tau,smooth,SOURCE } from './math'
import { Forge,Mat as M,spin,q } from './forge'
import { Game } from './game'
import { Effects } from './fx'
import { Reservoirs } from './districts'
import type { Shared } from './sky'

const amber=V(2.27,.91,.17),cold=V(.18,1.42,2.31),violet=V(.95,.26,2.44)
const p=V(),b=V()
import {docks,Architecture} from './architecture'
function station(m:T.ShaderMaterial,o:T.Vector3){
  const f=new Forge(m)
  const c=V()
  for(let i=0;i<12;i++){
    const a=i*tau/12,rot=spin(Z,a)
    const radial=(r:number,z=0)=>V(-r*Math.sin(a),r*Math.cos(a),z)
    f.put('jewel',M.Black,radial(7),V(2.31,8.83,3.74),rot)
    f.put('jewel',M.Cyan,radial(7,1.55),V(.45,5.33,.94),rot)
  }
  f.band(c,6.25,.16,1.47,M.Cyan,q(),48,.96)
  f.band(c,5.44,.26,1.16,M.Gold,q(),48)
  const root=f.bake('Vesper • sheltered enclave')
  root.position.copy(o)
  return root
}
const stations=[V(-116,63,-104),V(-164,81,-173),V(-242,109,-228),V(-284,127,-319),V(-283,156,-502)]

export class Eras {
  root=new T.Group()
  live;machines;shelters:T.Group[]=[]
  cisterns:Reservoirs
  constructor(m:T.ShaderMaterial,u:Shared,works:Architecture){
    this.cisterns=new Reservoirs(m,u,works.reservoirs)
    this.root.add(this.cisterns.root)
    this.live=works.garden
    this.machines=works.recursion
    this.root.add(this.live,this.machines)
    for(const at of stations){
      const anchor=station(m,at)
      this.shelters.push(anchor)
      this.root.add(anchor)
    }
  }
  update(g:Game,fx:Effects,small:boolean){
    this.root.visible=!g.beyond
    if(!this.root.visible)return
    this.cisterns.update(g,fx)
    this.live.visible=g.age===0
    this.machines.visible=g.age===2
    const t=g.world
    const transit=g.age===0
    if(transit){
      for(let lane=0;lane<4;lane++){
        for(let j=0;j<(small?36:90);j++){
          const u=(j*.618+t*.013*(lane%2?-1:1)+100)%1
          const x=(u-.5)*813
          const y=123+lane*28+Math.cos(u*7+lane)*37.4
          p.set(x,y,-252-52*lane)
          b.copy(p);b.x+=(lane%2?1:-1)*(1.92+(j%6)*.57)
          const c=j%3===0?cold:amber
          fx.point(p,c,3.42,1.21);fx.line(p,b,c,1.3,0)
        }
      }
    }
    if(g.age===2){
      for(let i=0;i<(small?145:530);i++){
        const phase=(i*.19+t*.21)%1
        const x=Math.floor(Math.sin(i*417.715)*123)*4
        const at=docks[i%docks.length]
        p.set(at.x+x*.35,at.y+63-191*phase,at.z+Math.sin(i*71.34)*58)
        b.copy(p);b.y+=3+i%4
        fx.line(p,b,violet,.81*Math.sin(phase*3.14),0)
      }
    }
    // Saving the circuit in the Past leaves this entire inhabited strand
    // present in both later ages. Power propagates one station at a time.
    for(let j=0;j<stations.length;j++){
      const s=this.shelters[j]
      const amount=smooth(.14,.98,g.now-g.diverted-j*.31)
      s.visible=g.stage>=2&&amount>.002
      if(!s.visible)continue
      s.scale.setScalar(amount)
      s.rotation.z=.29*t+j
      const a=j>0?stations[j-1]:SOURCE,end=stations[j]
      for(let k=0;k<29;k++){
        const f=amount*k/28
        p.lerpVectors(a,end,f)
        p.y-=Math.sin(f*Math.PI)*5.04
        if(k)fx.line(p,b,cold,.66)
        if((k/28-t*.66+5000)%1<.157)fx.point(p,cold,1.17,1.6)
        b.copy(p)
      }
    }
  }
}
