import {Euler,type Quaternion,type Vector3} from 'three'
import {Mat as M,type Pattern,q,spin} from './forge'
import {V,Z,tau,rng,smooth} from './math'
import {funeraryMask,wardenOptic} from './reliquary'

// These patterns are consumed both by the instancer and by the pilot's
// contact rig. A link holds only the parts attached to that moving frame.
function polar(a:number,r:number,z=0){return V(-r*Math.sin(a),r*Math.cos(a),z)}

export function optic(f:Pattern,s:Pattern,index:number){
  const a=index*tau/3
  wardenOptic(f,index)
  f.put('gem',M.Black,V(),V(6.68,7.57,6.86))
  f.put('gem',M.Hostile,V(),V(6.71,6.92,6.48))
  f.put('torus',M.Gold,V(0,0,2.86),V().setScalar(4.77))
  f.put('torus',M.Hostile,V(0,0,2.88),V().setScalar(4.16))
  for(let k=0;k<5;k++){
    const t=tau*k/5
    f.put('nail',M.Steel,polar(t,3.01,1.45),V(1.96,4.03,2.34),spin(Z,t).multiply(q(-.59)))
    f.put('jewel',M.Hostile,polar(t,3.49,2.55),V(.46,1.94,1.39),spin(Z,t))
  }
  f.put('jewel',M.Gold,V(0,-3.15,.4),V(2.18,8.62,2.44))
  f.put('jewel',M.Hostile,V(0,-4,1.35),V(.33,5.39,.49))
  s.band(V(),4.91,.28,.47,M.Brass,q(),28,.96)
  s.band(V(0,0,.48),5.21,.14,.4,M.Hostile,q(),28,.78)
  for(let i=0;i<5;i++){
    const b=i*tau/5+a
    s.put('jewel',M.Gold,polar(b,5.39),V(.82,3.46,1.07),spin(Z,b))
  }
}

export function vanes(w:Pattern,index:number,sign:number){
  const fins=index===0?5:6
  for(let j=0;j<fins;j++){
    const d=j-(fins-1)*.5
    const b=-sign*(Math.PI/2+d*(index?.37:.39))
    const r=5.24-.18*Math.abs(d),l=index===1?12.9-Math.abs(d)*2.57:index===2?4.7+Math.abs(d)*3.04:7.4+Math.cos(j*Math.PI)*1.95
    const at=(radius:number,z:number)=>V(-Math.sin(b)*radius+sign*1.44,Math.cos(b)*radius,z)
    w.put('jewel',M.Black,at(r,-.84),V(2.85,l,1.9),spin(Z,b))
    w.put('jewel',M.Porcelain,at(r+.24,-.26),V(1.79,l*.95,1.18),spin(Z,b))
    w.put('jewel',M.Gold,at(r,.22),V(.72,l*.84,.56),spin(Z,b))
    w.put('jewel',M.Hostile,at(r+.23,.42),V(.28,l*.66,.41),spin(Z,b),.91)
    w.put('jewel',M.Fire,at(r+l*.38,.03),V(.3,l*.24,.46),spin(Z,b),1.06)
    // Diamond cross sections catch the glint of the star at the edge.
    for(let i=0;i<4;i++){
      const u=r+(.09+i*.064)*l
      const joint=at(u,.23-i*.083)
      joint.x+=.47*sign*Math.cos(b);joint.y+=.47*sign*Math.sin(b)
      w.put('jewel',i===0?M.Amber:M.Brass,joint,V(.22,l*.27,.42),spin(Z,b-.47*sign),.74)
    }
  }
}

// Both the gold halo and the white mask are broken along a vertical seam.
// When the core is vulnerable that separation line opens into an eye.
export function cuirass(f:Pattern){
  f.put('gem',M.Black,V(0,-2,-2),V(21.5,26,20))
  funeraryMask(f)
  for(const k of [-1,1]){
    f.put('spire',M.Gold,V(k*6.71,25.71,0),V(4.51,22,5.27),q(-.19,.42,k*-.17))
    f.put('spire',M.Dark,V(k*8.55,21.42,0),V(4.51,19,6.12),q(-.33,.14,k*-.41))
    f.put('jewel',M.White,V(k*9.1,21.62,2.29),V(.28,12,1.15),q(-.26,0,k*-.42))
    f.put('jewel',M.Steel,V(k*7.26,-2.19,.6),V(11,29,17),q(.02,0,-k*.28))
    // Intercostal slots converge towards the solar plexus.
    for(let j=0;j<8;j++){
      const x=k*(11.3-j*.79),y=-j*3.7+3,z=3.53-j*.35
      f.put('nail',M.Dark,V(x,y,z),V(5.8,19-j*.42,6.81),q(-.3,k*.51,-k*.8))
      f.put('jewel',M.Gold,V(x,y,z+3.18),V(2.51,18-j*.52,3.4),q(-.32,k*.13,-k*.83))
      f.put('jewel',M.Fire,V(x,y,z+4.3),V(.46,13.31-j*.51,1.52),q(-.32,k*.13,-k*.83))
    }
    f.put('gem',M.Steel,V(k*15,4,-3),V(15,13,14))
    f.put('nail',M.Gold,V(k*16,4.34,-4.46),V(16.44,19.12,7.17),q(-.22,0,-k*.78))
  }
  for(let j=0;j<11;j++){
    const y=-11-j*2.5
    f.put('shaft',M.Steel,V(0,y,-3),V(13-j*.82,2.2,10-j*.68))
    f.put('shaft',M.Gold,V(0,y-.7,-3),V(13.4-j*.82,.42,10.4-j*.68))
  }
  f.put('spire',M.Black,V(0,-43.61,-3),V(5.1,22,6.29),q(Math.PI))
  for(let i=0;i<12;i++){
    const a=tau*i/12
    f.put('jewel',M.Dark,polar(a,8.1,9.44),V(4.2,8.31,4.42),spin(Z,a))
    f.put('jewel',M.Gold,polar(a,8.1,11.38),V(1.15,6.83,.98),spin(Z,a))
  }
  f.band(V(0,0,11),5.14,.55,1.46,M.Gold,q(),48,.94)
  f.band(V(0,0,11),4.66,.18,1.2,M.White,q(),24,.79)
}

export function sunburst(halo:Pattern){
  const r=rng(45121)
  halo.band(V(),32,1.64,3.62,M.Dark,q(),72,.98)
  halo.band(V(0,0,1.88),32,.38,.34,M.Gold,q(),72,.97)
  halo.band(V(),30,.23,1.63,M.Amber,q(),72,.63)
  halo.band(V(),35,.33,.61,M.Brass,q(),96,.99)
  for(let i=0;i<72;i++){
    const a=i*tau/72,l=i%6===0?21:i%2===0?r(7,13):5
    halo.put('jewel',i%6===0?M.Gold:M.Steel,polar(a,31+l*.47),V(1.18,l,2.17),spin(Z,a))
    if(i%3===0)halo.put('jewel',M.Amber,polar(a,31+l*.37,1.05),V(.46,l*.77,1.12),spin(Z,a))
  }
}

export function collector(f:Pattern,k:number,n:number){
  // A piece of the Dyson sphere still fixed to each shoulder.
  for(let i=0;i<7;i++){
    const a=-k*(.43+n*.74+i*.112)
    const span=43-i*.86-n*3
    const v=(distance:number,z:number)=>polar(a,distance,z)
    f.put('jewel',M.Black,v(span*.54,-6),V(6.54,span,4.89),spin(Z,a))
    f.put('jewel',M.Steel,v(span*.57,-4.3),V(4.97,span*.98,3.55),spin(Z,a))
    f.put('jewel',M.Gold,v(span*.66,-2.55),V(1.03,span*.73,1.08),spin(Z,a))
    f.put('jewel',M.Amber,v(span*.49,-1.9),V(.42,span*.44,.61),spin(Z,a))
    f.put('jewel',M.Hostile,v(span*.91,-3.27),V(1.15,span*.16,1.41),spin(Z,a))
  }
}

export function collar(ring:Pattern,j:number){
  const s=16+j*3.3
  ring.band(V(),s,.38,1.83,[M.Amber,M.Violet,M.Cyan][j],q(),48,.69)
  for(let k=0;k<8;k++){
    const a=tau*k/8
    ring.put('jewel',M.Gold,polar(a,s),V(1.63,6,2.19),spin(Z,a))
  }
}

const angles=new Euler()
export function gyroPose(out:Quaternion,t:number,id:number){
  return out.setFromEuler(angles.set(0,Math.cos(t*2.66+id)*.47,t*1.55,'XYZ'))
}
export function vanePose(out:Quaternion,k:number,t:number,id:number,charge:number){
  return out.setFromEuler(angles.set(0,k*(.34-charge*.74+Math.sin(t*3+id)*.21),k*(-.19+.21*charge),'XYZ'))
}
export function podRoll(k:number,id:number){
  return id===1?-k*Math.PI*.5:k<0?Math.PI:0
}
export function collectorPose(out:Quaternion,k:number,n:number,t:number,charge:number){
  return out.setFromEuler(angles.set(.091*Math.sin(t*2+n),k*(.39+.23*Math.sin(t*1.7+n)-charge*.65),k*(.07*Math.sin(t+n)-.14*charge),'XYZ'))
}
export function collarPose(out:Quaternion,t:number,i:number){
  return out.setFromEuler(angles.set(.68*Math.sin(t*.46+i),.41*Math.cos(t*.6+i),t*(i%2?.87:-.48)+.68*i,'YXZ'))
}
export function collectorBase(out:Vector3,k:number){return out.set(k*13,4.17,-4.61)}
export function collarBase(out:Vector3,i:number){return out.set(0,0,-11-i*1.26)}
export const crownBase=V(0,11,-12),shieldCenter=V(0,0,5),shieldRadius=13.25
export const crownRoll=(t:number)=>t*.066
export function mirrorOpening(reflecting:boolean,now:number,shieldUntil:number,breach:number){
  return reflecting?1-smooth(0,1,1+now-shieldUntil):smooth(0,1.24,now-breach)
}
export function mirrorPose(i:number,t:number,open:number,pos:Vector3,rotation:Quaternion){
  const a=i*tau/15+t*.34
  const fraction=.5+.5*Math.cos(i*4.722)
  const radius=7.22+open*open*(38+32*fraction)
  const wave=Math.sin(t*2.4+i*1.23)
  rotation.setFromEuler(angles.set(.28+open*2.33*fraction,.21+.15*wave,a+.42+open*2.64,'ZXY'))
  pos.set(-radius*Math.sin(a),radius*Math.cos(a),14.93+.34*wave+open*17*fraction)
}
