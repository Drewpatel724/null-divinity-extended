import * as T from 'three'
import { Game } from './game'
import { Sentinel } from './combat'
import { Mat as M,Forge,q,Swarm } from './forge'
import { Shared } from './sky'
import { Effects } from './fx'
import { shield } from './landmarks'
import { glow,starCore } from './energy'
import { V,tau,smooth,clamp } from './math'
import { Hand } from './hands'
import { Reliquary,wardenPod } from './reliquary'
import * as armor from './armor'
import { Rounds } from './rounds'
import {emitterPivot,frontage,palmPoint,wardenNozzle,reachAfterFire} from './trajectory'

const scarlet=V(2.9,.043,.083),white=V(3.14,2.05,1.7)
const colors=[V(2.62,1.32,.12),V(.017,1.32,2.3),V(1.55,.23,2.49)]
const podStart=V(),podAim=V()
const pos=V(),p1=V(),p2=V(),size=V(),rotation=q()
class Warden {
  root=new T.Group()
  body;eye;vane;flare
  wings:T.Group[]=[]
  optics:T.Group[]=[]
  constructor(m:T.ShaderMaterial,u:Shared,index:number){
    const f=new Forge(m,814),s=new Forge(m,444)
    armor.optic(f,s,index)
    for(const sign of [-1,1]){
      const w=new Forge(m)
      if(index){
        const mount=new Forge(m)
        wardenPod(mount)
        const pod=mount.bake('Warden • secondary lens')
        pod.rotation.z=armor.podRoll(sign,index)
        this.optics.push(pod)
        this.root.add(pod)
      }
      armor.vanes(w,index,sign)
      const feathers=w.bake('Warden • vanes')
      this.root.add(feathers)
      this.wings.push(feathers)
    }
    this.eye=starCore(u,V(1.83,.029,.036),1.41)
    this.eye.position.z=2.87
    this.body=f.bake('Warden • optic')
    this.vane=s.bake('Warden • gyroscope')
    this.flare=glow(scarlet,24,1)
    this.flare.position.z=4.41
    this.root.add(this.eye,this.body,this.vane,this.flare)
  }
  update(a:Sentinel,g:Game,fx:Effects){
    const root=this.root,t=g.world
    root.visible=g.stage===4&&a.hp>0
    if(!root.visible)return
    root.position.copy(a.p)
    frontage(a.facing,t,false,a.id,root.quaternion)
    armor.gyroPose(this.vane.quaternion,t,a.id)
    this.flare.material.uniforms.uIntensity.value=.131+a.charge*.38+a.hit*.92
    this.eye.material.uniforms.uStrength.value=.49+a.charge*.37
    this.eye.scale.setScalar(.81+a.charge*.32)
    this.wings.forEach((f,i)=>{
      const k=i*2-1
      armor.vanePose(f.quaternion,k,t,a.id,a.charge)
    })
    const extension=reachAfterFire(a.clock,a.charge)
    for(let i=0;i<this.optics.length;i++){
      const pod=this.optics[i],k=i*2-1
      pod.visible=g.learned
      if(!pod.visible)continue
      wardenNozzle(a.id,k,extension,pod.position)
      podStart.copy(pod.position).applyQuaternion(root.quaternion).add(a.p)
      pod.position.z-=.87
      podAim.set(a.id===1?k*8:0,a.id===2?k*8:0,0).applyQuaternion(root.quaternion).add(a.lock)
      bearing(podStart,podAim,a.charge*.77,scarlet,fx)
      fx.point(podStart,scarlet,2.39,.34+1.63*a.charge)
    }
    const front=wardenNozzle(a.id,0,a.charge,pos).applyQuaternion(root.quaternion).add(a.p)
    emitCharge(front,a.charge,3.8,scarlet,t,root.quaternion,fx)
    if(g.learned)bearing(front,a.lock,a.charge,scarlet,fx)
    for(let i=0;i<9;i++){
      const f=i/9
      p1.copy(a.p).addScaledVector(a.v,-.47*f)
      fx.point(p1,scarlet,3*(1-f),.74*(1-f))
    }
  }
}

// Narrow rangefinding streaks stop short of the eye plane. The endpoint
// stays fixed after acquisition, so lateral motion clears the red line.
function bearing(origin:T.Vector3,lock:T.Vector3,charge:number,c:T.Vector3,fx:Effects){
  if(charge<.17)return
  const cut=smooth(.17,.91,charge)
  const n=13
  for(let i=0;i<n;i++){
    const f=(i+.5)/n*.917
    const amount=cut*(1.19-f)*.66
    p1.lerpVectors(origin,lock,f-.027)
    p2.lerpVectors(origin,lock,f+.016*cut)
    fx.line(p1,p2,c,amount*.22,amount)
    if(i%2===0)fx.point(p2,c,.31,amount)
  }
}

function emitCharge(origin:T.Vector3,c:number,r:number,col:T.Vector3,t:number,orientation:T.Quaternion,fx:Effects){
  if(c<=.02)return
  for(let i=0;i<=54;i++){
    const a=i*tau/54
    const v=r*(1.43-.97*c)
    p1.set(Math.cos(a)*v,Math.sin(a)*v,0).applyQuaternion(orientation).add(origin)
    if(i)fx.line(p1,p2,col,c*1.9)
    p2.copy(p1)
    if(i%3===0)fx.point(p1,white,.26*r,c)
  }
  for(let i=0;i<36;i++){
    const a=i*1.89+t*2.,h=(i*.435+t*1.4)%1,v=r*1.3*(1-h)
    p1.set(Math.cos(a)*v,Math.sin(a)*v,Math.sin(i*7)*h).applyQuaternion(orientation).add(origin)
    fx.point(p1,col,.22*r,c)
  }
}

function torso(m:T.ShaderMaterial){
  const f=new Forge(m,726)
  armor.cuirass(f)
  return f.bake('Custodian • the last avatar')
}
function apotheosis(m:T.ShaderMaterial){
  const halo=new Forge(m)
  armor.sunburst(halo)
  return halo.bake('Custodian • solar crown')
}
function pinion(m:T.ShaderMaterial,k:number,n:number){
  const f=new Forge(m)
  armor.collector(f,k,n)
  const group=f.bake('Custodian • collector wing')
  armor.collectorBase(group.position,k)
  return group
}

class Custodian {
  root=new T.Group()
  halo;heart;mask;field;flare;mirror;rig
  marks:T.Group[]=[]
  pinions:T.Group[]=[]
  hands:{hand:Hand,pivot:T.Group}[]=[]
  constructor(m:T.ShaderMaterial,private u:Shared){
    this.rig=new Reliquary(m)
    this.root.add(this.rig.pistons,this.rig.lenses)
    this.halo=apotheosis(m)
    this.halo.position.copy(armor.crownBase)
    this.mask=torso(m)
    this.heart=starCore(u,colors[0],3.99)
    this.heart.position.z=10.72
    this.field=shield(u,colors[0].clone(),armor.shieldRadius)
    this.field.position.copy(armor.shieldCenter)
    this.flare=glow(colors[0],32,.27)
    this.flare.position.z=15.4
    this.mirror=new Swarm('nail',m,60)
    this.mirror.name='Custodian • silvered vanes'
    this.root.add(this.halo,this.mask,this.heart,this.field,this.flare,this.mirror)
    for(let j=0;j<3;j++){
      const ring=new Forge(m)
      armor.collar(ring,j)
      const mark=ring.bake('Custodian • defense')
      this.marks.push(mark);this.root.add(mark)
      armor.collarBase(mark.position,j)
    }
    for(const k of [-1,1]){
      for(let n=0;n<3;n++){
        const wing=pinion(m,k,n)
        this.root.add(wing)
        this.pinions.push(wing)
      }
      const pivot=new T.Group()
      this.root.add(pivot)
      const hand=new Hand(k,m,pivot)
      hand.coarse=true
      this.hands.push({hand,pivot})
    }
  }
  update(a:Sentinel,g:Game,fx:Effects){
    const root=this.root,t=g.world
    const dead=g.stage===7
    const post=dead?Math.max((g.now-g.collapse)*.23,g.world-g.collapseWorld):0
    const gone=smooth(.04,1.33,post)
    root.visible=g.stage===6||dead&&gone<1
    if(!root.visible)return
    root.position.copy(a.p)
    frontage(a.facing,t,true,a.id,root.quaternion)
    const charge=a.charge,c=colors[g.bossAge]
    root.scale.setScalar(g.bodyScale*(1-gone))
    if(dead){
      root.rotateZ(gone*1.47)
      root.position.y+=gone*16
      root.position.z-=gone*55
    }
    this.updateMirror(g)
    this.field.visible=!dead&&(g.wrong||g.now<g.shieldUntil||g.reflecting)
    const blocked=clamp(1-(g.now-g.lastBlocked)*2.4)
    this.field.material.uniforms.uColor.value.copy(c).multiplyScalar(.35+blocked*.47)
    this.halo.rotation.z=armor.crownRoll(t)+gone*2.87
    this.halo.scale.setScalar(1+gone*3.2)
    this.flare.material.uniforms.uColor.value=c
    this.flare.material.uniforms.uIntensity.value=.141+charge*.2+a.hit*.46
    this.heart.material.uniforms.uColor.value=c
    this.heart.material.uniforms.uStrength.value=.35+charge*.17+a.hit*.37
    this.heart.scale.setScalar(.95+charge*.12+a.hit*.11)
    for(let i=0;i<3;i++){
      const r=this.marks[i]
      r.visible=i>=g.armor
      armor.collarPose(r.quaternion,t,i)
    }
    for(let i=0;i<this.pinions.length;i++){
      const wing=this.pinions[i],k=i<3?-1:1,n=i%3
      wing.visible=n>=g.armor
      armor.collectorPose(wing.quaternion,k,n,t,charge)
    }
    const coarse=this.u.uCoarse.value>.5||g.pos.distanceToSquared(a.p)>139*139
    this.rig.reset()
    this.rig.focus(charge,a.hit,t)
    for(const {hand,pivot} of this.hands){
      const k=hand.side,shift=t+k,reach=g.palmReach(k),jam=g.interrupt(k)
      emitterPivot(k,t,reach,pivot.position,pivot.quaternion)
      hand.coarse=coarse
      this.rig.link(k,reach,jam,pivot,coarse)
      hand.echo(shift,reach,jam)
      const front=palmPoint(k,reach,pos).applyQuaternion(pivot.quaternion).add(pivot.position)
        .multiplyScalar(root.scale.x).applyQuaternion(root.quaternion).add(a.p)
      if(jam>.012){
        const interrupted=g.palms[k<0?0:1]
        const age=Math.max(0,g.now-interrupted.down)
        if(age<.89)for(let j=0;j<36;j++){
          const angle=j*2.39996+age*1.46
          const r=1.4+age*(4+1.56*Math.sin(j*4.1))
          p1.set(r*Math.cos(angle),r*Math.sin(angle),age*5).applyQuaternion(pivot.quaternion).applyQuaternion(root.quaternion).add(front)
          const f=(1-age/.89)*(1-age/.89)
          fx.point(p1,j%4?colors[0]:white,.82,f)
          fx.line(p1,p2.copy(p1).lerp(front,.27),colors[1],f,0)
        }
        continue
      }
      fx.point(front,scarlet,9,charge*2.41)
      emitCharge(front,charge,6.96,g.copying?colors[2]:scarlet,t,root.quaternion,fx)
      if(g.learned&&charge>.22&&!dead){
        if(g.copying){
          const mem=g.paths.recent(k<0?0:1)
          if(g.now-mem.time<4.3&&mem.age===g.age)bearing(front,mem.where,charge,colors[2],fx)
        }else if(!g.armor)bearing(front,a.lock,charge,scarlet,fx)
      }
    }
    this.rig.push()
    if(charge>.08){
      const front=pos.set(0,0,16*root.scale.x).applyQuaternion(root.quaternion).add(a.p)
      emitCharge(front,charge,8.7,c,t,root.quaternion,fx)
      if(g.learned&&!dead)bearing(front,a.lock,charge,g.reflecting?colors[0]:scarlet,fx)
    }
  }
  private updateMirror(g:Game){
    const rounds=this.mirror
    const after=g.now-g.breach
    rounds.visible=g.reflecting||after<1.22
    if(!rounds.visible)return
    const open=armor.mirrorOpening(g.reflecting,g.now,g.shieldUntil,g.breach)
    const t=g.world
    rounds.reset()
    for(let i=0;i<15;i++){
      armor.mirrorPose(i,t,open,pos,rotation)
      const scale=1-smooth(.58,1,open)
      rounds.draw(M.Mirror,pos,size.set(3.6,13.2,.9).multiplyScalar(scale),rotation,.78)
      pos.z+=.22
      rounds.draw(M.Brass,pos,size.set(3.78,13.51,.43).multiplyScalar(scale),rotation,.67)
      pos.z+=.46
      rounds.draw(M.Violet,pos,size.set(.26,12.25,.23).multiplyScalar(scale),rotation,.55,.87)
      pos.z+=.18
      rounds.draw(M.White,pos,size.set(.12,5.65,.18).multiplyScalar(scale),rotation,.61,.83)
    }
    rounds.push()
  }
}

export class Opponents{
  root=new T.Group()
  wing:Warden[]=[]
  custodian
  bolts:Rounds
  constructor(m:T.ShaderMaterial,u:Shared){
    for(let i=0;i<3;i++){
      const w=new Warden(m,u,i)
      this.root.add(w.root)
      this.wing.push(w)
    }
    this.custodian=new Custodian(m,u)
    this.bolts=new Rounds(u)
    this.root.add(this.custodian.root,this.bolts)
  }
  update(g:Game,fx:Effects){
    this.root.visible=g.inBattle||g.stage===7&&g.now-g.collapse<5.9
    if(!this.root.visible)return
    for(let i=0;i<3;i++)this.wing[i].update(g.actors[i],g,fx)
    this.custodian.update(g.boss,g,fx)
    this.bolts.update(g,fx)
  }
}
