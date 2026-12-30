import {Euler,Matrix4} from 'three'
import {V,Z,tau} from './math'
import {Pattern,Mat as M,q} from './forge'
import {Articulation,Link} from './articulation'
import {ArmFrame,eyeFrame,lidOpening,lidPoint,wardenPod} from './reliquary'
import {echoFinger,joints} from './echo-joints'
import {ECHO_SCALE,echoWrist,emitterPivot,frontage,irisPivot,reachAfterFire,wardenNozzle} from './trajectory'
import type {Combat,Sentinel} from './combat'
import * as armor from './armor'

const origin=V(),unit=V(1,1,1),size=V(),at=V(),rotation=q(),pivot=V(),orientation=q()
const root=new Matrix4(),frame=new Matrix4(),wrist=new Matrix4(),chain=new Matrix4()
const fingers=[new Euler(),new Euler(),new Euler()],arm=new ArmFrame()
const sides=[-1,1]
const tiers=[0,1,2]
function build(fill:(p:Pattern)=>void){
  const p=new Pattern()
  fill(p)
  return new Link(p)
}
function warden(id:number){
  const f=new Pattern(),s=new Pattern()
  armor.optic(f,s,id)
  return {
    boss:false as const,
    optic:new Link(f),gyro:new Link(s),
    vanes:sides.map(k=>build(p=>armor.vanes(p,id,k))),
    pods:id?sides.map(()=>build(wardenPod)):[]
  }
}

// Chain the sliding lids in eye space. The coarse bounds include their
// entire stroke, even at the first instant after a hit.
function reader(){
  const link=new Link()
  const rows=sides.map(edge=>{
    const points=Array.from({length:14},()=>V())
    for(let i=1;i<points.length;i++)link.round(points[i-1],points[i],.21)
    return {edge,points}
  })
  link.bounds.min.set(-1.8,-3.3,.42)
  link.bounds.max.set(1.8,2.9,1.56)
  return {link,rows}
}

// ArmFrame's Y axis is the line of travel. The shoulder sleeve stays
// attached to its socket. The other sleeve travels with the elbow. Round
// returns and pipes are cheap capsules, with the six gaps left open.
function sleeves(k:number){
  const outer=new Pattern(),inner=new Pattern()
  const across=q(0,0,-Math.PI*.5),forward=q(Math.PI*.5)
  outer.put('bar',M.Black,V(0,11.32),V(9.9,22.64,9.9))
  outer.put('bar',M.Brass,V(0,21.29),V(10.4,.93,10.4))
  inner.put('bar',M.Steel,V(0,-10.1),V(7.79,20.2,7.79))
  for(let j=0;j<4;j++){
    const d=10.53-j*2.38
    inner.put('bar',M.Black,V(-k*(4.44+1.03*j)),V(d,1.77,d),across)
  }
  for(let j=0;j<5;j++){
    const d=12.22-j*2.02
    outer.put('bar',M.Steel,V(0,0,5.94+.61*j),V(d,1.1,d),forward)
  }
  const upper=new Link(outer),lower=new Link(inner)
  for(let i=0;i<12;i++){
    const x=4.49*Math.cos(i*tau/12),y=4.49*Math.sin(i*tau/12)
    upper.round(V(x,y,7.23),V(x,y,7.67),.26)
  }
  for(let i=0;i<6;i++){
    const x=4.81*Math.cos(i*tau/6),z=4.81*Math.sin(i*tau/6)
    upper.round(V(x,3,z),V(x,22.12,z),1.08)
    lower.round(V(x,-17.1,z),V(x,-.62,z),.62)
    lower.round(V(x,-4.54,z),V(x,-1.94,z),.96)
  }
  return {upper,lower}
}

// Gauntlet dimensions stay in the aviator's millimetre frame. Only the
// wrist transform scales them into metres. Retain the heavy base plates
// and cuff, omitting the little beads and exposed wiring.
function gauntlet(){
  const p=new Pattern()
  p.put('flute',M.Black,V(0,-98,-3),V(115,162,89))
  p.put('shell',M.Dark,V(0,-100,13),V(106,158,62))
  // The low-detail casting has straighter corners than the chamfered
  // shell. Keep a common inset support inside that outer profile.
  p.box(M.Dark,V(0,-100,13),V(98,155,58))
  p.put('nail',M.Black,V(0,-85,34),V(74,153,24))
  p.box(M.Black,V(0,-85,34),V(50,151,16))
  p.put('nail',M.Neon,V(0,-82,47),V(4,55,4))
  p.put('shaft',M.Steel,V(0,-27),V(93,18,68))
  p.put('bar',M.Black,V(0,-6),V(68,38,49))
  p.put('drum',M.Black,V(0,3),V(67,33,48))
  p.put('shell',M.Leather,V(0,49),V(88,103,34),q(0,0,Math.PI))
  p.box(M.Leather,V(0,49),V(81,100,31))
  p.put('shell',M.Black,V(0,47,6),V(82,98,29),q(0,0,Math.PI))
  p.put('shell',M.Dark,V(-36,31,-4),V(32,59,37),q(-.35,-.07,.54))
  p.put('bar',M.Black,V(-1,50,25),V(59,13,59),q(Math.PI*.5))
  p.put('bar',M.Gold,V(-1,50,32),V(36.5,5,36.5),q(Math.PI*.5))
  for(const k of sides){
    p.put('nail',M.Steel,V(k*32,-84,28),V(25,109,29),q(.1,0,k*.12))
    p.put('shell',M.Steel,V(k*35,45,6),V(13,82,21),q(.04,.14*k,-k*.15))
    p.box(M.Steel,V(k*35,45,6),V(12,80,19),q(.04,.14*k,-k*.15))
    p.put('nail',M.Black,V(k*30,49,14),V(19,68,13),q(.09,.26*k,-k*.14))
    p.put('nail',M.Dark,V(k*23,31,19),V(17,57,7),q(.06,.22*k,-k*.21))
  }
  const palm=new Link(p)
  for(const k of sides)palm.round(V(k*25,-145,47),V(k*19,-32,37),2)
  for(let i=0;i<4;i++){
    const x=(i-1.5)*21.5
    palm.round(V(x*.78,52,18),V(x*.95,92,17),10)
  }
  return palm
}
function custodian(){
  const iris=V(...irisPivot)
  return {
    boss:true as const,
    head:build(armor.cuirass),
    eyes:sides.map(reader),
    halo:build(armor.sunburst),
    shield:new Link().round(armor.shieldCenter,armor.shieldCenter,armor.shieldRadius),
    collars:tiers.map(n=>build(p=>armor.collar(p,n))),
    mirrors:Array.from({length:15},()=>build(p=>p.put('nail',M.Mirror,V(),V(3.78,13.51,1.16)))),
    arms:sides.map(k=>({
      k,...sleeves(k),
      wings:tiers.map(n=>build(p=>armor.collector(p,k,n))),
      palm:gauntlet(),
      aperture:new Link().round(iris,iris,3.31/ECHO_SCALE),
      fingers:joints.map(j=>tiers.map(i=>{
        const w=j[6]*[.945,.84,.71][i]
        return new Link().round(V(0,0,w*.06),V(0,j[3+i]-.36*w,w*.06),.55*w)
      }))
    }))
  }
}

// This rig belongs to the simulation. Rendering a second eye, dropping
// detail, or skipping a frame never changes the contact solution.
export class ArmorContact extends Articulation{
  private body
  private core?:Link
  constructor(id:number){
    super()
    this.body=id===3?custodian():warden(id)
  }
  private forearm(g:Combat,part:ReturnType<typeof custodian>['arms'][number]){
    const k=part.k,t=g.world
    const reach=g.palmReach(k),jam=g.interrupt(k)
    emitterPivot(k,t,reach,pivot,orientation)
    arm.update(k,reach,pivot,orientation)
    frame.makeBasis(arm.across,arm.axis,arm.depth).setPosition(arm.start)
    this.attach(part.upper,frame.premultiply(root))
    frame.makeBasis(arm.across,arm.axis,arm.depth).setPosition(arm.end)
    this.attach(part.lower,frame.premultiply(root))
    wrist.compose(pivot,orientation,size.set(k,1,1)).premultiply(root)
    echoWrist(reach,at,rotation)
    wrist.multiply(frame.compose(at,rotation,size.setScalar(ECHO_SCALE)))
    this.attach(part.palm,wrist)
    if(g.learned&&g.bodyScale>.91)this.attach(part.aperture,wrist)
    for(let i=0;i<5;i++){
      echoFinger(i,t+k,reach,jam,fingers[0],fingers[1],fingers[2])
      const j=joints[i]
      chain.copy(wrist)
      for(let n=0;n<3;n++){
        if(n)at.set(0,j[n+2],0)
        else at.set(j[0],j[1],j[2])
        chain.multiply(frame.compose(at,rotation.setFromEuler(fingers[n]),unit))
        this.attach(part.fingers[i][n],chain)
      }
    }
  }
  slide(g:Combat,a:Sentinel,dt:number){
    this.begin(g.now,dt)
    // Preserve the original .9 m firing clearance as a constraint when a
    // joint pushes inward. The pilot contributes the remaining .69 m.
    this.core??=new Link().round(origin,origin,a.r+.21)
    this.attach(this.core,frame.makeTranslation(a.p))
    const body=this.body,t=g.world
    frontage(a.facing,t,a.boss,a.id,rotation)
    root.compose(a.p,rotation,size.setScalar(a.boss?g.bodyScale:1))
    if(!body.boss){
      this.attach(body.optic,root)
      this.attach(body.gyro,frame.compose(origin,armor.gyroPose(rotation,t,a.id),unit).premultiply(root))
      for(let i=0;i<2;i++){
        const k=sides[i]
        armor.vanePose(rotation,k,t,a.id,a.charge)
        this.attach(body.vanes[i],frame.compose(origin,rotation,unit).premultiply(root))
        if(!a.id||!g.learned)continue
        wardenNozzle(a.id,k,reachAfterFire(a.clock,a.charge),at)
        at.z-=.87
        rotation.setFromAxisAngle(Z,armor.podRoll(k,a.id))
        this.attach(body.pods[i],frame.compose(at,rotation,unit).premultiply(root))
      }
    }else{
      this.attach(body.head,root)
      if(g.pos.distanceToSquared(a.p)<31*31){
        const opening=lidOpening(a.charge,a.hit,t)
        for(let i=0;i<2;i++){
          const {link,rows}=body.eyes[i]
          for(const row of rows)for(let j=0;j<14;j++)lidPoint(row.edge,j,opening,row.points[j])
          eyeFrame(sides[i],at,rotation)
          this.attach(link,frame.compose(at,rotation,unit).premultiply(root))
        }
      }
      if(g.age!==g.bossAge||g.now<g.shieldUntil||g.reflecting)this.attach(body.shield,root)
      rotation.setFromAxisAngle(Z,armor.crownRoll(t))
      this.attach(body.halo,frame.compose(armor.crownBase,rotation,unit).premultiply(root))
      for(let n=g.armor;n<3;n++){
        armor.collarPose(rotation,t,n)
        this.attach(body.collars[n],frame.compose(armor.collarBase(at,n),rotation,unit).premultiply(root))
      }
      for(const part of body.arms){
        for(let n=g.armor;n<3;n++){
          armor.collectorPose(rotation,part.k,n,t,a.charge)
          this.attach(part.wings[n],frame.compose(armor.collectorBase(at,part.k),rotation,unit).premultiply(root))
        }
        this.forearm(g,part)
      }
      // Loose mirror splinters are optical debris. The vanes form a
      // physical surface once they seat against the active shield.
      if(g.reflecting){
        const open=armor.mirrorOpening(true,g.now,g.shieldUntil,g.breach)
        if(open<.27)for(let i=0;i<body.mirrors.length;i++){
          armor.mirrorPose(i,t,open,at,rotation)
          this.attach(body.mirrors[i],frame.compose(at,rotation,unit).premultiply(root))
        }
      }
    }
    return this.resolve(g)
  }
}
