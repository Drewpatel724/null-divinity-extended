import * as T from 'three'
import {V,Y,Z,basis,clamp,mix,smooth,tau} from '../../math'
import {spin,q} from '../../forge'
import type {Game} from '../../game'
import type {Effects} from '../../fx'
import {Light} from './light'
import {GOLD,ICE,INKS,IVORY,LENS,Palimpsest,handPoint,latchPose,lensPose,REST,SEAT} from './sim'
import {Carve,M,polar} from './stonework'
import fragmentShader from './birefringence.frag'

const vertexShader=`
varying vec3 vN,vLocal,vEye;
void main(){
  vec3 p=cameraPosition-modelMatrix[3].xyz;
  mat3 frame=mat3(modelMatrix);
  vEye=(p*frame)/vec3(dot(frame[0],frame[0]),dot(frame[1],frame[1]),dot(frame[2],frame[2]));
  vLocal=position;vN=normal;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`
const p=V(),b=V(),a=V(),axis=V(),from=V()
const stoneTurn=q(Math.PI/2)
function gem(light:Light,color:T.Vector3){
  const geometry=new T.IcosahedronGeometry(1,1)
  geometry.computeVertexNormals()
  const material=new T.ShaderMaterial({
    vertexShader,fragmentShader,uniforms:{...light.uniforms,
      uAccent:{value:color},uRadiance:{value:1},uStrike:{value:0}}
  })
  light.materials.push(material)
  return new T.Mesh(geometry,material)
}
function spindle(mat:T.ShaderMaterial){
  const f=new Carve(451)
  for(const k of [-1,1]){
    const rot=q(k===1?0:Math.PI)
    f.put('hex',M.Pitch,V(0,k*2.64),V(2.96,.67,2.96),rot)
    f.put('hex',M.Gold,V(0,k*2.32),V(2.76,.12,2.76),rot)
    f.put('hex',M.Live,V(0,k*2.48),V(3.05,.051,3.05),rot,.95)
    f.put('hex',M.Steel,V(0,k*2.91),V(3.37,.21,3.37),rot)
    f.put('claw',M.Brass,V(0,k*3.71),V(2.61,1.42,2.61),rot)
    f.put('prism',M.Live,V(0,k*4.26),V(.52,1.69,.52),rot,.97)
    f.fine=true
    f.put('drum',M.Quartz,V(0,k*2.66),V(3.14,.19,3.14),rot)
    for(let i=0;i<6;i++){
      const v=spin(Y,tau*i/6)
      f.put('scale',M.Steel,V(0,k*3.48,.74).applyQuaternion(v),
        V(.64,1.3,.35),v.multiply(q(k*.62)),1.73)
    }
    f.fine=false
  }
  for(let i=0;i<4;i++){
    const theta=tau*(i+.5)/4
    const rot=spin(Y,theta)
    const pt=(x:number,y:number,z:number)=>V(x,y,z).applyQuaternion(rot)
    f.put('scale',M.Brass,pt(0,0,2.46),V(.53,5.71,.41),rot,2.14)
    f.put('scale',M.Glass,pt(0,0,2.59),V(.35,5.47,.27),rot,2.14)
    f.put('prism',M.Live,pt(0,0,2.74),V(.126,5.16,.076),rot,.93)
    for(const s of [-1,1]){
      f.rail(pt(0,s*1.14,2.57),pt(0,s*2.61,1.12),.28,M.Gold,.34)
      f.fine=true
      f.rail(pt(.04,s*1.25,2.71),pt(.04,s*2.83,1.21),.081,M.Steel)
      for(let j=0;j<4;j++){
        f.box(M.Gold,pt(.01,s*(.14+j*.23),2.7),V(.47,.062,.085),rot)
      }
      f.fine=false
    }
  }
  return f.bake('Counterweight / sapphire and hairspring',mat)
}
function plinth(mat:T.ShaderMaterial){
  const f=new Carve(731),r=f.r
  f.put('hex',M.Slate,V(0,-24),V(21,24,21))
  f.put('claw',M.City,V(0,-99),V(22,138,22),q(Math.PI))
  for(const [y,w,h,m] of [
    [-18,24,3,M.Pitch],[-15,20,1.6,M.Steel],[-14,18,.42,M.Gold],[-13.4,17,.19,M.Live],
    [-12,18,1.7,M.Quartz],[-10,14,2.7,M.Brass],[-8.8,11,.56,M.Slate],[-8.31,10,.29,M.Live],
    [-7.81,8,.84,M.Glass]
  ])f.put('hex',m,V(0,y),V(w,h,w))
  for(let i=0;i<6;i++){
    const rot=spin(Y,tau*i/6)
    const v=(x:number,y:number,z:number)=>V(x,y,z).applyQuaternion(rot)
    f.put('taper',M.Steel,v(0,-31,9.5),V(3.14,37,3.5),rot)
    f.put('prism',M.Gold,v(0,-35,11.5),V(1.57,26,1.5),rot)
    f.put('prism',M.Live,v(0,-36,12.3),V(.37,22,.43),rot,.64)
    f.fine=true
    for(let j=0;j<8;j++){
      const x=r(-4.17,4.17),len=r(11,54)
      f.box(j%2?M.Slate:M.Brass,v(x,-31-len*.5,8.9),V(.54,len,1.5),rot)
      f.box(M.Live,v(x,-29-len*.48,9.65),V(.14,len*.69,.12),rot,.32)
    }
    f.fine=false
  }
  return f.bake('Counterweight / mooring',mat)
}
function latch(mat:T.ShaderMaterial,k:number){
  const f=new Carve(845)
  for(const s of [-1,1]){
    const at=(x:number,y:number,z:number)=>V(x*k,y,z*s)
    const turn=q(-.07*s,.14*s*k,-.136*k)
    f.put('scale',M.Brass,at(3.71,0,3.5),V(6.28,22.6,2.72),turn,.72)
    f.put('scale',M.Slate,at(3.51,.14,4.2),V(5.9,20.5,2.49),turn,.86)
    f.put('scale',M.Steel,at(3.36,.67,4.53),V(4.97,17.21,2.42),turn,1.39)
    f.put('scale',M.Glass,at(3.04,.07,5.18),V(3.84,14.89,1.97),turn,1.62)
    f.put('prism',M.Live,at(2.78,-.27,6.3),V(.36,11.96,.24),turn,.85)
    f.put('hex',M.Gold,at(5.72,-2.9,3.13),V(.84,16,.84),turn)
    f.put('hex',M.Pitch,at(5.65,-3.8,3.11),V(1.25,13,1.25),turn)
    for(let i=0;i<4;i++){
      const rot=q(0,0,-.16*k)
      f.box(M.Brass,at(5.77-.21*i,-2.6-i*1.16,3.16),V(1.41,.58,1.54),rot)
    }
    f.fine=true
    for(let j=0;j<9;j++){
      f.box(M.Gold,at(2.96+j*.11,-3.64+j*.76,6.18),V(1.18,.062,.11),turn)
      f.box(M.Live,at(2.82+j*.11,-3.64+j*.76,6.22),V(.54,.051,.064),turn,.65)
    }
    f.fine=false
  }
  for(let i=0;i<4;i++){
    const x=k*(6.24+i*.94),e=i===1?7.9:5.76-i
    f.put('taper',i%2?M.Brass:M.Slate,V(x,e-7),V(1.87,16-i*1.1,3.92),q(0,0,-.23*k),.94)
    f.put('prism',M.Live,V(x+.5*k,e-.43,.13),V(.41,3.6,.61),q(0,0,-.23*k),.77)
  }
  return f.bake('Counterweight / escapement',mat)
}
function cradle(mat:T.ShaderMaterial){
  const f=new Carve(6172)
  f.put('hex',M.City,V(0,0,-108),V(14,192,14),stoneTurn)
  for(let l=0;l<6;l++){
    const t=l*tau/6,rot=spin(Z,t)
    f.box(M.Brass,polar(t,7.34,-105),V(2.91,2.84,185),rot,.33)
    f.box(M.Live,polar(t,8.91,-87),V(.45,.43,138),rot,.49)
    f.fine=true
    for(let i=0;i<8;i++){
      const radius=8.1+i*.27
      f.box(i%2?M.Steel:M.Quartz,polar(t,radius,-27-i*10),V(8.4,4.14,6.1),rot,.78)
      f.box(M.Gold,polar(t,radius,-25-i*10),V(8.6,4.45,.52),rot,.76)
    }
    f.fine=false
  }
  f.put('drum',M.Slate,V(0,0,-11),V(26,7,26),stoneTurn)
  f.put('drum',M.Brass,V(0,0,-7.4),V(21,1.5,21),stoneTurn)
  f.put('drum',M.Pitch,V(0,0,-6.8),V(19,1.62,19),stoneTurn)
  f.put('hex',M.Glass,V(0,0,-6.1),V(11,1.64,11),stoneTurn)
  f.rim(11.9,1.47,8.4,-3.67,M.Steel,18,.97)
  f.rim(9.71,.51,4.07,-4.43,M.Brass,18)
  f.rim(8.37,.21,.37,-5.82,M.Live,24,.93,0,tau,.71)
  f.rim(6.72,.43,.36,-5.82,M.Gold,16)
  f.rim(4.82,.18,.4,-5.28,M.Live,12,.84)
  for(let i=0;i<6;i++){
    const t=tau*i/6,o=spin(Z,t),r=o.clone().multiply(q(.3))
    f.put('taper',M.Brass,polar(t,13.73,-2.1),V(6,14,7.7),o)
    f.put('scale',M.Quartz,polar(t,14.16,1.73),V(5.29,12.86,3.72),r)
    f.put('scale',M.Live,polar(t,13.65,3.41),V(1.21,8.59,.86),r,.52)
    f.fine=true
    for(const s of [-1,1]){
      f.put('hex',M.Steel,V(s*1.21,12.9,3.56).applyQuaternion(o),V(.87,.19,.87),stoneTurn)
      f.put('hex',M.Gold,V(s*1.21,12.9,3.67).applyQuaternion(o),V(.47,.14,.47),stoneTurn)
    }
    for(let j=0;j<7;j++){
      const a=t+(j+1)*tau/48
      f.box(j%4?M.Brass:M.Live,polar(a,11.39,.63),V(.33,1.12,.53),spin(Z,a),.51)
    }
    f.fine=false
  }
  return f.bake('The cradle / six detents',mat)
}
function socket(mat:T.ShaderMaterial){
  const f=new Carve(17)
  for(let i=0;i<6;i++){
    const t=tau*(i+.5)/6,turn=spin(Z,t).multiply(q(-.42))
    f.put('scale',M.Gold,polar(t,9.1,-.72),V(4.31,11.29,3.53),turn)
    f.put('scale',M.Glass,polar(t,8.64,.21),V(3.98,10.66,3.31),turn,1.58)
    f.put('prism',M.Live,polar(t,8.85,2.03),V(.82,7.31,.65),turn,.91)
  }
  return f.bake('The cradle / rotating latch',mat)
}
function lens(mat:T.ShaderMaterial,k:number){
  const f=new Carve(187)
  const x=k*.131
  for(let j=0;j<8;j++){
    const a=(j-3.5)*.275+x
    const rot=spin(Z,a)
    const h=j>1&&j<6?1.24:1
    f.put('scale',M.Brass,polar(a,23.36,0),V(7.68,17.3*h,5.46),rot)
    f.put('scale',M.Quartz,polar(a,23.88,0),V(5.94,16.42*h,6.12),rot)
    for(const s of [-1,1]){
      f.put('prism',M.Live,polar(a,23.1,s*3.05),V(.57,11.76*h,.74),rot,.63)
      f.fine=true
      for(const q of [-1,1]){
        f.box(M.Gold,V(q*1.83,24.7,s*2.89).applyQuaternion(rot),V(.2,6.13,.33),rot)
      }
      f.fine=false
    }
  }
  f.rim(18.41,.71,8,0,M.Gold,19,.99,-1.136,1.136)
  f.rim(17.58,.62,5,0,M.Glass,19,1,-1.136,1.136)
  f.rim(17.12,.26,1.16,0,M.Live,21,.8,-1.136,1.136,.88)
  return f.bake('Confluence / divided lens',mat)
}

// A short-lived bundle of bent flux lines maps a weight to a palm.
export function braid(fx:Effects,origin:T.Vector3,dest:T.Vector3,t:number,width:number,color:T.Vector3,power:number){
  axis.subVectors(dest,origin)
  const length=axis.length()
  const turn=basis(axis.normalize())
  for(let i=0;i<4;i++){
    const phase=t*4.26+i*1.57
    p.copy(origin)
    for(let j=1;j<=21;j++){
      const h=j/21,theta=phase+h*7.88
      const r=width*(.79+.21*Math.sin(3*theta))*Math.sin(h*Math.PI)
      b.set(Math.cos(theta)*r,Math.sin(theta)*r,h*length).applyQuaternion(turn).add(origin)
      fx.line(p,b,color,power*(i===0?1.27:.47))
      if((j+i)%4===1)fx.point(b,color,width*.52,.55*power)
      p.copy(b)
    }
  }
}
class Balance{
  root=new T.Group()
  gem;body;altar;socket;cup
  clips:T.Mesh[]=[]
  constructor(light:Light,readonly k:number){
    const mat=k?light.blue:light.gold
    this.gem=gem(light,INKS[k])
    this.body=spindle(mat)
    this.root.add(this.gem,this.body)
    this.gem.scale.set(2.34,2.95,2.34)
    this.cup=cradle(mat)
    this.socket=socket(mat)
    this.cup.add(this.socket)
    this.cup.position.copy(SEAT[k])
    this.cup.quaternion.copy(basis(V().subVectors(LENS,SEAT[k]).normalize()))
    this.altar=plinth(mat)
    this.altar.position.copy(REST[k])
    for(let i=0;i<2;i++){
      const claw=latch(mat,i*2-1)
      this.clips.push(claw)
      this.altar.add(claw)
    }
    light.cast.add(this.altar,this.cup,this.root)
  }
  update(g:Game,m:Palimpsest,fx:Effects){
    const k=this.k,stone=m.stone[k],world=g.world
    const open=k?m.shutter:g.age===0||m.phase>0?1:0
    const carried=m.carrying===k
    const d=g.pos.distanceTo(stone)
    const at=1-smooth(4,31,SEAT[k].distanceTo(stone))
    const hit=clamp(1-(g.now-m.impact[k])*1.63)
    const take=m.phase===k*3&&g.age===k
    const waiting=m.phase===2+k*3&&!m.seated
    const rest=1-smooth(15,42,stone.distanceTo(REST[k]))
    const dissolved=smooth(.17,1.74,g.now-m.joined)
    const visible=d>3.7&&dissolved<1
    this.root.visible=visible
    this.root.position.copy(stone)
    this.root.scale.setScalar((1-dissolved)*smooth(3.7,9.61,d))
    this.body.rotation.set(.16*Math.sin(world*.96),world*.44,.097*Math.cos(world*.54))
    this.gem.rotation.set(.15,world*-.211,.113*Math.sin(world*.51))
    this.gem.material.uniforms.uRadiance.value=.18+.26*open+.11*hit
    this.gem.material.uniforms.uStrike.value=hit*hit
    const color=INKS[k]
    for(let i=0;i<2;i++){
      const s=i*2-1,arm=this.clips[i]
      latchPose(s,open,rest,arm.position,arm.quaternion)
    }
    this.socket.rotation.z=.16*world+at*1.09
    this.socket.position.z=-2.04+at*3.37
    this.socket.scale.setScalar(1.27-at*.4)
    if(visible){
      a.subVectors(g.pos,stone).normalize().multiplyScalar(2.45).add(stone)
      fx.point(a,color,take?31:14,.11*open+.02+.28*hit)
      if(d>60)fx.point(a,color,take?17:11,take?.96:.37)
    }
    if(waiting||at>.3){
      const glow=.52+.27*Math.sin(world*5.71)
      fx.point(SEAT[k],color,38,(.29*glow+.12)*(1-at))
      for(let j=0;j<6;j++){
        const angle=j*tau/6
        p.set(Math.cos(angle)*13,Math.sin(angle)*13,4).applyQuaternion(this.cup.quaternion).add(SEAT[k])
        fx.point(p,color,6,.6*glow+.35*at)
      }
    }
    if(carried){
      handPoint(from,g,'grip',1.24,-.58,-.36)
      braid(fx,from,stone,g.now,g.spatial?.21:.36,color,.64)
    }
    if(rest>.18){
      for(let i=0;i<58;i++){
        const t=i*5.64+world*.68,rate=(world*.71+i*.3137)%1
        const r=mix(3.2,1.1,rate)
        p.set(r*Math.cos(t),-7.66+rate*5.51,r*Math.sin(t)).add(REST[k])
        fx.point(p,color,.14,.52*rest)
      }
    }
  }
}

export class Weights{
  items:Balance[]=[]
  lens:T.Mesh[]=[]
  crystal
  constructor(light:Light){
    for(let k=0;k<2;k++){
      this.items.push(new Balance(light,k))
      const wing=lens(k?light.blue:light.gold,k*2-1)
      this.lens.push(wing)
      light.cast.add(wing)
    }
    this.crystal=gem(light,IVORY)
    this.crystal.position.copy(LENS)
    light.cast.add(this.crystal)
  }
  update(g:Game,m:Palimpsest,fx:Effects){
    for(const item of this.items)item.update(g,m,fx)
    const dist=LENS.distanceTo(g.pos)
    const moving=m.phase===1||m.phase===4
    const flash=clamp(1-(g.now-m.impact[2])*1.51)
    const open=1-smooth(31,84,dist)
    const merge=smooth(0,2.79,g.now-m.joined)
    const t=g.world
    for(let i=0;i<2;i++){
      const a=this.lens[i]
      lensPose(g,m,i,a.position,a.quaternion)
    }
    const scale=smooth(1,8,dist)*(1-merge)*(1-open*.82)*(m.phase>=6?.46:1)
    this.crystal.visible=scale>.034
    this.crystal.scale.setScalar(5.1*scale)
    this.crystal.rotation.set(.13*t,.57*t,.24*t)
    this.crystal.material.uniforms.uRadiance.value=.27+(moving?.42:0)
    this.crystal.material.uniforms.uStrike.value=flash
    if(this.crystal.visible&&moving){
      const ink=INKS[m.carrying]
      a.subVectors(g.pos,LENS).normalize().multiplyScalar(5.2*scale).add(LENS)
      fx.point(a,ink,48,.27)
    }
    if(m.phase===7&&m.overlap>.13){
      const power=smooth(.13,.95,m.overlap)
      for(let k=0;k<2;k++)braid(fx,m.stone[k],LENS,t,.32,INKS[k],power*.41)
      fx.point(LENS,IVORY,9,.17*power)
    }
    if(m.phase<8){
      for(let i=0;i<167;i++){
        const f=i*7.12+1.15*t,r=(16+2.11*Math.sin(i*1.45+t*1.73))*(1-.61*m.overlap)
        p.set(r*Math.cos(f),r*Math.sin(f),Math.cos(i*.37+t*2.3)*2.21).add(LENS)
        fx.point(p,i%2?GOLD:ICE,.27,.47+(moving?.36:.07))
      }
    }
  }
}
