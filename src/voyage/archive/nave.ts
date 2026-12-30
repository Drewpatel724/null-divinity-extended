import * as T from 'three'
import {q,spin} from '../../forge'
import {V,X,Y,Z,rng,tau} from '../../math'
import {M,Carve,polar} from '../parallax/stonework'
import {torso} from '../parallax/suit'
import {BRANCH,SPINE,type Fragment} from './fold'

type Vec=T.Vector3
type Material=T.ShaderMaterial
const flat=q(Math.PI/2),half=tau*.5
function lug(f:Carve,a:number,r:number,w:number,l:number,z:number,m:M=M.Brass){
  f.put('slab',m,polar(a,r,z),V(w,l,1.36),spin(Z,a))
}
function nut(f:Carve,p:Vec,s:number){
  f.put('hex',M.Brass,p,V(s,.31,s),flat)
  f.put('hex',M.Gold,p.clone().add(Z.clone().multiplyScalar(.23)),V(s*.63,.14,s*.63),flat)
  f.box(M.Pitch,p.clone().add(Z.clone().multiplyScalar(.36)),V(s*.08,s*.47,.062),spin(Z,p.x))
}

// Broken translations cast by one outsized wristwatch. The deeply cut
// chapter ring, bevelled hour markers and suspension bridge are solid.
function setting(mat:Material){
  const f=new Carve(7429)
  f.rim(74.3,11.16,9.6,-1,M.Slate,104,1.007)
  f.rim(70.4,3.47,12.23,0,M.Steel,128)
  f.fine=true
  f.rim(79.43,3.19,9.02,-1,M.Brass,96,.988)
  f.rim(72.24,1.21,4.86,4.92,M.Gold,96)
  f.fine=false
  f.rim(68.89,.47,2.07,1.08,M.Live,120,.996)
  f.rim(71.31,.35,2.18,5.722,M.Live,120,.93)
  f.fine=true
  f.rim(78.5,1.28,.47,4.88,M.Gold,120,.971)
  f.rim(76.64,.33,.31,5.44,M.Brass,120)
  for(let i=0;i<60;i++){
    const a=i*tau/60
    const main=i%5===0
    const bent=i===7||i===22||i===23||i===46
    const lift=bent?4.1:f.r(.1,.42)
    const t=a+(bent?.037:0)
    const R=spin(Z,t)
    f.fine=!main
    lug(f,t,main?78.3:77.2,main?6.5:5.43,main?9.4:4.94,4.15+lift,M.Slate)
    lug(f,t,main?77.52:76.3,main?5.42:4.96,main?8.73:4.16,4.86+lift,main?M.Gold:M.Steel)
    f.fine=false
    if(main){
      f.put('taper',M.Pearl,polar(t,73.13,6.22+lift),V(3.87,9.85,1.89),R.clone().multiply(q(0,0,half)))
      f.put('prism',M.Live,polar(t,74.58,7.5+lift),V(1.33,6.01,1.2),R,.84)
    }else f.box(M.Live,polar(t,74.81,5.79+lift),V(.29,1.98,.33),R,.47)
    if(i%3!==1){
      f.put('slab',M.Pitch,polar(a,82.43,-1.34),V(6.4,f.r(5.5,11.9),8.68),R)
      f.fine=true
      f.put('plate',i%3?M.Steel:M.Brass,polar(a,82.43,3.5),V(6.22,8.6,1.9),R)
    }
    f.fine=true
    nut(f,polar(t,main?80.41:77.7,5.71+lift),main?2.01:1.12)
    for(let j=1;j<5;j++){
      const theta=t+j*tau/300
      f.box(M.Pearl,polar(theta,73.97,5.73),V(.108,j===2?1.39:.83,.21),spin(Z,theta))
      f.box(i%5?M.Steel:M.Brass,polar(theta,68.96,-3.3),V(.26,.34,4.41),spin(Z,theta))
    }
    f.fine=false
  }
  for(let k=0;k<3;k++){
    const angle=tau*(.14+.336*k)
    f.rim(86.29,2.41,2.84,-4.71,M.Gold,41,.969,angle-.793,angle+.661)
    f.rim(87.91,.55,1.74,-4.15,M.Live,41,.936,angle-.76,angle+.61,.64)
    f.fine=true
    f.rim(92.17,1.09,1.12,-4.51,M.Brass,41,.992,angle-.371,angle+.614)
    for(let i=0;i<12;i++){
      const a=angle-.42+i*.089
      lug(f,a,88,3.24,i%3?7.4:13.8,-3.51,i%3?M.Pitch:M.Steel)
    }
    f.fine=false
  }
  // Enamel number plate, illuminated from behind the ceramic insert.
  f.put('slab',M.Brass,V(0,-84.16,5.62),V(36.31,13.71,4.29))
  f.put('slab',M.Slate,V(0,-84.16,7.46),V(34.39,12.83,2.31))
  f.w=7
  f.box(M.Quartz,V(0,-84.16,8.76),V(28.1,10.45,.47))
  f.w=0
  for(const side of [-1,1])nut(f,V(side*15.62,-84.16,8.68),1.4)
  // A winding crown and twin shoulders to the right of the watch.
  for(let i=0;i<5;i++){
    const c=V(83.2+i*2.01,0,-1)
    f.put('drum',i%2?M.Brass:M.Steel,c,V(11+i,1.99,10+i),q(0,0,half*.5))
  }
  return f.bake('Chronograph / broken chapter ring',mat)
}

function wrist(mat:Material){
  const f=new Carve(1847)
  for(const side of [-1,1]){
    const base=side<0?8:4
    for(let i=0;i<base;i++){
      const y=side*(89+11*i),r=spin(Z,.007*i*side)
      f.put('slab',M.Pitch,V(0,y,-11-i),V(83-i*1.3,10.39,20),r)
      for(let k=-1;k<=1;k++){
        const x=k*25.5
        const lift=(k===0?-.4:3)-i*.42
        f.put('plate',k===0?M.Steel:M.Slate,V(x,y,lift),V(23.91,9.72,7.94),r)
        f.put('plate',k===0?M.Brass:M.Steel,V(x,y,lift+3.41),V(17.92,7.81,2.29),r)
        f.box(M.Gold,V(x,y,lift+4.52),V(14.1,.62,.28),r)
        f.fine=true
        for(const s of [-1,1])nut(f,V(x+s*9.86,y,lift+4.15),1.39)
        f.fine=false
      }
    }
  }
  for(const k of [-1,1]){
    for(const side of [-1,1]){
      const p=V(40*k,77*side,0)
      f.put('slab',M.Steel,p,V(10,31,15),q(0,0,.23*k*side))
      f.put('hex',M.Brass,p.clone().add(V(0,0,7)),V(7,4,7),flat)
      f.put('hex',M.Gold,p.clone().add(V(0,0,9)),V(4,2.6,4),flat)
      f.put('prism',M.Live,p.clone().add(V(0,0,10.45)),V(1.87,2.31,1.33),q(),.62)
    }
  }
  return f.bake('Wrist / severed bracelet',mat)
}

function phalanx(f:Carve,p:Vec,to:Vec,r:number,end:boolean){
  const axis=to.clone().sub(p),len=axis.length()
  const base=new T.Quaternion().setFromUnitVectors(Y,axis.normalize())
  const mid=p.clone().lerp(to,.5)
  const z=Z.clone().applyQuaternion(base)
  const x=X.clone().applyQuaternion(base)
  const along=(t:number,h=0,v=0)=>p.clone().addScaledVector(axis,len*t).addScaledVector(x,h*r).addScaledVector(z,v*r)
  f.put('hex',M.Pitch,mid,V(1.46*r,len,1.53*r),base)
  if(!end){
    f.put('drum',M.Brass,p,V(1.82*r,r*2.4,1.76*r),base.clone().multiply(q(0,0,half/2)))
    for(const side of [-1,1]){
      const R=base.clone().multiply(q(0,0,half/2))
      f.put('hex',M.Slate,along(0,side*1.13),V(1.39*r,r*.33,1.28*r),R)
      f.put('hex',M.Gold,along(0,side*1.39),V(.84*r,.18*r,.84*r),R)
    }
  }
  f.put('plate',M.Steel,along(.51,0,.39),V(r*1.91,len*.81,r*.97),base)
  f.put('slab',M.Pearl,along(.54,0,.73),V(r*1.61,len*.68,r*.54),base)
  f.put('scale',M.Gold,along(.56,0,1.03),V(r*.56,len*.68,r*.21),base)
  f.put('prism',M.Live,along(.55,0,1.16),V(r*.2,len*.49,r*.24),base,.77)
  if(end)f.put('taper',M.Brass,along(.98),V(r*1.27,r*1.54,r*1.32),base)
  f.fine=true
  for(let i=0;i<4;i++){
    f.box(i===1?M.Gold:M.Pitch,along(.36+.098*i,0,-.75),V(r*1.29,r*.16,r*.14),base)
  }
  for(const k of [-1,1]){
    f.rail(along(.06,k*.88),along(.94,k*.88),r*.16,M.Brass,r*.25)
    f.rail(along(.22,k*.64,1.06),along(.86,k*.64,1.06),r*.14,M.Slate,r*.08)
  }
  f.fine=false
}

/** Slotted knuckle bearings, dark ceramic palm, four fingers and an
 * opposing thumb. A torn copy is attached to the bracelet. */
function hand(mat:Material,torn=false){
  const f=new Carve(torn?7353:14389)
  f.put('taper',M.Pitch,V(0,-8,0),V(23,22,7),q(0,0,half))
  f.put('slab',M.Slate,V(0,-7,2),V(21.2,15.6,6.7))
  for(let i=0;i<4;i++){
    const x=(i-1.5)*5.38,y=-.4*Math.abs(x)
    const s=[1,1.1,1,.83][i],pan=(i-1.42)*.84
    const a=[V(x,y,.07),V(x+pan,y+9.17*s,.74),V(x+1.84*pan,y+16.71*s,3.27),V(x+2.37*pan,y+21.89*s,7.04)]
    f.rail(V(x*.71,-15.2,3.74),a[0],4.73,M.Steel,3.6,1,'plate')
    f.rail(V(x*.57,-16.6,4.93),V(x,y,2.41),.49,M.Gold,.35)
    for(let j=0;j<3;j++){
      if(torn&&i===3&&j===2)break
      phalanx(f,a[j],a[j+1],2.21-.26*j,j===2)
    }
  }
  phalanx(f,V(-8.43,-11.57,1.2),V(-16.7,-5.82,2.83),2.75,false)
  phalanx(f,V(-16.7,-5.82,2.83),V(-21.31,1.37,6.51),2.17,false)
  phalanx(f,V(-21.31,1.37,6.51),V(-21.78,6.31,10.47),1.85,true)
  f.put('drum',M.Brass,V(0,-7,4.51),V(13.13,3.11,13.13),flat)
  f.put('drum',M.Pitch,V(0,-7,6.18),V(11.66,1.26,11.66),flat)
  f.put('drum',M.Live,V(0,-7,6.71),V(9.68,.41,9.68),flat,.84)
  f.put('hex',M.Slate,V(0,-7,6.94),V(8.49,.99,8.49),flat)
  f.put('gem',M.Pearl,V(0,-7,7.51),V(2.31,2.31,2.31))
  for(let i=0;i<12;i++)f.put('prism',M.Gold,polar(i*tau/12,7.61,6.51).add(V(0,-7,0)),V(.54,2.51,.61),spin(Z,i*tau/12))
  return f.bake('A previous hand / severed linkages',mat)
}

// A truncated heliacal street is shared across districts. Articulated
// haloes float above the terminal towers and mark their former axis.
function spire(mat:Material,k:number){
  const f=new Carve(711+k)
  const height=138+38*k
  f.put('hex',M.Slate,V(0,height*.51),V(35,height,28))
  f.put('taper',M.City,V(0,height*.64),V(28,height*.94,31))
  f.put('plate',M.Pitch,V(0,height*.57,14),V(21,height*.62,4))
  f.box(M.City,V(0,height*.6,17),V(13,height*.61,3))
  for(let i=0;i<6;i++){
    f.fine=i%3!==0
    const a=tau*(i/6+.033*k),r=14,h=height*f.r(.54,1.08)
    f.put('taper',M.Steel,V(r*Math.cos(a),h*.5,r*Math.sin(a)),V(11,h,11),q(0,-a))
    if(i%2===k%2)f.box(M.Live,V((r+4)*Math.cos(a),h*.61,(r+4)*Math.sin(a)),V(.78,h*.49,.78),q(),.54)
  }
  for(let j=0;j<4;j++){
    f.fine=j!==1
    f.put('hex',j===1?M.Brass:M.Slate,V(0,height*(.16+.2*j)),V(48-j,4.31,42-j))
  }
  f.fine=false
  f.put('claw',M.Gold,V(0,height+26),V(8,66,8))
  return f.bake('District / deserted residential crypt',mat)
}

function arcades(mat:Material){
  const f=new Carve(2173)
  for(let k=0;k<4;k++){
    const r=313+143*k
    const z=-307-176*k
    const arc=.5+.064*k
    for(let s=0;s<3;s++){
      const start=s*tau/3+.34*k-.4
      f.rim(r,21,37,z,M.Slate,27,.993,start,start+arc*1.91)
      f.fine=true
      f.rim(r-11,2.3,41,z,M.Brass,27,.92,start,start+arc*1.91)
      f.fine=false
      f.rim(r-14,1.87,2.9,z+17,M.Blue,27,.86,start,start+arc*1.91,.29)
      for(let i=0;i<14;i++){
        const a=start+(i+.5)*arc/7
        f.fine=i%3!==0
        f.put('plate',M.City,polar(a,r,z+31),V(8,64,39),spin(Z,a))
        f.put('prism',M.Gold,polar(a,r-31,z+38),V(5,44,16),spin(Z,a))
        f.fine=false
      }
    }
  }
  return f.bake('Helical colonnade / the street returns upside down',mat)
}

function district(mat:Material,k:number){
  const source=spire(mat,k)
  const count=94
  const rng0=rng(7631+k)
  const mesh=new T.InstancedMesh(source.geometry,mat,count)
  const transform=new T.Matrix4()
  for(let i=0;i<count;i++){
    const side=i%2?1:-1
    const size=rng0(.29,.98)
    const pos=V(rng0(0,1),side*rng0(352,699),rng0(-9.6,10.2))
    const turn=q(0,rng0(0,tau),side>0?half:0)
    mesh.setMatrixAt(i,transform.compose(pos,turn,V(size,size*rng0(.63,1.38),size)))
  }
  mesh.name='Uninhabited Vesper / sector '+(k+1)
  mesh.frustumCulled=false
  return mesh
}

function slag(mat:Material){
  const f=new Carve()
  f.put('gem',M.Slate,V(),V(1.43,1.79,1.08))
  f.fine=true
  f.put('plate',M.Brass,V(.22,.27,.51),V(.61,.57,.38))
  const mesh=new T.InstancedMesh(f.bake('Ore',mat).geometry,mat,730)
  const t=new T.Matrix4(),r=rng(55731)
  for(let i=0;i<730;i++){
    const a=r(0,tau),rho=r(189,1140)
    const scale=.68+9.37*r()**3
    const p=polar(a,rho,r(-1145,-55))
    mesh.setMatrixAt(i,t.compose(p,q(r(0,3),r(0,4),r(0,3)),V(scale,scale*r(.49,2.37),scale*r(.38,1.25))))
  }
  mesh.name='Fracture fragments / orbiting basalt and metal';mesh.frustumCulled=false
  return mesh
}

export class Nave{
  root=new T.Group()
  dial;blue;remains;mantle
  streets;arches;ash;palms;fingers
  constructor(mat:Material,brass:Material,ice:Material,city:Material,debris:Material){
    const ring=setting(brass)
    ring.position.copy(SPINE.position)
    this.dial=ring
    this.blue=ring.clone()
    this.blue.material=ice
    this.blue.position.copy(BRANCH.position)
    this.blue.quaternion.copy(BRANCH.rotation)
    this.blue.scale.setScalar(BRANCH.radius/SPINE.radius)
    this.root.add(this.dial,this.blue)
    this.mantle=wrist(mat);this.mantle.position.copy(SPINE.position)
    this.remains=torso(mat)
    this.palms=hand(mat,true)
    this.palms.position.set(25,179,-401)
    this.palms.rotation.set(-.058,.194,-.43)
    this.palms.scale.setScalar(4.38)
    this.root.add(this.remains,this.mantle,this.palms)
    this.ash=slag(debris)
    this.arches=arcades(mat)
    this.streets=[0,1,2].map(k=>district(city,k))
    this.root.add(this.ash,this.arches,...this.streets)
    const open=hand(brass)
    this.fingers=Array.from({length:8},(_,i)=>{
      const mesh=i===0?open:open.clone()
      this.root.add(mesh)
      return mesh
    })
  }
  place(s:Fragment,time:number,coarse:boolean,preview:boolean,closing:number,branch:boolean){
    const a=s.offset
    const wild=s.story===4
    // The intact watch links each ruin. The body and broken arm can be
    // found on either side, above or inverted beneath the main transit.
    const side=wild&&s.seed>.52?-1:1
    const hanging=wild&&(s.face===1||s.face===4)
    this.remains.position.set(-side*(154-21*Math.sin(a)),(hanging?-1:1)*(38+33*Math.cos(a)),-458)
    this.remains.rotation.set(.18,side*(.53+.12*Math.cos(a)),.21*Math.sin(a)+.2+(hanging?half:0))
    this.remains.scale.setScalar(15+s.density*4)
    this.palms.position.set(side*25,hanging?-218:179,-401)
    this.palms.rotation.set(-.058,.194,-.43+(hanging?half:0))
    this.mantle.rotation.z=hanging?half:0
    this.mantle.visible=this.palms.visible=s.story!==3
    this.blue.visible=branch
    this.ash.count=preview?91:coarse?251:730
    this.ash.rotation.z=s.orbit
    this.arches.rotation.set(wild?s.twist*.84:0,0,s.orbit*.45+.011*time)
    this.streets.forEach((row,i)=>{
      row.count=Math.floor((preview?13:coarse?36:88)*(.54+s.density*.51))
      row.visible=!(preview&&coarse&&i===2)
    })
    this.fingers.forEach((finger,i)=>{
      const end=s.story===3
      finger.visible=end||i<(preview?0:coarse?2:wild?s.tier-5:3)
      if(!finger.visible)return
      const angle=i*tau/8+(end?.031*Math.sin(time*.41):a)
      const reach=end?88-48*closing:470+i*113
      finger.position.copy(polar(angle,reach,end?-298-4*Math.cos(i): -616-i*114))
      finger.rotation.set(end?.41+.34*closing:Math.sin(i),0,angle+half+.24-.23*closing,'ZXY')
      finger.scale.setScalar(end?1.87:5.7)
    })
  }
}
