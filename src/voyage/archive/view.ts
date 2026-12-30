import * as T from 'three'
import {V,smooth,tau} from '../../math'
import type {Game} from '../../game'
import type {Effects} from '../../fx'
import type {FrameContext,Mission,Scenery} from '../types'
import {AMBER,BLUE,MINT,ESCAPEMENT,LAST_NOTE,type Archive} from './sim'
import {ASTER,ECHO,BRANCH,COUNT,KEEPER,LOCK,LOST,MOVEMENT,SPINE,VESPER,SHELTERS,SIGNALS,
  fragment,nextCell,type Fragment} from './fold'
import {Aperture} from './frame'
import {Nave} from './nave'
import {Flotilla} from './lost'
import {Movement} from './clockwork'
import {lanterns,Signal} from './lantern'
import {procession} from './procession'
import lighting from './light.glsl'
import pillar from './chisel.vert'
import surface from './chisel.frag'
import ash from './ash.frag'
import infinite from './ash.vert'
import iris from './breach.frag'
import aperture from './gate.vert'

const a=V(),b=V(),point=V(),palette=new T.Color()
const neutral=V(1.13,.96,.73)
const filament=V(.67,.96,1.43)

class Ossuary implements Scenery{
  readonly root=new T.Group()
  readonly stages
  readonly nave
  readonly primary
  readonly branch
  readonly drive
  readonly fleet
  readonly windows
  readonly echo
  readonly motes
  readonly breach
  private cells=new Map<number,Fragment>()
  private tail=V()
  constructor(private ctx:FrameContext,private m:Archive){
    const {u,steel}=ctx
    this.root.name='The Archive of Dead Gods'
    const shared=this.stages={
      ...u,uAtlas:steel.uniforms.uAtlas,uAlloy:steel.uniforms.uAlloy,
      uSunward:{value:V()},uIce:{value:V()},uEmber:{value:V()},
      uLand:{value:new T.Vector4()},uSphere:{value:V()},uState:{value:new T.Vector4()},
      uAtlasSeed:{value:new T.Vector4()},uStyle:{value:new T.Vector4()},uSerial:{value:new T.Vector2()}
    }
    const sky=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
      vertexShader:infinite,fragmentShader:lighting+ash,uniforms:shared,depthWrite:false
    }))
    sky.name='Extinct star / separation of the two hemispheres'
    sky.frustumCulled=false
    sky.renderOrder=9000
    const metal=(hue:T.Vector3,defines:Record<string,number>={})=>new T.ShaderMaterial({
      vertexShader:pillar,fragmentShader:lighting+surface,defines,uniforms:{...shared,uAccent:{value:hue}}
    })
    const brass=metal(AMBER),ivory=metal(filament)
    this.nave=new Nave(ivory,brass,metal(BLUE),metal(BLUE,{CITY:1}),metal(neutral,{ASH:1}))
    this.primary=new Aperture(ctx,shared,SPINE)
    this.branch=new Aperture(ctx,shared,BRANCH)
    this.drive=new Movement(ivory,metal(MINT))
    this.fleet=new Flotilla(ctx)
    this.windows=lanterns(brass)
    this.echo=new Signal(metal(BLUE))
    this.motes=procession(shared)
    this.breach=new T.Mesh(new T.CircleGeometry(1,112),new T.ShaderMaterial({
      uniforms:{...shared,uClosure:{value:0},uImprint:{value:0}},
      vertexShader:aperture,fragmentShader:lighting+iris,depthWrite:false,transparent:true,side:T.DoubleSide
    }))
    this.breach.name='Breach / vascular shadow in the slit'
    this.breach.position.copy(KEEPER)
    this.breach.scale.setScalar(77)
    this.root.add(sky,this.nave.root,this.primary.face,this.branch.face,this.drive.root,
      this.fleet.root,this.motes,this.breach,this.windows,this.echo.root)
  }
  private cell(id:number){
    let f=this.cells.get(id)
    if(!f){
      f=fragment(id);this.cells.set(id,f)
      if(this.cells.size>6)this.cells.delete(this.cells.keys().next().value!)
    }
    return f
  }
  private configure(id:number,g:Game,coarse:boolean,eye:T.PerspectiveCamera,preview=false){
    const m=this.m,s=this.cell(id)
    const u=this.stages
    const age=g.age
    const warm=age===0?.61:age===2?-.11:0
    const tilt=s.tint*.25+warm*.14
    const glow=age===2?.12:.052
    u.uSunward.value.copy(s.sun)
    u.uSphere.value.copy(s.planet)
    u.uLand.value.set(s.radius,s.roll,s.inclination,s.split)
    u.uSerial.value.set(id,nextCell(id))
    u.uStyle.value.set(s.face,s.tier,s.twist,s.story)
    u.uAtlasSeed.value.set(s.core,s.cut,s.rise,s.offset)
    const c=palette.setHSL((s.tint+.51)%1,.57,.42)
    const clean=u.uIce.value.set(.26+.13*warm,.59+.12*warm,1.03)
    clean.multiplyScalar(.78).addScaledVector(point.set(c.r,c.g,c.b),.41)
    if(age===2)clean.set(.53,.267,.99)
    if(s.story===1)clean.set(.21,.69,.96)
    if(s.story===2)clean.set(.56,.31,.84)
    if(s.story===3)clean.set(.28,.42,.71)
    const hot=u.uEmber.value.set(1.23,.513+tilt,.173+glow+tilt*.31)
    if(s.story===1)hot.set(.94,.63,.32)
    if(s.story===3)hot.set(1.43,.26,.097)
    if(s.story===4){
      palette.setHSL(s.tint,.72,.64)
      hot.set(palette.r,palette.g,palette.b).multiplyScalar(.89).add(neutral).multiplyScalar(.72)
      palette.setHSL((s.tint+.43)%1,.82,.62)
      clean.multiplyScalar(.39).addScaledVector(point.set(palette.r,palette.g,palette.b),.81)
    }
    const closure=id===LOCK?m.closure:0
    const lit=id===VESPER?m.release/5:age===0?.33:0
    u.uState.value.set(preview?0:m.seam,lit,closure,s.seed)
    this.primary.face.visible=true
    this.branch.face.visible=preview||m.phase<8
    this.nave.place(s,g.world,coarse,preview,closure,this.branch.face.visible)
    this.drive.root.visible=this.windows.visible=id===VESPER
    if(this.drive.root.visible)this.drive.update(m,g.world,coarse,preview)
    this.fleet.root.visible=this.echo.root.visible=id===LOST
    if(this.echo.root.visible)this.echo.update(g.loan.clock(LAST_NOTE),m.carry,m.heard)
    if(this.fleet.root.visible)this.fleet.update(eye,g.world,m.mend,coarse,preview)
    this.motes.geometry.instanceCount=preview?510:coarse?2380:COUNT
    this.breach.visible=id===LOCK
    this.breach.material.uniforms.uClosure.value=closure
    this.breach.material.uniforms.uImprint.value=preview?0:m.imprint
    this.breach.scale.setScalar(78+26*m.exit)
    this.root.traverseVisible(obj=>{
      if(obj instanceof T.Mesh&&obj.geometry.userData.coarse){
        obj.geometry.setDrawRange(0,coarse||preview?obj.geometry.userData.coarse:Infinity)
      }
    })
  }
  update(g:Game,fx:Effects,coarse:boolean,eye:T.PerspectiveCamera){
    const {primary,branch,m}=this
    primary.close();branch.close()
    const draw=(id:number,portal:Aperture)=>(camera:T.PerspectiveCamera)=>{
      const near=camera.position.length()<portal.gate.radius*1.24
      this.configure(id,g,coarse,camera,!near)
      this.ctx.renderer.render(this.root,camera)
    }
    if(m.destination&&m.seam>.025)primary.draw(eye,coarse,!!g.spatial,draw(m.destination,primary))
    if(m.phase<8)branch.draw(eye,coarse,!!g.spatial,draw(nextCell(m.address),branch))
    this.configure(m.address,g,coarse,eye)
    primary.presentation(m.destination?m.seam:0)
    branch.presentation(1)
    this.sparks(g,fx,coarse)
  }
  private sparks(g:Game,fx:Effects,coarse:boolean){
    const {m}=this
    const t=g.world
    // A line of wax seals runs down the moving lip of every gate.
    for(const gate of [SPINE,BRANCH]){
      if(gate===BRANCH&&m.phase>=8)continue
      const r=gate.radius
      const color=gate===BRANCH?BLUE:AMBER
      const n=coarse?30:60
      for(let i=0;i<n;i++){
        const theta=i*tau/n
        const shift=.52+.48*Math.cos(2*theta+t*1.46)
        const rr=r*1.048
        point.set(-Math.sin(theta)*rr,Math.cos(theta)*rr,r*.101).applyQuaternion(gate.rotation).add(gate.position)
        fx.point(point,color,r*.044,.26+.42*shift)
      }
    }
    if(m.offCourse){
      const u=(g.now-m.pulse)/1.83
      if(u>=0&&u<1){
        const r=4+u*SPINE.radius*.91
        for(let k=0;k<72;k++){
          const a=k*tau/72
          point.copy(SPINE.position).add(b.set(Math.cos(a)*r,Math.sin(a)*r,1.03))
          fx.point(point,BLUE,.86+u*2.7,(1-u)*.89)
        }
      }
      return
    }
    const receiving=g.loan.has(ESCAPEMENT)||g.loan.has(LAST_NOTE)
    const hand=g.spatial?.grip
    if((m.grip>0&&g.input.grab)||receiving){
      if(hand)a.addVectors(g.pos,hand)
      else a.copy(g.pos).addScaledVector(g.right,-.36).addScaledVector(g.forward,.87).addScaledVector(g.up,-.28)
      b.copy(g.loan.target??m.objective)
      const gloss=receiving?MINT:BLUE
      const clock=g.loan.owner?g.loan.clock(g.loan.owner):g.now
      const tail=this.tail.copy(a)
      for(let i=0;i<42;i++){
        const u=(i+1)/42
        const theta=u*tau*2.4+clock*4.12
        const lift=.37*Math.sin(u*3.14159)
        point.lerpVectors(a,b,u).addScaledVector(g.right,lift*Math.cos(theta)).addScaledVector(g.up,lift*Math.sin(theta))
        fx.line(tail,point,gloss,.19+.11*Math.sin(theta))
        if(i%3===0)fx.point(point,gloss,.11+.35*u,.29)
        tail.copy(point)
      }
    }
    if(m.address===LOST){
      const u=g.loan.clock(LAST_NOTE)
      const beat=1.34+.39*Math.cos(3*u)
      fx.point(ECHO,m.heard?MINT:BLUE,2.7*beat,.81)
      for(let i=0;i<28;i++){
        const phi=i*tau/28+.31*u
        const r=beat*(1.27+.21*Math.sin(phi*5))
        point.set(r*Math.cos(phi),r*Math.sin(phi),.31*Math.cos(i+u)).add(ECHO)
        fx.point(point,neutral,.61,.49)
      }
      for(let k=0;k<17;k++){
        const r=1+Math.sin(k*2.41+u)*.08
        point.set((k%2?1:-1)*17.52*r,2.21*Math.cos(k),27).add(ASTER)
        fx.point(point,AMBER,.86,.16+m.mend*.43)
      }
    }else if(m.address===VESPER){
      fx.point(MOVEMENT,g.loan.owner?MINT:BLUE,3.74,.38)
      for(let k=0;k<m.awake;k++){
        const window=SHELTERS[k]
        const bright=1-smooth(.52,1,m.release-k)
        fx.point(window,AMBER,18,.77+bright*.7)
        const origin=SIGNALS[k]
        point.lerpVectors(origin,window,smooth(0,.59,m.release-k))
        if(bright>.01)fx.point(point,MINT,1.74,bright)
        fx.line(origin,point,AMBER,.034+bright*.62,.13+bright)
      }
    }
  }
  dispose(){
    const materials=new Set<T.Material>(),geometries=new Set<T.BufferGeometry>()
    this.root.traverse(o=>{
      if(!(o instanceof T.Mesh))return
      if(o instanceof T.InstancedMesh)o.dispose()
      geometries.add(o.geometry)
      for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m)
    })
    for(const m of materials)m.dispose()
    for(const g of geometries)g.dispose()
    this.primary.target.dispose()
    this.branch.target.dispose()
  }
}
export function createScenery(ctx:FrameContext,m:Mission){return new Ossuary(ctx,m as Archive)}
