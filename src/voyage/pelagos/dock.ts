import * as T from 'three'
import { Forge,Mat as M,q,Swarm } from '../../forge'
import { V,Z,tau,smooth } from '../../math'
import type { Game } from '../../game'
import type { Effects } from '../../fx'
import { dockHeight,dockRadius,frame,honey,light,mint,polar,orbit,railHeight } from './frame'
import type { Finish } from './materials'
import type { Pelagos } from './sim'

function pylon(f:Forge){
  const at=(x:number,y:number,z:number)=>V(dockRadius+x,y,dockHeight+z)
  for(const s of [-1,1]){
    const y=s*25
    const shoulder=at(0,y,0)
    for(const x of [32,64]){
      const foot=at(x,y,-73)
      f.beam(foot,shoulder,x>40?6.8:4.71,M.Dark,'block',5.7)
      f.beam(at(x,y+s*2.9,-73),at(0,y+s*2.9,-1),1.7,x>40?M.Brass:M.Porcelain)
      f.box(M.Porcelain,foot,V(17,17,13))
      f.box(M.Leather,at(x,y,-65.9),V(16,12,2.93))
      f.box(M.Dark,at(x,y,-63.7),V(9,10,2.3))
    }
    f.beam(at(43,y,-67),at(32,-y,-34),2.4,M.Steel)
    f.beam(at(34,y,-34),at(0,-y,-2),2.1,M.Porcelain)
    f.beam(at(59,y,-66),at(21,y,-44),1.34,M.Steel)
    f.box(M.Black,at(27,y,-40),V(39,7.26,8.77),q(0,.88,0))
    f.box(M.Alloy,at(24,y,-36),V(18,7.31,9.82),q(0,.88,0),9)
    f.put('drum',M.Steel,shoulder,V(12,4.5,12))
    f.put('drum',M.Brass,at(0,y+1.9*s,0),V(13.1,1.6,13.1))
    f.put('drum',M.Dark,at(0,y+2.94*s,0),V(9,1.24,9))
    f.put('drum',M.Cyan,at(0,y+3.71*s,0),V(5.8,.51,5.8))
    f.put('drum',M.Black,at(0,y+3.94*s,0),V(4.63,.76,4.63))
    for(let j=0;j<3;j++){
      f.box(M.Amber,at(29+j*6,y,-33-j*6),V(2.8,7.53,1.68),q(0,.88,0))
    }
  }
  f.box(M.Dark,at(41,0,-66),V(17,53,9))
  f.box(M.Rib,at(41,0,-60),V(16,32,4.3))
  f.box(M.Cyan,at(36,0,-57.23),V(.87,31,1.21))
}

function bearing(f:Forge,trim:Forge){
  // The ring swings between the fixed posts. The two horizontal drive
  // pins support the tilting collar and its six independent moving jaws.
  f.band(V(),22.1,2.37,5.83,M.Dark,q(),56)
  f.band(V(0,0,2.94),22.4,1.87,.63,M.Porcelain,q(),56,.883)
  f.band(V(0,0,-3.1),22.15,1.56,.89,M.Brass,q(),56,.923)
  f.band(V(0,0,2.44),20.91,.37,.96,M.Gold,q(),56)
  for(const s of [-1,1]){
    const rot=q(0,0,Math.PI*.5)
    f.put('drum',M.Dark,V(20.14*s,0,0),V(10,7.4,10),rot)
    f.put('drum',M.Steel,V(22.51*s,0,0),V(9.18,3.68,9.18),rot)
    f.put('drum',M.Gold,V(24.41*s,0,0),V(6.83,.48,6.83),rot)
    f.put('drum',M.Black,V(24.79*s,0,0),V(5.64,.62,5.64),rot)
    f.put('shaft',M.Cyan,V(25.07*s,0,0),V(3.01,.39,3.01),rot)
    f.box(M.Alloy,V(21.76*s,0,5.1),V(5.38,2.53,.56),q(),11)
    f.box(M.Rib,V(0,22.83*s,0),V(7.61,2.63,7.1))
    f.box(M.Brass,V(0,22.9*s,3.44),V(5.31,2.43,.73))
  }
  for(let j=0;j<56;j++){
    const a=(j+.5)*tau/56,r=q(0,0,a+Math.PI*.5)
    const place=(m:M,rad:number,z:number,w:number,h:number,d:number)=>
      trim.box(m,polar(a,rad,z),V(w,h,d),r)
    place(M.Black,22.23,3.19,1.81,1.14,.24)
    place(j%4===0?M.Amber:M.Steel,22.53,3.33,1.16,.21,.19)
    place(M.Steel,21.98,3.33,.64,.18,.18)
    if(j%2===0){
      place(M.Black,23.26,-.43,1.27,.54,3.91)
      place(M.Gold,23.53,-.43,.32,.35,2.94)
    }
    if(j%7===3){
      place(M.Leather,22.47,3.47,2.51,1.68,.41)
      place(M.Black,22.5,3.71,.91,1.03,.26)
      place(M.White,22.5,3.9,.25,.51,.26)
    }
  }
}
function socket(f:Forge,trim:Forge){
  const ring=(radius:number,w:number,z:number,h:number,m:M,n=48,fill=1.015)=>
    f.band(V(0,0,z),radius,w,h,m,q(),n,fill)
  ring(15.4,3.6,-2,8,M.Dark)
  ring(16.9,2.4,-2.4,3.84,M.Gold,48,.91)
  ring(14.8,1.87,2.28,1.46,M.Porcelain,48,.98)
  ring(13.72,.63,2.72,.8,M.Neon)
  ring(12.71,1.8,-4,8.3,M.Steel)
  ring(11.36,.38,.13,1.39,M.Neon,48,.82)
  ring(16.3,2.7,-6.75,1.48,M.Black)
  ring(16.5,1.45,-7.93,.776,M.Neon,36,.77)
  for(let j=0;j<12;j++){
    const a=(j+.5)*tau/12,r=q(0,0,a+Math.PI*.5)
    f.box(M.Steel,polar(a,16.1,-1),V(4.2,4.53,11.3),r)
    f.box(j%3?M.Brass:M.Leather,polar(a,16.06,4.8),V(4.09,4.46,1.48),r)
    f.box(M.Black,polar(a,16,5.67),V(3.14,3.23,.61),r)
    f.box(M.Neon,polar(a,16,6.03),V(2.74,1.58,.46),r)
    trim.box(M.Steel,polar(a,16.91,6.14),V(2.41,.26,.51),r)
    trim.box(M.Steel,polar(a,15.11,6.14),V(2.41,.26,.51),r)
    for(const s of [-1,1]){
      trim.box(M.Gold,polar(a+s*.097,16,5.82),V(.38,2.86,.67),r)
      const b=a+s*.14
      trim.beam(polar(b,16,2.61),polar(b,12.3,2.61),.51,M.Steel,'shaft')
      trim.beam(polar(b,15.7,2.97),polar(b,12.17,2.97),.18,M.Gold)
    }
    if(j%3===0){
      f.box(M.Porcelain,polar(a,18.88,.4),V(3.26,2.43,15.71),r)
      f.box(M.Neon,polar(a,18.92,8.42),V(2.94,1.67,1.54),r)
    }
  }
}
const point=V(),previous=V(),targetPoint=V(),tail=V(),size=V()
const rotation=new T.Quaternion(),white=V(1.97,2.27,2.49)
const at=V(),anchor=V(),into=V()
const home=(r:number,a:number,z:number,m:Pelagos,out=point)=>polar(a,r,z,out).applyQuaternion(m.socket).add(m.dock)

// Opposed linear motors ride the two magnetic rails. The pilot couples
// to the ceramic cap on the starboard winding, above the feed-through.
function carriage(finish:Finish){
  const f=new Forge(finish.steel)
  for(const s of [-1,1]){
    const z=6.91*s
    const axis=q(0,0,Math.PI*.5)
    f.put('shaft',M.Dark,V(0,0,z),V(3.43,8.2,3.43),axis)
    f.put('shaft',M.Porcelain,V(0,0,z),V(3.64,5.2,3.64),axis)
    for(const sign of [-1,1]){
      f.put('shaft',M.Brass,V(3.41*sign,0,z),V(3.9,1.74,3.9),axis)
      f.put('shaft',M.Black,V(4.48*sign,0,z),V(3.4,.56,3.4),axis)
      f.put('shaft',M.Cyan,V(4.81*sign,0,z),V(2.61,.33,2.61),axis)
      f.put('shaft',M.Steel,V(5.01*sign,0,z),V(1.14,.37,1.14),axis)
      f.beam(V(2.37*sign,-.16,z),V(.73*sign,-1.28,s*1.18),.74,M.Steel)
      f.beam(V(2.37*sign,.079,z),V(.73*sign,-.99,s*1.18),.21,M.Cyan)
    }
    for(let i=-4;i<=4;i++)f.box(i%4?M.Gold:M.Dark,V(i*.461,.06,z+1.68*s),V(.265,1.31,.43))
    f.box(M.Dark,V(0,1.59,z),V(3.41,.44,2.83))
    f.box(M.Steel,V(0,1.971,z),V(2.7,.411,2.48))
    f.box(M.Cyan,V(0,2.18,z),V(2.01,.323,1.94))
    f.box(M.White,V(0,2.34,z),V(.87,.138,.81))
    f.box(M.Amber,V(-3.27,.74,z+1.91*s),V(1.14,.51,.36))
  }
  f.box(M.Dark,V(0,-1.69,0),V(2.6,1.4,3.91))
  f.box(M.Brass,V(0,-.87,0),V(2.78,.55,4.41))
  f.box(M.Leather,V(0,-.51,0),V(2.24,.16,3.98))
  return f.bake('Pelagos • induction carriage')
}

export class Dock{
  root=new T.Group()
  armature
  fork=new T.Group()
  forkDetail
  jaws
  detail
  rail
  constructor(finish:Finish){
    this.rail=carriage(finish)
    const mount=new Forge(finish.steel),metal=new Forge(finish.steel)
    const pivot=new Forge(finish.steel),trim=new Forge(finish.steel),fine=new Forge(finish.steel)
    pylon(mount);socket(metal,trim);bearing(pivot,fine)
    this.forkDetail=fine.bake('Pelagos • azimuth gear')
    this.fork.add(pivot.bake('Pelagos • twin-bearing fork'),this.forkDetail)
    this.detail=trim.bake('Pelagos • capture hydraulics')
    this.armature=mount.bake('Pelagos • outer crane')
    this.jaws=new Swarm('block',finish.steel,75)
    this.jaws.name='Pelagos • capture arms'
    this.root.add(metal.bake('Pelagos • turning cradle'),this.jaws,this.detail)
  }
  update(g:Game,m:Pelagos,fx:Effects,coarse:boolean){
    this.rail.visible=m.phase===3
    if(this.rail.visible){
      const a=m.azimuth+.111
      orbit(a,389,railHeight,this.rail.position)
      this.rail.quaternion.setFromAxisAngle(Z,a+Math.PI*.5).premultiply(frame)
      for(const s of [-1,1]){
        const z=railHeight+s*6.91
        orbit(a-.012,389,z,point)
        orbit(a-.039-.017*m.spin,389,z,tail)
        const e=m.coupled?1:.23
        fx.point(point,light,3,.94*e)
        fx.line(point,tail,light,1.8*e,0)
      }
    }
    this.fork.position.copy(m.dock)
    this.fork.quaternion.copy(m.trunnion)
    this.detail.visible=this.forkDetail.visible=!coarse&&g.pos.distanceToSquared(m.dock)<241*241
    this.root.position.copy(m.dock)
    this.root.quaternion.copy(m.socket)
    const arms=this.jaws
    arms.reset()
    const closed=smooth(0,.37,g.world-m.dockedAt)
    const capture=m.ready?1:0
    const engage=closed*4.41+capture*.81
    for(let j=0;j<6;j++){
      const a=j*tau/6
      rotation.setFromAxisAngle(Z,a+Math.PI*.5)
      const jaw=(id:M,r:number,z:number,w:number,h:number,d:number)=>{
        arms.draw(id,polar(a,r,z,point),size.set(w,h,d),rotation)
      }
      jaw(M.Dark,13.8,1.26,3.83,5.6,5.24)
      jaw(M.Gold,14,1.38,2.24,7.1,4.56)
      jaw(M.Steel,14-engage,1,2.11,7.57,3)
      jaw(M.Leather,12.27-engage,2.78,2.57,3.53,.82)
      jaw(M.Porcelain,12.27-engage,3.51,2.18,3.17,.83)
      jaw(M.Neon,11.31-engage,4,1.79,.53,.53)
    }
    arms.push()
    if(m.phase!==2)return
    const color=m.ready?mint:honey
    for(let j=0;j<12;j++){
      const a=(j+.5)*tau/12
      fx.point(home(16,a,6.38,m),color,4.7,.82)
      if(j%3===0)fx.point(home(18.9,a,9.13,m),color,6.13,1.16)
    }
    if(m.ready)return
    // Marching guide lights accelerate with the actual turning socket.
    // The two light cones collapse together as velocity is matched.
    const k=smooth(4,56,m.separation)
    for(let j=0;j<80;j++){
      const d=(j*.3249+g.world*.47)%1
      const a=j%8*tau/8
      const r=11+(1.-d)*13*k,z=2+(1.-d)*33*k
      home(r,a,z,m)
      home(r+.78,a,z+2.84,m,previous)
      const intensity=Math.sin(d*Math.PI)*.93
      fx.line(point,previous,color,intensity*.89,0)
      fx.point(point,color,1.41,intensity)
    }
    if(m.separation>4&&m.separation<69){
      home(10.14,g.world*1.5,0,m,anchor)
      into.subVectors(m.dock,anchor)
      for(let i=0;i<11;i++){
        point.copy(anchor).addScaledVector(into,i/11)
        tail.copy(point).addScaledVector(into,.05)
        fx.line(point,tail,m.relativeSpeed<11?mint:honey,.71)
      }
    }
  }
}

function link(g:Game,fx:Effects,target:T.Vector3,col:T.Vector3){
  // A gravity link connects the opening in the gauntlet to the physical
  // surface. Near-eye portions are deliberately hairline to preserve aim.
  const span=target.distanceTo(g.pos)
  if(g.spatial)anchor.copy(g.pos).add(g.spatial.grip)
  else anchor.copy(g.pos).addScaledVector(g.forward,1.32)
    .addScaledVector(g.right,g.aimAssist?-.43:-.96)
    .addScaledVector(g.up,g.aimAssist?-1.04:-.662)
  for(let j=0;j<3;j++){
    const phase=j*tau/3+g.now*4.74
    previous.copy(anchor)
    for(let i=1;i<=37;i++){
      const t=i/37,lift=Math.sin(Math.PI*t)
      const theta=t*12+phase+.11*Math.cos(t*44+g.now*9.1)
      const radius=(.067+span*.012)*lift
      at.lerpVectors(anchor,target,t)
      at.addScaledVector(g.right,radius*Math.cos(theta)).addScaledVector(g.up,radius*Math.sin(theta))
      at.addScaledVector(g.forward,Math.min(4,span*.17)*lift)
      const spark=.64+.34*Math.cos(13.*t-g.now*15)
      fx.line(previous,at,col,g.grip*spark*.86)
      if((j+i)%3===0){
        const size=.077+radius*.93
        fx.point(at,col,g.spatial?Math.min(size,.046*at.distanceTo(g.pos)):size,g.grip*.61)
      }
      previous.copy(at)
    }
  }
  fx.point(target,col,4.2,1.73)
}

export function induction(g:Game,m:Pelagos,fx:Effects,coarse:boolean){
  if(m.phase===2){
    targetPoint.set(0,0,1.02).applyQuaternion(m.mirror.q).add(m.mirror.p)
    link(g,fx,targetPoint,m.ready?mint:light)
  }
  if(m.phase!==3)return
  if(m.coupled)link(g,fx,m.attachment,light)
  const theta=m.azimuth,active=m.coupled?1:.51
  const samples=coarse?68:116
  for(const side of [-1,1]){
    const z=railHeight+side*6.9
    for(let i=0;i<=samples;i++){
      const t=i/samples,a=theta-.091+t*1.41
      const pulse=Math.pow(.5+.5*Math.sin(41.7*a-g.world*8.57),7)
      const eta=active*smooth(.01,.18,t)*(1.-smooth(.61,1,t))
      const r=389.1+Math.sin(g.world*.41+7*a)*.79
      orbit(a,r,z,point)
      if(i>0)fx.line(previous,point,light,eta*(.27+.72*pulse))
      fx.point(point,light,.91+1.94*pulse,eta*(.19+.94*pulse))
      previous.copy(point)
    }
  }
  for(let j=0;j<11;j++){
    const a=theta+((.163*j+g.world*.031)%1.48),eta=active*(1.-smooth(.75,1.47,a-theta))
    orbit(a,389,railHeight,point)
    for(const side of [-1,1]){
      orbit(a-.012,389,railHeight+side*5.8,tail)
      fx.line(point,tail,j%3===1?white:light,eta,eta*.63)
    }
  }
}
