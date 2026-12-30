import * as T from 'three'
import {V,smooth,tau} from '../../math'
import type {Game} from '../../game'
import type {Effects} from '../../fx'
import type {FrameContext} from '../types'
import {livery,Yard,Paint as M} from './yard'
import {moorings,ICE,WARM} from './course'
import type {Exodus} from './sim'

const p=V(),lamp=V(3,.062,.019),white=V(1.61,1.73,1.84)

// A pressurised boarding tower, elevated above the crevasse on a braced
// caisson. The evacuation rail ends in a pair of skiff-sized egress gates.
function tower(){
  const y=new Yard(18655)
  const bar=(a:number,b:number,r:number,s:number,paint:M)=>
    y.cylinder(V(0,a,0),V(0,b,0),r,s,10,paint)
  bar(-76,21,16,12,M.Night)
  bar(19,26,13,9,M.Nickel)
  bar(26,54,8.1,7.3,M.Rib)
  bar(52,59,11.1,11.8,M.Oxide)
  bar(60,70,10.6,9.4,M.Cabin)
  bar(70,73,11.4,10.6,M.Enamel)
  bar(72,79,9.2,9.1,M.Glass)
  bar(78,81,10.4,8.7,M.Nickel)
  bar(81,87,7.8,6.1,M.Gold)
  bar(87,99,5.2,3.7,M.Night)
  bar(95,101,5.7,5.2,M.Enamel)
  const circle=(a:number,r:number,h:number)=>V(Math.cos(a)*r,h,Math.sin(a)*r)
  for(let j=0;j<10;j++){
    const a=j*tau/10,b=a+tau/10
    y.beam(circle(a,12,5),circle(a,10,55),1.14,j%2?M.Nickel:M.Enamel,1.45)
    y.beam(circle(a,7.4,82),circle(a,4.5,98),.73,M.Rib)
    y.beam(circle(a,10,73),circle(a,10,78),.67,M.Enamel)
    y.beam(circle(a,10,73.2),circle(b,10,73.2),.16,M.Ice,.27,.71)
    y.beam(circle(a,11,61),circle(b-.04,11,61),.28,M.Amber,.31)
    y.beam(circle(a,10,66),circle(b,10,66),.59,M.Nickel,.52)
    for(let k=0;k<3;k++){
      const h=24+8.7*k
      y.beam(circle(a,11,h),circle(b,10.7,h+8.8),.45,M.Gold,.63)
    }
  }
  y.box(V(10,57,-.4),59,3,21,M.Night)
  y.box(V(12,59,-.4),58,1.4,22,M.Enamel)
  y.box(V(17,59.8,-.4),45,.19,17,M.Rib)
  for(const sign of [-1,1]){
    const a=(x:number,h:number,z:number)=>V(x,h,sign*z)
    y.beam(a(7,23,7),a(36,56,9),2.4,M.Nickel,3.2)
    y.beam(a(19,55,8),a(7,35,7),1.1,M.Gold)
    y.beam(a(6,77,7),a(39,57,10),.29,M.Oxide,.29)
    y.beam(a(3,86,6),a(39,57,10),.19,M.Nickel)
    y.beam(a(10,59.87,7),a(39,60,7),.53,M.Gold,.32)
    y.beam(a(8,58.51,11),a(41,58.51,11),.18,M.Amber,.21)
    y.box(a(15,63,4.4),11.3,6.1,7.1,M.Cabin)
    y.box(a(16,66,4.4),11.1,1.7,7.9,M.Enamel)
    y.box(a(20.8,63,4.4),.58,5.1,6.7,M.Night)
    y.box(a(21.1,63.3,4.4),.18,2.9,5.6,M.Glass)
    y.box(a(21.2,65.1,4.4),.21,.27,5.7,M.Ice)
    for(let i=0;i<8;i++){
      const x=11+i*4
      y.box(a(x,56.1,9),3.2,1.31,2.3,i%3?M.Rib:M.Vermilion)
      y.beam(a(x,60,4.6),a(x+1.85,60,4.6),.31,M.Amber,.28)
      y.box(a(x,59.6,10.17),.63,.81,.56,i%3?M.Nickel:M.White)
    }
    y.beam(a(38,55,10),a(38,63,10),.64,M.Vermilion)
    y.box(a(38,63,10),1,.52,1,M.Red)
    y.beam(a(-8,54,5),a(-17,80,7),1.2,M.Nickel)
    y.beam(a(-17,80,7),a(-15,104,8),.37,M.Nickel)
    y.beam(a(-17,80,7),a(-7,76,6),1.2,M.Gold)
    y.box(a(-15,104,8),.83,.94,.83,M.Red)
  }
  y.beam(V(-16,79,-7),V(-16,79,7),1.34,M.Rib)
  y.beam(V(-16,78,-6.5),V(-16,78,6.5),.27,M.Amber)
  return y.geometry()
}

function dish(){
  const y=new Yard(8412)
  const rim=(a:number,r:number)=>V(Math.cos(a)*r,Math.sin(a)*r,r*r*.071)
  for(let i=0;i<18;i++){
    const a=i*tau/18,b=(i+1)*tau/18
    y.tri(V(),rim(a,7.4),rim(b,7.4),i%3?M.Nickel:M.Gold)
    y.beam(rim(a,7.4),rim(b,7.4),.33,M.Enamel)
    if(i%3===0)y.beam(rim(a,7.4),V(0,0,7.82),.18,M.Rib)
  }
  y.cylinder(V(0,0,-.16),V(0,0,7.61),.71,.42,8,M.Gold)
  y.box(V(0,0,7.9),1.16,1.09,1.19,M.Ice)
  y.box(V(0,-3.61,-.83),1.34,9.32,2.14,M.Night)
  return y.geometry()
}

export class Harbour{
  root=new T.Group()
  private readonly aerials:T.Mesh[]=[]
  private readonly bays:T.Mesh[]=[]
  private readonly metal:T.ShaderMaterial
  constructor(ctx:FrameContext){
    const body=tower(),head=dish()
    this.metal=livery(ctx)
    for(const {base,hand} of moorings){
      const bay=new T.Mesh(body,this.metal)
      bay.position.copy(base)
      bay.scale.x=hand
      const aerial=new T.Mesh(head,this.metal)
      aerial.position.copy(base);aerial.position.y+=108
      bay.name='Boarding terminal'
      aerial.name='Signal relay'
      this.bays.push(bay);this.aerials.push(aerial)
      this.root.add(bay,aerial)
    }
  }
  update(g:Game,m:Exodus,fx:Effects){
    const t=g.world,quiet=smooth(1,5,t-m.signaled)
    this.metal.uniforms.uState.value=1-.67*quiet
    for(let j=0;j<moorings.length;j++){
      const {base,hand}=moorings[j]
      const bay=this.bays[j],dish=this.aerials[j]
      bay.visible=dish.visible=base.distanceToSquared(g.pos)<938*938
      if(!bay.visible)continue
      dish.rotation.set(-.39+.17*Math.cos(.77*t),-hand*(1.69+.82*Math.sin(.53*t)),0,'YXZ')
      p.set(0,0,8.11).applyQuaternion(dish.quaternion).add(dish.position)
      fx.point(p,ICE,8.14,(1.02-.72*quiet)*(.68+.28*Math.sin(t*2.14)))
      const blink=(.5+.5*Math.sin(t*4.51+j*2.75))**7
      for(const sign of [-1,1]){
        p.set(-15*hand,104,8*sign).add(base)
        fx.point(p,lamp,7.4,.21+1.49*blink)
        p.set(38*hand,63,10*sign).add(base)
        fx.point(p,lamp,4.83,.17+.83*blink)
        for(let i=0;i<9;i++){
          const f=.5+.5*Math.sin(t*7.74-i*1.14)
          p.set((11+i*3.38)*hand,60,10.3*sign).add(base)
          fx.point(p,i%4?WARM:white,3.1,(.21+.67*f)*(1-quiet))
        }
      }
    }
  }
}
