import * as T from 'three'
import {q} from '../../forge'
import {Hand} from '../../hands'
import {V,Y,basis,smooth} from '../../math'
import type {Effects} from '../../fx'
import type {Game} from '../../game'
import {Light} from './light'
import {Carve,M} from './stonework'
import {INKS,IVORY,Palimpsest,erosion,mirrorAngle,mirrorReach,wrist} from './sim'
import {braid} from './weights'
import {torso} from './suit'
import {Emission} from './emission'
import {pose} from './track'

const turn=q(0,Math.PI,0),forehead=q(Math.PI/2)
const elbow=V(),normal=V(),s=V(),hand=V(),p=V(),head=V(),end=V(),axis=V()
const gripTarget=V(),inverse=q()
const sample=pose(),prev=[V(),V()]

// Sample the actual path traversed in the last fraction of a second.
// The two spars catch dust, which outlines a turn even during reversal.
function wake(fx:Effects,m:Palimpsest,k:number,power:number){
  if(power<=0||m.tracks[k].knot<0)return
  const color=INKS[k]
  for(let i=0;i<m.wake.length;i++){
    if(i&&Math.abs(m.wake[i]-m.wake[i-1])>.37)break
    const alpha=i/m.wake.length
    m.tracks[k].at(m.wake[i],sample)
    for(let j=0;j<2;j++){
      const side=j*2-1
      p.set(side*(5.18+1.13*alpha),-2.82-alpha*1.54,4.34+alpha*1.91)
        .applyQuaternion(sample.turn).add(sample.p)
      if(i){
        const strength=power*(1-alpha)*smooth(.21,1.94,p.distanceTo(prev[j]))
        if(strength>.007){
          fx.line(p,prev[j],color,strength*.21)
          fx.point(p,color,.57+.47*alpha,strength*.39)
        }
      }
      prev[j].copy(p)
    }
  }
}

function link(mat:T.ShaderMaterial,lower:boolean){
  const f=new Carve(532)
  const len=lower?4.27:3.68
  f.put('hex',M.Pitch,V(0,len*.5),V(1.55,len+.41,1.41))
  f.put('gem',M.Gold,V(),V(1.86,1.71,1.86))
  f.put('taper',M.Steel,V(0,len*.52),V(2.16,len,1.72),q(),1.68)
  f.put('scale',M.Slate,V(0,len*.5,.65),V(1.78,len*.86,.93),q(),1.86)
  f.put('prism',M.Live,V(0,len*.41,1.19),V(.21,len*.59,.14),q(),.88)
  for(let i=0;i<3;i++){
    f.put('hex',i===1?M.Gold:M.Pitch,V(0,len-.71+i*.25),V(1.69,.23,1.71))
  }
  return f.bake('Echo / armature',mat)
}

function palm(mat:T.ShaderMaterial,k:number){
  const f=new Carve()
  f.put('slab',M.Steel,V(0,.86),V(2.06,2.19,.94))
  f.put('drum',M.Gold,V(0,.93,.48),V(1.42,.31,1.42),forehead)
  f.put('drum',M.Live,V(0,.93,.66),V(1.16,.13,1.16),forehead)
  f.put('hex',M.Pitch,V(0,.93,.77),V(.86,.23,.86),forehead)
  f.put('gem',M.White,V(0,.93,.94),V(.39,.39,.12))
  for(let j=0;j<5;j++){
    const x=j===4?-1.01:(j-1.5)*.516
    const y=j===4?.63:1.73
    const turn=q(.19,0,-x*(j===4?1.09:.326))
    const pt=V(k*x,y,-.07)
    for(let i=0;i<3;i++){
      const l=(.926-i*.203)*(j===4?.79:j===3?.91:1)
      const r=turn.clone().multiply(q(i*.33))
      if(k<0){r.y*=-1;r.z*=-1}
      const delta=V(0,l*.5,0).applyQuaternion(r)
      f.put('hex',M.Gold,pt.clone(),V(.51,.26,.45),r)
      f.put('plate',i===1?M.Slate:M.Steel,pt.clone().add(delta),V(.436,l,.421),r,2.94)
      pt.addScaledVector(delta,2)
    }
  }
  return f.bake('Echo / hand',mat)
}
function fit(mesh:T.Mesh,from:T.Vector3,to:T.Vector3,len:number){
  mesh.position.copy(from)
  axis.subVectors(to,from)
  mesh.scale.y=axis.length()/len
  mesh.quaternion.setFromUnitVectors(Y,axis.normalize())
}

// All incarnations share one set of machined parts. Their joint poses
// and the light emitted from those parts are independent.
function castings(mat:T.ShaderMaterial){
  return {
    body:torso(mat),
    upper:link(mat,false),lower:link(mat,true),
    hands:[palm(mat,-1),palm(mat,1)]
  }
}
type Castings=ReturnType<typeof castings>
function copy(mesh:T.Mesh<T.BufferGeometry,T.ShaderMaterial>,mat:T.ShaderMaterial){
  const other=mesh.clone()
  other.material=mat
  return other
}
class Arm{
  upper;lower;wrist=new T.Group();fingers?:Hand
  constructor(parts:Castings,m:T.ShaderMaterial,steel:T.ShaderMaterial,k:number,body:T.Group,mirror:boolean){
    this.upper=copy(parts.upper,m)
    this.lower=copy(parts.lower,m)
    body.add(this.upper,this.lower,this.wrist)
    if(mirror){
      this.fingers=new Hand(k,steel,this.wrist)
      this.wrist.scale.setScalar(.142)
    }else this.wrist.add(copy(parts.hands[k<0?0:1],m))
  }
  // Analytic two-bone IK. The elbow keeps its own bend plane when the
  // recorded hand changes targets, without stretching across the torso.
  update(k:number,t:number,grip:number,fire:number,reach:number,coarse=false,fade=0){
    const mirror=!!this.fingers
    s.set(k*3.42,-3.64,.16)
    const lift=mirror?reach:grip
    wrist(hand,k,t,lift,fire)
    const r=axis.subVectors(hand,s).length()
    axis.normalize()
    const u=3.68,v=4.27
    const along=(u*u-v*v+r*r)/(2*r)
    normal.set(k*.51,-1,-.48)
    normal.addScaledVector(axis,-normal.dot(axis)).normalize()
    elbow.copy(s).addScaledVector(axis,along).addScaledVector(normal,Math.sqrt(Math.max(0,u*u-along*along)))
    fit(this.upper,s,elbow,u)
    fit(this.lower,elbow,hand,v)
    this.wrist.position.copy(hand)
    this.wrist.rotation.set(.34+(mirror?-.14:.21)*lift,-k*(.32+.13*lift),-k*(.75-.62*lift),'YXZ')
    if(this.fingers){
      this.wrist.visible=fade<1
      if(!this.wrist.visible)return
      this.wrist.scale.setScalar(.142*(1-fade))
      this.fingers.coarse=coarse
      this.fingers.echo(t+k*.41,reach)
    }else if(grip>.01){
      axis.subVectors(gripTarget,hand).normalize()
      this.wrist.quaternion.slerp(basis(axis),grip*.86)
    }
  }
}

class Incarnation{
  root=new T.Group()
  arms:Arm[]=[]
  constructor(parts:Castings,light:Light,steel:T.ShaderMaterial,k:number,mirror=false){
    const mat=light.body[k]
    this.root.add(copy(parts.body,mat))
    for(const sign of [-1,1])this.arms.push(new Arm(parts,mat,steel,sign,this.root,mirror))
  }
  update(g:Game,fx:Effects,m:Palimpsest,k:number){
    const e=m.echoes[k],color=INKS[k],root=this.root
    const distance=g.pos.distanceTo(e.p)
    const after=smooth(2.34,6.21,g.now-m.joined)
    root.visible=m.phase>=(k?6:3)&&distance>8&&after<1
    if(!root.visible)return
    root.position.copy(e.p)
    root.quaternion.copy(e.turn).multiply(turn)
    const scale=(1-after)*smooth(8,21,distance)
    root.scale.setScalar(scale)
    wake(fx,m,k,scale)
    gripTarget.subVectors(e.weight,e.p).applyQuaternion(inverse.copy(root.quaternion).invert())
    for(let i=0;i<2;i++)this.arms[i].update(i*2-1,e.time,i?e.grip:0,i?0:e.fire,0)
    head.set(0,0,2.18).multiplyScalar(scale).applyQuaternion(root.quaternion).add(e.p)
    fx.point(head,color,1.46,.23)
    p.set(0,-4.91,3.08).multiplyScalar(scale).applyQuaternion(root.quaternion).add(e.p)
    fx.point(p,color,6.2,.32)
    if(e.fire>.21){
      p.copy(this.arms[0].wrist.position).multiplyScalar(scale).applyQuaternion(root.quaternion).add(e.p)
      end.set(0,0,180).applyQuaternion(root.quaternion).add(p)
      fx.line(p,end,color,e.fire*1.71)
    }
    const fade=smooth(1.21,0,g.now-m.joined)
    if(fade>0){
      const palm=this.arms[1].wrist
      p.set(0,1,1).applyQuaternion(palm.quaternion).add(palm.position)
        .multiplyScalar(scale).applyQuaternion(root.quaternion).add(e.p)
      braid(fx,p,e.weight,e.time,.51,color,.73*fade)
    }
  }
  reflect(g:Game,fx:Effects,m:Palimpsest,coarse:boolean){
    const root=this.root,t=g.world,r=m.reflection
    const ash=erosion(g,m)
    root.visible=m.phase>=9&&ash<1
    if(m.phase<9)return
    const near=smooth(118,29,g.pos.distanceTo(r))
    const scale=1.27
    const arm=mirrorReach(g,m)
    root.scale.setScalar(scale)
    root.position.copy(r)
    root.position.y+=2.35*near
    root.quaternion.copy(mirrorAngle(g))
    if(!root.visible)return
    for(let i=0;i<2;i++){
      const fade=smooth(.36,.58,ash)
      this.arms[i].update(i*2-1,t,0,i?g.fire:0,i?.72*arm:arm,coarse||near<.05,fade)
      p.set(0,.21,.76).add(this.arms[i].wrist.position)
        .multiplyScalar(scale).applyQuaternion(root.quaternion).add(root.position)
      fx.point(p,INKS[1],3.91,.13*near*(1-fade))
    }
    head.set(0,0,2.18).multiplyScalar(scale).applyQuaternion(root.quaternion).add(root.position)
    fx.point(head,IVORY,1.61,.16*smooth(.79,.65,ash))
    p.set(0,-4.91,3.08).multiplyScalar(scale).applyQuaternion(root.quaternion).add(root.position)
    fx.point(p,INKS[1],5.69,.24*smooth(.63,.53,ash))
  }
}

export class Selves{
  root=new T.Group()
  echoes;mirror;emission
  constructor(light:Light,steel:T.ShaderMaterial){
    const parts=castings(light.body[0])
    this.echoes=[new Incarnation(parts,light,steel,0),new Incarnation(parts,light,steel,1)]
    this.mirror=new Incarnation(parts,light,steel,1,true)
    this.emission=new Emission(parts.body.geometry)
    this.root.add(this.mirror.root,...this.echoes.map(a=>a.root))
  }
  update(g:Game,fx:Effects,m:Palimpsest,coarse:boolean){
    this.echoes.forEach((item,i)=>item.update(g,fx,m,i))
    this.mirror.reflect(g,fx,m,coarse)
    this.emission.update(g,m,fx,this.mirror.root,coarse)
  }
}
