import * as T from 'three'
import { Forge,Mat as M,Swarm,spin } from '../../forge'
import { V,X,Z,rng,tau,clamp,smooth } from '../../math'
import type { Game } from '../../game'
import type { Effects } from '../../fx'
import { first,last,polar,orbit,spokes,honey,light } from './frame'
import type { Finish } from './materials'
import type { Pelagos } from './sim'

const upright=(angle:number)=>spin(Z,angle+Math.PI*.5)
const axial=spin(X,Math.PI*.5)

// All tangential widths are measured on each part's own cylinder. This
// keeps the seams on different decks lined up with the same bulkheads.
function plate(f:Forge,m:M,a:number,r:number,z:number,width:number,height:number,depth:number,e=1){
  f.box(m,polar(a,r,z),V(width,height,depth),upright(a),e)
}

function casing(f:Forge,detail:Forge,start:number,end:number,n:number,patch=false){
  const dv=(end-start)/n,random=rng(patch?347:61)
  for(let i=0;i<n;i++){
    const a=start+(i+.5)*dv
    const width=(radius:number)=>Math.tan(dv*.5)*2*radius
    const at=(m:M,r:number,z:number,w:number,h:number,d:number,e=1)=>plate(f,m,a,r,z,w,h,d,e)
    const tile=(m:M,r:number,z:number,w:number,h:number,d:number,e=1)=>plate(detail,m,a,r,z,w,h,d,e)
    const thick=i%5===0
    const label=!patch&&i%12===6
    at(M.Dark,451,0,width(472)*1.008,38.7,133)
    at(i%4===0?M.Dark:M.Steel,470.8,0,width(472)*.957,4.8,126)
    if(patch)at(M.City,427.3,0,width(436),14,132)
    for(const side of [-1,1]){
      const z=side*(thick?70.4:67.5)
      at(M.City,450,z,width(474)*.984,35.6,7.7)
      at(M.Black,434,side*70,width(448),6.8,12.8)
      at(M.Steel,426,side*72.3,width(429),11.9,6.3)
      at(i%9===2?M.Brass:M.Porcelain,465,z+side*4.55,width(467)*.911,8.4,4.4)
      at(M.Dark,448,z+side*3.5,width(456)*.99,9.6,3.1)
      if(label&&side===1)at(M.Alloy,447,z+side*6,width(447)*.95,14.4,4,(i-6)/12)
      else if(i%3!==2)at(i%4?M.Porcelain:M.Steel,447,z+side*5.6,width(447)*.84,9,3.2)
      at(i%16>13?M.Amber:M.Window,439,z+side*5.1,width(439)*.95,.76,.79,1.46)
      if(i%3===0)tile(M.Cyan,423,side*75.7,width(423)*.6,.37,1.1,.81)
      if(i%2===0)tile(M.Gold,430,side*75.8,width(436)*1.822,1.12,1.23)
      if(i%4===0){
        tile(M.Brass,450,z+side*8.6,width(450)*.62,3.4,3.1)
        tile(M.Black,450,z+side*10.1,width(450)*.316,2.2,2.2)
      }
    }
    if(!patch){
      // Coolant manifolds run across the pressure plates. The billboards
      // face radially outwards so numbers can be read on an exterior pass.
      const out=upright(a).multiply(axial)
      const offset=a+(i%2?1:-1)*dv*.344
      plate(detail,M.Dark,offset,475.7,0,4.96,3.73,116)
      plate(detail,i%3?M.Steel:M.Brass,offset,477.5,0,1.77,1.68,112)
      tile(M.Dark,477.8,-53,17,5.4,11)
      tile(i%4===2?M.Brass:M.Porcelain,480.6,-54,15.6,1.24,6)
      tile(i%3?M.Window:M.Amber,481.31,-50.7,12.68,.68,1.26,.74)
      if(label){
        detail.box(M.Black,polar(a,thick?482.3:477.4,32),V(27,17.6,2.85),out)
        detail.box(M.Alloy,polar(a,thick?483.9:479,32),V(25,15.1,1.57),out,(i-6)/12)
      }else if(i%4===1){
        tile(M.Dark,475.3,39,19,6.3,24)
        tile(M.Rib,478.5,39,15,1.16,21)
        tile(M.Leather,479.1,28,15.9,.71,2.8)
      }
    }
    if(thick){
      at(M.Porcelain,475,0,9,8.7,148)
      at(M.Brass,479.2,0,3.9,3.9,151)
      for(const side of [-1,1]){
        at(M.Black,451,side*75.3,8.9,49,9.2)
        at(M.Steel,452,side*80.8,4.1,57,4.2)
        at(M.Fire,480,side*81.1,2.1,2.1,2.1,1.48)
      }
    }else{
      const z=random(-21,21)
      at(i%3?M.Porcelain:M.Rib,473,z,width(467)*.894,2.8,random(53,91))
      if(i%4===1)at(M.Brass,474.2,-20,width(455)*.892,2.12,9)
      for(let j=0;j<2;j++){
        const side=j?1:-1,start=random(426,447),h=random(4,19)
        const off=i%2===0?.33:-.33
        plate(detail,M.Steel,a+dv*off,start+.5*h,side*78.1,2.36,h,2.39)
        plate(detail,M.White,a+dv*off,start,side*79.2,1.86,.35,.77,.44)
      }
    }
  }
}

function radiator(f:Forge,trim:Forge,a:number,side:number,scale:number){
  const rot=upright(a)
  const at=(x:number,h:number,z:number)=>V(x,-h,z).applyQuaternion(rot).add(polar(a,458,side*43))
  const width=42*scale
  const len=71*scale
  f.beam(at(0,0,0),at(0,len+29,0),2.36,M.Black)
  f.box(M.Steel,at(0,17,0),V(12,23,11),rot)
  f.box(M.Brass,at(0,21,0),V(14,2.8,12),rot)
  for(const direction of [-1,1]){
    const x=direction*(width*.5+2.6)
    f.box(M.Steel,at(x,len*.5+26,0),V(width+1.5,len+1.6,1.28),rot)
    for(let j=0;j<4;j++){
      f.box(j===2?M.Mirror:M.Glass,at(x,(j+.5)*len/4+26,0),V(width,len/4-.87,1.69),rot)
    }
    trim.beam(at(direction*1.9,14,0),at(direction*(width+2),24,0),1.6,M.Steel)
    for(let j=0;j<3;j++){
      trim.box(M.Gold,at(x+direction*(j-1)*width*.33,len*.5+26,0),V(.36,len,1.91),rot)
    }
    f.box(M.Cyan,at(x,len+26.8,0),V(6.3,.9,1.5),rot,.73)
  }
}

function spokesAndLifts(f:Forge,trim:Forge){
  for(const a of spokes){
    const rot=spin(Z,a)
    const at=(r:number,x=0,z=-61)=>V(r,x,z).applyQuaternion(rot)
    f.box(M.Dark,at(234),V(393,13.4,12.2),rot)
    f.box(M.Porcelain,at(238,0,-54),V(390,4,2.85),rot)
    for(const s of [-1,1]){
      f.beam(at(29,19*s),at(436,6*s),4.55,M.Steel)
      f.beam(at(42,7*s,-53),at(427,7*s,-53),1.16,M.Window)
      f.beam(at(38,2*s,6),at(428,7*s,-67),2.45,M.Dark)
      trim.beam(at(38,2*s,9),at(429,8*s,-63),.68,M.Gold)
    }
    for(let j=0;j<13;j++){
      const r=48+j*29.2,t=j%2?-1:1
      const len=16-j*.74
      f.beam(at(r,-t*len),at(r+29.2,t*len),2.24,M.Porcelain)
      f.box(j%4===2?M.Brass:M.Rib,at(r),V(4,18,17),rot)
      if(j%3===2)f.box(M.Amber,at(r,0,-51.8),V(2,6.1,1.5),rot,.82)
      trim.box(M.Dark,at(r+12,0,-52.9),V(17,9,5.9),rot)
    }
    for(const r of [94,324,393]){
      const m=r===324?M.Steel:M.Porcelain
      f.box(m,at(r),V(24,27,16),rot)
      f.box(M.Glass,at(r,0,-51.9),V(20,21,2.4),rot)
      f.box(M.Amber,at(r,0,-50.5),V(.91,22,.88),rot,.9)
    }
  }
}

function spindle(f:Forge,trim:Forge){
  for(const [z,r,h,m] of [
    [-72,36,22,M.Dark],[-55,53,15,M.Porcelain],[-41,48,12,M.Brass],
    [-25,45,29,M.Dark],[5,39.3,65,M.City],[21,46,9,M.Porcelain],
    [28,41,4.8,M.Dark],[31,40,2.87,M.Window],[42,32,19,M.Steel],
    [49,34,7,M.Porcelain],[54,28,5,M.Dark],[58,24,2,M.Gold],[64,21,12,M.Mirror]
  ] as const)f.put('drum',m,V(0,0,z),V(r*2,h,r*2),axial)
  f.put('drum',M.Window,V(0,0,70),V(34,2.4,34),axial,1.5)
  f.put('gem',M.Glass,V(0,0,70),V(27,23,25))
  for(let i=0;i<24;i++){
    const a=i*tau/24,main=i%3===0
    plate(f,main?M.Porcelain:M.Rib,a,43,-11,main?7:4,main?12:8,65)
    plate(f,M.Window,a,48,-7,main?4:1,main?3:1,44)
    if(main){
      f.beam(polar(a,64,-47),polar(a,38,39),5.2,M.Brass)
      f.beam(polar(a,56,31),polar(a,24,65),6,M.Steel)
      plate(f,M.White,a,46,47,1.6,1.9,1.7,.57)
    }
    trim.beam(polar(a,57,-51),polar(a,46,26),1.3,M.Steel)
    plate(trim,M.Gold,a,28,51,2.7,4.8,8.8)
  }
}

function exposed(f:Forge,patch:Forge,future:Forge){
  casing(patch,patch,last,first+tau,9,true)
  const random=rng(4123)
  for(const side of [-1,1]){
    const a=side<0?first:last
    const at=(x:number,y:number,z:number)=>polar(a+side*x/450,y,z)
    for(let i=0;i<9;i++){
      const z=-67.5+i*16.5
      f.beam(at(0,430,z),at(0,472,z),3.8,M.Dark)
      if(i%3===0)f.beam(at(2,433,z),at(3,470,z),2.2,M.Leather)
      for(let j=0;j<4;j++){
        const r=432+j*11,len=random(3,29)
        const end=at(len,r+random(-9,15),z+random(-8,8))
        f.beam(at(-3,r,z),end,random(1.1,5.2),j===1?M.Steel:M.Basalt)
        f.beam(end,at(len+random(8,16),r+random(-6,20),z+random(-4,12)),.74,M.Brass)
      }
    }
    for(const z of [-73,0,73]){
      f.beam(at(0,431,z),at(44,433,z),1.7,M.Black)
      f.beam(at(44,433,z),at(51,430,z-3),1.35,M.Fire)
    }
  }
  for(let j=0;j<14;j++){
    const angle=last+j*(first+tau-last)/14
    const next=last+(j+1)*(first+tau-last)/14
    for(const side of [-1,1]){
      future.beam(polar(angle,455,side*61),polar(next,455,side*61),4,M.Steel)
      future.beam(polar(angle,437,side*61),polar(next,437,side*61),1.3,M.Violet)
      future.beam(polar(angle,437,side*61),polar(next,455,side*61),2,M.Gold)
      future.beam(polar(angle,437,side*61),polar(angle,455,side*61),2.9,M.Porcelain)
    }
    future.beam(polar(angle,455,-61),polar(next,455,61),1.64,M.Dark)
    // A pressurised transit tube reconnects the two isolated districts.
    const middle=(angle+next)*.5
    for(const side of [-1,1]){
      const z=28*side
      future.beam(polar(angle,446,z),polar(next,446,z),16.9,M.Dark,'shaft')
      future.beam(polar(angle,437,z),polar(next,437,z),2.26,M.Window)
      future.beam(polar(angle,446,side*42),polar(next,446,side*42),2.49,M.Violet)
      plate(future,M.Porcelain,middle,444,z,4.7,19.2,18.8)
      plate(future,M.Window,middle,433,z,3.2,2.1,15.2)
    }
    future.beam(polar(angle,452,-61),polar(angle,452,61),3.4,M.Steel)
    if(j%2===1)plate(future,M.Brass,middle,444,0,15,16,43)
  
  }
}
const point=V(),top=V(),bot=V(),trail=V(),rotation=new T.Quaternion()
const white=V(1.4,1.75,2.2),rescue=V(2.3,.132,.034)
const carriage=V(17,7.1,6),window=V(12.3,6.4,1.5),motor=V(1,6.2,5.2)
const vane=V(29,7.4,2.9),foil=V(25,3.2,3.8)
const spinAround=(a:number)=>rotation.setFromAxisAngle(Z,a)
export class Wheel {
  root=new T.Group()
  complete
  debris
  scaffolds
  fine
  moving
  constructor(finish:Finish){
    const m=finish.steel
    const f=new Forge(m,376),decals=new Forge(m,572),breaks=new Forge(m,717)
    const past=new Forge(m),future=new Forge(m)
    casing(f,decals,first,last,90)
    for(const j of [0,2,3,5,7,8,10,12,14,15,17]){
      radiator(f,decals,first+(j+.48)*(last-first)/18,j%3?-1:1,.89+.18*Math.sin(j*3.8))
    }
    spokesAndLifts(f,decals)
    spindle(f,decals)
    exposed(breaks,past,future)
    this.complete=past.bake('Pelagos • unbroken gallery')
    this.debris=breaks.bake('Pelagos • exploded bulkheads')
    this.scaffolds=future.bake('Pelagos • rescue truss')
    this.fine=decals.bake('Pelagos • service ladders')
    this.moving=new Swarm('block',m,144)
    this.moving.name='Pelagos • counter-rotor and shaft lifts'
    this.root.add(f.bake('Pelagos • pressure shell'),this.complete,this.debris,this.scaffolds,this.fine,this.moving)
  }
  update(g:Game,m:Pelagos,fx:Effects,coarse:boolean){
    this.complete.visible=g.age===0
    this.debris.visible=g.age===1
    this.scaffolds.visible=g.age===2
    this.fine.visible=!coarse
    const t=g.world,w=this.moving
    w.reset()
    for(const a of spokes){
      const x=(Math.sin(a*13+t*.27)+1)*.5
      const radius=77+300*x
      const rot=spinAround(a)
      w.draw(M.Porcelain,polar(a,radius,-45.5,point),carriage,rot)
      w.draw(M.Glass,polar(a,radius,-42,point),window,rot)
      w.draw(M.Amber,polar(a,radius-8.3,-45.5,point),motor,rot)
      fx.point(orbit(m.angle+a,radius,-41,point),honey,6,1.63)
      if(g.age===2||m.complete){
        const progress=smooth(.14,.83,g.now-m.dawnAt)
        orbit(m.angle+a,45,34,top)
        orbit(m.angle+a,422,-57,bot)
        trail.lerpVectors(top,bot,progress)
        if(progress>0){
          fx.line(top,trail,honey,2.33)
          fx.point(trail,honey,23,1.7)
        }
      }
    }
    for(let j=0;j<16;j++){
      const a=j*tau/16-.32*t
      const rot=spinAround(a+.24)
      const h=69+7*Math.sin(a*3+t*.7)
      w.draw(M.Gold,polar(a,42,h,point),vane,rot)
      w.draw(M.Mirror,polar(a,42,h,point),foil,rot)
      fx.point(orbit(a+m.angle,51,h+2,point),j%2?white:honey,4,.7)
    }
    for(let j=0;j<(coarse?33:79);j++){
      const a=first+.053+(last-first-.104)*(j/(coarse?33:79))
      const glow=smooth(.44+1.02*j/(coarse?33:79),.71+1.02*j/(coarse?33:79),g.now-m.dawnAt)
      fx.point(orbit(a+m.angle,439,80,point),glow>.24?honey:light,3.1+glow*13,.53+glow*2)
    }
    if(g.age===1)for(let j=0;j<63;j++){
      const s=j%2?1:-1
      const drift=((t*.131+j*.1367)%1+1)%1
      const a=(s===1?last:first)+s*drift*.175
      const radius=448+27*Math.sin(j*13.32)+4.7*Math.sin(t*1.21+j)
      const z=66*Math.cos(j*7.4)+21*drift
      const hot=clamp(1.-drift)
      orbit(a+m.angle,radius,z,point)
      fx.point(point,j%7?honey:rescue,1.13+hot*2.4,hot*hot*1.47)
      fx.line(point,orbit(a+m.angle-s*.014*hot,radius-.53,z-.24,top),honey,hot*.84,0)
    }
    w.push()
  }
}
