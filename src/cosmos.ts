import {Architecture} from './architecture'
import {hulls} from './hulls'
import {Shipyards} from './shipyards'
import {StructureField} from './contact'
import * as T from 'three'
import { Forge, Mat as M,Pattern,q,spin} from './forge'
import {rng,V,Y,Z,tau,HOLE,SOURCE,SUN,Age,clamp} from './math'
type Vec=T.Vector3
type Shader=T.ShaderMaterial

// Vesper is hung in three ranks. The void in the plate frames the
// photon ring from the entry point and creates a skylight when below it.
function vesper(metal:Shader){
  const ran=rng(4112),city=new Forge(metal),past=new Forge(metal),future=new Forge(metal)
  const spire=(at:Vec,r:number,h:number,hero:boolean)=>{
    const {x,y,z}=at
    const p=(a:number,b:number,c:number)=>V(x+a*r,y-h*b,z+c*r)
    const s=(a:number,b:number,c:number)=>V(a*r,h*b,c*r)
    const turn=ran(-.24,.24),rot=q(Math.PI,turn,0)
    city.put('flute',M.City,p(0,.27,0),s(1.72,.68,1.42),rot)
    city.put('flute',M.City,p(0,.68,0),s(1.08,.4,.83),rot)
    city.put('spire',M.Steel,p(0,.94,0),s(.52,.35,.4),rot)
    city.box(M.Dark,p(0,.76,0),s(.34,.47,.38))
    if(hero){
      const levels=5
      for(let i=0;i<levels;i++){
        const a=.31+i*.129,R=1.95-i*.235
        city.put('shaft',i===3?M.Brass:M.Dark,p(0,a,0),s(R,.035,R*.92))
        city.put('shaft',i===1?M.Amber:M.Neon,p(0,a+.019,0),s(R*.97,.005,R*.89),q(),.59)
      }
      for(let i=0;i<9;i++){
        const a=tau*i/9,dr=ran(.54,.8),l=ran(.56,1)
        const dx=Math.cos(a)*dr,dz=Math.sin(a)*dr
        city.box(i%3?M.City:M.Dark,p(dx,l*.5,dz),s(.26,l,.31),q(0,-a))
        city.box(M.Neon,p(dx*1.19,l*.54,dz*1.19),s(.022,l*.55,.032),q(0,-a),ran(.28,1.03))
        city.put('spire',M.Steel,p(dx,l,dz),s(.13,.18,.145),rot)
        if(i%2)city.box(M.Amber,p(dx,l+.085,dz),s(.055,.01,.055))
      }
      city.box(M.Cyan,p(0,1.089,0),s(.08,.069,.08))
      // Moving history changes the crown into either a functioning
      // commuter terminal or a barbed machine hive.
      past.put('shaft',M.Porcelain,p(0,.9,0),s(1.2,.048,1.2))
      past.put('shaft',M.Amber,p(0,.938,0),s(1.05,.023,1.05))
      for(let i=0;i<6;i++){
        const a=tau*i/6
        future.put('wedge',M.Black,p(Math.cos(a),.64,Math.sin(a)),s(.43,1,.55),q(Math.PI,-a))
        future.box(M.Violet,p(Math.cos(a)*1.01,1.03,Math.sin(a)*1.01),s(.054,.34,.054))
      }
    }else{
      const d=ran(.64,.87)
      city.box(M.City,p(.54,.47,0),s(.27,d,.31))
      if(ran()<.62)city.box(ran()>.65?M.Amber:M.Neon,p(.13,.61,.42),s(.065,.47,.04),q(),.72)
      if(ran()<.66)city.box(M.Amber,p(0,1.04,0),s(.14,.03,.15),q(),1.23)
      if(ran()<.46)past.put('flute',M.Porcelain,p(-.62,.5,.11),s(.5,1.19,.51),rot)
      if(ran()<.37)future.put('jewel',M.Dark,p(.6,.94,.15),s(.61,.75,.73))
    }
  }
  const decks=rng(1106)
  for(let row=0;row<4;row++){
    const d=[1250,942,706,414][row]
    for(let i=-9;i<=10;i++){
      // Viewing slopes instead of a planar wall keep the skyline legible.
      const u=i*.155,base=(.773+.04*Math.cos(i*.71+row*.4))*d
      const cavity=clamp(1-Math.abs(u-.335)*2.53)
      const x=u*d-10
      if(row>1&&u>-.2&&u<.84)continue
      const level=base-d*.034
      // Fan the roots of the hanging city into the sky. Broken stepped
      // terraces and open trusses replace the edge of a flat platform.
      city.box(M.Dark,V(x,base,d*-1+92),V(d*.157,d*.081,d*.163),q(0,.024,-.045))
      for(let j=0;j<5;j++){
        const k=x+(j-2)*d*.031
        const span=d*decks(.049,.165),at=92-d+decks(.059,.099)*d
        city.box(j%2?M.Rib:M.City,V(k,level+span*.44,at),V(.028*d,span,d*.042),q(0,decks(-.23,.08)))
        if(j%2===0)city.put('flute',M.Dark,V(k,level+span*.78,at),V(.016*d,span,d*.023))
        if(j===0||j===3)city.box(M.Brass,V(k,level+span*.12,at+d*.021),V(.026*d,.0018*d,d*.0036))
      }
      if(i%2===0){
        const height=decks(.17,.49)*d
        const root=V(x,level+height*.5,92-d)
        city.put('wedge',M.Rib,root,V(.093*d,height,d*.184),q(.08,Math.PI*.25))
        city.box(M.Neon,V(x,level+height*.31,92-d*.925),V(.00146*d,.28*height,d*.0021),q(),.69)
      }
      for(let n=0;n<5;n++){
        const z=-d+92+ran(-.075,.075)*d
        let h=(ran(.071,.225)+.104*(1-cavity))*d*(1-cavity*.72)
        if(row===3)h*=.8
        const r=ran(.008,.024)*d
        spire(V(x+ran(-.081,.078)*d,base-d*.035,z),r,h,n===1&&i%4===0)
      }
    }
  }
  spire(V(-283,388,-502),29,220,true)
  spire(V(-170,342,-381),20,185,true)
  spire(V(-103,303,-343),9,169,true)
  spire(V(497,361,-423),31,266,true)
  spire(V(352,302,-351),14,161,true)
  // A second city on the reverse face is visible after turning around.
  for(let i=0;i<86;i++){
    const x=ran(-1100,990),d=ran(460,1070),base=ran(.46,.68)*d
    spire(V(x,base,d+92),ran(8,36),ran(.15,.42)*d,i%9===0)
    city.box(M.Dark,V(x,base,d+92),V(90,27,94))
  }
  // The low spire holding the first causal node.
  const g=new Forge(metal),up=q(Math.PI,0)
  g.put('flute',M.City,V(0,69,0),V(15,101,15),up)
  g.put('spire',M.Steel,V(0,33,0),V(12,51,12),up)
  for(let i=0;i<3;i++){
    const a=tau*i/3+.5
    const p=V(Math.cos(a)*6.6,0,Math.sin(a)*6.6)
    g.put('spire',M.Dark,p.clone().add(V(0,42)),V(5.3,68,5.3),up)
    g.box(M.Neon,p.clone().multiplyScalar(1.18).add(V(0,39)),V(.19,41,.19))
    g.beam(p.clone().add(V(0,18)),p.clone().multiplyScalar(.6).add(V(0,6)),.86,M.Gold)
  }
  for(let i=0;i<5;i++){
    const y=17+i*9
    const span=7+i*.86
    g.put('drum',M.City,V(0,y,0),V(span*2.02,3.09,span*2.02))
    g.put('drum',M.Amber,V(0,y-1.48,0),V(span*2.073,.64,span*2.073),q(),.98)
    g.put('drum',M.Brass,V(0,y-1.88,0),V(span*1.94,.24,span*1.94))
    g.put('drum',M.Amber,V(0,y-2.18,0),V(span*1.76,.18,span*1.76),q(),.76)
    g.put('drum',M.Brass,V(0,y+1.45),V(span*2.05,.37,span*2.05))
    for(let j=0;j<18;j++){
      const a=j*tau/18+i*.139,rot=q(0,a)
      const at=(k:number,h:number)=>V(Math.sin(a)*k,y+h,Math.cos(a)*k)
      g.box(j%3?M.Dark:M.Brass,at(span*.973,-1.12),V(.51,5.32,1.13),rot)
      if(j%3!==1)g.box(M.Amber,at(span*1.006,-.08),V(.092,2.62,1.06),rot,.79)
    }
  }
  g.put('spire',M.Alloy,V(0,135),V(12,50,12))
  for(let i=0;i<6;i++){
    const rot=spin(Y,tau*i/6)
    const support=(f:number)=>V(5+158*f*f,90+Math.sin(f*1.49)*79,0).applyQuaternion(rot)
    for(let j=0;j<9;j++){
      const a=support(j/9),b=support((j+1)/9)
      g.beam(a,b,1.63,M.Rib,'block',2.89)
      if(i%2===0)g.beam(a.add(V(0,-.91)),b.add(V(0,-.91)),.27,M.Neon,'block',.47)
    }
  }
  city.stamp(g,SOURCE)
  return [city.bake("Vesper • spires"),past.bake('Vesper • transit'),future.bake('Vesper • recursion')]
}

function collectors(metal:Shader){
  const f=new Forge(metal),p=new Forge(metal),r=rng(782)
  // The secondary steel has its own weathering sequence. Fitting the
  // suspension leaves every mirror, fracture and loose shard in place.
  const permanent=new Pattern(7721),lost=new Pattern(7729)
  function sweep(origin:Vec,R:number,span:number,tilt:T.Quaternion,arcs:number,broken:number,hero:boolean){
    let a=tau/arcs
    for(let i=0;i<arcs;i++){
      const angle=i*a,trans=tilt.clone().multiply(spin(Z,angle))
      const tr=(x=0,y=0,z=0)=>V(x,R+y,z).applyQuaternion(trans).add(origin)
      const L=2*R*Math.tan(a*.5)
      const center=tr(),d=92-center.z
      const px=center.x/d,py=center.y/d
      if(d>0 && (Math.hypot(px-.33,py-.115)<.483||(Math.hypot(px+.64,py-.037)<.154&&R<1200)))continue
      const fractured=r()<broken
      let g=fractured?p:f
      g.box(M.Dark,tr(),V(L*1.005,span*.22,span),trans)
      g.box(M.Mirror,tr(0,-span*.16),V(L*.97,.087*span,span*.82),trans)
      g.box(M.Brass,tr(0,span*.13,span*.36),V(L*1.01,span*.15,span*.27),trans)
      for(const j of [-1,1]){
        g.box(M.Rib,tr(0,-span*.013,span*.52*j),V(L*1.024,span*.34,span*.052),trans)
        if(hero||j===1)g.box(M.Amber,tr(0,-span*.136,span*.552*j),V(L*.86,span*.024,span*.024),trans,.95)
      }
      if(hero){
        const supports=fractured?lost:permanent
        for(let j=-2;j<3;j++){
          g.box(j%2?M.Steel:M.Alloy,tr(L*.19*j,-span*.23),V(L*.153,span*.07,span*.87),trans)
          g.box(M.Brass,tr(L*(.19*j+.08),-.2*span),V(L*.03,span*.17,span*1.13),trans)
          // Two fluted hangers go all the way through the receiver clamps
          // into the backing plate. Each foot wraps the lower rail.
          if(j===-2||j===1){
            const x=L*(.19*j+.08)
            supports.box(M.Rib,tr(x,-span*.348,span*.44),V(L*.027,span*.524,span*.049),trans)
            supports.box(M.Brass,tr(x,-span*.595,span*.44),V(L*.058,span*.087,span*.103),trans)
          }
          if(!fractured&&i%3!==0){
            // Seat both diagonals inside the existing clamp. The first
            // one lands in the receiver itself at the end of the bay.
            const a=tr((.19*j-(j===-2?.067:.11))*L,-span*.244,span*.419)
            const b=tr(j*L*.19,-span*.6,span*.44)
            const c=tr((.19*j+.08)*L,-span*.244,span*.419)
            g.beam(a,b,span*.034,M.Steel).beam(b,c,span*.034,M.Steel)
          }
        }
        g.box(M.Alloy,tr(0,-span*.6,span*.44),V(L*.98,span*.057,span*.085),trans)
        if(i%3===0)g.put('spire',M.City,tr(0,span*.88),V(span*.29,span*1.75,span*.31),trans)
      }
      if(fractured&&hero){
        for(let j=0;j<7;j++){
          const rot=trans.clone().multiply(q(r(-.51,.6),r(-.48,.48),r(-.7,.68)))
          f.box(r()>.5?M.Dark:M.Steel,tr(r(-.5,.5)*L,r(-.68,.86)*span,r(-.4,.4)*span),V(.18*L*r(.5,1.34),span*r(.035,.17),span*r(.1,.92)),rot)
        }
      }
    }
  }
  for(let j=0;j<3;j++)sweep(SUN.clone().add(V(0,-5,j*42)),[582,681,608][j],j===0?26:9,
     [q(.42,-.38,.1),q(1.28,.21,.26,'ZXY'),q(-.18,1.2,-.36,'ZXY')][j],102,j===0?.125:.256,j===0)
  // Interlocking bands in very different planes give parallax on ascent.
  sweep(V(-77,18,-598),615,42,q(.39,-.38,.22),93,.32,true)
  sweep(V(65,90,-829),715,18,q(.68,.08,-.32,'ZXY'),128,.21,false)
  sweep(V(0,-200,0),1370,54,q(1.19,0,-.27,'ZXY'),124,.22,false)
  f.list.push(...permanent.list);p.list.push(...lost.list)
  return [f.bake('The Molt • broken collectors'),p.bake('The Molt • lost mirrors')]
}

// Long procession ships with split prows, radiator vanes and openings all
// the way through the decks. Local fore is -Z.
function vessel(metal:Shader,seed:number,full=true){
  const f=new Forge(metal,seed),r=rng(seed+1),p=q(-Math.PI/2)
  f.put('flute',M.Alloy,V(0,0,.033),V(.128,.78,.12),p)
  f.box(M.Rib,V(0,0,.04),V(.062,.11,.87))
  for(const k of [-1,1]){
    const point=(x:number,y:number,z:number)=>V(x*k,y,z)
    f.put('wedge',M.Steel,point(.087,.0,-.135),V(.116,.75,.095),p)
    f.put('flute',M.Dark,point(.137,0,.197),V(.102,.37,.127),p)
    f.box(M.Brass,point(.125,0,.071),V(.019,.032,.643))
    f.box(M.Amber,point(.134,0,.07),V(.005,.004,.58),q(),.63)
    f.put('spire',M.Alloy,point(.072,.02,-.33),V(.064,.49,.071),p)
    f.put('flute',M.Steel,point(.102,0,.391),V(.095,.082,.092),p)
    f.put('shaft',M.Fire,point(.102,0,.434),V(.076,.007,.076),p)
    if(!full)continue
    f.box(M.City,point(.11,0,.15),V(.049,.093,.46))
    for(let i=0;i<14;i++){
      let z=.369-i*.049
      const s=.48+.43*(z+.6)
      if(r()>.87)continue
      f.box(i%4?M.Steel:M.Dark,point(.117*s,.043*s,z),V(.12*s,.017,.037),q(0,0,-k*.32))
      f.box(M.Rib,point(.13*s,-.04*s,z),V(.13*s,.018,.042),q(0,0,k*.25))
      f.box(M.Alloy,point(.11*s,0,z-.024),V(.009,.13*s,.01),q(.23))
      if(i%3===0)f.box(M.Neon,point(.16*s,.031*s,z),V(.004,.007,.031))
    }
    for(let i=0;i<7;i++){
      let z=.361-i*.043
      f.put('wedge',M.Dark,point(.18,.013,z),V(.049,.137-.01*i,.082),q(.18,0,-Math.sign(k)*.86))
    }
    for(let i=0;i<22;i++){
      const z=r(-.3,.38)
      f.box(M.Window,point(.064,.004,z),V(.003,.003,r(.002,.013)),q(),1.73)
      f.box(i%3?M.City:M.Dark,point(r(.004,.051),.062,z),V(r(.006,.042),r(.004,.058),r(.013,.07)))
    }
    for(let i=0;i<3;i++)f.put('spire',M.Gold,point(.091,.047,.279+i*.04),V(.023,r(.09,.28),.023),q(.52))
  }
  f.put('flute',M.City,V(0,.073,.234),V(.068,.178,.104),q(.34))
  f.put('spire',M.Dark,V(0,.216,.281),V(.027,.254,.042),q(.34))
  f.box(M.Amber,V(0,.151,.266),V(.037,.006,.062))
  return f
}
function armada(metal:Shader){
  const f=new Forge(metal,568),ran=rng(18142)
  for(const [i,[pos,size,rot]] of hulls.entries())f.stamp(vessel(metal,1556+i*19),pos,rot,size)
  const small=vessel(metal,273,false)
  for(let i=0;i<121;i++){
    const theta=ran(0,tau),r=ran(285,1000),y=ran(-.71,-.025)
    const p=V(r*Math.cos(theta),r*y,r*Math.sin(theta)-128)
    if(p.distanceTo(HOLE)<361||p.distanceTo(V(0,0,92))<235)continue
    if(p.z<92&&Math.abs(p.x)<(92-p.z)*.84&&p.y>-.42*(92-p.z))continue
    f.stamp(small,p,q(ran(-.48,.72),ran(0,6.28),ran(0,6.28)),ran(17,76))
  }
  return f.bake("The Armada • motherships")
}

function orbitFleet(metal:Shader){
  const fleet=new T.Group(),r=rng(704)
  fleet.position.copy(HOLE)
  // Each hull is a small, low-poly formation of two spears and a
  // command pod. All share the transformation of their orbit.
  for(let k=0;k<3;k++){
    const orbit=new Forge(metal,k*124+1)
    for(let i=0;i<[680,920,1120][k];i++){
      const a=r(0,tau),radius=r(306+188*k,528+252*k)
      const y=r(-94,113)+Math.sin(a*5)*33
      const at=V(Math.cos(a)*radius,y,Math.sin(a)*radius)
      const rot=q(r(-.66,.66),-a+r(-.89,.89),r(-1.2,1.2))
      const L=r(1.8,15),s=V(.13*L,L,.16*L),orient=rot.clone().multiply(q(-Math.PI*.5))
      orbit.put('wedge',M.Dark,at,s,orient)
      const stern=V(0,0,L*.26).applyQuaternion(rot).add(at)
      orbit.box(M.Steel,stern,V(.39*L,.076*L,.23*L),rot)
      if(r()>.31)orbit.box(r()>.38?M.Fire:M.Neon,V(0,0,L*.489).applyQuaternion(rot).add(at),V(.126*L,.109*L,L*.043),rot,.85)
    }
    const node=orbit.bake("Derelicts • "+(k+1))
    const tilted=new T.Group();tilted.rotation.set([.38,-.17,.37][k],.0,[.16,-.094,.06][k],'ZXY')
    tilted.add(node);fleet.add(tilted)
  }
  return fleet
}
export class Cosmos{
  readonly field=new StructureField()
  works:Architecture
  yards:Shipyards
  city;collectors;fleet;ships
  group=new T.Group()
  constructor(metal:Shader){
    this.city=vesper(metal)
    this.collectors=collectors(metal)
    this.fleet=orbitFleet(metal)
    this.ships=armada(metal)
    this.yards=new Shipyards(metal)
    this.ships.add(this.yards.root)
    this.group.add(...this.city,...this.collectors,this.fleet,this.ships)
    this.field.add(this.city[0]);this.field.add(this.city[1],0);this.field.add(this.city[2],2)
    this.field.add(this.collectors[0]);this.field.add(this.collectors[1],0)
    this.field.add(this.ships)
    this.works=new Architecture(metal,this.field)
  }
  update(t:number,age:Age){
    this.city[1].visible=this.collectors[1].visible=age===0
    this.city[2].visible=age===2
    this.fleet.children.forEach((n,i)=>{n.children[0].rotation.y=t*[.0053,.0035,.0027][i]})
  }
}
