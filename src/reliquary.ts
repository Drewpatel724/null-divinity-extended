import * as T from 'three'
import { V, Y, Z, tau, clamp } from './math'
import { Pattern, Swarm, Mat as M, q, spin } from './forge'
import { ECHO_SCALE, echoWrist } from './trajectory'

const face=q(Math.PI/2)
const polar=(angle:number,r:number,z=0)=>V(-Math.sin(angle)*r,Math.cos(angle)*r,z)

// The little features on the porcelain death mask are actual recesses and
// fittings. The inner brass arch is the same design as the aviator's iris.
export function funeraryMask(f:Pattern){
  f.put('gem',M.Black,V(0,17,-.42),V(16.3,21.2,12.8))
  f.put('jewel',M.Dark,V(0,16.5,3),V(10.5,17.6,7.1))
  f.put('nail',M.Brass,V(0,18.4,6.53),V(2.71,15.94,1.71),q(.11))
  f.put('nail',M.Black,V(0,18.32,7.36),V(2.25,15.94,1.61),q(.11))
  f.put('jewel',M.Hostile,V(0,18.67,7.97),V(.46,11.57,.83),q(.11))
  f.put('nail',M.Brass,V(0,9.44,4.39),V(1.97,11.94,1.61),q(.19,0,Math.PI))
  const brow=V(0,21,8.67)
  const r=.86
  f.put('gem',M.Black,brow,V(2.94,2.97,1.05))
  f.band(brow.clone().add(V(0,0,.47)),r+.33,.17,.31,M.Gold,q(),20,.96)
  f.band(brow.clone().add(V(0,0,.52)),r,.093,.26,M.Hostile,q(),14,.6)
  f.put('gem',M.Hostile,brow.clone().add(V(0,0,.54)),V(.52,1.2,.5))
  for(let i=0;i<9;i++) {
    const y=11.16+i*.56
    for(const k of [-1,1])f.box(M.Gold,V(k*.51,y,7.7+i*.044),V(.68,.137,.39),q(.12,0,k*.27))
  }
  // A three-layered beak frames the undying witness. Fine ridges echo
  // the thousands of identical piers along the lip of the Dyson sphere.
  for(const k of [-1,1]){
    const center=V(3.81*k,18.72,5.67)
    f.put('jewel',M.Brass,V(k*4.12,19,4.41),V(8.43,24.6,5.5),q(.14,k*.37,-k*.16))
    f.put('jewel',M.Porcelain,V(k*4.14,18.2,4.83),V(7.31,22.8,5.73),q(.24,k*.33,-k*.23))
    f.put('nail',M.Dark,center,V(5.33,14.25,3.23),q(.12,k*.28,-k*.32))
    f.put('nail',M.Porcelain,V(k*3.33,18.87,6.12),V(4.81,15.42,2.73),q(.04,k*.36,-k*.32))
    for(let j=0;j<7;j++){
      const x=k*(2.04+j*.601)
      f.put('jewel',j===0?M.Gold:M.Steel,V(x,12.06+j*.61,7.18-j*.129),V(.86,7.97-j*.29,1.58),q(.14,k*.33,-k*.31))
      f.put('jewel',M.Black,V(x+k*.19,11.82+j*.61,7.67-j*.129),V(.26,4.34,.76),q(.2,k*.27,-k*.33))
      f.box(j<2?M.Amber:M.Gold,V(x+k*.16,12.16+j*.61,7.982-j*.129),V(.123,.92,.176),q(.14,k*.33,-k*.31),.56)
    }
    const tilt=q(.12,k*.36,-k*.67,'YXZ')
    const eye=V(k*3.6,17.41,8.09)
    const part=(x:number,y:number,z:number)=>V(k*x,y,z).applyQuaternion(tilt).add(eye)
    f.put('nail',M.Gold,part(.06,0,-.66),V(2.81,9.02,1.91),tilt)
    f.put('nail',M.Black,part(0,0,-.41),V(2.4,9.09,1.89),tilt)
    f.put('jewel',M.Hostile,part(0,.65,.39),V(.36,7.45,.84),tilt,1.3)
    f.put('jewel',M.Porcelain,part(-1.73,1.97,-.67),V(1.6,15.4,2.27),tilt)
    f.put('jewel',M.Gold,part(-1.25,2.3,.27),V(.27,10.96,.78),tilt)
    f.put('jewel',M.Steel,part(1.24,.97,-.47),V(1.1,8.47,1.89),tilt)
    for(let j=0;j<14;j++){
      const y=-3.25+j*.46
      const curve=.76-.14*Math.abs(y)
      f.box(j%3===1?M.Gold:M.Dark,part(.65,y,curve),V(.39,.241,.32),tilt)
      f.box(j%3===1?M.White:M.Hostile,part(-.45,y,curve),V(.162,.19,.19),tilt,.73)
    }
    f.put('gem',M.Black,part(0,-.33,.66),V(1.96,2.57,1.14),tilt)
    f.band(part(0,-.33,.95),.91,.161,.38,M.Gold,tilt,18,.86)
    f.band(part(0,-.33,1.13),.701,.117,.23,M.Hostile,tilt,16,.91)
    f.put('gem',M.Hostile,part(0,-.33,1.144),V(.72,1.03,.49),tilt,2)
    f.put('jewel',M.White,part(0,-.33,1.328),V(.19,.69,.39),tilt,1.8)
    for(let j=0;j<7;j++){
      const y=20.63+.72*j,x=k*(3.71+.44*j),z=7.48-j*.332
      f.put('jewel',j===6?M.Gold:M.Steel,V(x,y,z),V(1.46,7.11+.72*j,1.82),q(-.17,k*.23,-k*(.61-.066*j)))
      f.put('jewel',M.Gold,V(x,y+.45,z+.86),V(.219,4.67+.63*j,.47),q(-.17,k*.23,-k*(.61-.066*j)))
    }
    // Ridge and binding on each of the two long aerials.
    for(let j=0;j<6;j++){
      const x=k*(7.29+j*.171)
      f.box(M.Brass,V(x,23.8+j,2.28-j*.297),V(2.37-j*.194,.178,.209),q(-.19,.11,k*-.17))
    }
    const ear=V(k*7.43,17.11,.43)
    const side=q(0,Math.PI*.5*k,0)
    for(let j=0;j<4;j++){
      f.put('shaft',[M.Black,M.Gold,M.Dark,M.Black][j],ear.clone().add(V(k*.63*j)),V(8.24-j*1.41,.85,8.24-j*1.41),side.clone().multiply(face))
    }
    f.band(ear.clone().add(V(k*2.57)),1.34,.21,.49,M.Hostile,side,16,.79)
    f.put('gem',M.Gold,ear.clone().add(V(k*2.56)),V(1.17,1.36,1.36))
  }
  for(let j=0;j<13;j++){
    const a=(j/12-.5)*3.26
    const point=polar(a,8.2,-1.51).add(V(0,19.16,0))
    f.put('nail',M.Dark,point,V(2.24,6.64,4.24),spin(Z,a))
    f.put('jewel',M.Gold,point.clone().add(V(0,0,1.94)),V(.57,6.46,1.12),spin(Z,a))
    f.put('jewel',M.Fire,point.clone().add(V(0,0,2.18)),V(.16,4.66,.97),spin(Z,a),.61)
  }
}


// Pick a point inside the end ferrule of the animated arm, not a point on
// the static torso. This is also the fulcrum for the collision capsules.
const wristCenter=V(),wristRotation=q()
export function ulna(side:number,reach:number,position:T.Vector3,rotation:T.Quaternion,out:T.Vector3){
  echoWrist(reach,wristCenter,wristRotation)
  out.set(0,-156,-3).multiplyScalar(ECHO_SCALE).applyQuaternion(wristRotation).add(wristCenter)
  out.x*=side
  return out.applyQuaternion(rotation).add(position)
}

// The sliding sleeves use parallel frames at the shoulder and elbow. The
// rendered cross-pin and its contact surface share the same transverse axis.
export class ArmFrame{
  readonly start=V()
  readonly end=V()
  readonly axis=V()
  readonly across=V()
  readonly depth=V()
  update(k:number,reach:number,position:T.Vector3,rotation:T.Quaternion){
    const {start,end,axis,across,depth}=this
    start.set(k*15,4,-3)
    ulna(k,reach,position,rotation,end)
    axis.subVectors(end,start)
    const span=axis.length()
    axis.divideScalar(Math.max(1e-6,span))
    across.crossVectors(axis,Z).normalize()
    depth.crossVectors(across,axis)
    return span
  }
}
const arm=new ArmFrame(),{start,end,axis,across,depth}=arm
const mid=V(),point=V(),size=V(),orientation=q()
const turn=q(),joint=q(),r=V(),w=V()
const eyes=V(),tilt=q()

export function eyeFrame(k:number,origin:T.Vector3,rot:T.Quaternion){
  origin.set(k*3.6,17.41,8.09)
  rot.setFromEuler(angles.set(.12,k*.36,-k*.67,'YXZ'))
}
export function lidOpening(charge:number,hit:number,t:number){
  return .62+.32*charge-.26*hit+.039*Math.sin(t*2.76)
}
export function lidPoint(edge:number,i:number,opening:number,out:T.Vector3){
  const y=(i-7)*.43,arc=Math.max(0,1-y*y/12)
  return out.set(edge*(.37+opening*arc),y,.698+arc*.573)
}
export class Reliquary{
  pistons:Swarm
  lenses:Swarm
  constructor(m:T.ShaderMaterial){
    this.pistons=new Swarm('shaft',m,200)
    this.pistons.name='Custodian • telescoping humeri'
    this.lenses=new Swarm('block',m,96)
    this.lenses.name='Custodian • reading heads'
  }
  reset(){
    this.lenses.reset()
    this.pistons.reset()
  }
  focus(charge:number,hit:number,t:number){
    // Two sets of sliding eyelids pull apart as the shot aligns. A white
    // pinprick moves from the outside corner towards the stationary optic.
    const aperture=lidOpening(charge,hit,t)
    for(const k of [-1,1]){
      eyeFrame(k,eyes,tilt)
      for(const edge of [-1,1]){
        for(let i=0;i<14;i++){
          lidPoint(edge,i,aperture,point).applyQuaternion(tilt).add(eyes)
          this.lenses.draw(i===5||i===7?M.Gold:M.Dark,point,size.set(.286,.407,.3),tilt,i/14)
        }
        point.set(k*edge*.22,2.72-3.06*charge,.76+charge*.76).applyQuaternion(tilt).add(eyes)
        this.lenses.draw(M.White,point,size.set(.159,.32,.26),tilt,.82,.34+charge*1.19)
      }
    }
  }
  link(k:number,reach:number,jam:number,pivot:T.Group,coarse:boolean){
    const p=this.pistons
    const span=arm.update(k,reach,pivot.position,pivot.quaternion)
    orientation.setFromUnitVectors(Y,axis)
    mid.lerpVectors(start,end,.5)
    p.draw(M.Rib,mid,size.set(6.62,span,6.62),orientation)
    const segment=(location:number,width:number,length:number,mat:M,offset=0,z=0,energy=1)=>{
      point.copy(start).addScaledVector(axis,location).addScaledVector(across,offset).addScaledVector(depth,z)
      p.draw(mat,point,size.set(width,length,width),orientation,.69,energy)
    }
    // An outer fixed tube and a narrower sliding tube keep their actual
    // lengths through every hand animation, including a disabled hand.
    segment(11.32,9.9,22.64,M.Black)
    segment(span-10.1,7.79,20.2,M.Steel)
    segment(21.29,10.4,.93,M.Brass)
    for(let j=0;j<(coarse?6:13);j++){
      const x=5.629+j*1.129
      segment(x,10.06-.033*j,.585,j%3?M.Steel:M.Dark)
    }
    for(let j=0;j<6;j++){
      const beta=j*tau/6
      const x=4.81*Math.cos(beta),z=4.81*Math.sin(beta)
      segment(13,2.04,20.4,M.Dark,x,z)
      segment(span-8.86,1.24,17.72,M.Gold,x,z)
      segment(21.6,2.27,.7,M.Gold,x,z)
      segment(22.08,1.996,.27,jam>.54?M.Black:M.Fire,x,z,.46+reach*.76)
      if(!coarse){
        segment(12,.35,14.4,jam>.7?M.Black:M.Amber,x*1.2,z*1.2,.56+clamp(reach)*.52)
        segment(span-3.23,1.95,3.8,M.Black,x,z)
      }
    }
    // Elbow cross-pin and two caps are coaxial with the live link.
    joint.setFromUnitVectors(Y,across)
    for(let j=0;j<4;j++){
      r.copy(end).addScaledVector(across,-k*(4.44+1.03*j))
      p.draw([M.Black,M.Brass,M.Dark,jam>.61?M.Black:M.Neon][j],r,size.set(10.53-j*2.38,1.77,10.53-j*2.38),joint,.5,.74)
    }
    // Pearlescent oil return running to the spindle on each shoulder.
    joint.setFromUnitVectors(Y,depth)
    for(let j=0;j<5;j++){
      r.copy(start).addScaledVector(depth,5.94+.61*j)
      const d=12.22-j*2.02
      p.draw([M.Dark,M.Gold,M.Steel,M.Black,M.Brass][j],r,size.set(d,1.1,d),joint)
    }
    if(!coarse)for(let i=0;i<12;i++){
      const a=tau*i/12
      turn.setFromAxisAngle(depth,a)
      w.copy(across).applyQuaternion(turn)
      point.copy(start).addScaledVector(w,4.49).addScaledVector(depth,7.45)
      p.draw(i%3?M.Gold:M.White,point,size.set(.49,.78,.49),joint,.7,.76)
    }
  }
  push(){
    this.pistons.push()
    this.lenses.push()
  }
}
const angles=new T.Euler()


// A Warden is a battered survey instrument from the pocket observatory.
// Its array points across the axis it will close off with a second volley.
export function wardenOptic(f:Pattern,index:number){
  const p=V(0,0,3.36)
  f.band(p,2.01,.45,.71,M.Brass,q(),28,.992)
  f.band(V(0,0,3.72),1.86,.19,.42,M.Steel,q(),28,.94)
  f.band(V(0,0,3.87),2.12,.13,.23,M.White,q(),40,.38)
  for(let i=0;i<20;i++){
    const a=tau*i/20
    const turn=spin(Z,a)
    f.box(i%4===index?M.Gold:M.Black,polar(a,2.42,3.43),V(.64,.87,.58),turn)
    f.box(i%4===index?M.Hostile:M.Gold,polar(a,2.49,3.74),V(.128,.51,.16),turn)
    if(i%2===1)f.put('jewel',M.Porcelain,polar(a,2.78,3.21),V(.82,1.74,1.01),spin(Z,a+.039))
  }
  f.band(V(0,0,-1.64),3.52,.17,1.9,M.Gold,q(),32,.86)
  f.band(V(0,0,-2.51),3.38,.24,.24,M.Fire,q(),44,.72)
  for(const k of [-1,1]){
    const a=-k*(.59+index*.21)
    for(let i=0;i<3;i++){
      const h=a-k*.059*i,span=5.3-.51*i
      f.put('nail',M.Dark,polar(h,3.5+i*.26,1.42),V(.46,span,.75),spin(Z,h).multiply(q(-.49)))
      f.put('jewel',i===0?M.White:M.Gold,polar(h,3.34+i*.26,1.81),V(.19,span,.47),spin(Z,h).multiply(q(-.49)),.71)
    }
  }
}
export function wardenPod(f:Pattern){
  // The origin coincides with the bright bore, local +Y points outwards.
  f.put('nail',M.Brass,V(0,-1.38,-1.71),V(1.22,5.49,1.64),q(.78))
  f.put('nail',M.Black,V(0,-1.44,-1.43),V(.83,5.51,1.42),q(.78))
  f.put('gem',M.Dark,V(0,0,-.53),V(2.27,2.68,2.07))
  f.band(V(0,0,.075),.77,.27,1.12,M.Gold,q(),16,.94)
  f.band(V(0,0,.71),.76,.12,.17,M.Hostile,q(),16,.77)
  f.put('gem',M.Black,V(0,0,.21),V(1.61,1.68,1.04))
  f.put('jewel',M.White,V(0,0,.66),V(.8,.8,.33))
  f.put('jewel',M.Hostile,V(0,0,.74),V(.27,1.14,.35))
  for(const k of [-1,1]){
    f.put('nail',M.Steel,V(k*.985,.86,-.52),V(.86,3.78,1.22),q(.28,.27*k,.18*k))
    f.put('jewel',M.Gold,V(k*.985,1.34,.03),V(.38,4.16,.65),q(.22,0,.17*k))
    f.put('jewel',M.Hostile,V(k*.96,1.08,.31),V(.26,3.2,.54),q(.24,0,.16*k))
  }
  for(let i=0;i<3;i++){
    f.box(M.Gold,V(0,1.19+i*.35,-.24),V(1.73-i*.25,.12,.21))
    if(i===1)f.box(M.White,V(0,1.19+i*.35,.01),V(.56,.14,.19))
  }
}

