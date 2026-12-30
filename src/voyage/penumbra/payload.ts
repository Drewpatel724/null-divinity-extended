import * as T from 'three'
import {Form,detail} from '../../harbour-form'
import {V,Z,rng,smooth,clamp,tau,basis} from '../../math'
import {spin} from '../../forge'
import {sharedAlloy} from '../../metal'
import type {Effects} from '../../fx'
import type {Game} from '../../game'
import type {FrameContext} from '../types'
import {barrel,type Penumbra} from './sim'
import surfaceShader from './pearl.frag'
import orbitalLight from '../../shaders/orbital-light.glsl'
const fragmentShader=orbitalLight+'\n'+surfaceShader
import vertexShader from './pearl.vert'
import {Filaments} from './filaments'

const enum Finish {Obsidian,Gold,Silver,Glaze,Tape,White,Blue,Inner,Vein,Bank,Crystal,Corona}
const {sin,cos}=Math
const rad=(a:number,r:number,z=0)=>V(r*cos(a),r*sin(a),z)
type Pt=T.Vector3

// Twelve matched pairs of ceramic petals, each with a double-walled
// rolling lip and a piston that reveals the yellow seam when armed.
// Axial Z is the tangent to the orbit; the back cap always faces the suit.
function shell(lobe:1|-1){
  const f=new Form(),random=rng(3506)
  const tag=lobe
  const A=.5*Math.PI
  const ell=(alpha:number,beta:number,r:number)=>rad(alpha,r*sin(beta),
    lobe*(.68+cos(beta)*r*.899))
  const inner=(a:number,p:number,d:number)=>ell(a,p,11.24+d)
  // Fluted bell. Front and back share a coarse cap, with no hole through
  // the length of the object even when the viewer clips the inner ring.
  const cup=(S:number,H:number)=>{
    const n=V()
    for(let j=0;j<=H;j++){
      const v=j/H,p=A*v
      for(let i=0;i<=S;i++){
        const u=i/S,a=u*tau
        n.set(cos(a)*sin(p),sin(a)*sin(p),lobe*cos(p)/.899).normalize()
        const k=f.point(inner(a,p,-.25),n,u,v,Finish.Inner,tag)
        if(i&&j)f.face(k-S-2,k-S-1,k,k-1)
      }
    }
    for(let i=0;i<S;i++){
      const a=i/S*tau,b=(i+1)/S*tau
      f.quad(Finish.Bank,rad(b,10.99,lobe*.68),rad(a,10.99,lobe*.68),
        rad(a,.01,lobe*.68),rad(b,.01,lobe*.68),tag)
    }
  }
  f.level('far');cup(24,8)
  f.level('near');cup(86,20)
  for(const close of [false,true]){
    f.level(close?'near':'far')
    const N=12,P=close?12:6,H=close?14:6
    for(let i=0;i<N;i++){
      const a=tau*i/N+.13*lobe,step=tau/N
      const base=(u:number,v:number,d:number)=>{
        const p=.391+1.14*v-.062*(u-.5)**2
        const ang=a+step*(u-.5)*(.955-.22*(1-v)**4-.27*v**11)+.363*v*v*lobe
        const edge=Math.min(u,1-u,v*.97,(1-v)*.9)
        const radius=12.9+.19*cos(v*6.2)+.57*sin(u*Math.PI)+Math.min(0,edge-.085)*8.5
        return ell(ang,p,radius+d)
      }
      const panel=(kind:number,d:number,tag:number)=>{
        const n=V()
        for(let j=0;j<=H;j++)for(let k=0;k<=P;k++){
          const u=k/P,v=j/H
          const p=base(u,v,d)
          const du=base(u+.001,v,d).sub(p),dv=base(u,v+.001,d).sub(p)
          n.crossVectors(dv,du).multiplyScalar(lobe).normalize()
          const index=f.point(p,n,u,v,kind,tag)
          if(j&&k)f.face(index-P-2,index-P-1,index,index-1)
        }
      }
      panel(i%3?Finish.Obsidian:Finish.Glaze,0,tag)
      for(let j=0;j<H;j++){
        const v=j/H,w=(j+1)/H
        for(const u of [0,1]){
          f.quad(Finish.Silver,base(u,v,0),base(u,w,0),base(u,w,-1.91),base(u,v,-1.91),tag)
          if(close)f.pipe(u?Finish.Gold:Finish.Silver,base(u,v,.075),base(u,w,.075),.078,.078,4,tag)
        }
        f.pipe(Finish.Vein,base(.15,v,.058),base(.15,w,.058),.078,.078,4,tag)
        if(close&&j%3===1)f.pipe(Finish.Gold,base(.64,v,.122),base(.84,v,.122),.104,.09,4,tag)
        if(close&&j>=3&&j<=9)f.pipe(Finish.Silver,base(.67,v,.04),base(.67,v+.023,.04),.14,.14,5,tag)
      }
      for(const v of [0,1]){
        for(let j=0;j<P;j++){
          const u=j/P,w=(j+1)/P
          f.quad(v?Finish.Gold:Finish.Silver,base(u,v,0),base(u,v,-2.2),base(w,v,-2.2),base(w,v,0),tag)
        }
      }
      f.pipe(Finish.Silver,rad(a+.34*lobe,10.5,lobe*1.2),rad(a+.34*lobe,14.3,lobe*.68),.55,.38,8,tag)
      if(close)for(let k=0;k<6;k++){
        const u=random(.23,.48)
        const v=random(.27,.83)
        f.beam(Finish.Gold,base(u,v,.04),base(u+.04,v,.09),.078,.055,tag)
      }
    }
    const n=close?110:34
    for(const [r,z,s,kind] of [[4.62,11.48,.43,Finish.Gold],[3.98,11.37,.23,Finish.Silver],
        [3.57,11.41,.166,Finish.Vein],[13.77,1.29,.201,Finish.Silver],[14.2,.61,.23,Finish.Gold]]){
      for(let i=0;i<n;i++){
        const t=i*tau/n,h=(i+1)*tau/n
        f.pipe(kind,rad(t,r,z*lobe),rad(h,r,z*lobe),s,s,close?8:4,tag)
      }
    }
    // A double convex window, mercury-filled, instrument gaskets at the rim.
    const lens=new T.SphereGeometry(1,close?48:16,close?24:8)
    f.part(Finish.Crystal,lens,V(0,0,lobe*10.54),V(3.59,3.59,2.61),undefined,tag)
    lens.dispose()
    if(close)for(let i=0;i<60;i++){
      const a=i*tau/60
      const k=i%5===0
      f.box(k?Finish.White:Finish.Silver,rad(a,5.5,lobe*11.44),V(k?1.05:.48,.147,.16),spin(Z,a),tag)
      f.box(k?Finish.Gold:Finish.Tape,rad(a,13.84,lobe*1.26),V(.41,.247,.7),spin(Z,a),tag)
    }
  }
  return f.geometry()
}

function baffle(){
  const f=new Form()
  for(const close of [true,false]){
    f.level(close?'near':'far')
    for(let i=0;i<9;i++){
      const a=tau*i/9
      const steps=close?16:5
      for(let j=0;j<steps;j++){
        const p=a+(j/steps-.5)*.59,b=a+((j+1)/steps-.5)*.59
        const v=(theta:number,z:number,r=16.44)=>rad(theta,r,z+Math.sin(3*theta)*1.12)
        f.quad(Finish.Obsidian,v(p,-.56),v(b,-.56),v(b,.56),v(p,.56),2)
        f.quad(Finish.Gold,v(p,.56),v(p,.56,15.32),v(b,.56,15.32),v(b,.56),2)
        f.quad(Finish.Silver,v(p,-.56),v(b,-.56),v(b,-.56,15.32),v(p,-.56,15.32),2)
        f.quad(Finish.Tape,v(p,-.56,15.32),v(p,.56,15.32),v(b,.56,15.32),v(b,-.56,15.32),2)
        f.pipe(Finish.Vein,v(p,0,16.5),v(b,0,16.5),.13,.13,close?5:3,2)
        if(close&&j%3===1)f.pipe(Finish.Gold,v(p,-.64),v(p,.64),.124,.14,5,2)
      }
      const tail=rad(a,16.28,sin(3*a)*1.12)
      f.pipe(Finish.Silver,tail,rad(a+.083,14,.62),.35,.52,7,2)
      f.pipe(Finish.Gold,tail,rad(a-.083,14,-.62),.35,.52,7,2)
    }
  }
  return f.geometry()
}

const velocity=V(),tmp=V(),p=V(),q=V(),slide=V()
const gold=V(2.94,1.37,.29),cold=V(.18,1.02,2.68),red=V(3.42,.127,.04)
export class Payload {
  readonly root=new T.Group()
  private readonly light
  private readonly dark
  private readonly halo
  private readonly core
  private readonly echoes
  private readonly material
  private readonly uniforms
  private readonly tracks=new Filaments()
  constructor(ctx:FrameContext){
    this.uniforms={...ctx.u,uAlloy:{value:sharedAlloy()},uArmed:{value:0},
       uBurst:{value:0},uDivide:{value:0},uPair:{value:0},uStop:{value:0}}
    const mat=this.material=new T.ShaderMaterial({uniforms:this.uniforms,
      vertexShader,fragmentShader,side:T.DoubleSide})
    this.light=new T.Mesh(shell(-1),mat)
    this.dark=new T.Mesh(shell(1),mat)
    this.halo=new T.Mesh(baffle(),mat)
    this.light.name='The Penrose carrier';this.dark.name='Negative energy jacket';this.halo.name='Flux gate'
    const f=new Form(),geometry=new T.SphereGeometry(1,32,18)
    f.part(Finish.Corona,geometry,V(),V(5,5,5))
    this.core=new T.Mesh(f.geometry(),mat)
    const lens=new Form()
    lens.part(Finish.White,geometry,V(),V(2.83,2.83,2.83))
    const g=lens.geometry()
    this.echoes=[new T.Mesh(g,mat),new T.Mesh(g,mat)]
    geometry.dispose()
    this.root.add(this.light,this.dark,this.halo,this.core,...this.echoes,this.tracks.root)
  }
  update(g:Game,m:Penumbra,fx:Effects,coarse:boolean){
    const {light,dark,core,halo,uniforms:u}=this
    const out=m.divided
    const t=out?m.after:0,dt=smooth(0,.3,t)
    const ready=m.ready?1-smooth(.01,.2,t):0
    const success=!m.fault&&out
    const armed=m.phase===2?Math.max(ready,smooth(2.96,.06,m.flight.closest-m.plunge)*.72):success?1:0
    const w=g.world
    const burst=out?smooth(.97,0,t)*smooth(0,.08,t):0
    const pair=Number(m.paired||m.ready&&m.gain>=.06)
    u.uArmed.value=armed;u.uBurst.value=burst
    u.uPair.value=pair;u.uDivide.value=dt;u.uStop.value=Number(g.mode===1)
    const angle=.281*w+.253*m.plunge
    const fill=1-smooth(0,.82,success?t-m.escape.duration:0)
    if(out)m.escape.velocity(t,velocity)
    else if(m.phase>=2)m.approach.velocity(m.plunge,velocity)
    else velocity.copy(barrel)
    if(velocity.lengthSq()<.001)velocity.copy(barrel)
    const axis=velocity.normalize()
    light.visible=halo.visible=fill>0
    light.position.copy(m.seed)
    light.scale.setScalar(Math.max(.001,fill))
    light.quaternion.copy(basis(axis)).multiply(spin(Z,angle))
    halo.quaternion.copy(light.quaternion).multiply(spin(Z,-1.78*angle))
    halo.position.copy(light.position)
    halo.scale.setScalar(Math.max(.001,(1+dt*.144)*fill))
    dark.visible=!out||t<8.5
    dark.position.copy(out?m.dark:m.seed)
    dark.quaternion.copy(light.quaternion)
    if(out){
      m.capture.velocity(t,tmp)
      if(tmp.lengthSq()>.001)dark.quaternion.slerp(basis(tmp.normalize()).multiply(spin(Z,-angle)),dt)
    }
    dark.scale.setScalar(1-.24*dt-.74*smooth(1.5,8.5,t))
    const close=!coarse&&g.pos.distanceToSquared(m.seed)<770**2
    detail(light.geometry,close);detail(dark.geometry,close||!coarse&&g.pos.distanceToSquared(m.dark)<610**2)
    detail(halo.geometry,close)
    core.visible=out&&fill>0
    core.position.copy(light.position);core.scale.setScalar(Math.max(.001,fill*(.62+.38*dt)))
    if(light.visible){
      fx.point(m.seed,success||m.ready?gold:cold,78,.142+burst*.82+armed*.12)
      tmp.copy(m.seed).addScaledVector(axis,-13.57)
      fx.point(tmp,success||m.ready?gold:cold,17,.49+.59*burst)
      if(g.pos.distanceToSquared(m.seed)>380**2)fx.point(tmp,cold,45,.58)
    }
    if(out&&dark.visible){
      tmp.copy(m.dark).addScaledVector(slide.copy(m.seed).sub(m.dark).normalize(),4.14)
      fx.point(tmp,red,35,1.09*dt*dark.scale.x)
    }
    if(m.phase===2||m.phase===3){
      const stop=copyToWire(g,m.seed,p,q)*.93
      const c=success||m.ready?gold:cold
      for(let k=0;k<2;k++){
        p.copy(g.pos).addScaledVector(g.forward,1.05).addScaledVector(g.right,k?.52:-.57).addScaledVector(g.up,-.36)
        q.copy(m.seed).addScaledVector(axis,-3).addScaledVector(g.right,k?14:-14)
        fx.line(p,q,c,.036*stop,.42*stop)
      }
    }
    for(let i=0;i<2;i++){
      const mesh=this.echoes[i],path=i?m.replyRay:m.signal
      const s=i?t-m.beat:t
      mesh.visible=out&&success&&s>=0&&s<path.duration&&i<=pair
      if(mesh.visible){
        mesh.position.copy(i?m.secondEcho:m.echo)
        const h=clamp(g.pos.distanceTo(mesh.position)/466,.8,4.3)
        mesh.scale.setScalar(h)
        fx.point(mesh.position,i?gold:cold,46*h,1.46)
        fx.point(mesh.position,cold,108*h,.233)
      }
    }
    this.tracks.update(g,m,coarse,fx)
  }
  dispose(){
    for(const obj of [this.dark,this.light,this.core,this.halo,this.echoes[0]])obj.geometry.dispose()
    this.material.dispose()
    this.tracks.dispose()
    this.root.clear()
  }
}
function copyToWire(g:Game,at:Pt,a:Pt,b:Pt){
  a.subVectors(at,g.pos);b.copy(a).normalize()
  return smooth(.34,.7,b.dot(g.forward))*smooth(15,43,a.length())
}
