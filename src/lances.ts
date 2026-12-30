import * as T from 'three'
import {V,clamp,smooth,tau} from './math'
import type {Effects} from './fx'
import type {Shared} from './sky'
import type {Game} from './game'
import type {Hands} from './hands'
import vertexShader from './shaders/lance.vert'
import fragmentShader from './shaders/lance.frag'

type Vec=T.Vector3
export type Lance={a:Vec,b:Vec,time:number,color:Vec,double:boolean,stored:boolean,age:number}
const from=V(),to=V(),wrist=V(),barrel=V(),eject=V(),flare=V(),last=V()
const CAPACITY=18
const cold=V(.075,1.17,2.45),warm=V(2.37,.743,.125)
function attribute(){
  return new T.InstancedBufferAttribute(new Float32Array(CAPACITY*4),4).setUsage(T.DynamicDrawUsage)
}

// A live energy channel is drawn as a bundle of three-dimensional curved
// ribbons. The straight axis has exactly the same endpoints as the game ray.
// Additional connectors feed the axis from the moving induction coils.
export class Lances{
  private origin=attribute()
  private end=attribute()
  private tangent=attribute()
  private id=0
  mesh:T.Mesh<T.InstancedBufferGeometry,T.ShaderMaterial>
  constructor(u:Shared){
    const geometry=new T.InstancedBufferGeometry()
    const vertices:number[]=[],faces:number[]=[]
    for(let j=0;j<7;j++){
      const base=vertices.length/3
      const steps=j<2?36:75
      for(let i=0;i<=steps;i++){
        vertices.push(i/steps,-1,j,i/steps,1,j)
        if(!i)continue
        const k=base+2*i
        faces.push(k-2,k-1,k,k,k-1,k+1)
      }
    }
    geometry.setIndex(faces)
    geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    geometry.setAttribute('origin',this.origin)
    geometry.setAttribute('endPoint',this.end)
    geometry.setAttribute('outbound',this.tangent)
    this.mesh=new T.Mesh(geometry,new T.ShaderMaterial({
      vertexShader,fragmentShader,side:T.DoubleSide,blending:T.AdditiveBlending,
      depthWrite:false,transparent:true,uniforms:{uNoise:u.uNoise}
    }))
    this.mesh.material.forceSinglePass=true
    this.mesh.visible=false
    this.mesh.frustumCulled=false
    this.mesh.renderOrder=4
    this.mesh.name='Lance • induction and discharge'
  }
  private add(a:Vec,b:Vec,age:number,type:number,out:Vec,fade:number){
    if(this.id>=CAPACITY||fade<=0||a.distanceToSquared(b)<.00009)return
    this.origin.setXYZW(this.id,a.x,a.y,a.z,age)
    this.end.setXYZW(this.id,b.x,b.y,b.z,type)
    this.tangent.setXYZW(this.id,out.x,out.y,out.z,fade)
    this.id++
  }
  // Reproject the actual coil centre through the viewmodel's optics into
  // metres. In a headset, both perspectives use the same eye transform.
  private coil(h:Hands,c:T.PerspectiveCamera,index:number){
    const hand=h.hands[index]
    wrist.setFromMatrixPosition(hand.aperture.matrixWorld)
    wrist.x*=hand.side
    const e=h.camera.projectionMatrix.elements
    const inverse=c.projectionMatrixInverse
    const z=wrist.z*.001
    if(z>=-.04)return false
    const ux=wrist.x*e[0]/(-1000*z)-e[8],uy=wrist.y*e[5]/(-1000*z)-e[9]
    wrist.set(ux,uy,.2).applyMatrix4(inverse)
    wrist.multiplyScalar(z/wrist.z).applyMatrix4(c.matrixWorld)
    return true
  }
  private scatter(g:Game,fx:Effects,where:Vec,progress:number,strong:boolean){
    const energy=1-progress
    for(let j=0;j<15;j++){
      const a=j*2.39996+(g.launchCount%8)*tau/8
      const t=progress*(1+.34*Math.cos(j*7.21))
      if(t>=1)continue
      eject.copy(g.right).multiplyScalar(Math.cos(a)*.088).addScaledVector(g.up,Math.sin(a)*.109)
        .addScaledVector(g.forward,.064+.076*Math.sin(j*4.6))
      flare.copy(where).addScaledVector(eject,.06+t)
      last.copy(flare).addScaledVector(eject,-Math.min(t,.115))
      const col=strong?warm:cold
      fx.point(flare,col,.0067*(1-t),energy*.83)
      fx.line(flare,last,col,energy*.74,0)
    }
  }
  update(g:Game,hands:Hands,eye:T.PerspectiveCamera,shots:Lance[],fx:Effects){
    this.id=0
    const right=this.coil(hands,eye,1)
    for(let i=shots.length-1;i>=0;i--){
      const shot=shots[i],dt=g.now-shot.time
      if(dt>.208){shots.splice(i,1);continue}
      if(g.age!==shot.age||dt<0)continue
      const late=dt/.208
      const energy=(1-late)**2
      const kind=shot.double?1:0
      const axis=barrel.subVectors(shot.b,shot.a)
      const length=axis.length()
      axis.normalize()
      const range=shot.b.distanceTo(g.pos)
      const near=1-smooth(3,27,range)
      // A blocked aperture can put the physical origin at the eye. Hide the
      // inner part of the ray there, joining it with a short visible feeder.
      const inside=shot.a.distanceToSquared(g.pos)<.16
      const start=inside?to.copy(shot.a).addScaledVector(axis,Math.min(length,1.42)):shot.a
      this.add(start,shot.b,late,kind,axis,energy)
      if(!inside)fx.point(start,shot.color,g.spatial?.094:shot.stored?.41:.36,1.06*energy)
      fx.point(shot.b,shot.color,3.66-2.91*near,1.47*energy)
      if(!shot.stored&&right&&dt<.124){
        const span=from.subVectors(start,wrist).length()
        const forward=from.dot(axis)
        if((forward>0||g.spatial||inside)&&span<3.64){
          const decay=1-smooth(.014,.091,dt)
          this.add(wrist,start,late,kind+2,axis,energy*decay)
        }
        this.scatter(g,fx,wrist,dt/.124,shot.double)
      }
    }
    if(right)for(const b of g.volleyBank){
      const dt=g.now-b.at
      if(dt>.148||b.age!==g.age||b.origin.distanceToSquared(wrist)>32)continue
      barrel.subVectors(b.contact,b.origin).normalize()
      this.add(wrist,b.origin,dt/.22,b.strong?3:2,barrel,(1-smooth(.01,.14,dt))*.66)
      if(dt<.124)this.scatter(g,fx,wrist,dt/.124,b.strong)
    }
    if(g.mode===1&&g.loan.target&&this.coil(hands,eye,0))fx.loan(g,wrist,g.loan.target)
    if((g.held>=0||g.harvesting>0)&&this.coil(hands,eye,0)){
      if(g.held>=0)to.copy(g.pos).addScaledVector(g.forward,1.2).addScaledVector(g.right,-.53).addScaledVector(g.up,-.31)
      else to.copy(g.pos).addScaledVector(g.forward,1.73).addScaledVector(g.right,-.73).addScaledVector(g.up,-.41)
      if(g.spatial)to.copy(g.pos).add(g.spatial.grip)
      barrel.subVectors(g.held>=0?g.bodies[g.held].p:g.siphonAt,to).normalize()
      this.add(wrist,to,.53+.21*Math.cos(g.now*13.),4,barrel,clamp(g.grip+g.harvesting)*.29)
    }
    this.mesh.geometry.instanceCount=this.id
    this.mesh.visible=!!this.id
    if(this.id)this.origin.needsUpdate=this.end.needsUpdate=this.tangent.needsUpdate=true
  }
}
