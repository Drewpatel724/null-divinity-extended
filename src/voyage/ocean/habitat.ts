import * as T from 'three'
import type {Game} from '../../game'
import type {Effects} from '../../fx'
import type {Scenery,FrameContext} from '../types'
import {V,smooth,rng,tau} from '../../math'
import {shapes} from '../../forge'
import {BUDS,CENTRE,PUMP,PORTS,SOUND,INNER,OUTER,PLANET,altitude,fallRate,plunge} from './course'
import {NX,NZ} from './tide'
import type {Ocean} from './sim'
import {City} from './architecture'
import {DeckSun} from './sunlight'
import {Colony} from './animal'
const sharedShapes=new Set<T.BufferGeometry>(Object.values(shapes))
const first=V(),old=V(),v=V(),end=V()
const mint=V(.132,1.05,1.31),gold=V(1.72,.62,.091)
function drops(count:number,suspended:boolean){
  const geometry=new T.InstancedBufferGeometry(),random=rng(suspended?1719:3011)
  geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3))
  geometry.setIndex([0,1,2,1,3,2])
  const grain=new Float32Array(count*4)
  for(let i=0;i<count;i++){
    const j=i*4
    grain[j]=suspended?random(-620,620):random()
    grain[j+1]=random()
    grain[j+2]=suspended?random(-1,1):random()
    grain[j+3]=suspended?.12+1.72*random()**5:.012+.19*random()**5
  }
  geometry.setAttribute('grain',new T.InstancedBufferAttribute(grain,4))
  geometry.instanceCount=count
  return geometry
}
// A shared draw call with two independent centre edges. The curtain
// remains watertight until the pump separates the two halves.
function splitSheet(columns:number,rows:number){
  const half=new T.PlaneGeometry(1,1,columns,rows)
  const count=half.attributes.position.count
  const pos=new Float32Array(count*6),uv=new Float32Array(count*4)
  const indices=new Uint16Array(half.index!.count*2)
  for(let j=0;j<2;j++){
    for(let i=0;i<count;i++){
      const k=count*j+i
      pos[k*3+2]=j*2-1
      uv[k*2]=(half.attributes.uv.getX(i)+j)*.5
      uv[k*2+1]=half.attributes.uv.getY(i)
    }
    for(let i=0;i<half.index!.count;i++)indices[half.index!.count*j+i]=half.index!.getX(i)+j*count
  }
  half.dispose()
  const sheet=new T.BufferGeometry()
  sheet.setAttribute('position',new T.BufferAttribute(pos,3))
  sheet.setAttribute('uv',new T.BufferAttribute(uv,2))
  sheet.setIndex(new T.BufferAttribute(indices,1))
  return sheet
}

export type OceanShaders=Record<'common'|'quadVS'|'sky'|'glass'|'waterVertex'|'waterPixel'|
  'sprayVertex'|'sprayPixel'|'bodyVertex'|'bodyPixel',string>
export class OceanScene implements Scenery{
  root=new T.Group()
  frame
  city
  animals
  meniscus
  ceiling
  crest
  streams:T.Mesh[]=[]
  spray
  plankton
  readonly sunlight=new DeckSun()
  readonly atmo=new T.Scene()
  readonly backdrop:T.WebGLRenderTarget
  readonly samples=new Uint16Array(NX*NZ*4)
  readonly terrain=new T.DataTexture(this.samples,NX,NZ,T.RGBAFormat,T.HalfFloatType)
  readonly shells=[new T.SphereGeometry(1,224,137),new T.SphereGeometry(1,96,71)]
  readonly swells=[splitSheet(92,62),splitSheet(44,31)]
  readonly target=[V(),V()]
  readonly waterTime={value:0}
  readonly screen=new T.Vector2()
  private refreshed=-1
  private disposed=false
  attachSwell(create:()=>T.Data3DTexture|undefined){
    if(this.disposed||this.swell)return
    const field=create()
    if(!field)return
    this.swell=field
    this.frame.uSwell.value=field
    const changed=new Set<T.ShaderMaterial>()
    this.root.traverse(o=>{
      if(!(o instanceof T.Mesh))return
      const mat=o.material
      if(!(mat instanceof T.ShaderMaterial)||mat.uniforms.uSwell!==this.frame.uSwell||changed.has(mat))return
      changed.add(mat)
      mat.defines.OCEAN_SWELL=1
      mat.needsUpdate=true
    })
  }
  constructor(public ctx:FrameContext,public m:Ocean,source:OceanShaders,private swell?:T.Data3DTexture){
    const {common:shared,quadVS,sky,glass,waterVertex,waterPixel,sprayVertex,sprayPixel}=source
    const common=swell?'#define OCEAN_SWELL\n'+shared:shared
    this.terrain.minFilter=this.terrain.magFilter=T.LinearFilter
    const type=ctx.renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType
    this.backdrop=new T.WebGLRenderTarget(4,4,{type})
    const uniforms=this.frame={
      ...ctx.u,uWet:{value:0},uOutside:{value:1},uBasin:{value:CENTRE},
      uSwell:{value:swell},uSwellAt:{value:0},
      uAltitude:{value:0},uPlanet:{value:PLANET},
      uFlood:{value:0},uSplit:{value:0},uFall:{value:0},uFallSpeed:{value:0},
      uAlarm:{value:0},uRestored:{value:0},uRise:{value:0},
      uBell:{value:0},uWound:{value:0},uBeacon:{value:m.objective},
      uSluices:{value:new T.Vector2()},
      uHeight:{value:this.terrain},uJets:{value:this.target},
      uBackdrop:{value:this.backdrop.texture},uTransmission:{value:0}
    }
    const dome=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
      vertexShader:quadVS,fragmentShader:common+sky,uniforms,depthWrite:false
    }))
    dome.frustumCulled=false
    dome.renderOrder=9000;dome.name='Mare · sun and glacial limb'
    // The same ray intersection is the far-field silhouette and, while
    // descending, the front surface through which the habitat appears.
    // Switch on the submerged geometry only under an opaque meniscus.
    this.meniscus=new T.Mesh(dome.geometry,new T.ShaderMaterial({
      vertexShader:quadVS,fragmentShader:common+sky,uniforms,defines:{MENISCUS:1},
      depthWrite:false,depthTest:false,transparent:true
    }))
    this.meniscus.frustumCulled=false
    this.meniscus.renderOrder=4;this.meniscus.name='Surface tension'
    this.root.add(dome,this.meniscus)
    const cityShader=new T.ShaderMaterial({uniforms:{...ctx.steel.uniforms,...uniforms,...this.sunlight.fields},
      vertexShader:ctx.steel.vertexShader,fragmentShader:common+glass})
    this.city=new City(cityShader)
    this.animals=new Colony(uniforms,common+source.bodyVertex,common+source.bodyPixel)
    this.atmo.add(this.city.root,this.animals.root)
    this.root.add(this.atmo)
    const waterUniforms={...uniforms,uTime:this.waterTime}
    function sheet(geometry:T.BufferGeometry,define:string,order:number){
      const material=new T.ShaderMaterial({
        uniforms:waterUniforms,defines:{[define]:1},vertexShader:common+waterVertex,
        fragmentShader:common+waterPixel,transparent:true,depthWrite:false,side:T.DoubleSide
      })
      material.forceSinglePass=true
      const mesh=new T.Mesh(geometry,material)
      mesh.frustumCulled=false;mesh.renderOrder=order
      return mesh
    }
    this.ceiling=sheet(this.shells[0],'VAULT',-5)
    this.ceiling.name='The ocean above'
    this.crest=sheet(this.swells[0],'CREST',1)
    this.crest.name='The airborne breaker'
    this.root.add(this.ceiling,this.crest)
    for(const side of [-1,1]){
      const river=sheet(new T.PlaneGeometry(1,1,24,52).translate(0,0,side),'STREAM',2)
      river.name='Bent tide'
      this.streams.push(river);this.root.add(river)
    }
    function veil(n:number,suspended:boolean){
      const mat=new T.ShaderMaterial({
        uniforms:waterUniforms,vertexShader:common+sprayVertex,fragmentShader:common+sprayPixel,
        defines:suspended?{SPRAY:1}:{},transparent:true,depthWrite:false
      })
      const mesh=new T.Mesh(drops(n,suspended),mat)
      mesh.frustumCulled=false;mesh.renderOrder=3
      return mesh
    }
    this.spray=veil(21800,true)
    this.plankton=veil(7100,false)
    this.spray.name='Suspended drops'
    this.plankton.name='Marine snow'
    this.root.add(this.spray,this.plankton)
  }
  private updateTide(){
    const {tide}=this.m
    if(this.refreshed===tide.revision)return
    this.refreshed=tide.revision
    const tex=this.samples,q=tide.q,half=T.DataUtils.toHalfFloat
    for(let i=0,k=0;i<tex.length;i+=4,k+=3){
      tex[i]=half(q[k]-83)
      tex[i+1]=half(q[k+1]/q[k])
      tex[i+2]=half(q[k+2]/q[k])
      tex[i+3]=0
    }
    this.terrain.needsUpdate=true
  }
  // Never sample the active render target. Water is absent from this
  // sub-scene. The HDR compositor's current target is restored even if
  // an alternate age or a second eye is about to render.
  private transmit(camera:T.PerspectiveCamera,amount:number){
    this.frame.uTransmission.value=amount
    if(!amount)return
    const {renderer}=this.ctx
    const image=this.backdrop
    const size=renderer.getDrawingBufferSize(this.screen)
    const scale=Math.min(.5,Math.sqrt(273000/(size.x*size.y)))
    image.setSize(Math.max(8,Math.round(size.x*scale)),Math.max(8,Math.round(size.y*scale)))
    const old=renderer.getRenderTarget(),alpha=renderer.getClearAlpha()
    const decks=this.city.near.visible,traffic=this.city.traffic.visible
    try{
      // At half resolution the residential trim and the hydrofoils are
      // subpixel. Their primary image remains visible through the water.
      this.city.near.visible=this.city.traffic.visible=false
      renderer.setRenderTarget(image)
      renderer.setClearAlpha(0);renderer.clear()
      renderer.render(this.atmo,camera)
    }finally{
      this.city.near.visible=decks;this.city.traffic.visible=traffic
      renderer.setClearAlpha(alpha);renderer.setRenderTarget(old)
    }
  }
  update(g:Game,fx:Effects,coarse:boolean,camera:T.PerspectiveCamera){
    const {m,frame}=this
    const r=camera.position.distanceTo(CENTRE)
    const skin=m.depthAt(camera.position)
    const time=g.world
    frame.uWet.value=smooth(-32,47,skin)
    frame.uAltitude.value=altitude(r-OUTER)
    this.waterTime.value=m.waterTime
    if(this.swell){
      // Physical time zero lies at the centre of the first temporal
      // layer. Wrap in double precision before passing it to WebGL.
      const cycle=m.waterTime/12
      frame.uSwellAt.value=cycle-Math.floor(cycle)+.5/this.swell.image.depth
    }
    frame.uOutside.value=smooth(OUTER-47,OUTER+114,r)
    frame.uFall.value=plunge(m.fall)
    frame.uFallSpeed.value=fallRate(m.fall)
    frame.uSplit.value=m.split
    frame.uFlood.value=smooth(3,10,m.fall)
    frame.uBell.value=m.sight
    frame.uWound.value=m.overture
    frame.uSluices.value.set(m.filled[0]>-99?1:0,m.filled[1]>-99?1:0)
    frame.uRise.value=smooth(.13,11,m.closing)
    frame.uAlarm.value=frame.uFlood.value*(1.-m.split)
    frame.uRestored.value=smooth(1.,6.,m.closing)
    this.updateTide()
    this.city.update(g,m,coarse)
    this.animals.update(g,m,coarse)
    this.ceiling.geometry=this.shells[+coarse]
    this.crest.geometry=this.swells[+coarse]
    const near=r<OUTER+124
    this.meniscus.visible=near&&frame.uOutside.value>0
    this.atmo.visible=near
    this.ceiling.visible=near
    this.crest.visible=near&&m.phase>=3&&frame.uRise.value<1
    this.plankton.visible=near&&skin> -88
    this.plankton.geometry.instanceCount=coarse?1670:7100
    this.spray.visible=this.crest.visible
    this.spray.geometry.instanceCount=coarse?4500:21800
    for(let i=0;i<2;i++){
      const hold=m.lobe&&m.side===i
      const filled=m.filled[i]>-99
      this.target[i].copy(hold?m.jet.p:filled?PORTS[i]:BUDS[i])
      this.streams[i].visible=near&&frame.uRise.value<.93&&m.split>.46
    }
    if(near)this.sunlight.update(this.ctx.renderer,this.city,this.atmo,coarse)
    this.transmit(camera,coarse||!near?0:1.-smooth(82,233,Math.abs(r-INNER)))
    if(!near)return
    if(m.phase<=2){
      const struck=time-m.struck
      if(struck>0&&struck<8.1){
        const radius=24+struck*96
        for(let i=0;i<=190;i++){
          const a=tau*i/190
          v.copy(SOUND);v.x+=Math.cos(a)*radius;v.y+=Math.sin(a)*radius
          if(i)fx.line(old,v,mint,1-smooth(0,8.1,struck))
          old.copy(v)
        }
      }
    }
    if(m.lobe&&m.tugging){
      const start=first.copy(g.pos).addScaledVector(g.forward,1.42).addScaledVector(g.right,-.51).addScaledVector(g.up,-.34)
      if(g.spatial)start.copy(g.pos).add(g.spatial.grip)
      for(let k=0;k<3;k++){
        old.copy(start)
        for(let j=1;j<=42;j++){
          const f=j/42,phase=f*14.56+k*2.094-g.now*4.3
          const r=2.3*Math.sin(f*Math.PI)
          v.lerpVectors(start,m.jet.p,f).addScaledVector(g.up,r*Math.sin(phase)).addScaledVector(g.right,r*Math.cos(phase))
          fx.line(old,v,m.lock?gold:mint,.74-.28*f)
          old.copy(v)
        }
      }
    }
    if(m.phase>=6&&m.phase<=9){
      const active=m.lobe?m.jet.p:BUDS[m.side]
      for(let i=0;i<103;i++){
        const a=i*2.39996,t=i/103*Math.PI,r=18+3*Math.sin(i*9.81+time*1.3)
        v.set(Math.cos(a)*Math.sin(t)*r,Math.cos(t)*r,Math.sin(a)*Math.sin(t)*r).add(active)
        fx.point(v,m.lock?gold:mint,1.7,.81)
        if(i%4===0){
          end.lerpVectors(v,active,.41)
          fx.line(v,end,mint,.56,.014)
        }
      }
    }
    if(g.loan.owner==='pump'||g.loan.owner==='nursery'){
      const centre=g.loan.owner==='pump'?PUMP:m.nursery
      const t=g.loan.clock(g.loan.owner)
      for(let i=0;i<79;i++){
        const a=t*1.21+i*tau/79,r=24+7*Math.sin(3*a+t)
        v.set(r*Math.cos(a),r*Math.sin(a),14*Math.cos(2*a+t)).add(centre)
        fx.point(v,mint,1.2,1.21)
      }
    }
  }
  dispose(){
    this.disposed=true
    const geo=new Set<T.BufferGeometry>([...this.shells,...this.swells])
    const mats=new Set<T.Material>()
    this.root.traverse(o=>{
      if(o instanceof T.Mesh){
        if(o instanceof T.InstancedMesh)o.dispose()
        if(!sharedShapes.has(o.geometry)&&!this.animals.skins.includes(o.geometry))geo.add(o.geometry)
        if(o.material!==this.ctx.steel)mats.add(o.material)
      }
    })
    for(const g of geo)g.dispose()
    for(const m of mats)m.dispose()
    this.animals.dispose()
    this.sunlight.dispose()
    this.swell?.dispose()
    this.terrain.dispose()
    this.backdrop.dispose()
  }
}
