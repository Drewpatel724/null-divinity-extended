import * as T from 'three'
import type {FrameContext} from '../types'
import type {Game} from '../../game'
import type {Effects} from '../../fx'
import {sharedAlloy} from '../../metal'
import {Form,detail} from '../../harbour-form'
import {V,Y,tau,smooth} from '../../math'
import type {Penumbra} from './sim'
import {barrel,forkPoint,injector} from './course'
import {railRibs,type RailRib} from './driver-course'
import vertex from './driver.vert'
import orbitalLight from '../../shaders/orbital-light.glsl'
import surface from './driver.frag'

type Vec=T.Vector3
enum M {
  Ceramic, Casing, Steel, Niobium, Carbon, Alloy, Copper, Gold,
  Fins, Bus, Cloud, Caution, Lens, Throat, Polar,
  Guide, Coil, Flux, Fringe, Trap, Filament, Recoil
}
const finishes=Object.entries(M)
  .filter(([,id])=>typeof id==='number')
  .map(([name,id])=>`const float D_${name}=${id}.;`).join('\n')
const vertexShader=vertex.replace('// FINISHES',finishes)
const fragmentShader=orbitalLight+'\n'+surface.replace('// FINISHES',finishes)

// Cross section of a casting, in metres. Each edge has its own finish.
// The same sweep can follow a curved rail or one straight half of a fork.
type Frame={center:Vec,x:Vec,y:Vec,z:Vec}
type Path=(s:number)=>Frame
type Profile=[number,number,M][]
const at=(f:Frame,x:number,y=0,z=0)=>f.center.clone()
  .addScaledVector(f.x,x).addScaledVector(f.y,y).addScaledVector(f.z,z)
const aim=(f:Frame,x:number,y:number)=>V().addScaledVector(f.x,x).addScaledVector(f.y,y).normalize()
function sweep(f:Form,path:Path,a:number,b:number,profile:Profile,steps=1,cap=false){
  const count=profile.length,strip=count*2
  for(let j=0;j<=steps;j++){
    const s=a+(b-a)*j/steps,k=path(s)
    for(let i=0;i<count;i++){
      const [x,y,m]=profile[i],[u,v]=profile[(i+1)%count]
      const n=aim(k,v-y,x-u)
      const q=f.point(at(k,x,y),n,s,0,m,a)
      f.point(at(k,u,v),n,s,1,m,a)
      if(j)f.face(q-strip,q-strip+1,q+1,q)
    }
    // End caps are only needed on exposed, convex windings.
    if(cap&&(j===0||j===steps)){
      const p=profile.map(([x,y])=>at(k,x,y))
      if(j===0)p.reverse()
      for(let n=1;n<count-2;n+=2)f.quad(M.Steel,p[0],p[n],p[n+1],p[n+2])
    }
  }
}
function rect(x:number,y:number,w:number,h:number,m:M):Profile{
  return [[x-w,y-h,m],[x+w,y-h,m],[x+w,y+h,m],[x-w,y+h,m]]
}
function collar(x:number,y:number,w:number,h:number,r:number,m:M,edge=M.Steel):Profile{
  return [[x-w+r,y-h,m],[x+w-r,y-h,edge],[x+w,y-h+r,m],[x+w,y+h-r,edge],
    [x+w-r,y+h,m],[x-w+r,y+h,edge],[x-w,y+h-r,m],[x-w,y-h+r,edge]]
}

// Turn a succession of rings about a socket. Repeated station values
// describe an annular flange. The last ring can close to a small bore.
function socket(f:Form,k:Frame,profile:Profile,steps:number){
  for(let i=0;i<profile.length-1;i++){
    const [a,r,m]=profile[i],[b,t]=profile[i+1]
    for(let j=0;j<=steps;j++){
      const u=j/steps,d=aim(k,Math.cos(tau*u),Math.sin(tau*u))
      const n=d.clone().multiplyScalar(b-a).addScaledVector(k.z,r-t).normalize()
      const tag=-100-(r+t)*.5
      const q=f.point(at(k,0,0,a).addScaledVector(d,r),n,u,0,m,tag)
      f.point(at(k,0,0,b).addScaledVector(d,t),n,u,1,m,tag)
      if(j)f.face(q-2,q,q+1,q-1)
    }
  }
}

// Each open magnet is three independent sectors held in formation.
// X points away from the corridor. Positive Y is the approach face.
function ringFrame(rib:RailRib,s:number){
  const a=rib.start+s/rib.radius
  const x=V().addScaledVector(rib.x,Math.cos(a)).addScaledVector(rib.y,Math.sin(a))
  const y=rib.normal.clone().negate()
  return {center:rib.center.clone().addScaledVector(x,rib.radius),x,y,z:V().crossVectors(x,y)}
}
function winding(f:Form,r:RailRib){
  const path=(s:number)=>ringFrame(r,s)
  const length=(r.end-r.start)*r.radius
  const n=Math.ceil(length/18),steps=n*2
  // Recessed titanium tension hoop, exposed coil on the inside.
  const base=collar(0,0,4.47,4.83,1.57,M.Carbon,M.Steel)
  base[6][2]=M.Bus
  sweep(f,path,0,length,base,steps,true)
  sweep(f,path,.3,length-.3,rect(2.61,0,2.67,2.39,M.Fins),steps)
  for(const side of [-1,1]){
    sweep(f,path,.2,length-.2,rect(-3.97,3.14*side,1.24,1.04,M.Copper),steps)
    sweep(f,path,.2,length-.2,rect(-2.08,4.81*side,.43,.38,M.Cloud),steps,true)
    // Periodic exposed gaps reveal the black race beneath the white
    // ceramic. The shallow outer facets pick out a moving annular glint.
    for(let j=0;j<n;j++){
      const a=.28+j*length/n,b=(j+1)*length/n-.28
      const y=side*4.45
      const cover=collar(1.93,y,3.26,1.86,.91,j%4===1?M.Casing:M.Ceramic,M.Alloy)
      cover[2][2]=M.Niobium
      if(j%7===2)cover[side>0?4:0][2]=M.Caution
      sweep(f,path,a,b,cover,2,true)
    }
  }
  f.level('near')
  for(let j=1;j<n;j++){
    const s=j*length/n
    sweep(f,path,s-.46,s+.46,collar(0,0,5.46,5.5,1.18,j%3?M.Gold:M.Steel),1,true)
  }
  for(let j=0;j<n;j++){
    const s=(j+.5)*length/n
    // Bolt through the cheek into the copper lace, with its head just
    // under the maximum height of the casting.
    for(const side of [-1,1]){
      const k=path(s+3.12*side)
      const center=at(k,1.76,6.29*side)
      socket(f,{center,x:k.x,y:k.z,z:k.y.clone().multiplyScalar(side)},
        [[-.26,.723,M.Copper],[.11,.68,M.Gold],[.11,.44,M.Carbon],[.05,.01,M.Steel]],8)
    }
  }
  f.level('both')
  for(const [s,d] of [[0,-1],[length,1]]){
    const k=path(s)
    k.z.multiplyScalar(d)
    // On the terminal jaws the lens peers out from deep in the collar.
    socket(f,k,[[-2.2,4.21,M.Niobium],[.08,4.37,M.Copper],[.19,4.09,M.Alloy],
      [.19,3.42,M.Fins],[.08,3.37,M.Bus],[.08,2.99,M.Throat],[.16,1.37,M.Lens],[.18,.01,M.Lens]],12)
  }
}

const throat=130/275
function fork(f:Form,i:number){
  const root=forkPoint(i,throat)
  const radial=V().subVectors(root,injector).normalize()
  const tangent=V().crossVectors(barrel,radial)
  // The knee houses a pair of opposed ceramic bearings. Clock the
  // inboard pole face towards the seed and keep both on the solid joint.
  const pin={center:root,x:barrel,y:tangent,z:radial.clone().negate()}
  socket(f,pin,[[-6.84,.01,M.Alloy],[-6.84,1.74,M.Cloud],[-6.69,2.43,M.Gold],
    [-5.91,3.54,M.Ceramic],[-4.09,5.59,M.Casing],[-2.58,6.39,M.Fins],
    [-.36,6.81,M.Copper],[.19,6.93,M.Copper],[1.17,6.84,M.Fins],
    [3.07,6.11,M.Steel],[4.54,5.19,M.Gold],[5.18,4.63,M.Niobium],
    [5.18,4.31,M.Bus],[5.61,3.94,M.Gold],[5.97,3.26,M.Throat],
    [5.76,2.76,M.Polar],[6.08,2.08,M.Lens],[6.61,.01,M.Lens]],40)
  f.level('near')
  for(let j=0;j<20;j++){
    const a=tau*j/20,normal=aim(pin,Math.cos(a),Math.sin(a))
    if(Math.abs(normal.dot(tangent))<.67)continue
    const x=V().crossVectors(pin.z,normal)
    const center=root.clone().addScaledVector(normal,6.74)
    socket(f,{center,x,y:pin.z,z:normal},[[-.44,.516,M.Copper],[.19,.493,M.Gold],
      [.19,.288,M.Carbon],[.14,.22,M.Steel],[.14,.01,M.Alloy]],8)
  }
  f.level('both')

  // Two distinct gradients meet at the pole. Extrude the refractory
  // back, winding and inner shoes along the exact two collision lines.
  for(const end of [0,1]){
    const axis=forkPoint(i,end).sub(root)
    const length=axis.length(),z=axis.normalize(),y=tangent.clone().multiplyScalar(end?1:-1)
    const x=V().crossVectors(y,z)
    const path=(s:number)=>({center:root.clone().addScaledVector(z,s),x,y,z})
    const tube=collar(.71,0,3.53,4.33,1.14,M.Niobium,M.Alloy)
    tube[2][2]=M.Fins
    sweep(f,path,2.61,length-1.39,tube)
    sweep(f,path,6.8,length-2.92,rect(-2.43,0,1.71,3.27,M.Fins),1,true)
    sweep(f,path,6.8,length-2.92,rect(-4.09,0,.47,1.79,M.Polar),1,true)
    sweep(f,path,7.44,length-3.18,rect(-4.51,0,.47,.38,M.Cloud),1,true)
    const n=10,l=(length-14.46)/n
    for(const side of [-1,1]){
      sweep(f,path,5.39,length-3.2,rect(.49,4.24*side,1.93,.65,M.Copper),1,true)
      sweep(f,path,5.39,length-3.2,rect(.18,4.88*side,.58,.21,M.Bus),1,true)
      sweep(f,path,7.27,length-4.29,rect(-4.71,3.27*side,.41,.51,M.Gold),1,true)
      // Laminate the closed steel yokes over the returning copper.
      // A gap under every shoe exposes the magnetic race behind it.
      for(let j=0;j<n;j++){
        const a=8.41+j*l,b=a+l-.44
        const shoe=collar(-3.089,4.071*side,1.81,1.358,.87,j%5===2?M.Alloy:M.Casing)
        shoe[6][2]=j%3===2?M.Copper:M.Niobium
        sweep(f,path,a,b,shoe,1,true)
        const outer=collar(3.21,3.746*side,1.862,1.621,1.06,j%4?M.Ceramic:M.Casing,M.Steel)
        outer[2][2]=j%5===1?M.Caution:M.Alloy
        sweep(f,path,a+.19,b-.19,outer,1,true)
        f.level('near')
        const k=path(a+1.26),pivot=at(k,.118,5.01*side)
        socket(f,{center:pivot,x:k.x,y:k.z,z:k.y.clone().multiplyScalar(side)},
          [[-.17,.866,M.Copper],[.34,.866,M.Gold],[.41,.73,M.Steel],[.41,.48,M.Fins],
            [.31,.381,M.Caution],[.31,.014,M.Caution]],8)
        f.level('both')
      }
    }
    // The slotted moving-side face remains dark between discharge teeth.
    for(let j=0;j<n;j++){
      const a=8.33+j*l
      sweep(f,path,a,a+l*.77,collar(4.821,0,.91,2.047,.593,j%3?M.Fins:M.Caution,M.Gold),1,true)
      f.level('near')
      const stop=a+l-1
      sweep(f,path,stop,stop+.63,collar(-.077,0,5.84,5.42,2.52,j%4===1?M.Gold:M.Steel),1,true)
      for(const side of [-1,1]){
        sweep(f,path,a+l*.17,a+l*.814,rect(-3.41,5.34*side,.344,.231,M.Gold),1,true)
        sweep(f,path,a+l*.09,a+l*.71,rect(3.16,5.38*side,.286,.237,M.Copper),1,true)
      }
      // The launch shoe is bolted twice to the closed return. Each
      // transverse lug breaks the line of sight into the hot channel.
      for(const t of [.19,.67]){
        const start=a+l*t
        sweep(f,path,start,start+.42,collar(-5.254,0,.528,3.82,.37,M.Niobium,M.Alloy),1,true)
      }
      f.level('both')
    }
    // Concentric flares terminate the power trunk and its twin rails.
    socket(f,path(length),[[-7.81,4.23,M.Steel],[-6.36,6.6,M.Ceramic],
      [-3.55,6.71,M.Copper],[-3.12,6.98,M.Gold],[-2.28,6.98,M.Niobium],
      [-2.15,6.42,M.Fins],[-.73,6.42,M.Steel],[.06,6.94,M.Casing],
      [1.54,6.69,M.Alloy],[2.74,5.88,M.Copper],[2.74,5.28,M.Cloud],
      [2.74,4.21,M.Throat],[1.09,3.83,M.Fins],[.29,2.78,M.Gold],
      [.68,2.35,M.Throat],[.67,1.59,M.Lens],[1.43,.014,M.Lens]],20)
  }
}

// Store a parametric centre line and tangent, not a pre-projected streak.
// Each eye builds a ribbon at the true depth of the field and filters
// it to a pixel at large distances. Tag is a strand's phase or handedness.
function strand(f:Form,m:M,tag:number,steps:number,point:(t:number)=>Vec){
  const path=Array.from({length:steps+1},(_,i)=>point(i/steps))
  for(let i=0;i<=steps;i++){
    const direction=V().subVectors(path[Math.min(i+1,steps)],path[Math.max(0,i-1)]).normalize()
    const q=f.point(path[i],direction,i/steps,-1,m,tag)
    f.point(path[i],direction,i/steps,1,m,tag)
    if(i)f.face(q-2,q-1,q+1,q)
  }
}
function along(k:Frame){
  return k.center.clone().addScaledVector(k.x,-5.35)
}
function lead(f:Form,index:number){
  const rib=railRibs[index],k=Math.floor(index/3)
  const length=(rib.end-rib.start)*rib.radius
  const first=along(ringFrame(rib,0)),last=along(ringFrame(rib,length))
  // Remanent flux bridges the broken ends of each magnet. Only a pair
  // of finer streamlines leads on to the next coil, leaving the course
  // open from the side as the pilot approaches the first break.
  const next=railRibs[k*3+(index+1)%3]
  const end=(next.start+(index%3===2?tau:0)-rib.start)*rib.radius
  strand(f,M.Coil,index*.079,21,t=>along(ringFrame(rib,length+(end-length)*t))
    .addScaledVector(rib.normal,12.4*Math.sin(Math.PI*t)))
  if(k===4)return
  const to=railRibs[index+3]
  const far=along(ringFrame(to,0)),tip=along(ringFrame(to,(to.end-to.start)*to.radius))
  const offset=V().subVectors(to.center,rib.center)
  for(const side of [0,1]){
    const a=side?last:first,b=side?tip:far
    const curve=new T.CubicBezierCurve3(a,a.clone().addScaledVector(offset,.38),b.clone().addScaledVector(offset,-.38),b)
    strand(f,M.Guide,k+.19*side,26,t=>curve.getPoint(t))
  }
}

const meridian=V().crossVectors(Y,barrel)
function wavefront(f:Form){
  // Three helically displaced fields pass through the pole axes. The
  // lobes alternate along the tube as in a stellarator. Open space
  // between the stages keeps the aperture from becoming a solid halo.
  for(const z of [-125,-82,-32,0,41,91,139]){
    const center=injector.clone().addScaledVector(barrel,z)
    const radius=forkPoint(0,(z+130)/275).distanceTo(center)
    const main=Math.abs(z)>110||z===0
    const phase=.7*z
    for(let pole=0;pole<3;pole++){
      for(let j=main?-2:-1;j<=(main?2:1);j++){
        const kind=j?M.Fringe:M.Flux
        strand(f,kind,j,44,t=>{
          const a=Math.PI/2+(pole+t)*tau/3
          const h=Math.sin(Math.PI*t)
          const d=t*tau+phase+.06*j
          const r=radius-1.6+h*((main?25:12)*Math.cos(d)+j*(main?3.4:1.92)+9.3)
          return center.clone().addScaledVector(meridian,r*Math.cos(a)).addScaledVector(Y,r*Math.sin(a))
            .addScaledVector(barrel,h*((main?27:14)*Math.sin(d)+.38*j))
        })
      }
    }
  }
  for(let pole=0;pole<3;pole++){
    const root=forkPoint(pole,throat)
    const radial=V().subVectors(root,injector).normalize()
    const tangent=V().crossVectors(barrel,radial)
    // A thick, bowed jet breaks into a fan of filaments at the pole
    // and contracts to a fine caustic at the seed's surface.
    for(let j=-6;j<=6;j++){
      strand(f,j===0?M.Trap:M.Filament,j,40,t=>{
        const h=Math.sin(t*Math.PI),a=2.18*j+t*3.6
        const spread=(.31+.177*Math.abs(j))*h
        const arc=(j?spread*5.31:0)
        return injector.clone().addScaledVector(radial,78.51-65.12*t)
          .addScaledVector(tangent,h*9.36+Math.cos(a)*arc)
          .addScaledVector(barrel,-h*6.71+Math.sin(a)*arc)
      })
    }
    for(const offset of [-1,1]){
      strand(f,M.Recoil,offset,47,t=>{
        const a=offset*(2.59*t+.336)+Math.PI/2+pole*tau/3
        const r=14.1+t*101.
        return injector.clone().addScaledVector(barrel,145*t)
          .addScaledVector(meridian,Math.cos(a)*r).addScaledVector(Y,Math.sin(a)*r)
      })
    }
  }
}

const fire=V(2.43,1.21,.42),ice=V(.27,1.23,2.46)
const poles=[0,1,2].flatMap(i=>[forkPoint(i,0),forkPoint(i,throat),forkPoint(i,1)])
export class Driver {
  readonly root=new T.Group()
  private readonly surface
  private readonly field
  private readonly barrel
  private readonly rings:T.BufferGeometry[]=[]
  private readonly pulse=new T.Vector4()

  constructor(ctx:FrameContext){
    this.root.name='Penumbra • Induction rail'
    const uniforms={...ctx.u,uAlloy:{value:sharedAlloy()},uInjector:{value:injector},uBarrel:{value:barrel},
      uPulseState:{value:this.pulse}}
    const shaders={uniforms,vertexShader,fragmentShader,side:T.DoubleSide}
    this.surface=new T.ShaderMaterial(shaders)
    this.field=new T.ShaderMaterial({...shaders,defines:{MAGNETIC:1},transparent:true,
      depthWrite:false,forceSinglePass:true,blending:T.AdditiveBlending})
    const stream=new Form(),body=new Form()
    for(let i=0;i<5;i++){
      const ring=new Form()
      for(let j=3*i;j<3*i+3;j++){
        winding(ring,railRibs[j])
        lead(stream,j)
      }
      const geometry=ring.geometry()
      this.rings.push(geometry)
      this.root.add(new T.Mesh(geometry,this.surface))
    }
    for(let i=0;i<3;i++)fork(body,i)
    this.barrel=body.geometry()
    this.root.add(new T.Mesh(this.barrel,this.surface))
    const plasma=new Form()
    wavefront(plasma)
    for(const ribbons of [plasma,stream]){
      const geometry=ribbons.geometry()
      geometry.boundingSphere!.radius+=32
      const mesh=new T.Mesh(geometry,this.field)
      mesh.renderOrder=3
      this.root.add(mesh)
    }
  }
  update(g:Game,m:Penumbra,fx:Effects,coarse:boolean){
    // Sample signed mission time. Reversing a failed dive brings the
    // recoil wave back through the magnet before the field reseals.
    const t=m.phase<2?0:m.plunge
    const lock=1-smooth(0,.23,t)
    const release=smooth(0,.12,t)*(1-smooth(.86,1.52,t))
    // Bend the last centimetres of each filament along the seed's
    // actual release, including a partial rewind to the injector.
    const advance=t<1.52?barrel.dot(m.seed)-barrel.dot(injector):0
    this.pulse.set(lock,release,advance,m.iris)
    for(let i=0;i<this.rings.length;i++){
      const d=g.pos.distanceTo(railRibs[3*i].center)
      detail(this.rings[i],d<(coarse?284:522))
    }
    const d=g.pos.distanceTo(injector)
    detail(this.barrel,d<(coarse?331:743))
    if(d<2300){
      for(let i=0;i<poles.length;i++){
        const pole=poles[i],lens=i%3===1
        fx.point(pole,lens?fire:ice,lens?37:24,lens?.27+.61*lock+.8*release:.31+.5*release)
      }
    }
  }
  dispose(){
    for(const mesh of this.root.children)(mesh as T.Mesh).geometry.dispose()
    this.surface.dispose()
    this.field.dispose()
  }
}
