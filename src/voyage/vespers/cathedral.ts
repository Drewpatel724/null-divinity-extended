import * as T from 'three'
import type {Game} from '../../game'
import type {Effects} from '../../fx'
import type {FrameContext} from '../types'
import type {Vespers} from './sim'
import {V,Y,Z,rng,tau} from '../../math'
import {Forge,Mat,Swarm,q,spin} from '../../forge'
import {AMBER,DROP,LENS,SEA,NORTH,ACROSS,ALONG} from './course'
import drop from './drop.frag'
import water from './planet.vert'

const A=V(),B=V(),end=V(),size=V(),tip=V()
const white=V(1.74,1.86,1.97)
const gold=Mat.Brass,light=Mat.Porcelain,pale=Mat.White,cold=Mat.Cyan
const radial=(r:number,a:number,y:number)=>V(r*Math.sin(a),y,r*Math.cos(a))
const rot=new T.Quaternion()

function crown(ctx:FrameContext){
  const {steel}=ctx
  const disc=new Forge(steel,326)
  const layer=new Forge(steel,713)
  const p=V(0,0,-9)
  disc.band(p,181,8.4,14,Mat.Dark,undefined,96)
  disc.band(V(),178,1.6,3.5,Mat.Gold,undefined,96)
  disc.band(V(),185,1.6,3.5,Mat.Gold,undefined,96)
  disc.band(V(),182,.67,1.07,Mat.Amber,undefined,144,.81)
  disc.band(V(),191,.73,.67,Mat.Brass,undefined,96)
  disc.band(V(),204,1.1,.83,Mat.Brass,undefined,96)
  disc.band(V(),217,3.6,4.6,Mat.Porcelain,undefined,96,.89)
  disc.band(V(0,0,-16),224,2.3,6.4,Mat.Gold,undefined,96)
  disc.band(V(0,0,-16),232,.83,1.1,Mat.White,undefined,96,.69)
  layer.box(Mat.City,V(0,181,-2),V(4.72,10.83,11.64))
  layer.box(gold,V(0,179,5),V(1.72,11.27,3.32))
  layer.box(pale,V(0,178,7),V(.63,3.87,.31))
  layer.put('flute',Mat.Gold,V(0,197,-3),V(3.16,29.31,2.17))
  layer.put('spire',light,V(0,207,-10),V(6.41,37.21,7.3))
  for(const s of [-1,1]){
    layer.beam(V(1.71*s,186,0),V(8.14*s,197,-5),.93,Mat.Gold)
    layer.beam(V(8.14*s,197,-5),V(3.17*s,217,-6),.78,Mat.Brass)
    layer.beam(V(3.17*s,217,-6),V(0,223,-16),.94,Mat.Gold)
    layer.box(Mat.Amber,V(4.41*s,181,2),V(.9,8.41,.51))
  }
  for(let k=0;k<48;k++)disc.stamp(layer,V(),spin(Z,tau*k/48))
  const halo=disc.bake('The diopter • Gallery of the Hours')
  halo.position.copy(DROP).z-=114
  return halo
}

function chamber(ctx:FrameContext){
  const {steel}=ctx
  const gallery=new Forge(steel,331)
  const column=new Forge(steel,121)
  const fluted=new Forge(steel,561)
  for(const sign of [-1,1]){
    column.put('flute',Mat.Basalt,V(0,sign*419),V(112,580,109),sign>0?q():q(0,0,Math.PI))
    column.put('flute',Mat.Rib,V(0,sign*119),V(74,272,71),sign<0?q():q(0,0,Math.PI))
    column.put('shaft',gold,V(0,sign*173),V(99,14,97))
    column.put('shaft',Mat.Black,V(0,sign*191),V(122,13,123))
    column.put('shaft',Mat.Gold,V(0,sign*201),V(124,2.8,124))
    column.put('shaft',light,V(0,sign*207),V(116,6.13,117))
    column.put('shaft',Mat.Gold,V(0,sign*227),V(121,3,121))
    column.put('shaft',Mat.Dark,V(0,sign*252),V(120,32,120))
    column.put('shaft',Mat.Window,V(0,sign*269),V(122,2,122))
  }
  for(let j=0;j<9;j++){
    const angle=tau*j/9
    const orient=spin(Y,angle)
    fluted.put('shaft',Mat.Rib,radial(44,angle,0),V(8.42,407,8.42),orient)
    fluted.put('shaft',Mat.Porcelain,radial(49,angle,0),V(5.84,368,5.84),orient)
    fluted.box(gold,radial(53,angle,0),V(1.41,361,2.17),orient)
    fluted.box(Mat.Window,radial(54.7,angle,21),V(.64,232,.74),orient)
    for(const sign of [-1,1]){
      fluted.put('spire',Mat.Gold,radial(59,angle,sign*121),V(11.8,129,11.8),sign>0?q(0,0,Math.PI):q())
      fluted.box(Mat.Brass,radial(54,angle,sign*303),V(6.73,128,4.79),orient)
      fluted.box(pale,radial(57,angle,sign*301),V(1.11,119,1.17),orient)
    }
  }
  column.stamp(fluted,V(),q())
  for(let k=0;k<12;k++){
    const theta=(k+.5)*tau/12
    const delta=tau/24
    const r=924
    const foot=radial(r,theta,0).add(DROP)
    gallery.stamp(column,foot,spin(Y,theta),1.39)
    for(const offset of [-1,1]){
      let previous=V()
      for(let j=0;j<=15;j++){
        const a=j/15*Math.PI*.5
        const point=radial(r,theta+delta*offset*(1-Math.cos(a)),143+294*Math.sin(a)).add(DROP)
        if(j){
          gallery.beam(previous,point,36,Mat.Basalt)
          gallery.beam(previous.clone().addScaledVector(Y,-22),point.clone().addScaledVector(Y,-22),4.7,gold)
          gallery.beam(previous.clone().addScaledVector(Y,-29),point.clone().addScaledVector(Y,-29),1.18,Mat.Window)
        }
        previous=point
      }
    }
    const top=V(0,861,0).add(DROP)
    const low=V(0,-628,0).add(DROP)
    gallery.beam(foot.clone().addScaledVector(Y,541),top,41,Mat.Dark)
    gallery.beam(foot.clone().addScaledVector(Y,496),top,8.61,Mat.Brass)
    gallery.beam(foot.clone().addScaledVector(Y,-331),low,41,Mat.Black)
    gallery.beam(foot.clone().addScaledVector(Y,-303),low,7.3,Mat.Gold)
    const shelf=radial(831,theta,-168).add(DROP)
    const from=radial(901,theta-delta,-578).add(DROP),to=radial(901,theta+delta,-578).add(DROP)
    gallery.beam(from,to,79,Mat.Dark,'block',121)
    gallery.beam(from.clone().addScaledVector(Y,57),to.clone().addScaledVector(Y,57),11,Mat.Gold)
    gallery.beam(from.clone().addScaledVector(Y,63),to.clone().addScaledVector(Y,63),2,Mat.Amber)
    gallery.put('spire',Mat.Brass,shelf,V(58,421,51))
    gallery.put('shaft',Mat.Window,radial(831,theta,-134).add(DROP),V(61,7,61))
    for(let side=-3;side<=3;side++){
      const a=theta+side*.052
      const base=radial(904,a,-410).add(DROP)
      const length=133+161*(1-Math.abs(side)/4)
      gallery.put('bar',gold,base,V(27,length,27))
      gallery.put('shaft',Mat.Rib,base.clone().addScaledVector(Y,-128),V(23,311,23))
      gallery.put('shaft',Mat.Gold,base.clone().addScaledVector(Y,-length*.47),V(31,9,31))
      gallery.put('spire',Mat.Steel,base.clone().addScaledVector(Y,length*.5+66),V(25,132,25))
    }
  }
  for(const s of [-1,1]){
    for(let i=0;i<3;i++){
      const p=V(s*(256+76*i),0,-266-204*i)
      gallery.stamp(column,p,q(0,.21*i),.71+.23*i)
      const f=V(0,315+134*i,-507-181*i)
      gallery.beam(V(s*(242+76*i),183+96*i,p.z),f,14+8*i,gold)
      gallery.beam(V(s*(229+76*i),179+96*i,p.z),f,2,Mat.White)
      gallery.beam(V(s*(244+76*i),-181-96*i,p.z),V(0,-346-117*i,f.z),16,Mat.Basalt)
    }
    const foot=V(0,s*336,0).add(DROP)
    gallery.put('dish',Mat.Basalt,foot,V(359,174,359),s>0?q(0,0,Math.PI):q())
    for(let k=0;k<4;k++){
      const ring=156-k*16
      gallery.put('drum',k%2?Mat.Dark:gold,V(0,s*(248-8*k),0).add(DROP),V(2*ring,7,2*ring))
    }
    gallery.put('dish',Mat.Brass,V(0,s*208,0).add(DROP),V(222,19,222),s>0?q(0,0,Math.PI):q())
    gallery.put('drum',cold,V(0,s*198,0).add(DROP),V(142,1.86,142))
    for(let k=0;k<12;k++){
      const a=tau*k/12
      const p=radial(91,a,s*241).add(DROP)
      const z=radial(47,a,s*157).add(DROP)
      gallery.beam(p,z,11,gold,'spire')
      gallery.beam(radial(104,a,s*239).add(DROP),radial(57,a,s*157).add(DROP),2.6,light)
      gallery.put('jewel',Mat.Amber,z,V(4,11,4))
    }
  }
  return gallery.bake('The cathedral • Hollow columns')
}

export class Cathedral {
  root=new T.Group()
  halo
  drop
  beads
  constructor(ctx:FrameContext,public m:Vespers,light:T.Vector3,map:T.DataTexture){
    this.halo=crown(ctx)
    const material=new T.ShaderMaterial({
      uniforms:{...ctx.u,vDrop:{value:DROP},vDirection:{value:light},vImmersed:{value:0},
        uEstuary:{value:map},vNorth:{value:NORTH},vAcross:{value:ACROSS},vAlong:{value:ALONG}},
      vertexShader:water,fragmentShader:drop,side:T.DoubleSide
    })
    this.drop=new T.Mesh(new T.SphereGeometry(LENS,112,72),material)
    this.drop.position.copy(DROP)
    this.drop.name='A sea held by its surface tension'
    this.beads=new Swarm('gem',ctx.steel,144)
    this.root.add(chamber(ctx),this.halo,this.drop,this.beads)
  }
  update(g:Game,fx:Effects,coarse:boolean){
    const m=this.m
    if(!(this.root.visible=m.domain===0))return
    const t=g.world
    const crossed=m.phase===1?g.now-m.since:0
    this.drop.material.uniforms.vImmersed.value=crossed
    this.halo.rotation.z=.041*t
    this.halo.rotation.x=.092
    this.halo.rotation.y=.047
    this.beads.reset()
    const random=rng(246)
    for(let j=0;j<2;j++){
      const sign=2*j-1
      end.copy(DROP).addScaledVector(Y,sign*196)
      fx.point(end,SEA,162,1.28)
      fx.point(end,white,81,.48)
      for(let i=0;i<167;i++){
        const angle=.123*t+tau*i/167
        const r=random(4,71)
        A.set(Math.cos(angle)*r,sign*201,Math.sin(angle)*r).add(DROP)
        B.set(Math.cos(angle+.26)*r*.59,sign*111,Math.sin(angle+.26)*r*.59).add(DROP)
        const amount=random(.031,.17)
        fx.line(A,B,i%7?SEA:white,amount,amount*.17)
        for(let k=0;k<3;k++){
          const f=(random()+.417*t)%1
          tip.lerpVectors(A,B,f)
          fx.point(tip,i%3?SEA:white,random(.41,1.73),amount*4.1)
        }
      }
    }
    for(let i=0;i<(coarse?83:144);i++){
      const phi=random(0,tau)+t*random(.031,.17)
      const theta=random(-1.47,1.47),r=random(126,221)
      A.set(Math.cos(phi)*Math.cos(theta),Math.sin(theta),Math.sin(phi)*Math.cos(theta))
      B.copy(DROP).addScaledVector(A,r)
      const w=random(.261,2.41)
      rot.setFromUnitVectors(Y,A)
      this.beads.draw(i%5?Mat.Glass:Mat.Mirror,B,size.set(w,w*random(1.13,2.24),w),rot)
      fx.point(B,i%4?SEA:white,w*1.88,.41+.28*Math.cos(t*2.1+i))
    }
    this.beads.push()
    for(let i=0;i<48;i++){
      const angle=tau*i/48
      A.set(-214*Math.sin(angle),214*Math.cos(angle),1)
      A.applyQuaternion(this.halo.quaternion).add(this.halo.position)
      fx.point(A,AMBER,14,.41+.28*Math.sin(t+5*i))
    }
    for(let i=0;i<(coarse?540:1300);i++){
      A.set(random(-513,513),random(-193,193)+Math.sin(.34*t+8*i)*24,random(-971,0))
      const k=.4+.39*Math.cos(t+i)
      fx.point(A,i%3?AMBER:white,random(.41,2.41),k*.81)
    }
  }
}
