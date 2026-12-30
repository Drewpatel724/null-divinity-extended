import * as T from 'three'
import {V,rng,tau} from '../../math'
import type {Game} from '../../game'
import type {Effects} from '../../fx'
import type {Finish} from './finish'
import {bore,shell} from './frame'
import vertex from './plankton.vert'
import fragment from './plankton.frag'

export class Plankton{
  root=new T.Group()
  private near={value:V()}
  private drift={value:V()}
  private scale={value:500}
  private sets:{points:T.Points,count:number}[]=[]
  constructor(finish:Finish){
    const random=rng(6731)
    const mat=finish.material(fragment,vertex,{
      uniforms:{...finish.uniforms,swimmer:this.near,drift:this.drift,particleScale:this.scale},
      blending:T.AdditiveBlending,depthWrite:false,transparent:true
    })
    const make=(name:string,group:number,count:number,spawn:(v:T.Vector3)=>void)=>{
      const pos=new Float32Array(count*3),kind=new Float32Array(count*4)
      const p=V()
      for(let i=0;i<count;i++){
        spawn(p)
        p.toArray(pos,i*3)
        kind.set([group,random(),random(.72,2.76),random()],i*4)
      }
      const geo=new T.BufferGeometry()
      geo.setAttribute('position',new T.BufferAttribute(pos,3))
      geo.setAttribute('kind',new T.BufferAttribute(kind,4))
      const points=new T.Points(geo,mat)
      points.name='Saint • '+name
      points.frustumCulled=false
      points.renderOrder=25
      this.sets.push({points,count})
      this.root.add(points)
    }
    make('photophores',0,23700,p=>{
      do p.set(random(-1410,1410),random(-646,1410),random(-1040,1410))
      while(p.lengthSq()>1410*1410)
    })
    make('diatoms',1,1510,p=>p.set(random(0,454),random(0,454),random(0,454)))
    make('sublimating ice',2,3090,p=>{
      const a=random(0,tau)
      shell(a,bore(a)*random(.21,1.74),1710,p)
      p.z=random(0,1050)
    })
    make('echo shoal',3,1610,p=>p.setScalar(0))
    make('stellar dust',4,3190,p=>p.set(random(),random(.16,.97),random(0,tau)))
  }
  update(g:Game,fx:Effects,coarse:boolean){
    this.near.value.copy(g.pos)
    this.drift.value.copy(g.vel)
    this.scale.value=fx.points.material.uniforms.uScale.value
    this.sets.forEach(({points,count},i)=>{
      points.visible=i===2?g.pos.z>340:i===4?g.age===2||g.pos.z<-931:g.pos.z<1720&&g.pos.z>-1170
      points.geometry.setDrawRange(0,coarse?Math.ceil(count*.47):count)
    })
  }
}
