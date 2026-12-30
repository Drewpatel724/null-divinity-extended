import * as T from 'three'
import {V,rng,smooth,tau} from '../../math'
import {Arks} from '../shoal/arks'
import {Skiffs} from '../shoal/skiffs'
import {COUNT} from '../shoal/fleet'
import type {FrameContext} from '../types'
import {ward} from './fold'

/** In this echo the corridor failed. The migrating skiffs remain in the
 * arrangement in which the suit found them. These are the authored Exodus
 * hulls and registration plates, with their engines extinguished. */
export class Flotilla{
  root=new T.Group()
  readonly hulls:Arks
  readonly skiffs:Skiffs
  constructor(ctx:FrameContext){
    this.hulls=new Arks(ctx)
    this.hulls.clinic.uniforms.uEye={value:V()}
    this.hulls.lead.visible=false
    this.skiffs=new Skiffs(ctx)
    this.skiffs.material.uniforms.uEye={value:V()}
    const r=rng(7428)
    // Distribute a sparse comet tail curling past both wards.
    this.skiffs.groups.forEach(({geo},level)=>{
      const n=[COUNT-237,198,32,7][level]
      const {origin,course,lights}=geo.attributes
      for(let i=0;i<n;i++){
        const arm=i%5
        const fraction=(i+r())/n
        const twist=arm*tau/5+fraction*(2.13+level*.15)
        const radius=level<2?r(62,178)*(1+fraction*1.96)/(1+level*.71):r(44,86)
        const distance=level===0?r(44,120)+fraction*650:level===1?r(64,171)+fraction*184:r(80,176)
        const x=-82+radius*Math.cos(twist)+r(-14,21)
        const y=-9+radius*Math.sin(twist)+r(-17,14)
        origin.setXYZW(i,x,y,-distance,r(.88,1.86))
        course.setXYZW(i,.34*Math.cos(twist),.18*Math.sin(twist),-1,r(-1.5,1.5))
        lights.setXYZW(i,r(.005,.068),r(),arm%2,i+[1,1812,2010,2042][level])
      }
      geo.instanceCount=n
    })
    this.root.add(this.hulls.root,this.skiffs.root)
  }
  update(eye:T.PerspectiveCamera,t:number,mend:number,coarse:boolean,preview:boolean){
    const heal=smooth(0,1,mend)
    const clinic=this.hulls.clinic.uniforms
    clinic.uEye.value.copy(eye.position)
    this.skiffs.material.uniforms.uEye.value.copy(eye.position)
    clinic.uDamage.value=1-heal
    clinic.uState.value=.018+.74*heal
    this.hulls.twins.forEach((h,i)=>ward(i?1:-1,heal,t,h.position,h.quaternion))
    this.skiffs.groups.forEach(({mesh},level)=>{
      mesh.visible=preview?level<2:coarse?level<3:true
    })
  }
}
