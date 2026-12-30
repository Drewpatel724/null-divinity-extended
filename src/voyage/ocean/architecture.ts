import * as T from 'three'
import {Forge,Mat,q,spin} from '../../forge'
import {V,Y,Z,tau,rng,smooth} from '../../math'
import {ARCHES,BELLS,PIERS,PUMP,PORTS,ROTORS,SOUND,type Belfry} from './course'
import type {Ocean} from './sim'
import type {Game} from '../../game'

const {Gold,Brass,Black,Cyan,Amber,Porcelain,Dark,City:Residence,Glass,White,Window,Alloy,Neon,Ice}=Mat
const upright=q(Math.PI/2),half=q(Math.PI)
const v=V()

// Bell-houses are inhabited sediment traps. Hollow copper mouths face
// the ceiling, and stepped inward-facing streets descend below each lip.
function belfry(b:Belfry,frame:Forge,detail:Forge){
  const {at,r,h}=b,rnd=rng(b.seed)
  const pos=(a:number,s:number,y:number)=>V(Math.cos(a)*s,y,Math.sin(a)*s).add(at)
  const size=(f:number,y:number)=>V(f*r,y,r*f)
  const finish=rnd()>.48?Porcelain:Alloy
  const m=frame
  const family=b.seed%4,start=rnd(0,tau)
  const levels=4+Math.floor(rnd(0,4))
  const twist=rnd(-.32,.32)
  const slope=rnd(.47,.71)
  m.put('sleeve',Dark,pos(0,0,-h*.5),size(.63,h))
  m.put('flute',Residence,pos(0,0,-h*.54),size(.71,h*.79))
  m.put('spire',Black,pos(0,0,-h*.95),size(.92,h*.34),half)
  for(let i=0;i<levels;i++){
    const t=i/(levels-1),y=-t*1.58*r
    const f=1.74-.79*t+(family===0?-.39:family===1?.19:-.19)*Math.cos(t*4.5)
    const rot=spin(Y,twist*i)
    m.put('sleeve',Residence,pos(0,0,y-.176*r),size(f,.47*r),rot)
    m.put(i===0?'cover':'dish',finish,pos(0,0,y+.031*r),size(f+.12,.091*r),half,i===0?-1:1)
    m.put(i===0?'lip':'sleeve',Gold,pos(0,0,y-.027*r),size(f+.124,.031*r),rot)
    if(i%2===0)m.put('sleeve',Amber,pos(0,0,y-.082*r),size(f+.051,.018*r),rot,.53)
  }
  m.put('dish',Glass,pos(0,0,.074*r),size(1.34,.18*r),half)
  m.put('torus',Gold,pos(0,0,.114*r),size(1.31,r*1.31),upright)
  if(family===0){
    m.put('orb',Glass,pos(0,0,.17*r),size(1.09,1.15*r))
    for(let i=0;i<7;i++){
      const a=start+i*tau/7
      m.beam(pos(a,.61*r,0),pos(a,.47*r,.52*r),r*.044,Porcelain,'sleeve')
      m.beam(pos(a,.47*r,.52*r),pos(a,.07*r,.77*r),r*.039,Brass,'sleeve')
      detail.beam(pos(a,.49*r,.52*r),pos(a,.07*r,.84*r),r*.013,White,'block',r*.024,.58)
    }
    m.put('torus',Gold,pos(0,0,.537*r),size(.92,.92*r),upright)
    m.put('gem',Amber,pos(0,0,.778*r),size(.15,r*.25))
  }else if(family===1){
    m.put('orb',Glass,pos(0,0,.045*r),size(1.08,r*.61))
    for(const s of [-1,1]){
      const a=start+s*1.571
      m.beam(pos(a,.66*r,-.27*r),pos(a,.817*r,.58*r),r*.086,finish,'flute')
      m.beam(pos(a,.817*r,.44*r),pos(a,.78*r,.88*r),r*.031,Brass,'spire')
      m.put('cable',Cyan,pos(a,.814*r,.59*r),size(.034,.096*r),q(),.74)
    }
    const orbit=spin(Y,-start).multiply(q(.643))
    m.put('torus',Gold,pos(0,0,.34*r),size(1.57,1.58*r),orbit)
    m.put('torus',Window,pos(0,0,.352*r),size(1.48,1.48*r),orbit,.44)
  }else if(family===2){
    for(let i=0;i<3;i++){
      const a=start+i*2.094,h=r*rnd(.31,.74)
      m.put('flute',Residence,pos(a,r*.329,h*.5),size(.478,h))
      m.put('dish',Porcelain,pos(a,r*.329,h*.96),size(.422,r*.127),half)
      m.put('sleeve',Gold,pos(a,r*.329,h*1.034),size(.433,r*.034))
      m.put('orb',Glass,pos(a,r*.329,h*1.04),size(.389,r*.218))
    }
    m.put('spire',Brass,pos(0,0,.55*r),size(.17,r*.78))
    m.put('gem',Cyan,pos(0,0,.791*r),size(.057,r*.11))
  }else{
    m.put('spire',Residence,pos(0,0,.36*r),size(.87,r*.94))
    m.put('spire',Gold,pos(0,0,.79*r),size(.21,r*.4))
    for(let i=0;i<5;i++){
      const a=start+i*tau/5
      m.beam(pos(a,.56*r,.13*r),pos(a,.091*r,.64*r),r*.046,finish,'flute')
      m.beam(pos(a,.57*r,.16*r),pos(a,.41*r,.33*r),r*.024,Cyan,'cable')
    }
    m.put('torus',Gold,pos(0,0,.51*r),size(.62,.61*r),upright)
    m.put('orb',Amber,pos(0,0,.72*r),size(.14,r*.18))
  }
  const count=9+Math.floor(rnd(0,6))
  const rim=family===0?.716:family===1?.998:.812
  for(let i=0;i<count;i++){
    const a=start+i*tau/count,rot=q(0,-a,0)
    const anchor=pos(a,r*rim,-r*.016),foot=pos(a+.31,r*.277,-h*slope)
    m.beam(anchor,foot,r*.035,Brass,'cable')
    m.put('flute',finish,pos(a,.793*r,-r*.27),V(.109*r,.517*r,.197*r),rot)
    const side=i%3===0?Amber:Cyan
    // Mooring lanterns share the two close-detail batches. Deck height
    // is the inverted dish top. Even the narrow crowns support each shoe.
    const dock=family===0?.68:family===1?.937:.78
    // Sleeve the otherwise razor-thin outside edge of the sunken dish.
    // The stanchions bear on the deck and retain a maintenance walkway.
    const curb=(theta:number,h:number)=>pos(theta,(rim+.001)*r,h*r)
    detail.beam(curb(a,.065),curb(a+tau/count,.065),.92,Dark,'block',r*.034)
    detail.beam(curb(a,.082),curb(a+tau/count,.082),.53,Brass,'block',.57)
    if(i%3!==0)detail.beam(curb(a,.055),curb(a,.107),r*.021,Brass,'block')
    const y=.0765
    const shoe=(offset:number,height:number)=>pos(a,(dock+offset)*r,(y+height)*r)
    detail.put('bar',side,shoe(0,.031),V(r*.032,r*.022,r*.032),rot,.42)
    const stand=(kind:Mat,width:number,low:number,high:number)=>{
      detail.box(kind,shoe(0,(low+high)*.5),V(r*width,r*(high-low),r*width),rot)
    }
    stand(Dark,.074,-.012,.008)
    stand(Brass,.055,.008,.013)
    stand(Black,.041,.013,.021)
    stand(Brass,.043,.042,.048)
    stand(Dark,.032,.048,.051)
    detail.box(Dark,shoe(-.061,.001),V(.055*r,.006*r,.035*r),rot)
    detail.box(Brass,shoe(-.061,.004),V(.036*r,.002*r,.007*r),rot)
    // Wet metal routes the indicator down to the pier. Gold guides
    // turn teal only when the corresponding sluice has opened.
    if(family!==0){
      detail.box(Dark,shoe(-.109,.001),V(.045*r,.003*r,.009*r),rot)
      detail.box(side,shoe(-.11,.002),V(.028*r,.002*r,.003*r),rot,.24)
    }
    for(let j=0;j<4;j++){
      // Each strip is inset into a rail carried by a radial joist.
      // Both pieces share the same endpoints even on the narrow lids.
      const s=(rim+.019-.109*j)*r,y=-r*(.049+j*.346)
      const end=a+tau/count
      const posA=pos(a,s,y),posB=pos(end,s,y)
      detail.beam(posA,posB,r*.046,j%2?Brass:Dark,'block',r*.044)
      detail.beam(pos(a,s+.019*r,y+.006*r),pos(end,s+.019*r,y+.006*r),.72,Window,'block',.82,.61)
      if(j%2===0)detail.beam(pos(a,s,y),pos(a,s-r*.237,y-.042*r),r*.052,Alloy,'block',r*.039)
    }
  }
}

function waterworks(f:Forge,subtle:Forge){
  // Submerged vaults following an arch around the diving bell.
  for(const {at:p,angle,up} of ARCHES){
    const rot=spin(Z,angle)
    f.put('flute',Residence,p,V(87,262,88),rot)
    f.put('spire',Porcelain,p.clone().addScaledVector(up,-149),V(76,91,76),rot.clone().multiply(half))
    for(let j=0;j<5;j++){
      const c=p.clone().addScaledVector(up,-111+j*45)
      f.put('sleeve',j===0?Gold:Dark,c,V(91,8.71,91),rot)
      f.put('drum',j===3?Window:Brass,c.clone().addScaledVector(up,6),V(89,3,89),rot,.71)
    }
    const rib=p.clone().addScaledVector(up,-129)
    f.beam(rib,SOUND,6,Black,'cable')
    f.beam(rib,SOUND,2.1,Brass,'block')
    for(let j=0;j<6;j++){
      const s=V(54*Math.cos(j*1.047),0,54*Math.sin(j*1.047)).applyQuaternion(rot)
      subtle.beam(p.clone().add(s).addScaledVector(up,145),p.clone().addScaledVector(up,-88).add(s),3.1,Porcelain,'cable')
    }
  }
  for(const [r,s,mat] of [[149,6,Gold],[156,3,Cyan],[209,13,Dark],[285,6,Brass]] as const)
    f.band(SOUND,r,s,s*1.88,mat,q(),64,.94)
  const rand=rng(428)
  for(let i=0;i<48;i++){
    const x=rand(299,1520)*(i%2===0?1:-1),z=rand(-3620,-1200)
    const y=rand(-1310,-738)
    const p=V(x,y,z),r=rand(42,107),height=rand(351,771)
    f.put('spire',Dark,p,V(r*1.49,height*1.55,r*1.49))
    f.put('shaft',Residence,p,V(r,height,r))
    f.put('flute',Alloy,p.clone().setY(y+.41*height),V(1.31*r,.21*height,1.31*r),half)
    f.put('sleeve',Window,p.clone().setY(y+.46*height),V(1.2*r,4,1.2*r),q(),.48)
  }
  // Suspension strands give the smaller vehicles a readable scale reference.
  for(let i=0;i<BELLS.length;i++){
    const a=BELLS[i],b=BELLS[(i+3)%BELLS.length]
    if(a.at.distanceTo(b.at)>911)continue
    let start=a.at
    for(let j=1;j<=12;j++){
      const t=j/12
      const p=V().lerpVectors(a.at,b.at,t)
      p.y-=Math.sin(t*Math.PI)*93
      f.beam(start,p,3.1,Black,'cable')
      f.beam(start,p,.92,Amber,'block',4,.38)
      start=p
    }
  }
}

// The last houses open onto a tidal gate. A procession of glass kites
// passes between the two piers when the pump returns to pressure.
function landing(f:Forge,detail:Forge){
  for(const {side,at} of PIERS){
    const p=(h:number,a=0,r=0)=>V(Math.cos(a)*r,h,Math.sin(a)*r).add(at)
    f.put('flute',Residence,at,V(118,532,121),half)
    f.put('sleeve',Dark,p(214),V(159,41,159))
    f.put('dish',Gold,p(237),V(161,16,161))
    f.put('dish',Alloy,p(252),V(144,17,144),half)
    f.put('orb',Glass,p(261),V(106,51,116))
    f.put('torus',Gold,p(266),V(119,119,119),upright)
    for(let j=0;j<13;j++){
      const a=tau*j/13
      f.beam(p(-142,a-.27,46),p(198,a,74),4.7,Brass,'cable')
      f.beam(p(176,a,68),p(238,a,83),8.5,Porcelain,'flute')
      detail.beam(p(183,a,74),p(236,a,87),1.4,Amber,'cable')
      f.beam(p(248,a,65),p(287,a,.3),2.2,Gold,'cable')
    }
    for(let j=0;j<7;j++){
      const h=199-j*33,d=127-j*2.2
      f.put('sleeve',Dark,p(h),V(d,6.7,d))
      f.put('sleeve',Brass,p(h-5.2),V(d,1.84,d))
      detail.put('sleeve',Window,p(h-8.3),V(d,1.34,d),q(),.43)
    }
    for(let i=0;i<6;i++){
      const origin=at.clone().add(V(-side*53,0,(i-2.5)*21))
      let start=origin.clone().add(V(0,191,0))
      for(let j=1;j<12;j++){
        const t=j/11
        const p=origin.clone().add(V(-side*(t**2)*(126+21*Math.sin(i)),191+235*t-52*t*t,13*Math.cos(t*6)))
        f.beam(start,p,10-4*t,Brass,'sleeve')
        if(i%2===0)detail.beam(start.clone().add(V(-side*5,0,0)),p.clone().add(V(-side*5,0,0)),1.8,Amber,'block',2.4,.79)
        start=p
      }
      f.put('sleeve',Porcelain,start,V(11,14,11))
      f.put('gem',Window,start.clone().add(V(0,9,0)),V(8,11,9))
    }
  }
}

// Small shuttles have a raised prow, a wide hull and a pair of swept
// hydrofoils. Encode the wing inserts in the same instance batch.
function ferry(){
  const geometry=new T.BufferGeometry()
  const points:number[]=[]
  const nose=[0,.043,1.14],keel=[0,-.36,-.53],cabin=[0,.46,-.16],tail=[0,.21,-.91]
  for(const side of [-1,1]){
    const flank=[side*.514,-.03,-.36],tip=[side*1.67,.33,-.81],aft=[side*.63,.21,-.79]
    for(const [a,b,c] of [
      [nose,cabin,flank],[nose,flank,keel],[cabin,tail,flank],[tail,keel,flank],
      [flank,tip,aft],[flank,aft,keel],[flank,keel,tip],[tip,keel,aft]
    ])points.push(...a,...(side===1?c:b),...(side===1?b:c))
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geometry.computeVertexNormals()
  return geometry
}

function rotor(s:T.ShaderMaterial,p:T.Vector3,r:number,axis:boolean,seed:number){
  const f=new Forge(s,seed),a=axis?Cyan:Amber
  f.put('orb',Glass,V(),V(.94*r,.94*r,.94*r))
  f.put('orb',Neon,V(0,0,.29*r),V(.59*r,.59*r,.51*r))
  for(let i=0;i<17;i++){
    const angle=tau*i/17,rot=spin(Z,angle)
    const point=(y:number,z:number,x=0)=>V(x*r,y*r,z*r).applyQuaternion(rot)
    f.put('shell',Porcelain,point(.702,.21),V(.216*r,.661*r,.111*r),rot.clone().multiply(q(.13,.02,.38)))
    f.put('nail',Gold,point(.77,.31),V(.082*r,.37*r,.072*r),rot.clone().multiply(q(.15,0,.52)))
    f.put('cable',a,point(.63,.34),V(.041*r,.17*r,.041*r),rot.clone().multiply(q(0,0,.41)),.69)
    f.put('sleeve',Brass,point(.622,.384),V(.072*r,.061*r,.072*r),rot.clone().multiply(upright))
    f.put('sleeve',Glass,point(.622,.414),V(.048*r,.017*r,.048*r),rot.clone().multiply(upright))
    f.put('shell',Dark,point(.407,.379),V(.047*r,.236*r,.029*r),rot.clone().multiply(q(.10,0,-.72)))
    f.put('cable',Gold,point(.385,.41),V(.011*r,.191*r,.012*r),rot.clone().multiply(q(.1,0,-.82)))
    f.beam(point(.86,0),point(.71,-.63,.22),.08*r,Brass,'cable')
    f.beam(point(.41,-.18),point(.73,-.63),.037*r,Black,'cable')
  }
  for(const [k,z,mat] of [[.84,.38,Black],[1.71,.19,Gold],[1.93,.11,Dark],[1.39,-.63,Brass],[.77,.34,a]] as const)
    f.put('torus',mat,V(0,0,z*r),V(k*r,k*r,k*r))
  const out=f.bake('Tidal escapement')
  out.position.copy(p)
  return out
}

export class City{
  readonly root=new T.Group()
  readonly works=new T.Group()
  readonly near=new T.Group()
  readonly cisterns:T.Group[]=[]
  readonly pump
  readonly bell
  readonly nursery
  readonly arch
  readonly traffic=new T.Group()
  readonly floats:T.InstancedMesh
  constructor(readonly shader:T.ShaderMaterial){
    const f=new Forge(shader,524),detail=new Forge(shader,591)
    for(const b of BELLS)belfry(b,f,detail)
    landing(f,detail)
    const spare=new Forge(shader,535)
    waterworks(spare,detail)
    this.arch=spare.bake('Sunken aqueducts')
    this.works.add(f.bake('Aerial bell-houses'))
    this.near.add(detail.bake('Residential decks'))
    this.bell=rotor(shader,SOUND,ROTORS[0].r,true,33)
    this.pump=rotor(shader,PUMP,ROTORS[1].r,false,96)
    for(const [j,p] of PORTS.entries()){
      const port=rotor(shader,p,ROTORS[j+2].r,false,47+j)
      port.rotation.y=ROTORS[j+2].yaw
      const brace=new Forge(shader,175+j)
      for(let i=0;i<8;i++){
        const angle=i*tau/8
        const ray=V(Math.cos(angle),Math.sin(angle),0)
        const rot=spin(Z,angle-Math.PI/2)
        brace.put('shaft',Dark,ray.clone().multiplyScalar(57.18),V(11,19,21),rot)
        brace.put('shell',Gold,ray.clone().multiplyScalar(57.26),V(3.6,12,27),rot)
      }
      port.add(brace.bake('Runoff basin'))
      this.cisterns.push(port)
    }
    const cells=new Forge(shader,983)
    for(let i=0;i<24;i++){
      const theta=i*2.39996,z=1.-2*(i+.5)/24,r=Math.sqrt(1-z*z)
      const p=V(Math.cos(theta)*r,z,Math.sin(theta)*r).multiplyScalar(8)
      cells.put('gem',Porcelain,p,V(4.45,4.45,4.45))
      cells.put('gem',Amber,p.clone().multiplyScalar(1.26),V(2.68,2.68,2.68),q(),.67)
      cells.beam(p.clone().multiplyScalar(1.04),p.clone().multiplyScalar(1.31),.43,Gold,'cable')
    }
    cells.put('orb',Glass,V(),V(15,16,17))
    this.nursery=cells.bake('Cytophore · nursery')
    this.floats=new T.InstancedMesh(ferry(),shader,580)
    this.floats.name='Hydrofoil service'
    this.floats.frustumCulled=false
    this.floats.instanceMatrix.setUsage(T.DynamicDrawUsage)
    for(let i=0;i<580;i++)this.floats.setColorAt(i,new T.Color(Ice,(i*.381966)%1,.61+(i%8)*.041))
    this.traffic.add(this.floats)
    this.root.add(this.near,this.arch,this.works,this.bell,this.pump,this.nursery,...this.cisterns,this.traffic)
  }
  private matrix=new T.Matrix4()
  private size=V()
  private rotation=new T.Quaternion()
  update(g:Game,m:Ocean,coarse:boolean){
    const t=g.world
    const close=g.pos.distanceTo(PUMP)<1470
    this.works.visible=close
    this.traffic.visible=close
    this.near.visible=close&&!coarse
    this.bell.visible=g.pos.distanceTo(SOUND)<946
    this.arch.visible=g.pos.distanceTo(SOUND)<1391
    this.bell.rotation.z=t*.367
    this.pump.rotation.z=-.38*g.loan.clock('pump')-m.wind*1.94
    this.nursery.position.copy(m.nursery)
    this.nursery.rotation.set(0,.68*g.loan.clock('nursery'),.23*g.loan.clock('nursery'))
    this.nursery.visible=close&&(!m.complete||m.nurserySaved)
    this.pump.visible=close
    for(const [side,port] of this.cisterns.entries()){
      port.visible=close
      port.rotation.z=t*.17*(side===0?-1:1)
      const broken=side===1&&g.age!==0&&m.filled[side]<0
      port.scale.y=broken?.31:1
      port.scale.x=broken?.68:1
    }
    if(!close||this.lastTime===t&&this.lastFall===m.fall&&this.lastClosing===m.closing&&this.lastCoarse===coarse)return
    this.lastTime=t;this.lastFall=m.fall;this.lastClosing=m.closing;this.lastCoarse=coarse
    const count=this.floats.count=coarse?199:580
    const flood=smooth(1.7,11.4,m.fall)
    const returnFlow=smooth(.13,11.,m.closing)
    for(let i=0;i<count;i++){
      const from=i%BELLS.length,destination=(i*3+7)%BELLS.length
      const a=BELLS[from],b=BELLS[destination]
      const u=(i*.318722+t*(.0067+(i%7)*.00074))*tau
      // Outbound and inbound lanes form a single closed ellipse. The
      // velocity never vanishes at the turnaround, even in reverse time.
      const cu=Math.cos(u),su=Math.sin(u),f=.5-.5*cu,df=.5*su
      const ax=b.at.x-a.at.x,az=b.at.z-a.at.z
      const sweep=(16+i%13)*((i&1)?1:-1)/Math.max(1,Math.hypot(ax,az))
      const vx=df*ax-cu*az*sweep,vz=df*az+cu*ax*sweep
      const h=Math.sin(f*Math.PI)
      v.lerpVectors(a.at,b.at,f)
      v.y+=-53+(i%16)*5+((i%7)*47-191)*h
      // The same ships take shelter at the first alarm, then re-emerge
      // street by street as the pressure comes back. Signed waves make
      // their evasive arc reversible along with the first breaker.
      const shelter=smooth((i%12)*.037,.98,flood)*(1-smooth((i%9)*.043,.93,returnFlow))
      v.y-=shelter*(36+(i%13)*14)
      v.x+=Math.cos(i)*17-su*az*sweep
      v.z+=Math.sin(i*.379)*60+su*ax*sweep
      // Return traffic banks over each destination instead of emerging
      // through its windows. The arc and its tangent use signed route time.
      let lift=0,slope=0,liftFactor=0
      const ordinarySlope=b.at.y-a.at.y+Math.cos(f*Math.PI)*Math.PI*((i%7)*47-191)
      const lane=(i*37)%76
      for(const house of BELLS){
        const radius=house.r*1.84
        const dx=v.x-house.at.x,dz=v.z-house.at.z
        if(Math.abs(dx)>=radius||Math.abs(dz)>=radius)continue
        const d=Math.hypot(dx,dz)
        const clearance=house.at.y+house.r*.97+11+lane*(1-.88*shelter)-v.y
        if(d>=radius||clearance<=lift)continue
        const u=Math.max(0,(d/radius-.58)/.42)
        const raised=clearance*(1-u*u*(3-2*u))
        if(raised>lift){
          lift=raised
          liftFactor=1-u*u*(3-2*u)
          slope=-clearance*6*u*(1-u)*(dx*vx+dz*vz)/(Math.max(1,d)*radius*.42)
        }
      }
      v.y+=lift
      this.size.set(2.91,2.13,4.52).multiplyScalar(.58+(i%9)*.121)
      // Resolve yaw and pitch separately to keep the roof facing up
      // as the keel crosses the antipodal direction.
      const vy=df*ordinarySlope*(1-liftFactor)+slope
      this.turn.set(-Math.atan2(vy,Math.hypot(vx,vz)),Math.atan2(vx,vz),
        .19*cu*Math.sign(sweep)/(1+su*su*35),'YXZ')
      this.rotation.setFromEuler(this.turn)
      this.floats.setMatrixAt(i,this.matrix.compose(v,this.rotation,this.size))
    }
    this.floats.instanceMatrix.needsUpdate=true
  }
  private readonly turn=new T.Euler()
  private lastTime=-Infinity
  private lastFall=0
  private lastClosing=0
  private lastCoarse=false
}
