import * as T from 'three'
import type {Effects} from '../../fx'
import type {Game} from '../../game'
import type {FrameContext} from '../types'
import type {Vespers} from './sim'
import {V,Y,Z,basis,rng,smooth,tau} from '../../math'
import {Forge,Mat,Swarm,q,spin} from '../../forge'
import {AMBER,SEA} from './course'
import {EX,EY,N,HIGH,LOW,STANDOFF} from './kepler'
import {trajectory} from './trajectory'

const white=V(2.3,1.76,1.22)
const a=V(),p=V(),tip=V(),size=V(),axis=V(),left=V()
const orient=new T.Quaternion(),flip=new T.Quaternion()
const pale=Mat.Porcelain,bronze=Mat.Brass,black=Mat.Dark
function catcher(ctx:FrameContext){
  const root=new T.Group()
  for(let j=0;j<2;j++){
    const f=new Forge(ctx.steel,996+j)
    const from=j*Math.PI+.79,to=from+1.55
    const band=(radius:number,w:number,h:number,mat:Mat,z:number,count=19,fraction=1)=>
      f.band(V(0,0,z),radius,w,h,mat,undefined,count,fraction,from,to)
    band(44.9,7.6,6.9,Mat.City,0,16,.86)
    band(43.3,.61,11.1,Mat.Gold,0)
    band(47.3,2.73,9.34,Mat.Rib,0)
    band(48.7,.83,9.41,pale,0,31,.79)
    band(40.1,.94,1.17,bronze,1)
    band(40,.53,.77,Mat.Cyan,1.74)
    band(42.1,.27,.41,Mat.Amber,4)
    band(41.9,.33,.63,Mat.White,-4)
    band(51.1,.34,.51,bronze,3)
    const arm=new Forge(ctx.steel)
    arm.box(Mat.Black,V(0,44,0),V(4.77,13.33,8.16))
    arm.put('shaft',Mat.Rib,V(0,46,0),V(4.81,18.73,5.61),q(Math.PI*.5))
    arm.put('bar',bronze,V(0,46,8),V(5.31,2.19,5.31),q(Math.PI*.5))
    arm.put('bar',Mat.White,V(0,46,9),V(2.86,.33,2.86),q(Math.PI*.5))
    arm.box(pale,V(0,39,0),V(1.17,.94,13.73))
    arm.box(Mat.Amber,V(0,36,0),V(.37,6.39,.37))
    arm.put('spire',bronze,V(0,63,0),V(3.34,29.6,3.34))
    arm.box(Mat.White,V(0,65,0),V(.19,34.1,.19))
    for(let sign=-1;sign<=1;sign+=2){
      arm.beam(V(sign*1.44,47,4),V(sign*4.93,49,-3),.47,Mat.Gold)
      arm.box(pale,V(sign*2.77,44,0),V(.71,7.73,11.84))
    }
    for(let j=0;j<5;j++)f.stamp(arm,V(),spin(Z,from+(to-from)*j/4))
    root.add(f.bake('Solar dynamometer • observer cradle'))
  }
  return root
}

function clock(ctx:FrameContext){
  const {steel}=ctx
  const forge=new Forge(steel,177)
  forge.band(V(0,0,-47),LOW,1.41,1.63,bronze,undefined,176,.91)
  forge.band(V(0,0,-48),LOW+3,.43,.73,Mat.Cyan,undefined,176,.57)
  forge.band(V(0,0,-51),HIGH,1.91,2.3,pale,undefined,176,.74)
  forge.band(V(0,0,-51),HIGH-4,1.04,.54,Mat.Amber,undefined,176,.41)
  const station=new Forge(steel)
  for(let j=0;j<4;j++){
    const sign=j%2?1:-1
    const y=j<2?LOW:HIGH
    station.box(Mat.City,V(4*sign,y,-52),V(6.84,18.1,9.3))
    station.box(black,V(4*sign,y,-43),V(4.61,13.74,7.84))
    station.box(Mat.Window,V(4*sign,y,-39),V(3.1,11.21,.77))
    station.beam(V(4*sign,y,-55),V(8*sign,y,-81),1.29,Mat.Porcelain)
    station.put('flute',Mat.Brass,V(8*sign,y,-79),V(4,19,4),q(Math.PI/2))
    station.box(Mat.Amber,V(8*sign,y,-90),V(1.63,1.64,3.1))
  }
  for(const s of [-1,1]){
    station.beam(V(s*5,LOW,-64),V(s*5,HIGH,-64),2.7,black)
    station.beam(V(s*5,LOW,-63),V(s*5,HIGH,-63),.6,Mat.Amber)
    station.beam(V(s*5,LOW,-64),V(s*5,HIGH,-51),1.21,pale)
    station.beam(V(s*5,HIGH,-64),V(s*5,LOW,-51),1.21,pale)
  }
  station.box(Mat.Gold,V(0,LOW+36,-64),V(6.3,54,8.7))
  for(let j=0;j<6;j++){
    const angle=(j%2?.37:-.22)+.09*j
    station.box(j%2?Mat.Mirror:Mat.Glass,V(-24+9*j,LOW+46,-64),V(7.33,59,1.3),q(0,angle,.09))
    station.box(Mat.Gold,V(-24+9*j,LOW+46,-63),V(.46,59,.47),q(0,angle,.09))
  }
  for(let j=0;j<21;j++)forge.stamp(station,V(),spin(Z,tau*j/21))
  const root=forge.bake('The temperate belt • collector ring')
  root.quaternion.copy(basis(N,EY))
  return root
}

function archive(ctx:FrameContext){
  // The remnant of a segmented solar furnace, left open on one side
  // where the star has already eaten through the supporting truss.
  const drum=new Forge(ctx.steel,12661)
  const random=rng(674)
  const h=new Forge(ctx.steel)
  h.box(Mat.Dark,V(0,131),V(12.3,14.1,18.1))
  h.box(Mat.City,V(0,129,8),V(10.8,6.34,7.14))
  h.box(Mat.Window,V(0,129,12),V(9.7,1.54,.37))
  h.beam(V(2,131),V(13,166,-6),1.4,pale)
  h.beam(V(-2,131),V(-13,166,-6),1.4,pale)
  h.put('spire',Mat.Gold,V(0,159),V(6.73,52,6.73))
  h.put('flute',Mat.Steel,V(0,117),V(6.3,19.3,6.3))
  h.box(Mat.Amber,V(0,104),V(.66,13,.66))
  for(let j=0;j<24;j++){
    if(j===10||j===11||j===12||j===21)continue
    const from=tau*j/24,to=from+tau/24
    const orient=spin(Z,from)
    drum.band(V(),131,8.1,10.71,Mat.Dark,undefined,4,.98,from,to)
    drum.band(V(0,0,6),128,2.04,2.21,Mat.Porcelain,undefined,4,.96,from,to)
    drum.band(V(0,0,8),131,.51,1.31,Mat.Window,undefined,4,.83,from,to)
    drum.band(V(0,0,1),143,1.61,2.17,bronze,undefined,4,.81,from,to)
    drum.band(V(0,0,-8),127,2.81,3.16,Mat.Gold,undefined,4,.97,from,to)
    drum.band(V(0,0,-11),126,.45,.64,Mat.Amber,undefined,4,.81,from,to)
    drum.band(V(0,0,-14),140,5.41,2.93,Mat.City,undefined,4,.94,from,to)
    drum.band(V(0,0,-15),144,.61,2.47,Mat.Porcelain,undefined,4,.93,from,to)
    drum.stamp(h,V(),orient)
    for(let k=0;k<4;k++){
      const a=from+(.19+k*.25)*(to-from)
      const tilt=spin(Z,a).multiply(q(random(.057,.34),random(-.13,.13)))
      const length=random(71,141)
      const at=V(0,134+length*.48,-11+length*.093).applyAxisAngle(Z,a)
      const cell=(x:number,y:number,z:number)=>V(x,y,z).applyQuaternion(tilt).add(at)
      drum.box(k%3?Mat.Mirror:Mat.Glass,at,V(9.13,length,.82),tilt)
      drum.box(k%2?Mat.Brass:Mat.Gold,cell(4.7,0,.05),V(.67,length,1.41),tilt)
      drum.box(pale,cell(-4.65,0,.27),V(.47,length,.87),tilt)
      drum.box(Mat.Brass,cell(0,0,-.74),V(.73,length,.93),tilt)
      drum.box(Mat.City,cell(0,-length*.45,-.71),V(11,11.21,4.84),tilt)
      drum.box(Mat.Rib,cell(0,-length*.364,-.84),V(8.7,9.83,2.64),tilt)
      drum.box(Mat.Gold,cell(0,length*.497,0),V(10.31,1.47,1.81),tilt)
      const color=k%2?Mat.Amber:Mat.Window
      drum.box(color,cell(0,-length*.44,-3.39),V(7.41,.56,.77),tilt)
      for(let l=0;l<5;l++){
        const y=length*(l*.17-.31)
        drum.box(l%2?Mat.Brass:Mat.Steel,cell(0,y,0),V(9.7,.39,1.77),tilt)
        if(l%2===1)drum.box(Mat.White,cell(0,y,-.94),V(.71,.38,.32),tilt)
      }
      if(k===1){
        const u=V(0,128,-8).applyAxisAngle(Z,from)
        const v=V(0,138,-17).applyAxisAngle(Z,to)
        drum.beam(u,v,1.47,Mat.Porcelain)
        drum.beam(v,cell(0,-length*.21,-2),.41,Mat.Brass)
        drum.beam(u,cell(0,-length*.11,-3),.41,Mat.Brass)
      }
    }
  }
  return drum.bake('The fractured collector')
}

export class Armillary {
  root=new T.Group()
  station
  belt
  archive
  debris
  diamonds
  constructor(ctx:FrameContext,public m:Vespers){
    this.station=catcher(ctx)
    this.belt=clock(ctx)
    this.archive=archive(ctx)
    this.debris=new Swarm('block',ctx.steel,842)
    this.diamonds=new Swarm('jewel',ctx.steel,1058)
    this.root.add(this.belt,this.station,this.archive,this.debris,this.diamonds)
  }
  update(g:Game,fx:Effects,mini:T.Vector3,coarse:boolean,camera:T.PerspectiveCamera){
    const m=this.m
    if(!(this.root.visible=m.domain===2))return
    const {station,belt,archive,debris,diamonds}=this,t=g.world
    const transfer=m.phase>=7,q=m.course
    const z=m.zoom
    belt.position.copy(m.sun)
    belt.scale.setScalar(z)
    station.position.copy(transfer?q.goal:m.lead)
    station.scale.setScalar(transfer?1.34:.87)
    axis.copy(transfer?q.minor:N)
    if(!transfer)axis.addScaledVector(m.orbit.tangent,.46).normalize()
    else axis.addScaledVector(N,.32).normalize()
    station.quaternion.copy(basis(axis,transfer?N:Y))
    station.quaternion.multiply(flip.setFromAxisAngle(Z,(transfer?.37:-.26)+.17*Math.cos(t*.4)))
    const d=station.position.distanceTo(g.pos)
    const ready=m.phase===5||m.phase===7
    const slide=1-smooth(39,127*station.scale.x,d)
    const open=m.phase>=8?Math.max(slide,smooth(0,.59,g.now-m.since)):slide
    for(let k=0;k<2;k++){
      const wing=station.children[k],side=k?1:-1
      wing.position.set(81*side*open,0,open*24)
      wing.rotation.y=side*.78*open
    }
    if(ready&&d>31){
      const signal=.84+.46*Math.cos(t*4.31)
      fx.point(station.position,SEA,54,.21*signal)
      fx.point(station.position,white,11,signal)
      for(let k=0;k<12;k++){
        const a=k*tau/12
        p.set(Math.cos(a),Math.sin(a),0).applyQuaternion(station.quaternion)
        p.multiplyScalar(32*station.scale.x).add(station.position)
        fx.point(p,SEA,5.7,.74*signal)
      }
    }
    debris.reset();diamonds.reset()
    archive.visible=transfer
    const random=rng(11981)
    if(transfer){
      const E=1.74
      q.route(E,archive.position)
      axis.copy(q.major).multiplyScalar(-q.a*Math.sin(E)).addScaledVector(q.minor,q.b*Math.cos(E)).normalize()
      archive.quaternion.copy(basis(axis,N)).multiply(flip.setFromAxisAngle(Z,.21+.031*t))
      archive.scale.setScalar(z/2.19)
      const limit=Math.PI-Math.asin(Math.min(1,STANDOFF/(q.b*z)))
      const count=coarse?586:1331
      for(let j=0;j<count;j++){
        const E=random(.83,2.74)
        const r=random(31,197),angle=random(0,tau)+.018*t
        q.route(E,p)
        axis.copy(q.major).multiplyScalar(Math.cos(E)-q.e).addScaledVector(q.minor,Math.sin(E)).normalize()
        p.addScaledVector(axis,r*Math.cos(angle)).addScaledVector(N,r*Math.sin(angle))
        const w=random(.14,1.48)*(j%12?1:3.92)
        left.copy(N).applyAxisAngle(axis,random(0,tau)+.14*t)
        orient.setFromUnitVectors(Y,left).multiply(flip.setFromAxisAngle(Y,angle+t*.047))
        if(j%3)diamonds.draw(j%7?Mat.Steel:Mat.Gold,p,size.set(w*.47,w*1.43,w*.33),orient,j*.003)
        else{
          debris.draw(j%7?Mat.Mirror:Mat.Brass,p,size.set(w,w*random(1.21,3.4),w*.13),orient,random())
          if(j%12===0){
            debris.draw(Mat.Gold,p,size.set(.23,w*3.87,.29),orient)
            tip.copy(p).addScaledVector(left,w*1.93)
            fx.point(tip,AMBER,w*.81,.53)
          }
        }
        if(E<limit&&j%4===2){
          fx.point(p,j%3?AMBER:SEA,w*3.1,.18+.14*Math.cos(t*2.4+17*j))
        }
      }
    }
    for(let j=0;j<(coarse?441:1181);j++){
      const angle=j*.0731+.013*t,r=j%2?HIGH:LOW
      a.copy(EX).multiplyScalar(Math.cos(angle)).addScaledVector(EY,Math.sin(angle))
      p.copy(m.sun).addScaledVector(a,(r+random(-2,2))*z).addScaledVector(N,random(-2,2)*z)
      fx.point(p,j%3?SEA:AMBER,z*3.74,.31+.21*Math.sin(t+j))
      if(j%5===0){
        const w=z*.53
        orient.setFromUnitVectors(Y,N).multiply(flip.setFromAxisAngle(Y,angle))
        debris.draw(j%3?Mat.City:Mat.Brass,p,size.set(w,w*12,w),orient)
        tip.copy(p).addScaledVector(N,w*6.7)
        fx.point(tip,white,z*3,.81)
      }
    }
    debris.push();diamonds.push()
    trajectory(g,fx,m,mini,coarse,camera)
  }
}
