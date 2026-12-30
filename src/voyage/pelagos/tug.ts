import * as T from 'three'
import { Forge,Mat as M,q } from '../../forge'
import { V,rng,tau,smooth } from '../../math'
import type { Game } from '../../game'
import type { Effects } from '../../fx'
import type { Finish } from './materials'
import type { Pelagos } from './sim'
import { mooring,mount,honey,light } from './frame'
import { Cabin,viewport } from './cabin'

const axial=q(0,0,-Math.PI*.5)
const face=q(Math.PI*.5)
const point=V(),tail=V(),back=V()
const cold=V(.466,1.38,2.11)
const world=(x:number,y:number,z:number,out:T.Vector3)=>out.set(x,y,z).applyQuaternion(mount).add(mooring)

// The old tug is an axial pressure vessel between two engine pods. The
// folded heat exchangers and code plates give the airlocks a human scale.
function vessel(f:Forge,detail:Forge){
  const ship=(x:number,y=0,z=0)=>V(x,y,z-6)
  const random=rng(1982)
  const drum=(m:M,x:number,r:number,w:number,off=0)=>f.put('drum',m,ship(x,off),V(r*2,w,r*2),axial)
  drum(M.Steel,-46,12.8,42)
  drum(M.Dark,-50,13.84,31)
  drum(M.Porcelain,-42,14.12,17.2)
  drum(M.Brass,-37,14.39,3.1)
  drum(M.Steel,-28,11,13.5)
  drum(M.Rib,-68,10,12.5)
  for(let i=0;i<9;i++){
    const x=-67+i*4.78
    drum(i===2?M.Brass:M.Black,x,i>7?12.86:14.4,.97)
    drum(i===2?M.Amber:M.Steel,x+.37,i>7?13.04:14.61,.24)
  }
  for(const side of [-1,1]){
    const y=side*15.35
    f.put('shaft',M.Steel,ship(-53,y),V(12.8,27,12.8),axial)
    f.put('shaft',M.Porcelain,ship(-58,y),V(13.4,8.6,13.4),axial)
    f.put('drum',M.Brass,ship(-65,y),V(12.44,2.55,12.44),axial)
    f.put('shaft',M.Dark,ship(-71,y),V(10.42,12.7,10.42),axial)
    f.put('drum',M.Black,ship(-76,y),V(12.81,3.8,12.81),axial)
    f.put('drum',M.Cyan,ship(-78,y),V(8.55,.37,8.55),axial,.85)
    f.put('drum',M.Glass,ship(-39,y),V(8.72,7.72,8.72),axial)
    f.box(M.Dark,ship(-55,y,5.71),V(19,4.8,3.92))
    f.box(M.Porcelain,ship(-55,y,7.6),V(15,3.55,.78))
    f.box(M.White,ship(-47.7,y,8),V(.55,3.3,.47),q(),.45)
    f.beam(ship(-26,y*.67,2),ship(-53,y*1.54,0),2.63,M.Porcelain)
    f.beam(ship(-34,y*.64,2),ship(-49,y*1.7,0),1.43,M.Dark)
    f.beam(ship(-44,y,1.3),ship(-54,y*1.89,0),1.65,M.Steel)
    f.beam(ship(-54,y*1.45),ship(-54,y*2.6),1.53,M.Brass)
    for(let k=0;k<3;k++){
      const x=-69+15.1*k
      const tilt=q(side*-.62,.054,side*.058)
      f.box(M.Steel,ship(x,y*2.65),V(15,27,.76),tilt)
      for(let j=0;j<4;j++){
        const off=V((j%2-.5)*7.4,(Math.floor(j/2)-.5)*12.73,.12).applyQuaternion(tilt)
        f.box(k===1?M.Glass:M.Mirror,ship(x,y*2.65).add(off),V(6.9,12,.97),tilt)
      }
      detail.box(M.Gold,ship(x,y*2.65,.21),V(.26,27,1.7),tilt)
    }
    for(let j=0;j<7;j++){
      const x=-60+4.21*j
      f.box(j%3?M.Rib:M.Brass,ship(x,side*8.7,11.45),V(1.16,6.72,2.6))
      detail.beam(ship(x-.241,side*10.17,12.86),ship(x-.241,side*12.25,8.21),.45,M.Gold)
    }
    for(let j=0;j<2;j++){
      const x=-48+j*17
      f.put('drum',M.Porcelain,ship(x,y*.78,9),V(5.83,8,5.83),face)
      f.put('drum',M.Black,ship(x,y*.78,13.31),V(5.32,.89,5.32),face)
      f.put('drum',M.Glass,ship(x,y*.78,13.85),V(3.67,.38,3.67),face)
    }
    // The clamp is held by four independent hydraulic jaws.
    for(const z of [-1,1]){
      const from=V(-29,side*8,z*5.6),to=V(-7,side*3,z*2.2)
      f.beam(from,to,3.6,M.Dark,'block',2.4)
      detail.beam(from.clone().add(V(0,.78,.88)),to.clone().add(V(0,.78,.88)),.91,M.Steel,'shaft')
      f.beam(V(-13,side*4.41,z*3),to,.84,M.Leather)
    }
    f.box(M.Porcelain,V(-12,side*4,0),V(7.6,2.4,7.7),q(0,0,-side*.19))
    f.box(M.Brass,V(-8.1,side*3.21,0),V(1.5,2.74,7.97),q(0,0,-side*.19))
    f.box(M.Amber,V(-7,side*3.13,0),V(.42,1.7,5.24),q(),.87)
  }
  f.put('shaft',M.Dark,V(-17,0,0),V(10.7,15,10.7),axial)
  f.put('shaft',M.Porcelain,V(-14,0,0),V(10.89,4.5,10.89),axial)
  f.put('shaft',M.Steel,V(-11.3,0,0),V(9.6,3.2,9.6),axial)
  f.put('shaft',M.Rib,V(-8.4,0,0),V(6.5,4.2,6.5),axial)
  f.box(M.Black,ship(-42,0,14.2),V(28.3,12.84,3.48))
  f.box(M.Alloy,ship(-45,0,15.8),V(20.8,9.63,1.33),q(),8)
  f.box(M.Brass,ship(-32.1,0,15.2),V(3.79,11.67,2.5))
  f.box(M.Leather,ship(-32.1,0,16.58),V(2.8,11.2,.58))
  f.box(M.Dark,ship(-23,0,9.1),V(9.24,10.4,3.21))
  f.box(M.Alloy,ship(-22,0,10.95),V(8,5.3,1.03),q(),13)
  for(const s of [-1,1]){
    f.box(M.Cyan,ship(-42,s*5.51,16.01),V(24,.32,.38),q(),.8)
    for(let j=0;j<4;j++){
      detail.box(M.Steel,ship(-52+j*5.24,s*5.99,16.85),V(.41,1.5,.87))
      detail.box(M.Black,ship(-20+j*1.4,s*3.36,10.71),V(.8,1.49,1.1))
    }
  }
  for(let j=0;j<18;j++){
    const x=random(-71,-61),y=random(-9.2,9.2)
    detail.box(j%3?M.Steel:M.Rib,ship(x,y,10.3),V(random(.4,3.1),random(.97,3.24),random(.71,3.12)))
  }
  f.beam(ship(-66,3,0),ship(-75,8,36),.92,M.Steel)
  f.beam(ship(-54,6,0),ship(-75,8,36),.71,M.Dark)
  f.put('shaft',M.Brass,ship(-75,8,35),V(2.4,3.4,2.4),face)
  f.put('shaft',M.Fire,ship(-75,8,37),V(.96,.74,.96),face)
}

function coupling(f:Forge,ice:Forge){
  // Seven strands wrap around the core and wind back into the tug
  // after the explosive bolt separates from the mirror.
  for(let j=0;j<7;j++){
    const theta=j*tau/7
    const at=(x:number,t:number)=>V(x,Math.sin(theta+t)*1.13,Math.cos(theta+t)*1.13)
    for(let i=0;i<8;i++){
      f.beam(at(-7+i*1.75,i*1.41),at(-7+(i+1)*1.75,(i+1)*1.41),.35,i%3?M.Steel:M.Gold)
    }
  }
  f.put('drum',M.Amber,V(),V(2.26,17,2.26),axial)
  f.put('drum',M.Dark,V(),V(6.34,5.9,6.34),axial)
  f.put('drum',M.Leather,V(),V(6.58,4.53,6.58),axial)
  f.put('drum',M.Fire,V(),V(6.72,2.89,6.72),axial)
  for(const s of [-1,1]){
    f.put('drum',M.Gold,V(s*2.91),V(7.2,1.02,7.2),axial)
    f.put('shaft',M.White,V(s*.74),V(6.98,.38,6.98),axial,1.41)
    f.put('drum',M.Black,V(s*6.11),V(4,1.04,4),axial)
  }
  const r=rng(293)
  for(let i=0;i<37;i++){
    const a=i*2.3999
    ice.put('jewel',M.Ice,V(r(-4.96,4.91),Math.sin(a)*3.67,Math.cos(a)*3.67),
      V(r(.99,4.72),r(2.93,8.32),r(1.25,4.3)),q(r(-1,1),r(-1,1),r(-1,1)))
  }
}
export class Tug{
  root=new T.Group()
  private readonly cabin:Cabin
  jaw
  rime
  detail
  constructor(finish:Finish){
    const f=new Forge(finish.steel),detail=new Forge(finish.steel)
    vessel(f,detail)
    viewport(f)
    this.cabin=new Cabin(finish)
    const fuse=new Forge(finish.steel),ice=new Forge(finish.steel)
    coupling(fuse,ice)
    this.jaw=fuse.bake('Tug 04 • captive release')
    this.rime=ice.bake('Tug 04 • frozen collar')
    this.detail=detail.bake('Tug 04 • auxiliary systems')
    this.root.add(f.bake('Tug 04 • Pelagos salvage'),this.detail,this.jaw,this.rime,this.cabin.root)
    this.root.position.copy(mooring)
    this.root.quaternion.copy(mount)
  }
  update(g:Game,m:Pelagos,fx:Effects,coarse:boolean){
    const t=g.world
    const retract=smooth(0,.42,g.now-m.cutAt)
    this.jaw.visible=retract<.999
    this.jaw.position.x=-7*retract
    this.jaw.scale.x=1-.994*retract
    this.rime.visible=m.phase===0&&g.age!==0
    this.detail.visible=!coarse&&g.pos.distanceToSquared(mooring)<610*610
    this.cabin.update(g,m.signal,fx,coarse)
    if(g.pos.distanceToSquared(mooring)>840*840)return
    const lit=g.age===0
    fx.point(world(-75,8,31.3,point),honey,4,.46+.63*Math.sin(t*2)**2)
    for(const side of [-1,1]){
      fx.point(world(-78.5,side*15.35,-6,point),light,17,.36)
      fx.point(world(-9.7,side*3,4.2,point),honey,4,.73)
      fx.point(world(-37,side*5.9,10.5,point),cold,6,.21)
    }
    if(m.phase===0){
      const color=lit?honey:cold
      for(let i=0;i<48;i++){
        const a=tau*i/48,r=6+Math.sin(t*4)*.36
        world(Math.cos(a)*r,Math.sin(a)*r,1,point)
        if(i%12<4)fx.line(world(Math.cos(a+.117)*r,Math.sin(a+.117)*r,1,back),point,color,lit?1.4:.51)
        if(i%12===0)fx.point(point,color,2.4,.69)
      }
      fx.point(world(0,0,4.52,point),color,11,lit?.32+.24*Math.cos(t*6):.38)
    }
    // Small water-ice grains drift from the ruptured bridle.
    for(let j=0;j<(coarse?43:159);j++){
      const k=((t*.141+j*.459)%1+1)%1,a=j*2.399
      const x=-6.7-3*Math.sin(a)+k*18
      world(x,Math.cos(a)*(6+19*k),Math.sin(a)*(4+16*k),point)
      world(x-.51,Math.cos(a)*(5.7+19*k),Math.sin(a)*(3.7+16*k),tail)
      const fade=smooth(0,.13,k)*(1.-smooth(.65,1,k))
      fx.point(point,lit?honey:cold,.092+.22*k,fade*.73)
      if(j%3===0)fx.line(point,tail,lit?honey:cold,fade*.38,0)
    }
  }
}
