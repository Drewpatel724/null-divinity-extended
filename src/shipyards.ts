import * as T from 'three'
import {Forge,Mat as M,Pattern,q,shapes,spin} from './forge'
import {Age,V,Z,rng,tau} from './math'
import {hulls} from './hulls'

type Vec=T.Vector3
type Turn=T.Quaternion
type Piece={at:Vec,size:Vec,orient:Turn}
type Surface=Piece&{style:Finish,seed:number,back?:Piece}
enum Finish { Radiator, Hatch, Bridge, Dock, Nozzle, Ceramic, Tail }

// The drawing scale is one thousand units per ship length. +Z is aft,
// +Y is dorsal. All nine pressure hulls use the original flight poses.
const half=Math.PI/2
const portFace=(s:number,incline=0)=>q(0,s*half).multiply(q(-incline))
const upright=q(-half),down=q(half)
const turnZ=(angle:number)=>spin(Z,angle)
const radial=(a:number,r:number,z:number)=>V(-Math.sin(a)*r,Math.cos(a)*r,z)

// Convex, closed backing for each piece of armour. The same triangles
// cast sunlight, stop a suit and receive point impacts. Only the inlay on
// the flat face uses a different finish.
function casting(bevel=true){
  const v:number[]=[]
  const ring=(r:number,c:number,h:number)=>{
    const k=r-c
    return [V(k,r,h),V(-k,r,h),V(-r,k,h),V(-r,-k,h),
      V(-k,-r,h),V(k,-r,h),V(r,-k,h),V(r,k,h)]
  }
  const lower=ring(.5,.091,-.5),rim=ring(.5,.091,.35),upper=ring(.46,.068,.5)
  const tri=(a:Vec,b:Vec,c:Vec)=>v.push(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z)
  for(let i=1;i<7;i++){
    tri(upper[0],upper[i],upper[i+1])
    tri(lower[0],lower[i+1],lower[i])
  }
  const side=(a:Vec[],b:Vec[])=>{
    for(let i=0;i<8;i++){
      const j=(i+1)%8
      tri(a[i],a[j],b[j]);tri(a[i],b[j],b[i])
    }
  }
  if(bevel){side(lower,rim);side(rim,upper)}
  else side(lower,upper)
  const geom=new T.BufferGeometry()
  geom.setAttribute('position',new T.Float32BufferAttribute(v,3))
  geom.computeVertexNormals()
  return geom
}
const armour=casting(),plain=casting(false)

class Drydock{
  frame:Pattern
  fittings:Pattern
  inlay:Surface[]=[]
  private seed
  constructor(readonly index:number){
    this.frame=new Pattern(1834+89*index)
    this.fittings=new Pattern(6461+11*index)
    this.seed=rng(7152+index*47)
    this.prow()
    this.bridge()
    this.berth()
    this.stern()
    for(const s of [-1,1]){
      this.radiators(s)
      this.engine(s)
    }
  }
  // A flexible lead runs between two fixed compression nuts. Short
  // chords retain the curve in silhouette even against a bright sky.
  private hose(a:Vec,b:Vec,c:Vec,width:number,metal=M.Dark,count=6){
    let previous=a
    for(let k=1;k<=count;k++){
      const t=k/count
      const next=a.clone().multiplyScalar((1-t)**2).addScaledVector(b,2*t*(1-t)).addScaledVector(c,t*t)
      this.fittings.beam(previous,next,width,metal,'shaft')
      previous=next
    }
    this.fittings.beam(a,a.clone().lerp(b,.126),width*1.55,M.Brass,'shaft')
    this.fittings.beam(c,c.clone().lerp(b,.126),width*1.55,M.Steel,'shaft')
  }
  private plate(mode:Finish,at:Vec,size:Vec,orient:Turn,backing=0){
    const seed=this.seed(),d=this.fittings
    const point=(x:number,y:number,z:number)=>V(x,y,z).applyQuaternion(orient).add(at)
    // Fold the backing and the plate into a single convex part. A suit
    // can slide clear even when it materialises inside a pressure wall.
    const back={at:point(0,0,-backing*.5),size:V(size.x,size.y,size.z+backing),orient}
    this.inlay.push({at:point(0,0,size.z*.5),size:V(size.x*.92,size.y*.92,1),orient,style:mode,seed,back})
    // The studs and their ferrules sit directly on the gasket. A fleck
    // smaller than the contact mesh is free to disappear at a distance.
    const stud=orient.clone().multiply(down)
    const width=Math.min(2.28,Math.min(size.x,size.y)*.061)
    for(const x of [-1,1])for(const y of [-1,1]){
      const a=x*.395*size.x,b=y*.395*size.y
      d.put('shaft',mode===Finish.Radiator?M.Brass:M.Dark,point(a,b,size.z*.5),V(width,width*.64,width),stud)
      d.put('shaft',M.Steel,point(a,b,size.z*.5+width*.32),V(width*.55,width*.29,width*.55),stud)
    }
  }
  private prow(){
    const f=this.frame,d=this.fittings
    // A tapered pressure plug closes the rectangular spine but leaves
    // both spear tips and the long gaps between their stems unobstructed.
    f.put('flute',M.Steel,V(0,0,-408),V(83,44,130),upright)
    f.put('flute',M.Dark,V(0,0,-435),V(51,16,84),upright)
    this.plate(Finish.Bridge,V(0,0,-443),V(33,39,5),q(0,Math.PI))
    for(const s of [-1,1]){
      // The tips are separate assemblies, each with a windward cap,
      // crossed stays, and a longitudinal sensor rail.
      f.beam(V(s*74,22,-548),V(s*84,44,-295),5.4,M.Steel,'block',7)
      f.beam(V(s*94,2,-491),V(s*115,14,-261),5.4,M.Dark,'block',7.4)
      for(let j=0;j<3;j++){
        const z=-459+j*69
        f.beam(V(s*(77+j*3),29+j*6,z),V(s*(100+j*6),5+j*3,z-5),3.7,M.Brass)
        d.beam(V(s*(84+j*3),28+j*6,z-3),V(s*(104+j*6),6+j*3,z-12),1.35,M.Steel,'shaft')
        d.box(M.Dark,V(s*(74+j*4),30+j*6,z-6),V(9,8,21),q(-.09))
        d.box(M.Window,V(s*(74+j*4),34+j*6,z-6),V(3.5,1,12),q(-.09),.48)
      }
      d.beam(V(s*74,26,-546),V(s*84,48,-296),1.02,M.Brass,'shaft')
      this.hose(V(s*117,11,-268),V(s*132,38,-258),V(s*87,53,-242),2.13,M.Black)
      f.beam(V(s*24,38,-406),V(s*18,27,-442),4.2,M.Brass)
      d.beam(V(s*26,38,-406),V(s*20,27,-442),1.12,M.Window,'block',1.3)
      // Split ceramic shields are stepped to clear the two existing
      // brass rails. Each hinge pin crosses the seam in the next shield.
      const angles=[.52,.38,.27]
      for(let i=0;i<3;i++){
        const z=-237+85*i
        const tilt=angles[i],cap=turnZ(-s*tilt).multiply(upright)
        const x=87+6*i
        const service=i===(this.index+s+1)%3
        const at=V(s*x,52+.8*i,z)
        this.plate(service?Finish.Radiator:Finish.Ceramic,at,V(59+i*4,80,8.1),cap,29)
        const pivot=V(s*x,53+1.1*i,z+41)
        const axis=V(1,0,0).applyQuaternion(cap)
        const end=(k:number)=>pivot.clone().addScaledVector(axis,k)
        d.beam(end(-21),end(21),3.2,M.Rib,'shaft')
        for(const k of [-1,1])d.beam(end(k*14),end(k*20),4.72,M.Brass,'shaft')
        const rail=(a:number,b:number,h:number)=>V(a,b,h).applyQuaternion(cap).add(at)
        d.beam(rail(-29,33,5),rail(-29,-33,5),1.3,M.Rib,'shaft')
        d.beam(rail(29,33,5),rail(29,-33,5),1.3,M.Steel,'shaft')
        if(service){
          for(const k of [-1,1]){
            d.beam(rail(k*23,-34,6),rail(k*23,34,6),3.8,M.Dark,'shaft')
            d.box(M.Brass,rail(k*23,21,6),V(5.2,5.2,4.9),cap)
            d.box(M.Brass,rail(k*23,-21,6),V(5.2,5.2,4.9),cap)
          }
          for(let j=-2;j<=2;j++){
            const tilt=cap.clone().multiply(q(-.45+j*.032))
            d.box(M.Steel,rail(0,j*12,7.2),V(42,8.6,1.2),tilt)
            d.box(M.Rib,rail(0,j*12-3.7,9.13),V(39,1.2,1.55),tilt)
          }
          this.hose(rail(s*23,-29,6),rail(s*46,-32,19),rail(s*38,-5,-5),1.8,M.Dark)
        }
        if(i!==2)this.hose(rail(s*27,-18,5),rail(s*37,-39,13),rail(s*18,-54,6),1.65,M.Rib)
      }
      const rot=portFace(s,.19)
      const gate=V(s*141,26,-132)
      this.plate(Finish.Hatch,gate,V(152,37,7.4),rot,36)
      // Seal ring, radial lugs and a mechanical override. Dimensions
      // match the machined shoulder cut into the registry plate.
      const p=(x:number,y:number,z:number)=>V(33.84+x,y,3.7+z).applyQuaternion(rot).add(gate)
      d.band(p(0,0,.58),11.87,2.06,1.92,M.Dark,rot,8,1,-tau/16,tau-tau/16)
      d.band(p(0,0,1.46),11.4,.72,.86,M.Brass,rot,8,.949,-tau/16,tau-tau/16)
      for(let i=0;i<8;i++){
        const a=i*tau/8
        const lock=rot.clone().multiply(turnZ(a))
        d.box(M.Steel,p(-12.22*Math.sin(a),12.22*Math.cos(a),1.26),V(3.14,4.84,1.6),lock)
        d.box(M.Black,p(-12.22*Math.sin(a),12.22*Math.cos(a),2.16),V(1.92,2.79,.61),lock)
      }
      for(const y of [-1,1]){
        d.box(M.Rib,p(-3.8,y*4.91,.74),V(2.8,3.1,1.89),rot)
        d.beam(p(-3.8,y*4.91,1.2),p(-3.8,y*4.1,3.71),1.21,M.Steel,'shaft')
      }
      d.beam(p(-3.8,4.26,3.71),p(-3.8,-4.26,3.71),1.53,M.Gold,'shaft')
      d.box(M.Steel,p(4.21,4.52,.61),V(5.51,2.86,1.34),rot)
      d.box(M.Dark,p(4.21,4.52,1.46),V(4.27,1.61,.76),rot)
      d.box(M.Window,p(4.21,4.52,1.89),V(2.74,.49,.28),rot,.6)
      this.hose(p(11,-7.8,.18),p(21,-16,5.7),p(28,-14,.1),1.21,M.Rib)
      d.beam(p(-36,12,.75),p(-12,12,.75),1.41,M.Brass,'shaft')
      this.plate(Finish.Ceramic,V(s*135,-26,-139),V(128,31,8.1),portFace(s,-.25))
      // A cap over the flush join between the original longitudinal brass
      // strip and the inhabited deck. Keep the central pilot light proud.
      d.box(M.Brass,V(s*135.09,0,-31),V(1.09,32.4,101))
      for(const y of [-1,1])d.box(M.Dark,V(s*136.1,y*12,-31),V(2.23,2.68,102))
      this.hose(V(s*147,17,-61),V(s*178,43,-28),V(s*142,24,11),2.12,M.Brass)
      this.hose(V(s*142,9,-46),V(s*181,22,-47),V(s*162,6,33),2.32,M.Rib)
      for(const y of [-1,1]){
        const a=V(s*142,8*y,-212),b=V(s*142,8*y,-54)
        d.beam(a,b,1.91,M.Brass,'shaft')
      }
      for(let i=0;i<5;i++){
        const z=-199+i*30
        d.box(M.Dark,V(s*137,-10,z),V(5,8,12),q(-.27))
        d.box(M.Brass,V(s*140,-10,z),V(1.8,7,6.5),q(-.27))
      }
      for(let i=0;i<3;i++){
        const z=-220+i*67
        d.beam(V(s*116,30,z),V(s*84,56,z-11),2.11,M.Rib,'shaft')
      }
      // Pressure doors on the opposite side of the spine.
      this.plate(Finish.Ceramic,V(s*27,-67,-183),V(48,140,9),turnZ(s*.22).multiply(down))
    }
  }
  private stern(){
    const f=this.frame,d=this.fittings
    f.put('flute',M.Steel,V(0,0,477),V(87,31,132),down)
    this.plate(Finish.Tail,V(0,0,494),V(48,74,11),q())
    for(const s of [-1,1]){
      const side=V(33*s,0,426)
      this.plate(Finish.Ceramic,side,V(85,73,9),portFace(s))
      f.beam(V(s*46,48,399),V(s*25,34,487),7.2,M.Dark,'block',13)
      f.beam(V(s*46,-48,399),V(s*25,-34,487),7.2,M.Dark,'block',13)
      for(const y of [-1,1]){
        d.beam(V(s*50,y*47,396),V(s*29,y*34,493),3.6,M.Steel,'shaft')
        d.put('shaft',M.Amber,V(s*21,y*35,499),V(2.6,2,2.6),down,.81)
        this.hose(V(s*38,y*26,444),V(s*67,y*31,444),V(s*65,y*19,410),2.72,M.Brass)
      }
      d.box(M.Black,V(s*24,0,500),V(4,52,3))
      for(let j=0;j<4;j++){
        d.box(M.Steel,V(s*22,j*14-21,503),V(8,5,4))
        d.box(M.Window,V(s*22,j*14-21,505),V(2.1,.8,2),q(),.56)
      }
    }
    d.band(V(0,0,501),15.6,2.2,3.86,M.Brass,q(),16)
    d.band(V(0,0,501.8),13.8,1.5,4.52,M.Dark,q(),16)
  }
  private bridge(){
    const f=this.frame,d=this.fittings
    // Recess the control gallery beneath the old tilted mast.
    const front=q(0,Math.PI).multiply(q(-.22))
    this.plate(Finish.Bridge,V(0,134,216),V(95,25,15),front)
    f.box(M.Steel,V(0,149,230),V(104,5.6,48),q(.043))
    f.box(M.Dark,V(0,120,227),V(101,4.1,45))
    f.box(M.Rib,V(0,111,231),V(63,14,37))
    for(const s of [-1,1]){
      this.plate(Finish.Bridge,V(s*44,134,236),V(36,24,10),portFace(s,.113))
      f.beam(V(s*36,119,215),V(s*19,65,179),7.6,M.Steel,'block',12)
      f.beam(V(s*37,119,233),V(s*21,81,263),6.2,M.Rib,'block',7.7)
      const stance=q(.39,0,0)
      f.put('shaft',M.Dark,V(s*18,174,264),V(7.2,47,7.2),stance)
      d.put('shaft',M.Brass,V(s*18,201,275),V(2.6,16,2.6),stance)
      d.put('shaft',M.Amber,V(s*18,210,279),V(1.9,5,1.9),stance,.86)
      for(let j=0;j<3;j++){
        d.box(M.Steel,V(s*32,155+3*j,224),V(26,1.4,12))
        d.box(M.Dark,V(s*48,134,226+j*11),V(3.6,23,1.43))
      }
      for(let j=0;j<4;j++){
        const x=s*(10+9*j)
        d.box(M.Steel,V(x,134,208.3),V(1.1,24,1.9),q(.22))
        d.box(M.Window,V(x-2*s,145,206),V(3.1,.57,2),q(),.61)
      }
      d.beam(V(s*40,146,246),V(s*14,199,275),1.15,M.Gold,'shaft')
      this.hose(V(s*41,114,228),V(s*43,90,201),V(s*22,79,213),2.6,M.Rib)
      this.hose(V(s*31,114,213),V(s*46,77,176),V(s*22,76,177),1.48,M.Brass)
      d.beam(V(s*32,116,211),V(s*16,62,173),1.31,M.Steel,'shaft')
      d.beam(V(s*45,151,214),V(s*45,151,247),2.1,M.Brass)
      d.beam(V(s*45,159,214),V(s*45,159,247),.72,M.Steel,'shaft')
      for(let j=0;j<6;j++){
        const t=j/5
        d.beam(V(s*(23+t*14),72+t*43,183+t*29),V(s*(14+t*14),72+t*43,183+t*29),1,M.Brass)
        d.box(M.Dark,V(s*45,155,215+6*j),V(.85,8,.85))
      }
      d.beam(V(s*17,201,275),V(s*6,253,297),.75,M.Rib,'shaft')
    }
    f.put('bar',M.Steel,V(0,196,274),V(49,5.3,41),q(.34))
    d.put('shaft',M.Dark,V(0,199,275),V(46,3.4,39),q(.34))
    d.put('shaft',M.Brass,V(0,201,275),V(44,1.6,38),q(.34))
    d.beam(V(-47,159,206),V(47,159,206),.71,M.Steel,'shaft')
    for(let i=-4;i<=4;i++)d.box(M.Dark,V(11*i,155,206),V(.86,8,.86))
    for(let j=0;j<5;j++)d.box(M.Rib,V(0,106+j*3.14,213),V(65,1,11))
  }
  private radiators(s:number){
    const f=this.frame,d=this.fittings
    // The manifolds wrap the existing radial teeth. Each leaf has two
    // faces folded back at the hot edge, with a continuous coolant pipe.
    const z0=82,z1=377,spacing=(z1-z0)/4
    const mid=(z1+z0)*.5
    f.box(M.Steel,V(s*220,7,mid),V(7,8,z1-z0+6))
    f.box(M.Rib,V(s*241,63,mid),V(10,6,z1-z0+1))
    f.box(M.Rib,V(s*239,-50,mid),V(10,6,z1-z0))
    d.put('shaft',M.Brass,V(s*226,7,mid),V(4.15,z1-z0,4.15),upright)
    d.put('shaft',M.Black,V(s*226,3.4,mid),V(2.17,z1-z0,2.17),upright)
    // Return and supply lines straddle the sloping outriggers. Their
    // mounts occur at the transverse bulkheads, clear of the open slots.
    d.put('shaft',M.Dark,V(s*184,39.5,mid),V(4.17,z1-z0,4.17),upright)
    d.put('shaft',M.Brass,V(s*193,44,mid),V(2.49,z1-z0,2.49),upright)
    for(let j=0;j<4;j++){
      const z=z0+(j+.5)*spacing
      this.plate(Finish.Radiator,V(s*232,35,z),V(spacing-4.9,56,4.4),portFace(s,-.397))
      this.plate(Finish.Radiator,V(s*231,-21,z),V(spacing-4.9,56,4.4),portFace(s,.344))
      d.box(M.Dark,V(s*226,7,z),V(6.9,11,8))
      d.box(j===0?M.Window:M.Brass,V(s*230,7,z),V(1.7,4.1,4.1),q(),.44)
      d.beam(V(s*239,66,z-25),V(s*239,66,z+25),2.6,M.Brass,'shaft')
      d.beam(V(s*237,-52,z-25),V(s*237,-52,z+25),2.2,M.Rib,'shaft')
      d.put('shaft',M.Steel,V(s*184,39.5,z),V(6.3,28,6.3),upright)
      for(const k of [-1,1]){
        d.put('shaft',M.Brass,V(s*184,39.5,z+k*13),V(8.7,3.2,8.7),upright)
        d.beam(V(s*168,34,z+k*23),V(s*234,59,z-k*29),1.72,k===1?M.Rib:M.Steel,'shaft')
      }
      this.hose(V(s*193,44,z+6),V(s*227,79,z+31),V(s*240,62,z+22),1.65,M.Dark,4)
      if(j%2===this.index%2){
        this.hose(V(s*245,63,z-17),V(s*269,58,z-8),V(s*224,7,z+21),1.45,M.Dark)
        this.hose(V(s*224,7,z+21),V(s*264,-30,z+17),V(s*240,-52,z+12),1.45,M.Brass)
      }
    }
    for(let i=0;i<=4;i++){
      const z=z0+i*spacing
      const top=V(s*242,61,z),rim=V(s*223,7,z),foot=V(s*240,-50,z)
      f.beam(V(s*156,21,z),top,6.5,M.Steel,'block',9)
      f.beam(V(s*157,-17,z),foot,5.4,M.Dark,'block',7)
      f.beam(top,rim,4,M.Steel)
      f.beam(foot,rim,4,M.Dark)
      d.beam(V(s*177,36,z),V(s*198,46,z),5.4,M.Rib,'block',6.2)
      d.beam(V(s*181,34,z),V(s*163,41,z),3.6,M.Dark,'block',6.7)
      d.beam(V(s*168,42,z),V(s*238,65,z),2.6,M.Brass,'shaft')
      d.beam(top.clone().add(V(s*3,0,0)),rim.clone().add(V(s*3,0,0)),1.4,M.Brass,'shaft')
      d.box(M.Steel,V(s*226,7,z),V(10.2,12.1,6.3))
      for(const sign of [-1,1]){
        d.box(M.Gold,V(s*226,7+sign*4,z),V(11.2,1.17,7.1))
        d.box(M.Dark,V(s*242,6+sign*56,z),V(12.2,11,9.6))
      }
      if(i===0||i===4){
        f.beam(V(s*147,0,z),rim,8.1,M.Rib)
        d.beam(V(s*172,0,z),top,1.9,M.Steel,'shaft')
        d.beam(V(s*172,0,z),foot,2.4,M.Brass,'shaft')
        for(const h of [-1,1])this.hose(V(s*174,21*h,z),V(s*246,16*h,z+(i?-11:11)),V(s*242,6+54*h,z),2.17,h<0?M.Dark:M.Brass)
      }
    }
  }
  private engine(s:number){
    const f=this.frame,d=this.fittings
    const core=V(s*102,0,0)
    const p=(a:number,r:number,z:number)=>radial(a,r,z).add(core)
    // Twelve fixed stator shoes, a cooled throat and a second set of
    // vanes inside. The old drive glow remains buried in the chamber.
    f.put('bar',M.Dark,p(0,0,440),V(81,8,81),down)
    this.inlay.push({at:p(0,0,444),orient:q(),size:V(77.4,77.4,1),style:Finish.Nozzle,seed:this.seed()})
    d.band(p(0,0,445.6),37.9,1.8,3.2,M.Brass,q(),24,.97)
    d.band(p(0,0,439),54,2.17,3.04,M.Dark,q(),24,1.01)
    d.band(p(0,0,419),54,2.03,2.67,M.Brass,q(),24,1.01)
    const n=12
    for(let j=0;j<n;j++){
      const a=tau*j/n,r=turnZ(a)
      f.box(j%3?M.Steel:M.Rib,p(a,46,430),V(24,12,39),r)
      f.box(j%3?M.Dark:M.Steel,p(a,45,451),V(21,10.2,8.3),r)
      d.box(M.Brass,p(a,45,455.2),V(16,2.15,1.6),r)
      d.box(M.Rib,p(a,53,428),V(8.4,3.7,32),r)
      d.box(M.Steel,p(a,54,421),V(12.2,4.1,4),r)
      d.box(M.Dark,p(a,54,436),V(12.2,4.1,4),r)
      d.box(M.Black,p(a,45,455.7),V(6.7,4.2,1.2),r)
      d.box(M.Brass,p(a,45,456.3),V(3.7,2.1,1.04),r)
      d.beam(p(a-.13,52.1,422),p(a-.13,52.1,436),2.6,M.Dark,'shaft')
      d.beam(p(a-.13,52.1,434),p(a-.13,51.2,449),1.68,M.Steel,'shaft')
      d.beam(p(a+.142,50,451),p(a+.142,42.6,451),2.54,M.Brass,'shaft')
      const foot=p(a,41,453),mid=p(a+.092,33.5,449),tip=p(a+.24,26.4,446)
      d.beam(foot,mid,7.1,M.Rib,'block',3.87)
      d.beam(mid,tip,5,M.Steel,'block',3.6)
      d.beam(p(a,41,454.4),p(a+.17,30,449.32),1.14,M.Gold,'shaft')
      d.put('shaft',M.Dark,p(a-.14,45,455.5),V(3.8,2,3.8),down)
      d.put('shaft',M.Gold,p(a-.14,45,456.4),V(2.2,1.2,2.2),down)
      if(j%3===0){
        const a1=p(a+.08,51,389),a2=p(a+.08,60,405),a3=p(a+.08,60,436)
        d.beam(a1,a2,3.25,M.Brass,'shaft')
        d.beam(a2,a3,3.25,M.Brass,'shaft')
        d.beam(a3,p(a+.08,51,446),3.25,M.Steel,'shaft')
        this.hose(p(a-.08,54,425),p(a+.31,69,436),p(a+.53,53,448),1.37,M.Black,5)
        d.box(M.Amber,p(a+.07,47.5,455.68),V(4.4,.77,1.9),r,.59)
      }
    }
    for(let j=0;j<4;j++){
      const a=tau*(j+.5)/4
      f.beam(p(a,47,413),p(a,61,368),7.9,M.Brass,'block',10.6)
    }
    f.beam(p(-s*half,41,394),V(s*174,0,357),12.2,M.Rib)
  }
  private berth(){
    const f=this.frame,d=this.fittings
    // An open maintenance cradle rides on the ventral pressure spine.
    // Its central vertical approach stays wider than a suited pilot.
    this.plate(Finish.Dock,V(0,-77,112),V(121,214,34),down)
    this.plate(Finish.Ceramic,V(0,-75,276),V(85,99,16),down)
    f.band(V(0,-96,112),32.1,5.8,5.8,M.Rib,down,16,.976)
    d.band(V(0,-99,112),33.3,1.4,2.3,M.Brass,down,24,.92)
    d.band(V(0,-98,112),28.4,2.8,4.6,M.Steel,down,24,.991)
    d.band(V(0,-94.9,112),15.6,1.08,2.22,M.Dark,down,20,.977)
    d.band(V(0,-95.8,112),15.9,.58,.92,M.Steel,down,20,.94)
    for(let j=0;j<5;j++){
      const a=j*tau/5-half,r=down.clone().multiply(turnZ(a))
      const p=(l:number,h:number)=>V(0,l,h).applyQuaternion(r).add(V(0,-94,112))
      d.box(M.Rib,p(15.9,1.18),V(4,8.1,2.91),r)
      d.box(M.Brass,p(16.3,2.76),V(2.86,4.1,1.48),r)
      d.put('shaft',M.Steel,p(13.3,2.81),V(1.88,1.06,1.88))
    }
    for(let j=0;j<12;j++){
      const a=(j+.5)*tau/12,r=down.clone().multiply(turnZ(a))
      const p=(l:number,h:number)=>V(0,l,h).applyQuaternion(r).add(V(0,-94,112))
      d.box(M.Steel,p(30.3,6),V(5.7,10,5.8),r)
      d.box(M.Black,p(30.3,9),V(3.2,8,2.5),r)
      d.box(j%3?M.Brass:M.Amber,p(33,10.1),V(3,2.8,1.33),r,.57)
      d.beam(p(30.3,5.2),p(21.5,2),1.71,M.Brass,'shaft')
    }
    for(const s of [-1,1]){
      for(const z of [34,190]){
        f.put('shaft',M.Dark,V(s*19,-98,z),V(11,33,11),q(0,0,half))
        d.put('shaft',M.Brass,V(s*19,-98,z),V(11.8,3.4,11.8),q(0,0,half))
        d.put('shaft',M.Steel,V(s*9,-98,z),V(12.7,3.4,12.7),q(0,0,half))
        this.hose(V(s*32,-101,z),V(s*48,-110,z+8),V(s*43,-97,z+18),1.88,M.Rib)
      }
      this.hose(V(s*39,-97,55),V(s*54,-124,86),V(s*26,-132,95),1.98,M.Black)
      this.hose(V(s*28,-132,128),V(s*55,-145,165),V(s*53,-108,181),1.61,M.Brass)
      f.box(M.Steel,V(s*56,-98,112),V(10,17,222))
      f.box(M.Rib,V(s*47,-100,112),V(8,10,204))
      d.box(M.Brass,V(s*48,-105.9,112),V(3.4,2.2,203))
      for(let j=0;j<4;j++){
        const z=21+j*60
        const shoulder=V(s*58,-104,z)
        f.beam(V(s*97,-37,z),shoulder,7,M.Steel,'block',11)
        f.beam(V(s*69,-92,z),V(s*49,-119,z),9,M.Rib,'block',10)
        f.box(M.Steel,V(s*49,-118,z),V(14,9,12))
        d.box(M.Dark,V(s*48,-123,z),V(12,4.9,8.8))
        d.box(M.Window,V(s*48,-126,z),V(6,1.7,3.1),q(),.57)
        d.beam(V(s*78,-68,z+7),V(s*55,-113,z+7),3.4,M.Brass,'shaft')
        d.beam(V(s*78,-68,z-6),V(s*61,-99,z-6),2.6,M.Dark,'shaft')
        if(j===1||j===2){
          const elbow=V(s*30,-130,z)
          f.beam(V(s*49,-118,z),elbow,5.1,M.Brass)
          d.beam(V(s*48,-117,z+4),V(s*31,-126,z+4),2.62,M.Steel,'shaft')
          d.beam(V(s*48,-117,z-4),V(s*31,-126,z-4),2.62,M.Steel,'shaft')
          d.beam(elbow,V(s*24,-128,112+(j===1?-12:12)),4.7,M.Steel)
          d.put('shaft',M.Rib,elbow,V(8,8,8),q(0,0,half))
          d.put('shaft',M.Cyan,elbow.clone().add(V(-s*4.46,0,0)),V(4.5,1.6,4.5),q(0,0,half),.55)
        }
      }
      for(let j=0;j<8;j++){
        const z=24+j*25
        d.box(M.Black,V(s*43,-101,z),V(5,5,18))
        d.box(M.Amber,V(s*41,-103,z),V(2,3.1,9),q(),.59)
        d.box(M.Dark,V(s*62,-95,z),V(6,14,7),q(.31))
      }
    }
  }
}

// This free inspection head is smaller than the load-bearing members in
// the field. The fixed cranks and its entire docking rail are solid.
function inspectionHead(){
  const d=new Pattern(356)
  d.box(M.Black,V(),V(.82,.54,1.43))
  d.box(M.Porcelain,V(0,-.24,-.12),V(.94,.2,1.06))
  d.box(M.Rib,V(0,-.235,.543),V(.74,.124,.218))
  for(let k=0;k<4;k++)d.box(M.Dark,V(0,-.342,.156+.058*k),V(.64,.027,.032))
  d.put('shaft',M.Brass,V(0,-.38,-.19),V(.57,.19,.57))
  d.put('shaft',M.Glass,V(0,-.48,-.19),V(.46,.063,.46))
  d.put('shaft',M.Dark,V(0,-.515,-.19),V(.26,.064,.26))
  d.put('shaft',M.Cyan,V(0,-.543,-.19),V(.163,.022,.163),q(),.61)
  d.put('shaft',M.White,V(-.021,-.56,-.212),V(.042,.016,.042),q(),.79)
  d.put('shaft',M.Rib,V(0,.26,-.22),V(.41,.13,.41))
  d.box(M.Brass,V(0,.15,.28),V(.52,.333,.55))
  d.box(M.Dark,V(0,.29,.28),V(.437,.096,.414))
  for(const s of [-1,1]){
    d.box(M.Dark,V(s*.365,-.344,-.217),V(.055,.064,.62))
    d.box(M.Gold,V(s*.365,-.375,-.313),V(.09,.046,.154))
    d.box(M.Steel,V(s*.198,-.067,-.716),V(.302,.287,.066))
    d.box(M.Dark,V(s*.198,-.102,-.759),V(.22,.134,.029))
    d.box(M.Window,V(s*.198,-.098,-.774),V(.132,.032,.009),q(),.51)
    d.put('shaft',M.Dark,V(s*.49,0,0),V(.29,1.72,.29),upright)
    for(const k of [-1,1]){
      d.put('shaft',M.Rib,V(s*.49,0,.818*k),V(.306,.081,.306),upright)
      d.put('shaft',M.Gold,V(s*.49,0,.69*k),V(.37,.19,.37),upright)
      d.put('shaft',M.White,V(s*.49,0,.86*k),V(.12,.04,.12),upright,.53)
    }
    d.box(M.Steel,V(s*.59,0,0),V(.22,.45,.77))
    d.box(M.Amber,V(s*.71,-.08,.01),V(.046,.071,.62),q(),.76)
    d.beam(V(s*.42,.08,-.47),V(s*.68,.19,-.83),.085,M.Brass)
    d.beam(V(s*.68,.19,-.83),V(s*.35,.22,-1.09),.062,M.Steel)
  }
  return d.list
}
const tender=inspectionHead()
function serviceArm(){
  const d=new Pattern(619)
  d.box(M.Dark,V(.02,.06,-.28),V(.125,.166,.67),q(.18))
  d.put('shaft',M.Gold,V(.018,.13,-.572),V(.204,.194,.204),q(0,0,half))
  d.beam(V(.018,.13,-.572),V(.018,.44,-.799),.108,M.Rib)
  d.beam(V(.018,.418,-.782),V(.018,.52,-.857),.063,M.Steel,'shaft')
  d.put('shaft',M.White,V(.018,.52,-.857),V(.081,.063,.081),q(),.53)
  return d.list
}
const arm=serviceArm()
const headPipes=[...arm,...tender].filter(p=>p.shape==='shaft').length
const headBars=arm.length+tender.length-headPipes

type Stamp={frame:T.Matrix4,at:Vec,r:number,paint:T.Color}
type Face=Stamp&{normal:Vec,back?:Stamp}
type Trim=Stamp&{pipe:boolean,weight:number}
type Unit={
  model:T.Matrix4,inverse:T.Matrix4,origin:Vec,span:number,range:number,index:number
  skins:Face[],trim:Trim[]
}
const stamp=(o:Piece,model:T.Matrix4,r:number,g:number,b:number):Stamp=>{
  const frame=new T.Matrix4().compose(o.at,o.orient,o.size).premultiply(model)
  return {frame,at:o.at,r:o.size.length()*.511,paint:new T.Color().setRGB(r,g,b)}
}
const cinema=[278,468,398] as const
const mobile=[76,131,89] as const
// A narrow run of pipe should vanish on projected width, even if its
// bounding sphere covers half the deck. Preserve the real sphere for
// testing frustum edges.
function detailWeight(size:Vec){
  const {x,y,z}=size
  const breadth=x+y+z-Math.max(x,y,z)
  return Math.min(.26*size.lengthSq(),.36*breadth*breadth)
}

// A sphere projected wholly through one of the three opaque spine boxes
// cannot show through from this side. Evaluate at the closest point on
// its sightline in box coordinates, shrinking the sphere along the cone.
// The original pressure bodies have no holes in these inner volumes.
function hidden(at:Vec,r:number,eye:Vec,x:number,z:number,w:number,h:number,l:number){
  const dx=eye.x-at.x,dy=eye.y-at.y,dz=eye.z-at.z
  const px=at.x-x,pz=at.z-z
  const a=dx/(w*w),b=dy/(h*h),c=dz/(l*l)
  const t=-(px*a+at.y*b+pz*c)/(dx*a+dy*b+dz*c+1e-7)
  if(t<0||t>1)return false
  const margin=r*(1-t)
  return Math.abs(px+t*dx)+margin<w&&Math.abs(at.y+t*dy)+margin<h&&Math.abs(pz+t*dz)+margin<l
}

class Bin extends T.InstancedMesh<T.BufferGeometry,T.ShaderMaterial>{
  constructor(geometry:T.BufferGeometry,material:T.ShaderMaterial,max:number,name:string){
    super(geometry,material,max)
    this.name='Armada • '+name
    this.count=0
    this.frustumCulled=false
    this.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.instanceColor=new T.InstancedBufferAttribute(new Float32Array(max*3),3).setUsage(T.DynamicDrawUsage)
  }
  addPart(frame:T.Matrix4,paint:T.Color){
    if(this.count===this.instanceMatrix.count)return
    this.setMatrixAt(this.count,frame)
    this.setColorAt(this.count++,paint)
  }
  commit(){
    this.visible=this.count>0
    if(!this.visible)return
    const commit=(buffer:T.InstancedBufferAttribute)=>{
      buffer.clearUpdateRanges()
      buffer.addUpdateRange(0,this.count*buffer.itemSize)
      buffer.needsUpdate=true
    }
    commit(this.instanceMatrix)
    commit(this.instanceColor!)
  }
}

export class Shipyards{
  readonly root=new T.Group()
  readonly surface:Bin
  private sheets:T.InstancedMesh
  private fairings:Bin
  private bars:Bin
  private pipes:Bin
  private units:Unit[]=[]
  private view=new T.Matrix4()
  private clip=new T.Matrix4()
  private bounds=new T.Frustum()
  private observer=V()
  private offset=V()
  private mech=new T.Matrix4()
  private tool=new T.Matrix4()
  private piece=new T.Matrix4()
  private rotation=new T.Quaternion()
  private euler=new T.Euler()
  private scale=V()
  private color=new T.Color()

  constructor(metal:T.ShaderMaterial){
    this.root.name='Armada • repair yards'
    const chassis=new Forge(metal),castings:Stamp[]=[]
    for(const [index,[origin,length,rotation]] of hulls.entries()){
      const craft=new Drydock(index),span=length/1000
      chassis.stamp(craft.frame,origin,rotation,span)
      const model=new T.Matrix4().compose(origin,rotation,V(span,span,span))
      const skins=craft.inlay.map(p=>{
        const back=p.back&&stamp(p.back,model,M.Steel,.63+.26*p.seed,1)
        if(back)castings.push(back)
        return {...stamp(p,model,p.style,index+1,p.seed),normal:Z.clone().applyQuaternion(p.orient),back}
      })
      const trim=craft.fittings.list.map(p=>({...stamp(p,model,p.mat,p.variation,p.energy),pipe:p.shape==='shaft',weight:detailWeight(p.size)}))
      trim.sort((a,b)=>b.weight-a.weight)
      this.units.push({origin,span,index,range:0,model,inverse:model.clone().invert(),skins,trim})
    }

    const sheets=new T.InstancedMesh(armour,metal,castings.length)
    sheets.name='Armada • bellows and thermal shields'
    castings.forEach(({frame,paint},i)=>{sheets.setMatrixAt(i,frame);sheets.setColorAt(i,paint)})
    sheets.computeBoundingSphere()
    this.sheets=sheets
    this.root.add(chassis.bake('Armada • manifold and cradle'),sheets)

    // These instance streams are empty at field registration.
    // Every substantial fitting above retains a permanent frame, even if
    // motion or occlusion compacts the matrices sent to the renderer.
    this.fairings=new Bin(plain,metal,84,'lightweight cladding')
    this.surface=new Bin(new T.PlaneGeometry(1,1),metal,cinema[0],'surface finish')
    this.bars=new Bin(shapes.block,metal,cinema[1],'gaskets and clamps')
    this.pipes=new Bin(shapes.shaft,metal,cinema[2],'fasteners and pipes')
    this.root.add(this.fairings,this.surface,this.bars,this.pipes)
  }

  private inspect(u:Unit,t:number,age:Age){
    const phase=t*(age===0?.82:.39)+u.index*2.357
    const rail=this.offset.set(3.9*Math.sin(phase*.87),-122+2.5*Math.cos(phase*.71),111+12*Math.sin(phase))
    if(this.observer.distanceTo(rail)*u.span>59||!this.bounds.intersectsSphere(this.sphere(rail,1.32/u.span)))return
    this.euler.set(.086*Math.cos(phase),.29*Math.sin(phase*.74),.046*Math.sin(phase*.67))
    this.rotation.setFromEuler(this.euler)
    this.mech.compose(rail,this.rotation,this.scale.setScalar(1/u.span)).premultiply(u.model)
    this.parts(tender,this.mech)
    this.euler.set(.23+.37*Math.sin(phase*1.93),.48*Math.cos(phase*1.37),.02)
    this.rotation.setFromEuler(this.euler)
    this.tool.compose(this.offset.set(0,.243,-.202),this.rotation,this.scale.setScalar(1)).premultiply(this.mech)
    this.parts(arm,this.tool)
  }
  private parts(parts:Pattern['list'],model:T.Matrix4){
    for(const p of parts){
      const bin=p.shape==='shaft'?this.pipes:this.bars
      this.piece.compose(p.at,p.orient,p.size).premultiply(model)
      bin.addPart(this.piece,this.color.setRGB(p.mat,p.variation,p.energy))
    }
  }
  private volume=new T.Sphere()
  private sphere(p:Vec,r:number){return this.volume.set(p,r)}

  update(t:number,age:Age,camera:T.Camera,coarse:boolean){
    const {surface,bars,pipes,fairings,observer,bounds}=this
    this.sheets.visible=!coarse
    surface.count=bars.count=pipes.count=fairings.count=0
    this.view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    for(const u of this.units)u.range=u.origin.distanceTo(camera.position)-u.span*579
    this.units.sort((a,b)=>a.range-b.range)
    const caps=coarse?mobile:cinema
    const area=coarse?.00029:.000052
    for(const u of this.units){
      if(u.range>(coarse?238:542))break
      bounds.setFromProjectionMatrix(this.clip.multiplyMatrices(this.view,u.model))
      if(!bounds.intersectsSphere(this.sphere(this.offset.setScalar(0),602)))continue
      observer.copy(camera.position).applyMatrix4(u.inverse)
      for(const face of u.skins){
        this.offset.subVectors(observer,face.at)
        const facing=this.offset.dot(face.normal),d=this.offset.lengthSq()
        // Keep the exact contact surface and drop only the edge bevel on
        // reduced hardware. The mobile batch is bounded across all ships.
        if(coarse&&face.back){
          const {back}=face,rangeSq=d*u.span*u.span
          if(rangeSq>225*225||rangeSq>76*76&&(facing<-.71*face.r||d*area>face.r*face.r))continue
          if(fairings.count>=fairings.instanceMatrix.count||!bounds.intersectsSphere(this.sphere(back.at,back.r)))continue
          fairings.addPart(back.frame,back.paint)
        }
        if(surface.count>=caps[0]||facing<=0||d*area>face.r*face.r)continue
        if(bounds.intersectsSphere(this.sphere(face.at,face.r)))surface.addPart(face.frame,face.paint)
      }
      if(u.range>(coarse?47:89))continue
      if(bars.count<=caps[1]-headBars&&pipes.count<=caps[2]-headPipes)this.inspect(u,t,age)
      const cutoff=(coarse?47:89)/u.span,near=(coarse?16:29)/u.span
      // Spend the shared budget on the point of inspection before the
      // rest of the hull, then on wide details before individual studs.
      for(let zone=0;zone<2;zone++){
        for(const detail of u.trim){
          const bin=detail.pipe?pipes:bars
          if(bin.count>=caps[detail.pipe?2:1])continue
          const {at,r}=detail,d=observer.distanceToSquared(at)
          if((d<near*near)!==(zone===0)||d>cutoff*cutoff)continue
          if(detail.weight<d*(coarse?.000069:.0000079))continue
          if(!bounds.intersectsSphere(this.sphere(at,r)))continue
          if(!coarse&&(hidden(at,r,observer,0,40,31,55,435)||hidden(at,r,observer,110,150,24.5,46.5,230)||
             hidden(at,r,observer,-110,150,24.5,46.5,230)))continue
          bin.addPart(detail.frame,detail.paint)
        }
      }
    }
    fairings.commit();surface.commit();bars.commit();pipes.commit()
  }
}
