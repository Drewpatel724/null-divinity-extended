import * as T from 'three'
import {Form,detail} from './harbour-form'
import {quay,bearing,harbourRise,waterline,bays,innerRadius,outerRadius,
  wingAngle as angle,roofHeight as height} from './harbour-contact'
import {arbor} from './arbor'
import {V,clamp,smooth,tau} from './math'
import {q,shapes} from './forge'
import type {Shared} from './sky'
import type {Effects} from './fx'
import vertexShader from './shaders/refuge.vert'
import surface from './shaders/refuge.frag'
import monitor from './shaders/aster.glsl'

const fragmentShader=surface.replace('// ASTER_MONITOR',monitor)

const enum Finish {Dark,Opal,Brass,Silver,Honey,Ice,Walk,Window,Pulse,Garden}
const opal=Finish.Opal,dark=Finish.Dark,brass=Finish.Brass,silver=Finish.Silver
const warm=V(1.97,1.09,.421),cool=V(.23,1.239,1.711),p=V()

// One pair of windows for every pair of skiffs. On each wing two faces
// carry 64 columns on eight decks, addressed in the fragment shader.
function crescents(f:Form){
  for(const side of [-1,1]){
    const stripe=side<0?Finish.Ice:Finish.Honey
    const at=(u:number,y:number,r:number)=>{
      const a=angle(u)
      return V(side*r*Math.sin(a),y,r*Math.cos(a))
    }
    const strip=(kind:number,r1:number,y1:number,r2:number,y2:number,h1=0,h2=0,tag=0)=>{
      for(let j=0;j<=bays;j++){
        const u=j/bays,bow=height(u)
        const bottom=at(u,y1+h1*bow,r1),top=at(u,y2+h2*bow,r2)
        const along=V(Math.cos(angle(u))*side,0,-Math.sin(angle(u)))
        const n=V().crossVectors(along,V().subVectors(top,bottom)).normalize()
        const i=f.point(bottom,n,u,0,kind,tag)
        f.point(top,n,u,1,kind,tag)
        if(j)f.face(i-2,i,i+1,i-1)
      }
    }
    const inside=innerRadius,outside=outerRadius
    // Half-submerged keel, cantilevered walkway, and two pressure faces.
    strip(dark,13.08,.015,12.19,.75)
    strip(dark,15.05,.015,15.97,.75)
    strip(brass,12.19,.75,15.97,.75)
    strip(silver,12.19,.75,12.19,1.142)
    strip(silver,15.97,.75,15.97,1.142)
    strip(Finish.Walk,12.19,1.142,15.97,1.142)
    strip(Finish.Window,outside,1.142,outside,9.21,0,0,side)
    strip(Finish.Window,inside,1.142,inside,9.21,0,0,side*2)
    // The roof garden vault rises toward the middle of each bay.
    strip(brass,12.26,9.21,15.844,9.21)
    strip(opal,12.26,9.21,12.34,9.424,0,.32)
    strip(opal,15.844,9.21,15.78,9.424,0,.32)
    strip(dark,12.34,9.424,15.78,9.424,.32,.32)
    strip(Finish.Garden,12.63,9.426,14.035,9.447,.32,1)
    strip(Finish.Garden,14.035,9.447,15.49,9.426,1,.32)
    strip(stripe,12.34,9.421,12.53,9.548,.32,.32)
    strip(stripe,15.78,9.421,15.581,9.548,.32,.32)
    strip(brass,13.992,9.468,14.078,9.468,1,1)
    // Bow, transom and pressure doors. Each door is aligned with the
    // local tangent, with a visible thermal seal on its leading edge.
    for(const u of [0,1]){
      const a=angle(u)
      const rot=q(0,side*a-Math.PI/2)
      const end=u?1:-1,dx=V(side*Math.cos(a),0,-Math.sin(a)).multiplyScalar(end)
      const cap=(y:number,x:number)=>at(u,y,x)
      f.quad(opal,cap(.04,12.61),cap(.04,15.56),cap(9.55,15.56),cap(9.55,12.61))
      f.quad(Finish.Garden,cap(9.45,12.63),cap(9.45,15.48),
        cap(9.465+height(u)*.32,15.48),cap(9.465+height(u)*.32,12.63))
      for(const k of [-1,1]){
        const r=14.055+1.417*k
        f.beam(brass,cap(.31,r),cap(9.661,r),.165)
        f.beam(stripe,cap(.41,r).addScaledVector(dx,.114),cap(9.573,r).addScaledVector(dx,.114),.05)
      }
      f.box(dark,cap(4.747,14.04).addScaledVector(dx,.105),V(2.357,8.55,.21),rot)
      f.level('near')
      for(let floor=0;floor<8;floor++){
        const y=1.52+floor*1.007
        f.box(silver,cap(y,14.068).addScaledVector(dx,.2),V(1.354,.917,.164),rot)
        f.box(brass,cap(y,14.068).addScaledVector(dx,.295),V(.046,.917,.057),rot)
        f.box(stripe,cap(y+.342,14.068).addScaledVector(dx,.293),V(.924,.026,.055),rot)
      }
      f.level('both')
    }
    f.level('near')
    // Compression ribs brace each eighth bay. No rib crosses a window.
    for(let j=0;j<=8;j++){
      const u=j/8,r=height(u)
      for(const k of [-1,1]){
        const face=k<0?inside:outside
        const a=at(u,.93,face+k*.245),b=at(u,4.353,face+.023*k)
        const c=at(u,9.41+r*.32,face+.303*k)
        f.beam(brass,a,b,.086,.094)
        f.beam(opal,b,c,.11,.112)
        f.beam(brass,c,at(u,9.478+r,14.041),.101,.148)
      }
    }
    f.level('both')
  }
}

function island(f:Form){
  const polar=(a:number,r:number,y:number)=>V(Math.sin(a)*r,y,Math.cos(a)*r)
  const disc=(kind:number,r1:number,h1:number,r2:number,h2:number)=>{
    for(let j=0;j<=48;j++){
      const a=tau*j/48,n=polar(a,h2-h1,r1-r2).normalize()
      const i=f.point(polar(a,r1,h1),n,j/48,0,kind)
      f.point(polar(a,r2,h2),n,j/48,1,kind)
      if(j)f.face(i-2,i,i+1,i-1)
    }
  }
  disc(dark,4.49,.018,5.962,.68)
  disc(brass,5.962,.68,5.903,1.064)
  disc(Finish.Honey,5.905,1.062,5.789,1.154)
  disc(Finish.Walk,5.789,1.154,4.13,1.154)
  disc(opal,4.13,1.154,3.872,1.608)
  disc(Finish.Garden,3.872,1.608,1.302,1.747)
  disc(Finish.Garden,1.302,1.747,.001,1.75)
  // Causeways from the island to both wings, and an open berth on the
  // near shore. All deck surfaces lie above the planar reflection.
  for(const k of [-1,1]){
    const stripe=k===-1?Finish.Ice:Finish.Honey
    f.box(dark,V(k*8.81,.673,0),V(7.319,.672,1.781))
    f.box(Finish.Walk,V(k*8.81,1.08,0),V(7.319,.144,1.896))
    for(const side of [-1,1]){
      f.beam(brass,V(k*5.598,.297,side*.62),V(k*12.388,1.08,side*.836),.104)
      f.box(stripe,V(k*8.91,1.153,side*.889),V(6.732,.028,.071))
    }
    f.box(dark,V(0,.51,k*9.495),V(1.646,.85,8.58))
    f.box(Finish.Walk,V(0,1.041,k*9.545),V(1.813,.211,8.69))
    f.box(Finish.Walk,V(0,1.051,k*13.627),V(6.504,.191,1.358))
    f.box(brass,V(0,.756,k*13.627),V(6.504,.429,1.257))
    for(let j=0;j<5;j++){
      f.box(stripe,V(0,1.149,k*(6.2+j*1.482)),V(1.321,.018,.041))
    }
  }
  f.box(dark,V(0,.556,16.59),V(4.8,.982,5.11))
  f.box(silver,V(0,1.016,16.59),V(4.735,.263,5.103))
  f.box(opal,V(0,.511,19.16),V(4.896,.948,.341))
  f.box(Finish.Pulse,V(0,.544,19.352),V(4.49,.701,.055))
  for(const k of [-1,1]){
    const stripe=k===-1?Finish.Ice:Finish.Honey
    f.box(brass,V(k*2.334,.91,16.602),V(.346,.605,5.561))
    f.box(stripe,V(k*2.334,1.216,16.602),V(.097,.027,5.108))
    for(const z of [14.351,18.838]){
      f.pipe(brass,V(k*2.331,1.207,z),V(k*2.331,1.782,z),.121,.061)
      f.part(stripe,shapes.jewel,V(k*2.331,1.86,z),V(.174,.278,.174))
    }
  }
}

export class Refuge extends T.Group {
  private readonly manifest=new T.Vector4()
  private readonly tree
  private readonly surface
  constructor(u:Shared){
    super()
    this.name='Interval • mirrored refuge'
    this.rotation.y=bearing
    const f=new Form()
    crescents(f)
    island(f)
    const uniforms={...u,uManifest:{value:this.manifest}}
    const material=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,side:T.DoubleSide})
    this.tree=arbor(u,this.manifest)
    this.surface=f.geometry()
    this.add(new T.Mesh(this.surface,material),this.tree)
  }
  update(dawn:number,count:number,fx:Effects,viewer:T.Vector3,coarse:boolean){
    this.tree.visible=dawn>19
    this.visible=dawn>7.62
    if(!this.visible)return 0
    const rise=harbourRise(dawn),admit=smooth(15.02,24.82,dawn)
    const row=(count+24)*admit,active=clamp(Math.floor(row),0,count)
    detail(this.surface,viewer.distanceToSquared(quay)<(coarse?42:71)**2)
    this.position.copy(quay).setY(waterline(rise))
    this.updateMatrix()
    this.manifest.set(active,row,admit,dawn)
    if(rise>.87)for(const k of [-1,1])for(const z of [14.351,18.838]){
      p.set(k*2.331,1.86,z).applyMatrix4(this.matrix)
      if(p.y> -19.53)fx.point(p,k<0?cool:warm,.896,.42+.129*Math.sin(dawn*1.38+z))
    }
    return active
  }
}

