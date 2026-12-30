import * as T from 'three'
import {V,tau} from '../../math'
import {Bench,Finish as F,q,radial,turn} from './bench'
import {reflector,vane} from './structure'

type Shader=T.ShaderMaterial
export function relay(material:Shader){
  const b=new Bench()
  // A reference observatory at the edge of the disk. One reflector is
  // folded for transit, the other stretches into a long, ribbed fan.
  b.ring(17.87,3.9,-6.4,7.62,F.Iron,52,.91)
  b.ring(18.06,1.42,-2.67,1.38,F.Brass,60,.19)
  b.ring(16.44,.58,-2.48,.7,F.Signal,64)
  for(let i=0;i<16;i++){
    const a=tau*(i+.5)/16
    b.box(radial(18.43,a,-5.22),V(3.8,1.39,8.3),F.Steel,turn(a))
    b.box(radial(18.43,a,-.91),V(3.72,.42,.61),F.Gold,turn(a))
  }
  for(const k of [-1,1]){
    b.beam(V(k*11,11,-7),V(k*6,44,-11),4.25,F.Iron)
    b.beam(V(k*11,-11,-7),V(k*3,-44,-10),5.4,F.Ivory,3.1)
    b.beam(V(k*7,41,-11),V(k*1.41,78,-9),1.06,F.Brass)
    b.beam(V(k*3,-42,-9),V(0,-72,-14),1.18,F.Gold)
    const {hub:m,tip,panels}=reflector(k)
    b.beam(m,tip,3.3,F.Iron,3.86)
    b.beam(m.clone().add(V(0,1.96,1.9)),tip.clone().add(V(0,1.96,1.9)),.62,F.Gold)
    for(const side of [-1,1]){
      const brace=V(k*5,side*40,-11)
      b.beam(brace,tip,.42,F.Gold)
      b.beam(brace,V().lerpVectors(m,tip,.34),.83,F.Steel)
      b.beam(V(0,side*71,-11),V().lerpVectors(m,tip,.53),.13,F.Brass)
    }
    for(const {base,p,j} of panels){
      b.beam(base,p,k===1?2.79:5.14,F.Ink,.65)
      b.beam(base.clone().add(V(.82*k,0,.54)),p.clone().add(V(.82*k,0,.54)),.23,F.Brass)
      b.box(p,V(.93,.67,1.73),j%3===0?F.Signal:F.Steel)
    }
    for(let i=0;i<9;i++){
      const size=2+2.5*Math.sin(i*.52)
      const y=18.7+2.75*i
      b.box(V(k*8.74,y,-8.67),V(size,1.83,3.23),F.Ivory)
      b.box(V(k*8.74,y,-6.98),V(size*.62,.23,.33),F.Window)
    }
  }
  b.box(V(0,59,-11),V(1.6,79,1.83),F.Ink)
  b.box(V(0,87,-11),V(.54,39,.72),F.Gold)
  b.box(V(0,106.87,-11),V(.97,1.81,1.11),F.Signal)
  b.box(V(0,-47,-11),V(2.1,58,2.51),F.Ink)
  b.box(V(0,-76,-11),V(1.61,3.77,1.82),F.Signal)
  return b.build('Tide gauge • time standard',material)
}

export function launch(material:Shader){
  const b=new Bench()
  // Teardrop pressure hull, divided into compartments with their own
  // insulating blankets, service ladders and opposing vernier thrust pods.
  b.lathe(V(),[[0,-87],[1.3,-87],[5.67,-74],[11.45,-47],[15.37,-24],[16.4,-7],
    [16.25,-4],[15.4,-2.7],[14.3,-2.7],[13.9,-7],[0,-7]],F.Steel,48)
  for(const [r,z,w] of [[14.8,-26,1.36],[16.3,-6,1.14],[11.5,-45,1.61],[5.6,-73,.86]]){
    b.ring(r,.91,z,w,F.Brass,52,.11)
  }
  for(let i=0;i<16;i++){
    const a=tau*i/16
    b.beam(radial(5.8,a,-73),radial(15.2,a,-25),.69,F.Gold)
    b.beam(radial(15.3,a,-27),radial(16.6,a,-5),.73,F.Iron)
    b.box(radial(16.35,a,-6),V(2.04,1.13,7.61),F.Iron,turn(a))
    b.box(radial(16.34,a,-2.13),V(1.93,.39,.47),i%2?F.Signal:F.Amber,turn(a))
    if(i%4===0){
      b.box(radial(16.24,a,-20),V(3.65,5.97,14.7),F.Ivory,turn(a))
      b.box(radial(18.11,a,-20),V(.71,.78,13.6),F.Gold,turn(a))
    }
  }
  for(const k of [-1,1]){
    const at=V(k*20.4,-6.7,-7.2)
    b.lathe(at,[[.01,-48],[2,-45],[3.26,-36],[3.91,-4],[4.11,-1],[3.56,1.47],[2.87,1.48],[1.98,-1.42],[.01,-2.3]],F.Ivory,26)
    b.lathe(at,[[4.13,-2],[4.21,.12],[4.,.62],[3.87,.62]],F.Brass,26)
    b.lathe(at,[[.17,-.98],[2.82,-.65],[2.81,.51],[.16,.52]],F.Signal,26)
    b.beam(V(k*12,-5,-31),V(k*21,-6,-24),3.4,F.Iron)
    b.beam(V(k*12,-4,-8),V(k*20,-6,-14),1.7,F.Gold)
    for(let j=0;j<8;j++){
      const a=j*tau/8
      b.cable(radial(3.64,a,-5).add(at),radial(2.97,a,-31).add(at),.33,F.Brass,5)
    }
    b.beam(V(0,14,-11),V(0,42,-24),2.7,F.Iron)
    b.beam(V(k*12,8,-6),V(0,39,-24),.91,F.Brass)
    b.beam(V(0,39,-24),V(k*20,-6,-17),.29,F.Brass)
    b.box(V(k*1.37,33,-19),V(1.22,6.6,1.61),F.Ivory,q(-.47))
    b.box(V(k*1.37,33,-17.74),V(.46,5.66,.84),F.Window,q(-.47))
    for(let j=0;j<9;j++){
      b.box(V(k*14.6,4,-9.7-j*1.45),V(2.4,1.37,.95),j%2?F.Ivory:F.Window,q(.01,-.07*k,.38*k))
    }
    b.beam(V(k*4,-14,-7),V(k*11,-28,-30),1.23,F.Ivory)
    b.beam(V(0,-16,-41),V(k*11,-28,-30),.63,F.Brass)
    b.box(V(k*10.93,-28,-30),V(.77,1.42,2.59),F.Signal)
  }
  b.beam(V(0,39,-24),V(0,58,-29),.67,F.Gold)
  b.box(V(0,58,-29),V(.88,2.44,.92),F.Signal)
  return b.build('Plunge probe • pressure spine',material)
}

export function feather(material:Shader,side:number){
  const b=new Bench(side<0?831:13),k=side
  // Heat rejection leaves hinge progressively from the gold leading spar.
  const base=V(k*14,2.7,-15)
  for(let j=0;j<10;j++){
    const {foot,elbow,tip,width,root}=vane(k,j)
    const r1=foot.clone().add(root),r2=elbow.clone().add(width),r3=tip.clone().add(width)
    b.face(foot,r1,r2,elbow,j%2?F.Ink:F.Carbon)
    b.face(elbow,r2,r3,tip,j%3?F.Ink:F.Ivory)
    b.beam(foot,elbow,.41,F.Brass)
    b.beam(elbow,tip,.43,F.Gold)
    b.beam(r3,tip,.39,j%2?F.Signal:F.Brass)
    b.beam(r1,r2,.16,F.Steel);b.beam(r2,r3,.13,F.Steel)
    for(let y=1;y<5;y++){
      const a=y*.2
      b.beam(V().lerpVectors(foot,elbow,a),V().lerpVectors(r1,r2,a),.11,F.Copper)
      b.beam(V().lerpVectors(elbow,tip,a),V().lerpVectors(r2,r3,a),.11,F.Copper)
    }
  }
  b.beam(base,V(k*48,11,-13),1.27,F.Steel)
  b.beam(V(0,39,-24),V(k*48,11,-13),.27,F.Brass)
  return b.build('Plunge probe • cooling foil',material)
}
