import * as T from 'three'
import {V,CHOIR,tau,smooth} from './math'
import type {Shared} from './sky'
import {glow,starCore} from './energy'
import type {Game} from './game'
import type {Effects} from './fx'
import {naveRotation,navePosition} from './nave'
import {type Architecture,drained,clockFrame} from './architecture'
import {Galleries} from './gallery'
import {Tracery} from './tracery'
import {Epicycles} from './orrery'

const saffron=V(2.3,1.11,.19),white=V(1.41,1.58,2.18),aqua=V(.1,1.1,2.18)
const sunlight=navePosition(V(0,25,-4.5))
const current=V(),last=V()

export class Cathedral {
  root=new T.Group()
  nave;clock;tracery;galleries;glass;system;flare;sunlight;lantern=new T.Group()
  private full
  private middle=new T.SphereGeometry(8.47,56,38)
  private small=new T.SphereGeometry(8.47,40,28)
  constructor(m:T.ShaderMaterial,u:Shared,works:Architecture){
    this.nave=works.nave
    this.clock=works.clock
    this.glass=starCore(u,V(.044,.35,1),8.47,true)
    this.full=this.glass.geometry
    this.system=new Epicycles(u)
    this.tracery=new Tracery(m,u)
    this.galleries=new Galleries(m,u)
    this.flare=glow(V(.27,.51,1.24),63,.18)
    this.sunlight=glow(saffron,106,.55)
    this.sunlight.position.set(0,25,-4.5)
    this.lantern.add(this.glass,this.system.bodies,this.system.streams,this.flare)
    this.root.add(this.lantern,this.nave,this.clock,this.sunlight,this.tracery.face,this.tracery.glass,
      this.galleries.frame,this.galleries.panes)
    this.root.position.copy(CHOIR)
    this.root.quaternion.copy(naveRotation)
  }
  update(g:Game,fx:Effects){
    const t=g.world,d=g.pos.distanceTo(CHOIR)
    const root=this.root
    root.visible=!g.beyond&&(g.stage>=3||d<240)
    if(!root.visible)return
    const formed=g.stage>=3?smooth(.07,1.87,g.now-g.shattered):0
    const extent=Math.max(smooth(240,153,d),formed)
    root.scale.setScalar(Math.max(.0001,extent))
    const taken=drained(g),coarse=fx.shared.uCoarse.value>.5
    this.lantern.visible=taken<1
    this.lantern.scale.setScalar(Math.max(.01,1-taken))
    this.glass.material.uniforms.uStrength.value=g.stage<5?.78:.89
    this.glass.rotation.y=Math.sin(t*.21)*.22
    this.glass.geometry=coarse||d>72?this.small:d>33?this.middle:this.full
    this.clock.rotation.z=clockFrame(t,taken)
    this.clock.scale.setScalar(1+taken*.385)
    this.galleries.update(root,d,coarse)
    this.tracery.update(this.clock.rotation.z,this.clock.scale.x,d,coarse)
    if(taken<1)this.system.update(t,fx.points.material.uniforms.uScale.value,coarse,d)
    this.sunlight.material.uniforms.uIntensity.value=(.37+.14*Math.sin(t*.68))*(.37+.63*smooth(8,39,g.pos.distanceTo(sunlight)))
    if(d>230||extent<.99)return
    if(!taken)for(let i=0;i<6;i++){
      const theta=i*tau/6+t*.125
      for(let j=0;j<=28;j++){
        const f=j/28
        const r=8.35+f*13.3
        const phi=theta+f*.87
        current.set(r*Math.cos(phi),r*Math.sin(phi),-7*f+2.21*Math.sin(f*3.3+t*.52)).applyQuaternion(naveRotation).add(CHOIR)
        if(j)fx.line(last,current,i%2?aqua:white,.129)
        last.copy(current)
      }
    }
    // A choir of luminous, falling notation traces the floorless aisles.
    for(let j=0;j<530;j++){
      const phase=j*.9387+t*(.064+Math.sin(j)*.031),k=phase-Math.floor(phase)
      current.set((j%2?1:-1)*(36+Math.cos(j*58)*5.42),44-k*76,Math.sin(j*23.76)*49+6)
        .applyQuaternion(naveRotation).add(CHOIR)
      fx.point(current,saffron,.44,.91)
    }
  }
}
