import * as T from 'three'
import {q,spin} from '../../forge'
import {V,Z,tau} from '../../math'
import {Carve,M,polar} from './stonework'

const forehead=q(Math.PI/2)

// One continuous dark visor over a tapered mask. A spun steel helmet
// behind it carries the neck bearing and the broken aureole of each age.
function helm(f:Carve){
  f.put('shell',M.Pitch,V(0,-.071,-.16),V(3.13,3.46,3.08),q(-.083),3.7)
  f.put('shell',M.Steel,V(0,.19,-.25),V(3.19,3.17,3.22),q(-.19),1.53)
  f.put('shield',M.Gold,V(0,-.017,.59),V(3.11,3.82,2.73),q(-.094),3.5)
  f.put('shield',M.Visor,V(0,-.08,.788),V(2.88,3.61,2.71),q(-.091),3.9)
  f.put('hex',M.Brass,V(0,-1.9),V(1.98,1.33,1.92))
  f.put('hex',M.Live,V(0,-1.96),V(2.05,.156,1.98),q(),.59)
  f.put('hex',M.Slate,V(0,-2.2),V(4.14,.58,3.08))
  f.put('drum',M.Pitch,V(0,-2.05),V(3.61,.37,3.41))
  f.put('drum',M.Gold,V(0,-1.946),V(3.655,.096,3.47))
  f.put('scale',M.Pitch,V(0,.16,-1.779),V(.92,2.19,.23))
  f.put('prism',M.Live,V(0,.29,-1.94),V(.21,1.47,.14),q(),.72)
  for(const k of [-1,1]){
    const r=q(.27,k*.35,-k*.17)
    f.put('scale',M.Gold,V(k*1.19,-.108,.82),V(.77,3.74,1.12),r,1.49)
    f.put('scale',M.Steel,V(k*1.21,-.119,.93),V(.73,3.61,1.02),r,3.1)
    f.put('prism',M.Live,V(k*1.18,-.27,1.32),V(.093,2.47,.17),r,.9)
    const temple=spin(Z,k*Math.PI/2)
    f.put('drum',M.Pitch,V(k*1.465,-.09,-.051),V(1.83,.32,1.83),temple)
    f.put('hex',M.Steel,V(k*1.69,-.09,-.051),V(1.47,.19,1.47),temple)
    f.put('hex',M.Gold,V(k*1.805,-.09,-.051),V(1.31,.046,1.31),temple)
    f.put('hex',M.Glass,V(k*1.847,-.09,-.051),V(1.08,.12,1.08),temple)
    f.put('hex',M.Live,V(k*1.92,-.09,-.051),V(.51,.057,.51),temple,.92)
    f.put('scale',M.Slate,V(1.54*k,.91,-.92),V(.76,3.49,.82),q(-.46,.24*k,-.27*k))
    f.put('prism',M.Gold,V(1.71*k,1.58,-1.06),V(.25,2.91,.33),q(-.46,.24*k,-.27*k))
    f.fine=true
    for(let i=0;i<5;i++){
      f.box(M.Brass,V(k*(.47+.016*i),-.39+.221*i,-1.78),V(.42,.093,.13),q(0,-.28*k,-.31*k))
      f.put('prism',M.Gold,V(k*(1.03+.065*i),-.84+.219*i,1.25+.03*i),
        V(.44,.088,.122),q(0,.76*k,.38*k))
    }
    f.fine=false
  }
  f.rim(3.26,.18,.74,-1.66,M.Gold,24,.95,-1.98,1.98)
  f.rim(3.62,.083,.19,-1.53,M.Live,24,.84,-1.78,1.78,.83)
  f.fine=true
  for(let j=0;j<17;j++){
    const theta=(j-8)*.193
    f.put('prism',M.Brass,polar(theta,3.85,-1.72),V(.21,j%4?.8:1.97,.29),spin(Z,theta))
  }
  f.fine=false
}

function shoulder(f:Carve,k:number){
  const r=q(-.12,k*.35,k*.16)
  const pos=V(k*3.47,-3.143,.72)
  const at=(x:number,y:number,z:number)=>V(k*x,y,z).applyQuaternion(r).add(pos)
  f.put('shell',M.Pitch,at(0,-.51,-.42),V(3.28,2.84,3.45),r)
  f.put('shell',M.Brass,at(0,.12,0),V(3.86,2.76,3.46),r,1.82)
  f.put('shell',M.Steel,at(0,.18,.04),V(3.64,2.83,3.43),r,1.79)
  f.put('scale',M.Slate,at(-.57,.32,.92),V(1.94,4.79,2.12),r.clone().multiply(q(0,0,-1.03*k)),2.14)
  f.put('scale',M.Gold,at(-.42,.56,1.26),V(1.44,4.82,1.73),r.clone().multiply(q(0,0,-1.03*k)),2.11)
  f.put('scale',M.Pearl,at(-.43,.56,1.33),V(1.31,4.47,1.64),r.clone().multiply(q(0,0,-1.03*k)),2.19)
  const disk=r.clone().multiply(forehead)
  f.put('hex',M.Pitch,at(0,0,1.86),V(1.87,.77,1.87),disk)
  f.put('drum',M.Gold,at(0,0,2.23),V(1.55,.14,1.55),disk)
  f.put('drum',M.Glass,at(0,0,2.31),V(1.36,.14,1.36),disk)
  f.put('scale',M.Live,at(0,0,2.38),V(.283,.91,.12),r,.85)
  f.fine=true
  for(let j=0;j<6;j++){
    const a=(j+.5)*tau/6
    f.put('hex',M.Brass,at(.551*Math.cos(a),.551*Math.sin(a),2.39),V(.142,.115,.142),disk)
  }
  for(let j=0;j<5;j++){
    const bend=q(0,.37*k,-.67*k)
    f.box(j===2?M.Live:M.Steel,at(1.44,.93-j*.23,1.21),V(1.21,.107,.19),r.clone().multiply(bend),.74)
  }
  f.fine=false
}

// A second, smaller aperture feeds the wing spars. The rear face is
// especially important when the pilot is pushed clear of a new echo.
function spine(f:Carve){
  f.put('scale',M.Slate,V(0,-5.71,-2.11),V(4.88,8.56,1.44),q(-.087),1.98)
  f.put('scale',M.Quartz,V(0,-6.04,-2.51),V(3.97,7.94,1.19),q(-.087),1.74)
  f.put('hex',M.Gold,V(0,-4.2,-2.97),V(2.93,.64,2.93),forehead)
  f.put('drum',M.Pitch,V(0,-4.2,-3.24),V(2.66,.41,2.66),forehead)
  f.put('drum',M.Live,V(0,-4.2,-3.44),V(2.24,.13,2.24),forehead,.77)
  f.put('hex',M.Glass,V(0,-4.2,-3.53),V(2.02,.21,2.02),forehead)
  f.put('prism',M.Live,V(0,-4.2,-3.69),V(.71,1.57,.44),q(),1.12)
  for(const k of [-1,1]){
    for(let j=0;j<4;j++){
      const r=q(-.07,-.17*k,k*.84),x=k*(1.14-j*.1),y=-6.13-j*.78
      f.put('scale',M.Gold,V(x,y,-2.82+.112*j),V(.79,2.05,1.18),r,2.14)
      f.put('prism',M.Live,V(x,y,-3.39+.112*j),V(.16,1.64,.17),r,.67)
    }
    f.fine=true
    for(let j=0;j<5;j++){
      const a=V(k*(1.23+j*.216),-3.84+j*.189,-2.76)
      const b=V(k*(3.04+j*.42),-5.81+j*.59,-3.98)
      f.rail(a,b,.16,M.Brass)
    }
    f.fine=false
  }
}

function core(f:Carve){
  f.put('hex',M.Gold,V(0,-4.9,2.04),V(3.48,.61,3.48),forehead,1.44)
  f.put('drum',M.Glass,V(0,-4.9,2.29),V(3.13,.41,3.13),forehead,1.31)
  f.put('drum',M.Live,V(0,-4.9,2.51),V(2.71,.16,2.71),forehead,.92)
  f.put('drum',M.Pitch,V(0,-4.9,2.62),V(2.39,.21,2.39),forehead)
  f.put('drum',M.Gold,V(0,-4.9,2.73),V(1.38,.16,1.38),forehead)
  f.put('gem',M.Live,V(0,-4.9,2.84),V(1.11,1.11,.45),q(),1.75)
  f.fine=true
  for(let i=0;i<16;i++){
    const a=tau*i/16
    f.box(i%4?M.Brass:M.Pearl,polar(a,.918,2.73).add(V(0,-4.9,0)),
      V(.17,.42,.14),spin(Z,a-.32))
    f.box(i%4?M.Pitch:M.Live,polar(a,1.471,2.49).add(V(0,-4.9,0)),
      V(.23,.38,.24),spin(Z,a),.74)
  }
  f.fine=false
}

export function torso(mat:T.ShaderMaterial){
  const f=new Carve(883)
  helm(f);spine(f);core(f)
  f.put('scale',M.Steel,V(0,-5.7,-.42),V(7.5,9.17,3.32),q(.08))
  f.put('taper',M.Pitch,V(0,-5.95),V(6.32,7.46,3.66),q(0,0,Math.PI))
  f.put('scale',M.Glass,V(0,-6.83,.89),V(4.04,8.61,2.46),q(.075))
  f.put('prism',M.Steel,V(0,-12.46,-1.34),V(3.37,12.1,2.68),q(.36))
  for(let j=0;j<7;j++){
    f.put('hex',j%2?M.Brass:M.Slate,V(0,-7.91-j*.536,-.78-j*.18),
      V(3.34-.21*j,.44,2.56-j*.116),q(.36))
  }
  for(const k of [-1,1]){
    shoulder(f,k)
    for(let j=0;j<5;j++){
      const x=k*(2.5-j*.26),y=-3.84-j*1.04
      const r=q(-.19,.39*k,-.79*k)
      f.put('scale',j%2?M.Steel:M.Slate,V(x,y,1.01),V(1.57,4.21,1.64),r,1.64)
      f.put('prism',M.Gold,V(x,y-.14,1.76),V(.28,3.94,.44),r,2.41)
      f.put('prism',M.Live,V(x,y-.07,1.93),V(.081,2.74,.25),r,1.17)
    }
    // Overlapping skirt lames conceal the counter-rotating lower spine.
    for(let j=0;j<4;j++){
      const r=q(.41+.12*j,.28*k,k*(-.08+j*.16))
      const x=k*(1.4+j*.77),y=-11-j*.216,z=-1.77-.43*j
      f.put('scale',j===0?M.Pearl:M.Steel,V(x,y,z),V(2.04,10.46-j*.58,1.74),r,1.64)
      f.put('prism',M.Gold,V(x,y,z+.76),V(.47,9.41-j*.63,.55),r)
      f.put('prism',M.Live,V(x,y,z+1.04),V(.175,6.17-j*.52,.4),r,.79)
    }
    for(let j=0;j<3;j++){
      const pos=V(k*(4.14+j*.626),-2.01-j*1.21,-2.62-j*.86)
      const angle=q(.26,-k*.37,-k*(.96+j*.38))
      const at=(x:number,y:number,z:number)=>V(x*k,y,z).applyQuaternion(angle).add(pos)
      f.put('scale',j===1?M.Pearl:M.Slate,pos,V(2.28,9-j*.82,1.16),angle)
      f.put('prism',M.Gold,at(0,0,.55),V(.49,8-j*.76,.53),angle)
      f.put('scale',M.Quartz,at(0,0,-.54),V(1.73,8.27-j*.78,.49),angle)
      f.put('prism',M.Live,at(0,.24,-.84),V(.14,6.68-j*.61,.11),angle,.6)
      f.fine=true
      for(let h=-1;h<=1;h+=2)f.put('prism',M.Gold,at(.43*h,.03,-.83),V(.14,5.7-j*.67,.23),angle)
      f.fine=false
    }
  }
  return f.bake('Echo / avatar and articulated mantle',mat)
}
