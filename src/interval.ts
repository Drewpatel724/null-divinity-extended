import * as T from 'three'
import { V,Z,tau,rng,clamp,smooth } from './math'
import { Shared } from './sky'
import { Forge,Mat as M,q,shapes,spin } from './forge'
import { Effects } from './fx'
import { Game,RELIC } from './game'
import { glow,motesAround,starCore } from './energy'
import { Sea } from './sea'
import { Witnesses } from './witnesses'
import { Procession } from './procession'
import { Harbour } from './harbour'
import { glassRadius,glassScale } from './harbour-contact'

const gold=V(1.47,.81,.17),blue=V(.12,1.11,1.87),white=V(1.8,1.73,1.6)
const point=V(),last=V(),v=V()
function sanctum(m:T.ShaderMaterial){
  const f=new Forge(m,7429),r=rng(637)
  // Two suspended arcades converge around a perfectly open disc. The
  // innermost line is broken into 60 pendulums, each frozen at mid-swing.
  for(let j=0;j<3;j++){
    const z=-173-j*146,h=79+j*27
    const o=V(0,15+j*31,z)
    f.band(o,h,h*.037,4+j,M.Brass,q(),100,.997)
    f.band(o.clone().add(Z),h*.96,.46,3.61,M.White,q(),96,.83)
    f.band(o,h*1.081,h*.012,5.12,M.Steel,q(),80)
    if(j===0){
      for(let i=0;i<60;i++){
        const a=tau*i/60
        const p=V(-h*Math.sin(a),h*Math.cos(a),0).add(o)
        const axis=spin(Z,a).multiply(q(0,.27*Math.sin(a*6),.26*Math.cos(a*5)))
        f.put('jewel',M.Gold,p,V(2.08,i%5===0?38:13,5.31),axis)
        f.put('jewel',M.Amber,p.clone().add(V(0,0,2.1)),V(.38,i%5===0?24:7,1.81),axis)
      }
    }
  }
  for(const side of [-1,1]){
    for(let i=0;i<14;i++){
      const x=side*(62+Math.pow(i*.56,2)+r(-9,9)),z=201-i*45
      const h=r(19,86)+(i>6?33:0)
      const w=r(6,13)
      f.put('jewel',M.Porcelain,V(x,h*.54,z),V(w,h*1.65,w))
      f.put('jewel',M.Brass,V(x-side*w*.23,h*.46,z+2),V(w*.54,h*1.18,w*.62))
      f.put('jewel',M.Amber,V(x-side*w*.46,h*.53,z+2),V(.51,h*.72,2))
      f.put('wire',M.Gold,V(x,h*1.3,z),V().setScalar(w*2.56),q(0,-side*.73))
      for(let j=0;j<6;j++){
        const p=V(x+side*r(8,41),-1,z+r(-26,26)),t=r(22,h*1.38)
        p.y=t*.41
        f.put('wedge',M.City,p,V(r(2,6),t,r(2,6)))
        f.put('spire',M.Gold,V(p.x,p.y+t*.55,p.z),V(1,t*.2,1))
      }
    }
  }
  // Distant, concentric rings of pearl spires break the horizon line.
  for(let j=0;j<2;j++){
    for(let i=0;i<282;i++){
      const a=tau*i/282
      const d=456+j*310+r(-60,60),h=29+r(0,72)*(1+Math.cos(a*23.))*r(.6,1.72)
      const p=V(d*Math.sin(a),h*.5-20,d*Math.cos(a)-81)
      const w=r(11,29)
      f.put('spire',M.Alloy,p,V(w,h,w),q(-.14,0,.062*Math.sin(i)))
      if(i%7===0)f.put('spire',M.Gold,V(p.x,h*.5,p.z),V(w*.24,h*1.17,w*.24))
    }
  }
  // The votive walkway has no floor. Its fragments cast into the water.
  for(const k of [-1,1])for(let i=0;i<39;i++){
    const z=134-i*7.32,x=k*(9.5+5*Math.sin(z*.024))
    const p=V(x,-14.7+Math.sin(i*.84)*.83,z)
    f.put('jewel',M.Brass,p,V(1.12,9.37,1.42))
    f.put('jewel',M.White,p.clone().add(V(0,4.37,0)),V(.32,2.5,.38))
  }
  return f.bake('Interval • harbor of the uncounted')
}

function clockwork(m:T.ShaderMaterial){
  const f=new Forge(m)
  for(let i=0;i<3;i++){
    const r=2.64+i*.4
    f.band(V(),r,i===1?.094:.038,.27,i===1?M.Gold:M.Amber,q(),72,i===2?.54:.981)
  }
  for(let i=0;i<12;i++){
    const a=tau*i/12
    f.put('jewel',M.Gold,V(-3.4*Math.sin(a),3.4*Math.cos(a),0),V(.21,i%3===0?1.38:.68,.42),spin(Z,a))
  }
  return f.bake('Interval • the last second')
}

export class Interval{
  root=new T.Group()
  polis;witnesses;procession;harbour;sea;glass;clock;flare;universe;swarm
  private readonly halos:T.InstancedMesh[]=[]
  private compactHalo?:T.TorusGeometry
  constructor(m:T.ShaderMaterial,public u:Shared,renderer:T.WebGLRenderer){
    this.sea=new Sea(u,renderer)
    this.polis=sanctum(m)
    this.witnesses=new Witnesses(m,u)
    // Keep the central keeper's full silhouette. Only the peripheral
    // council and the skyline share lighter rings in both scene passes.
    for(const group of [this.polis,this.witnesses.guests])for(const part of group.children){
      if(part instanceof T.InstancedMesh&&part.geometry===shapes.wire)this.halos.push(part)
    }
    this.procession=new Procession(m,u)
    this.harbour=new Harbour(u)
    this.glass=starCore(u,V(.67,.34,.05),glassRadius,true)
    this.clock=clockwork(m)
    this.flare=glow(gold,23,.16)
    this.universe=new T.Group()
    this.swarm=motesAround(V(1.96,.87,.15),541)
    this.swarm.scale.setScalar(2.14)
    this.universe.position.copy(RELIC)
    this.universe.add(this.glass,this.clock,this.flare,this.swarm)
    this.root.add(this.sea.surface,this.polis,this.witnesses.root,this.procession.root,this.harbour.root,this.universe)
    this.root.visible=false
  }
  update(g:Game,fx:Effects){
    this.root.visible=g.beyond
    const dawn=g.stage===9?g.harbourTime:0
    this.u.uDawn.value=smooth(0,7,dawn)
    const residue=this.harbour.update(g,fx)
    if(!g.beyond)return
    const halo=this.u.uCoarse.value>.5?(this.compactHalo??=new T.TorusGeometry(.5,.005,4,36)):shapes.wire
    for(const part of this.halos)part.geometry=halo
    this.witnesses.update(g,fx)
    this.procession.update(g,fx)
    const t=g.world,progress=clamp(g.patience/6.6),expands=smooth(0,4.21,dawn)
    this.clock.scale.setScalar(1+expands*4.1)
    this.clock.rotation.z=progress*tau/12+expands*tau*.4+Math.sin(t*.516)*.062
    this.glass.material.uniforms.uStrength.value=.39+.39*progress+.45*expands
    this.glass.rotation.y=Math.sin(t*.25)*.19
    this.glass.scale.setScalar(glassScale(progress,expands))
    this.flare.material.uniforms.uIntensity.value=.083+progress*.045+Math.sin(expands*Math.PI)*.55
    this.swarm.rotation.z=t*.061+expands*3.79
    this.swarm.scale.setScalar(2.14+expands*7.12)
    for(let i=0;i<210;i++){
      const x=Math.sin(i*7.83)*14,z=102-i*.81
      const s=.9*Math.cos(z*.14+t*1.37)
      point.set(x,-6+s,z)
      fx.point(point,i%4?gold:blue,.46,.67)
    }
    // The universe's light passes from one keeper to the next.
    for(let i=0;i<2;i++){
      const k=i*2-1
      const wave=progress*2.1+t*.41
      for(let j=0;j<=139;j++){
        const f=j/139
        const x=k*(8.64*f+3.27*Math.sin(f*Math.PI))
        const y=4-f*2.1-.84*Math.sin(f*Math.PI)
        point.set(x,y+.12*Math.sin(f*31+wave),-66-6.2*f)
        if(j)fx.line(last,point,gold,.43*(1-expands))
        if((f+wave)%1<.13)fx.point(point,white,.29,.7*(1-expands))
        last.copy(point)
      }
    }
    if(dawn>0){
      const spread=1-Math.exp(-.57*dawn)
      // As time resumes, spray falls back to the mirrored sea. Only
      // the suspended fifth of the lights survives the last landings.
      const fall=residue<1?dawn-4.54:0
      for(let j=0;j<1450;j+=fall>20?5:1){
        const angle=j*2.39996
        const phi=Math.acos(1-2*j/1450)
        const r=3.4+(8+Math.pow(j*.24123%1,2)*145)*spread
        point.set(Math.cos(angle)*Math.sin(phi),Math.cos(phi),Math.sin(angle)*Math.sin(phi))
        v.copy(point).multiplyScalar(r*(1-.19*(1-spread))).add(RELIC)
        point.multiplyScalar(r).add(RELIC)
        let strength=residue
        if(fall>0&&j%5){
          const h=Math.max(0,point.y+19.53),drop=(.537+.681*(j*.8311%1))*fall*fall
          if(drop>h+8)continue
          const shift=Math.min(drop,h)
          point.y-=shift
          v.y-=shift
          strength*=1-smooth(h,h+8,drop)
        }
        const tint=j%3===0?gold:j%3===1?blue:white
        fx.point(point,tint,.55+spread,.88*strength)
        if(spread<.998)fx.line(point,v,tint,1.35*(1-spread)*strength,0)
      }
    }
  }
}
