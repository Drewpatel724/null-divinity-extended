import * as T from 'three'
import {clamp,smooth,tau,V} from '../../math'
import type {Game} from '../../game'
import type {Effects} from '../../fx'
import type {Lance} from '../../lances'
import type {PhotonSea} from './sim'
import {Bench,Finish as F,radial,turn} from './bench'
import {LIGHT} from './gravity'
import {aperture,bezel,glassHeight,hinge,lip,mallet,muzzle,onGlass,panes,striker} from './repeater'

const cold=V(.84,1.54,2.47),hot=V(2.86,.197,.034),spark=V(2.81,2.48,1.96)
const sight=V(),p=V(),q=V()

// The repeater bells bolt onto two shoulders of the existing bezel.
// A coiled spring, a fixed shaft and a pair of rails support each fork.
function mounting(material:T.ShaderMaterial){
  const b=new Bench(712)
  // Open profiles share a seam instead of stacking complete closed rings.
  b.lathe(V(),[[13.58,.98,.53],[13.58,2.39]],F.Ink,80)
  b.lathe(V(),[[aperture,2.39],[aperture,.98,.47]],F.Ink,80)
  b.lathe(V(),[[13.58,2.39],[13.58,2.62],[13.52,2.68],[13.29,2.68],
    [aperture,2.62],[aperture,2.39]],F.Brass,80)
  b.lathe(V(),[[13.589,2.16],[13.589,2.21]],F.Gold,80)
  for(const k of [-1,1]){
    const lo=Math.PI*(k<0?.552:.221),hi=Math.PI*(k<0?.779:.448)
    b.ring(14.645,1.82,1.48,.752,F.Iron,10,.108,lo,hi)
    for(const r of [13.886,15.37])b.ring(r,.164,1.931,.239,F.Gold,10,0,lo,hi)
    for(let j=1;j<6;j++){
      const a=lo+(hi-lo)*(.3+j*.066)
      b.box(radial(14.46,a,1.89),V(1.16,.216,.183),F.Carbon,turn(a))
      b.box(radial(14.594,a,1.985),V(.78,.071,.031),F.Steel,turn(a))
    }
    const x=hinge.x*k,y=hinge.y
    b.boss(x,y,1.81,1.26,.412,F.Brass,18)
    b.boss(x,y,2.219,1.11,.28,F.Carbon,16)
    for(let i=0;i<2;i++)b.lathe(V(x,y,2.51+i*.176),[[.921,0],[.986,.061],[.986,.123],[.913,.168]],F.Copper,18)
    b.boss(x,y,2.46,.455,1.111,F.Steel,14)
    b.boss(x,y,3.567,.286,.094,F.Gold,10)
    b.box(V(x,y,3.677),V(.31,.079,.051),F.Tick,turn(-.36*k))
    for(let j=0;j<7;j++){
      const pin=radial(1.067,tau*j/7)
      b.box(V(x+pin.x,y+pin.y,2.299),V(.057,.148,.234),F.Iron,turn(tau*j/7))
    }
    // Matched rolled lips. The deeper red cup extends further into its
    // seat and has an additional copper mass behind the ruby.
    const at=V(bezel*k,bezel,hinge.z)
    b.lathe(at,[[1.16,-1.69],[1.32,-1.34],[1.32,-.79],[1.122,-.434],
      [lip,-.092],[lip,.086],[1.27,.164],[1.04,.164],[.93,.126]],F.Brass,24)
    b.lathe(at,[[1.188,-.81],[1.374,-.704],[1.374,-.548],[1.16,-.441]],F.Steel,16)
    if(k>0)b.lathe(at,[[1.31,-1.11],[1.462,-1.091],[1.462,-.843],[1.27,-.781]],F.Copper,16)
    b.lathe(at,[[1.219,.157],[1.174,.25],[1.09,.307],[.983,.316],[.884,.26],[.86,.09]],F.Gold,24)
    b.boss(at.x,at.y,3.02,.891,.221,F.Carbon,16)
    b.lathe(at,[[.748,.171],[.677,.219,.47],[.529,.219,.32],[.457,.17,.19]],k<0?F.Amber:F.Signal,20)
    b.boss(at.x,at.y,3.25,.477,.107,F.Brass,14)
    b.boss(at.x,at.y,3.351,.359,.108,F.Ink,12)
    b.boss(at.x,at.y,3.46,.128,.064,F.Steel,9)
  }
  return b.build('Repeater • twin bells and spring barrels',material)
}

function fork(material:T.ShaderMaterial){
  const b=new Bench(913)
  b.ring(.639,.373,.031,.473,F.Brass,16,.063)
  b.ring(.593,.186,.269,.09,F.Steel,16)
  const normal=V(-striker.y,striker.x,0).normalize()
  for(const k of [-1,1]){
    const a=striker.clone().multiplyScalar(.098).addScaledVector(normal,k*.419)
    const elbow=striker.clone().multiplyScalar(.422).addScaledVector(normal,k*.258)
    const end=striker.clone().multiplyScalar(.934).addScaledVector(normal,k*.126)
    b.beam(a,elbow,.197,F.Brass,.249)
    b.beam(elbow,end,.162,F.Gold,.189)
    b.beam(a.clone().setZ(.114),elbow.clone().setZ(.114),.056,F.Steel)
  }
  for(const t of [.37,.79]){
    const c=striker.clone().multiplyScalar(t)
    b.beam(c.clone().addScaledVector(normal,-.221),c.clone().addScaledVector(normal,.221),.171,F.Copper,.198)
    b.boss(c.x,c.y,.104,.156,.158,F.Steel,8)
  }
  b.lathe(striker,[[0,-.392],[.458,-.331],[mallet,-.162],[mallet,.143],[.503,.301],
    [.371,.397],[.216,.397],[0,.34]],F.Steel,16)
  b.lathe(striker,[[.51,.302],[.512,.354],[.44,.419],[.292,.423]],F.Brass,16)
  b.boss(striker.x,striker.y,.379,.22,.068,F.Carbon,10)
  b.box(striker.clone().setZ(.454),V(.257,.062,.024),F.Steel,turn(-.36))
  return b.build('Repeater • split hammer',material)
}

// One transparent draw for the pressure window and both cabochons.
// The independent vertex normals keep the curved specular image smooth.
function lenses(){
  const positions:number[]=[],normals:number[]=[],piece:number[]=[],indices:number[]=[]
  for(const pane of panes){
    const {side:k,x,y,r,curve:radius}=pane
    const n=k?32:80,steps=k?7:9
    const pitch=Math.asin(r/radius)/steps
    const start=piece.length
    for(let i=0;i<=steps;i++){
      const t=radius*Math.sin(i*pitch)
      const z=glassHeight(t,pane),h=z-pane.z
      for(let j=0;j<n;j++){
        const a=j*tau/n,u=Math.cos(a)*t,v=Math.sin(a)*t
        positions.push(x+u,y+v,z)
        normals.push(u/radius,v/radius,h/radius)
        piece.push(k)
        if(!i)continue
        const l=start+i*n+j,m=start+i*n+(j+1)%n
        indices.push(l-n,l,m)
        if(i>1)indices.push(l-n,m,m-n)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setIndex(indices)
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  g.setAttribute('piece',new T.Float32BufferAttribute(piece,1))
  return g
}

const vertexShader=`
attribute float piece;
varying vec3 w,n;
varying vec3 pane;
void main(){
  vec4 point=modelMatrix*vec4(position,1.);
  w=point.xyz;
  n=normalize(mat3(modelMatrix)*normal);
  pane=vec3(position.xy,piece);
  gl_Position=projectionMatrix*viewMatrix*point;
}`

export class RepeaterCase{
  readonly root=new T.Group()
  readonly forks
  readonly crystal
  private from=V()
  private to=V()
  constructor(material:T.ShaderMaterial,fragmentShader:string){
    const right=fork(material),left=right.clone()
    left.scale.x=-1
    this.forks=[left,right]
    const glass=new T.ShaderMaterial({
      vertexShader,fragmentShader,transparent:true,premultipliedAlpha:true,depthWrite:false,
      uniforms:{...material.uniforms,uTrace:{value:new T.Vector4()},uResponse:{value:new T.Vector4()},uLightSpeed:{value:LIGHT},
        uLift:{value:new T.Vector2()},uExtent:{value:aperture},uBell:{value:new T.Vector2()}}
    })
    this.crystal=new T.Mesh(lenses(),glass)
    this.crystal.name='Repeater • pressure glass'
    this.crystal.renderOrder=3
    this.root.add(mounting(material),left,right,this.crystal)
  }
  update(g:Game,m:PhotonSea,bolts:readonly Lance[]){
    const {frame,chime}=m,[a,b]=chime.pair
    // During the afterglow the skiff carries both ends of the channel.
    // Rebuild from the simulation on every pass, including stereo eyes.
    const shot=bolts[bolts.length-1]
    if(shot?.time===chime.lastHit){
      shot.a=muzzle(this.from,g)
      shot.b=this.to.copy(chime.point).applyQuaternion(frame.hull.quaternion).add(frame.hull.position)
    }
    const u=this.crystal.material.uniforms
    for(let i=0;i<2;i++){
      const h=chime.pair[i],arm=this.forks[i]
      arm.position.copy(hinge);arm.position.x*=h.side
      arm.rotation.z=h.side*h.angle
    }
    const aligned=m.attached&&chime.ready&&onGlass(sight,g,frame)
    u.uTrace.value.set(sight.x,sight.y,chime.impact.x,chime.impact.y)
    u.uBell.value.copy(b.contact)
    u.uLift.value.set(a.angle,b.angle)
    u.uResponse.value.set(aligned?1:0,chime.age,a.wave,b.wave)
  }
  transmit(m:PhotonSea,fx:Effects,palm:T.Vector3,watch:T.Vector3){
    // A material point of the tether moves from the hub into the glove.
    // Width tapers with the strand. A short wake keeps the crossing
    // visible as perspective speeds the last few metres past the visor.
    for(const h of m.chime.pair){
      if(h.wave<0||h.pulse<0||h.arrivalAge>.43)continue
      const color=h.side<0?cold:hot
      const late=Math.max(h.arrivalAge,0)
      const glow=(1-smooth(.018,.43,late))*Math.exp(-5*late)
      const t=clamp(h.pulse),width=.27+1.66*(1-t)
      p.lerpVectors(watch,palm,t)
      q.lerpVectors(watch,palm,clamp(h.pulse-.19))
      fx.point(p,color,width*1.76,.81*glow)
      fx.point(p,spark,width*.51,1.43*glow)
      if(h.pulse<1.19)fx.line(p,q,color,2.4*glow,0)
    }
  }
}
