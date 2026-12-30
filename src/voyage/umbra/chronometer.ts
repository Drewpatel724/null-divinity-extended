import * as T from 'three'
import {tau,V} from '../../math'
import {Bench,Finish as F,radial,turn} from './bench'

type Shader=T.ShaderMaterial
const pi=Math.PI

function casework(material:Shader){
  const b=new Bench()
  b.lathe(V(),[[0,-5],[11.6,-5],[13.72,-4.14],[15.1,-2.57],[15.11,-.6,.61],[14.35,.08],[9.7,.09,.36],
    [9.13,-.8,.48],[9.12,-2.41,.24],[0,-2.41,.57]],F.Iron,112)
  b.ring(14.76,.99,-1.36,1.47,F.Steel,96,.16)
  b.ring(14.57,1.07,-.27,.68,F.Brass,96,.089)
  b.ring(13.98,.53,.34,1.28,F.Ink,112,.076)
  b.ring(13.53,.41,.73,.68,F.Gold,112,.094)
  b.ring(11.65,3.16,.41,.81,F.Ivory,128,.071)
  b.ring(10.06,.21,.71,.51,F.Gold,120,.058)
  b.ring(9.8,.34,-.21,2.15,F.Carbon,96,.09)
  b.ring(9.5,.19,-.6,.35,F.Signal,96,.04)
  b.ring(10.84,.056,.823,.024,F.Brass,112)
  b.ring(12.88,.082,.823,.024,F.Gold,112)
  b.ring(9.24,.11,-.94,1.55,F.Brass,96)
  for(const r of [10.57,10.69,12.71,13.08])b.ring(r,.036,.82,.024,F.Tick,96)
  for(let i=0;i<120;i++){
    const a=tau*i/120,major=i%10===0,mid=i%2===0
    const width=major?.365:mid?.13:.058
    const length=major?1.84:mid?1.19:.48
    const r=12.66-length*.5
    b.box(radial(r,a,.858),V(length,width,.084),F.Tick,turn(a))
    if(major){
      b.box(radial(r,a,.928),V(length*.78,width*.54,.064),F.Gold,turn(a))
      const at=radial(13.99,a)
      b.boss(at.x,at.y,.94,.285,.171,F.Brass,10)
      b.box(at.setZ(1.12),V(.057,.39,.035),F.Tick,turn(a+.31))
      b.ring(14.56,.195,-.13,.74,F.Signal,8,.051,a+.073,a+.45)
    }
    if(i%5===0){
      const at=radial(10.37,a)
      b.boss(at.x,at.y,.814,major?.17:.09,.061,F.Tick,8)
    }
    if(i%2===0){
      b.box(radial(8.4,a,-2.21),V(1.33,.073,.27),F.Brass,turn(a),.7)
      b.box(radial(15.19,a,-1.46),V(.27,.27,1.14),F.Iron,turn(a))
    }
    if(i%10===5){
      const at=radial(14.85,a)
      b.box(at.clone().setZ(-.19),V(2.43,1.52,1.01),F.Ink,turn(a))
      b.box(at.clone().setZ(.34),V(1.92,1.33,.84),F.Iron,turn(a))
      b.box(at.clone().setZ(.81),V(1.61,1.16,.21),F.Steel,turn(a))
      b.boss(at.x,at.y,.89,.42,.23,F.Carbon,8)
      b.boss(at.x,at.y,1.06,.25,.11,F.Brass,8)
      b.box(at.setZ(1.178),V(.31,.067,.044),F.Iron,turn(a))
      for(const k of [-1,1])b.box(radial(14.72,a+k*.044,.49),V(1.68,.065,.37),F.Gold,turn(a))
    }
  }
  // Arched escapement bridges and eccentric bearing seats cast into the
  // plate. The open space between them exposes the moving train.
  for(const k of [-1,1]){
    for(let i=0;i<3;i++){
      const r=6.84+i*.24
      b.ring(r,.114,-1.91,.38,F.Brass,52,0,k===1?.18:pi+.18,k===1?pi-.2:tau-.2)
    }
    b.beam(V(k*1.43,-7.92,-1.68),V(k*8.54,-1.2,-1.68),1.09,F.Brass,.84)
    b.beam(V(k*6.14,2.17,-1.75),V(k*3.58,8.13,-1.75),.77,F.Steel,.85)
    b.boss(k*3.91,-.86,-2.24,3.96,.26,F.Ink,52)
    b.boss(k*3.91,-.86,-.06,.88,.37,F.Brass,28)
    b.boss(k*3.91,-.86,.22,.47,.26,F.Carbon,22)
    b.boss(k*3.91,-.86,.43,.23,.21,F.Signal,22)
  }
  b.boss(0,4.86,-2.18,3.26,.63,F.Iron,38)
  for(const k of [-1,1]){
    b.beam(V(0,-7.36,-1.89),V(k*6.84,-4.44,-1.89),.9,F.Iron,.35)
    b.beam(V(k*1.89,-7.32,-1.79),V(k*5.4,-4.36,-1.79),.32,F.Gold,.18)
    const base=V(k*8.42,2.29,.47),bearing=V(k*3.91,-.86,.21)
    b.beam(base,bearing,.48,F.Iron,.49)
    b.beam(base.clone().add(V(0,.28,.14)),bearing.clone().add(V(0,.28,.14)),.128,F.Steel)
    b.boss(base.x,base.y,.02,.73,.83,F.Brass,16)
    b.boss(base.x,base.y,.84,.39,.17,F.Iron,10)
    b.box(base.setZ(1.02),V(.43,.071,.043),F.Gold,turn(.56*k))
    b.boss(k*3.91,-.86,.51,.35,.19,F.Gold,18)
  }
  b.boss(0,4.86,-.42,.59,.79,F.Gold,16)
  b.boss(0,4.86,.37,.24,.14,F.Tick,16)
  b.boss(0,0,-.72,1.76,1.28,F.Ink,56)
  b.boss(0,0,.46,1.38,2.18,F.Steel,48)
  b.boss(0,0,2.61,.87,.41,F.Gold,32)
  b.boss(0,0,3,.45,.19,F.Signal,24)
  return b.build('Chronometer • pressure case',material)
}

function gear(material:Shader,small:boolean){
  const b=new Bench(small?18:16)
  const r=small?2.59:3.84,n=small?20:30
  b.ring(r-.52,.62,0,.48,F.Brass,64,.04)
  b.ring(r-.6,.16,.258,.068,F.Gold,64)
  b.ring(.87,.64,.1,.84,F.Gold,24)
  for(let i=0;i<n;i++){
    const a=i*tau/n
    b.box(radial(r-.055,a),V(.51,.39,.438),F.Brass,turn(a))
    if(i%5)continue
    b.box(radial(r*.5,a),V(r-1,.42,.44),F.Brass,turn(a))
    b.box(radial(r*.5,a,.24),V(r-2.1,.12,.05),F.Ink,turn(a))
    const p=radial(r-.96,a)
    b.boss(p.x,p.y,.21,.13,.18,F.Steel,8)
  }
  return b.build('Chronometer • meshed escape wheel',material)
}

function needle(material:Shader,slow:boolean){
  const b=new Bench(),z=slow?1.47:2.22
  const paint=slow?F.Amber:F.Signal
  b.box(V(0,3.68,z),V(slow?.77:.66,14.89,.27),slow?F.Brass:F.Carbon)
  b.box(V(0,4.31,z+.16),V(slow?.45:.32,14.6,.098),paint)
  for(const k of [-1,1]){
    b.beam(V(0,12,z),V(k*.89,8.7,z),.25,paint)
    b.beam(V(0,5.92,z),V(k*.89,8.7,z),.25,paint)
  }
  b.lathe(V(0,-3.88,z),[[.52,-.19],[1.,-.19],[1.,.2],[.52,.2],[.52,-.19]],paint,24)
  return b.build('Chronometer • sweep hand',material)
}

export class Clock{
  root=new T.Group()
  wheels:T.Mesh[]=[]
  face;near;far
  constructor(material:Shader){
    const left=gear(material,false),right=left.clone(),balance=gear(material,true)
    left.position.set(-3.91,-.86,-.63)
    right.position.set(3.91,-.86,-.63)
    balance.position.set(0,4.86,-.67)
    this.face=casework(material)
    this.near=needle(material,false)
    this.far=needle(material,true)
    this.wheels.push(left,right,balance)
    this.root.add(this.face,...this.wheels,this.near,this.far)
  }
  update(local:number,reference:number,showReference:boolean){
    // Both hands make one sweep per twelve seconds of their own clock.
    // Smooth the tooth engagement except on the final part of a beat.
    const step=local*3
    const t=Math.floor(step)+Math.min(1,(step-Math.floor(step))*1.36)
    const phase=t*tau/30
    this.wheels[0].rotation.z=-phase
    this.wheels[1].rotation.z=phase+pi/30
    this.wheels[2].rotation.z=Math.sin(local*tau*1.47)*.83
    this.near.rotation.z=-local*tau/12
    this.far.rotation.z=-reference*tau/12
    this.far.visible=showReference
  }
}
