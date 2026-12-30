import * as T from 'three'
import {Forge,Mat as M,q,spin} from '../../forge'
import {V,Y,Z,rng,tau} from '../../math'
import {jetty,lamp,sea} from './coast'

const brass=q(Math.PI/2)
const polar=(a:number,r:number,y=0)=>V(Math.sin(a)*r,y,Math.cos(a)*r)

// The pier was built to the proportions of a pocket watch. The second
// hand's counterweight is missing. In the final scene it is made whole.
export function pier(shader:T.ShaderMaterial,center:T.Vector3){
  const pav=new Forge(shader,7302),r=rng(46)
  pav.put('drum',M.Steel,V(0,-1.25,0),V(16.1,2.356,16.1))
  pav.put('drum',M.Brass,V(0,-.586,0),V(16.42,.123,16.42))
  pav.put('drum',M.Dark,V(0,-.34,0),V(16.12,.491,16.12))
  for(let i=-19;i<=19;i++){
    const x=i*.413,s=Math.sqrt(63.9-(Math.abs(x)+.207)**2)
    if(!Number.isFinite(s))continue
    const length=Math.floor(r(2,6))
    for(let k=0;k<length;k++){
      const z=s*(2*(k+.5)/length-1)
      pav.box(i%9?M.Steel:M.Brass,V(x,-.054,z),V(.405,.108,Math.max(.04,s*2/length-.022)),q(),.5)
      for(const side of [-1,1])for(const h of [-1,1]){
        const d=V(x+side*.134,.002,z+h*(s/length-.061))
        pav.put('shaft',M.Brass,d,V(.033,.008,.033))
      }
    }
  }
  pav.band(V(),8.09,.24,.23,M.Gold,brass,112)
  pav.band(V(0,.08,0),8.12,.057,.14,M.Amber,brass,112,.64)
  for(const ring of [1.88,2.12,5.68,6.93])pav.band(V(0,.016,0),ring,.054,.032,M.Brass,brass,96,.994)
  for(let i=0;i<120;i++){
    const a=tau*i/120,l=i%10===0?.938:i%2===0?.61:.182
    pav.box(i%10===0?M.Amber:M.Gold,polar(a,6.34,.022),V(i%10===0?.091:.036,.032,l),spin(Y,a),.61)
    if(i%10)continue
    pav.put('dish',M.Steel,polar(a,7.661,-.64),V(.74,2.1,.78))
    pav.put('sleeve',M.Gold,polar(a,7.661,.41),V(.643,.183,.643))
    pav.put('bar',M.Amber,polar(a,7.661,.551),V(.32,.076,.32),q(),.83)
    for(const s of [-1,1]){
      pav.beam(polar(a,7.604,.17),polar(a+s*.27,8.03,-.07),.071,M.Steel,'cable')
      pav.beam(polar(a,7.611,.599),polar(a+s*.261,8.084,.21),.028,M.Brass,'cable')
    }
  }
  const station=pav.bake('Harbour tide gauge • twelve bollards')
  station.position.copy(jetty)
  const works=new Forge(shader,511)
  for(const [y,radius,h,mat] of [
    [-2.63,.968,.917,M.Dark],[-2.924,1.116,.091,M.Gold],[-2.261,1.01,.113,M.Brass],
    [-1.405,.36,1.85,M.Steel],[-.752,.68,.34,M.Brass],[-.618,.813,.087,M.Gold],
    [-.548,.77,.051,M.Dark],[-.566,.826,.018,M.Brass]
  ])works.put('drum',mat,V(0,y,0),V(radius*2,h,radius*2))
  for(let i=0;i<8;i++){
    const a=i*tau/8
    const v1=polar(a,.664,-2.63),v2=polar(a+.43,.428,-1.274),v3=polar(a+.53,.706,-.61)
    works.beam(v1,v2,.164,M.Alloy,'flute')
    works.beam(v2,v3,.074,M.Gold,'shaft')
    works.put('bar',M.Brass,v2,V(.172,.219,.172),q(0,a,Math.PI/2))
  }
  for(const rad of [.147,.163,.451,.511,.74])works.band(V(0,-.502,0),rad,.017,.023,M.Gold,brass,60)
  for(let i=0;i<60;i++){
    const a=i*tau/60,rot=spin(Y,a)
    works.box(i%5?M.Gold:M.Amber,polar(a,.627,-.489),V(i%5?.022:.037,.023,i%5?.091:.195),rot,.52)
    works.box(i%5?M.Steel:M.Gold,polar(a,.433,-.485),V(.031,.058,.12),rot)
    if(i%5)continue
    works.beam(polar(a,.106,-.51),polar(a,.386,-.51),.038,M.Gold)
    works.put('bar',M.Cyan,polar(a,.775,-.487),V(.027,.012,.027),q(),.53)
  }
  const axis=works.bake('The first free clock')
  axis.position.copy(center)
  const spring=new Forge(shader,1211)
  for(let i=0;i<246;i++){
    const at=(a:number)=>polar(a*7*tau,.069+.305*a,-.436+.058*a)
    spring.beam(at(i/246),at((i+1.001)/246),.012,M.Gold,'block',.022)
  }
  spring.put('drum',M.Brass,V(0,-.426,0),V(.152,.191,.152))
  spring.put('bar',M.Cyan,V(0,-.32,0),V(.098,.021,.098))
  spring.put('nail',M.Brass,V(0,-.356,-.22),V(.064,.863,.04),q(-Math.PI*.5))
  spring.put('nail',M.Amber,V(0,-.342,-.22),V(.026,.812,.026),q(-Math.PI*.5))
  const needle=spring.bake('The spring • for everyone')
  needle.position.copy(center)
  const crown=new Forge(shader,237)
  for(let i=0;i<47;i++){
    const a=tau*i/47
    crown.box(i%2?M.Brass:M.Gold,polar(a,.133),V(.016,.124,.032),spin(Y,a))
  }
  for(let i=-1;i<=1;i+=2)crown.put('drum',M.Brass,V(0,i*.068,0),V(.315,.022,.315))
  crown.put('drum',M.Dark,V(0,.082,0),V(.234,.012,.234))
  for(let i=0;i<3;i++)crown.put('gem',M.Cyan,polar(tau*i/3,.067,.088),V(.027,.017,.027))
  const key=crown.bake('Watch crown • three stars')
  return {station,axis,needle,key}
}
export function beacon(m:T.ShaderMaterial){
  const base=new Forge(m,642),wheel=new Forge(m,492)
  for(let i=0;i<3;i++){
    const a=i*tau/3
    const u=polar(a,.949,-2.51),v=polar(a+.74,.636,-12),w=polar(a+1.4,1.89,sea-lamp.y)
    base.beam(u,v,.343,M.Brass,'flute')
    base.beam(v,w,.354,M.Steel,'sleeve')
    base.beam(u,w,.056,M.Amber,'shaft',.056,.53)
    for(let k=1;k<11;k++){
      const p=V().lerpVectors(v,w,k/11)
      base.put('bar',M.Gold,p,V(.511,.128,.511))
    }
  }
  for(const [h,r] of [[-27,4.6],[-26.4,3.2],[-12,1.145],[-3,1.55],[-2.51,1.077]]){
    base.put('drum',M.Dark,V(0,h,0),V(2*r,.512,2*r))
    base.put('drum',M.Brass,V(0,h+.257,0),V(1.96*r,.167,1.96*r))
    base.put('drum',M.Cyan,V(0,h+.212,0),V(2.1*r,.052,2.1*r),q(),.478)
  }
  for(let i=0;i<4;i++){
    const a=i*tau/4
    base.beam(polar(a+.177,1.03,-2.61),polar(a,2.56,.53),.149,M.Steel,'flute')
    base.beam(polar(a,2.56,.53),polar(a+.348,.15,3.72),.056,M.Gold,'cable')
    base.put('gem',M.Gold,polar(a,2.56,.53),V(.356,.864,.356))
    base.put('gem',M.Cyan,polar(a,2.56,.53),V(.362,.461,.362))
  }
  wheel.band(V(),2.29,.132,.094,M.Brass,q(),64)
  wheel.band(V(),2.13,.029,.142,M.Amber,q(),64,.93)
  wheel.put('wire',M.Gold,V(),V(3.31,3.31,6.71),q(.751,1.93))
  wheel.put('wire',M.Gold,V(),V(3.31,3.31,6.71),q(-.751,-1.93))
  for(let i=0;i<12;i++){
    const p=V(Math.sin(tau*i/12),Math.cos(tau*i/12),0)
    wheel.beam(p.clone().multiplyScalar(1.57),p.clone().multiplyScalar(2.26),.104,M.Steel,'shaft')
    wheel.put('jewel',M.Amber,p.clone().multiplyScalar(1.969),V(.211,.211,.211))
  }
  const foot=base.bake('The harbour answering light')
  const lens=wheel.bake('Fresnel cage • borrowed seconds')
  foot.position.copy(lamp);lens.position.copy(lamp)
  return {foot,lens}
}

export function lost(m:T.ShaderMaterial){
  const f=new Forge(m)
  f.put('dish',M.Dark,V(0,-2.32,0),V(1.296,4.29,1.296))
  for(let i=0;i<6;i++){
    f.put('drum',i%2?M.Gold:M.Brass,V(0,-1.04+.13*i,0),V(1.17+.05*i,.086,1.17+.05*i))
  }
  f.put('torus',M.Gold,V(),V(2.17,2.17,2.17))
  for(let i=0;i<3;i++){
    const a=i*tau/3
    f.put('jewel',M.Amber,V(Math.sin(a)*.986,Math.cos(a)*.986,0),V(.156,.156,.156),spin(Z,-a))
  }
  return f.bake('Unclaimed berth • Aster')
}
