import * as T from 'three'
import {pivot,readPose} from '../../dial'
import {smooth,tau,V} from '../../math'
import type {Game} from '../../game'
import type {Effects} from '../../fx'
import type {PhotonSea} from './sim'
import {FAR,pole,RELAYS} from './gravity'
import {stations} from './structure'
import {Clock} from './chronometer'
import {hub} from './repeater'
import {RepeaterCase} from './repeater-view'
import {RakingLight} from './raking'
import {feather,launch,relay} from './rigs'
import {Bench,Finish} from './bench'
import vertex from './watch.vert'
import fragment from './watch.frag'
import glass from './crystal.frag'

const red=V(2.67,.089,.018),blue=V(.163,1.39,3.5),amber=V(2.43,.76,.061),white=V(2.2,1.89,1.42)
const x=V(),y=V(),z=V(),spot=V(),a=V(),b=V(),p=V(),matrix=new T.Matrix4()
const wrist={position:V(),quaternion:new T.Quaternion(),scale:V()}

function indicator(material:T.ShaderMaterial){
  return new Bench()
    .boss(0,0,-4,14.15,4,Finish.Iron,24)
    .ring(13.31,.74,.1,.28,Finish.Gold,28)
    .ring(11.54,2.6,.17,.18,Finish.Ivory,28)
    .ring(9.98,.87,.2,.27,Finish.Signal,28)
    .build('Time standard • range light',material)
}
function probe(m:T.ShaderMaterial){
  const root=new T.Group(),hull=launch(m),left=feather(m,-1),right=feather(m,1),clock=new Clock(m)
  const small=indicator(m)
  small.visible=false
  root.add(hull,left,right,clock.root,small)
  return {root,hull,left,right,clock,small}
}

type Uniforms=Record<string,T.IUniform>
export class Machines{
  root=new T.Scene()
  skiff;image;clock;far;unlit;near;blue;light;repeater
  stations:T.Mesh[]=[]
  small:T.Mesh[]=[]
  constructor(uniforms:Uniforms,alloy:T.Texture,renderer:T.WebGLRenderer){
    this.light=new RakingLight(renderer,uniforms.uNoise.value)
    const material=(lamp:T.Vector3,image=0)=>new T.ShaderMaterial({
      vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide,
      uniforms:{...uniforms,...this.light.fields,uProbe:{value:lamp===red?1:0},uAlloy:{value:alloy},uImage:{value:image},
        uArc:{value:V(0,1,0)},uCenterImage:{value:V()},uSignal:{value:0},uLamp:{value:lamp.clone()}}
    })
    this.far=material(amber);this.unlit=material(amber);this.near=material(red);this.blue=material(blue,1)
    this.skiff=probe(this.near)
    this.repeater=new RepeaterCase(this.near,glass)
    this.skiff.clock.root.add(this.repeater.root)
    this.image=probe(this.blue)
    this.clock=new Clock(this.far)
    this.root.add(this.skiff.root,this.image.root,this.clock.root)
    const original=relay(this.far),simple=indicator(this.far)
    for(const [i,at] of RELAYS.entries()){
      const node=i?original.clone(false):original,face=i?simple.clone():simple
      node.position.copy(at)
      node.quaternion.copy(stations[i].quaternion)
      node.add(face)
      this.stations.push(node);this.small.push(face)
      this.root.add(node)
    }
  }
  private palm(g:Game,depth:number){
    if(g.spatial)return spot.copy(g.pos).add(g.spatial.grip)
    // The desktop gloves are framed in a separate projection. Keep the
    // contact inside the left palm when the screen rotates to portrait.
    const u=this.far.uniforms,f=u.uFocal.value
    const aspect=f.x/f.y,portrait=1-smooth(.48,1.46,aspect)
    let x=.66-.107*portrait-.055*g.power
    let y=.712+.139*portrait+.033*g.surge-.087*g.power
    if(g.raiseWrist>0){
      // Transfer the strand from the palm to the watch as the glove
      // curls. Reproject the dial's moving pivot through the glove lens.
      const fov=Math.tan(Math.PI*28/180)
      wrist.position.set(x*fov*aspect,-y*fov,-1).multiplyScalar(493)
      wrist.scale.setScalar(Math.min(1,aspect*.843))
      wrist.quaternion.identity()
      readPose(wrist,aspect,g.raiseWrist,g.now,g.motion)
      spot.copy(pivot).multiplyScalar(wrist.scale.x*smooth(0,1,g.raiseWrist))
        .applyQuaternion(wrist.quaternion).add(wrist.position)
      x=-spot.x/(spot.z*fov*aspect)
      y=spot.y/(spot.z*fov)
    }
    return spot.set(-x*f.x,-y*f.y,-1).multiplyScalar(depth).applyMatrix3(u.uLook.value).add(u.uEye.value)
  }
  private relay(g:Game,m:PhotonSea,fx:Effects){
    let near=0,d=Infinity
    for(const [i,at] of RELAYS.entries()){
      const range=at.distanceTo(g.pos)
      if(range<d){near=i;d=range}
      this.small[i].visible=true
      const selected=m.phase===0?i===0:m.phase>=5&&m.destination===i
      this.stations[i].material=this.small[i].material=selected?this.far:this.unlit
      const hidden=spot.subVectors(at,g.pos).normalize().dot(g.pos)<-.47*g.pos.length()
      this.stations[i].visible=selected||range<514||(!hidden&&range<1660)
      if(selected&&range>96){
        const lamp=m.phase?blue:amber
        fx.point(at,lamp,Math.max(69,range*.097),.31)
        fx.point(at,lamp,51,.86)
      }
    }
    const detail=d<335
    this.clock.root.visible=detail
    this.small[near].visible=!detail
    const station=this.stations[near]
    const selected=m.destination===near
    const cameraSide=spot.subVectors(g.pos,station.position).dot(z.set(0,0,1).applyQuaternion(station.quaternion))
    this.clock.root.position.copy(station.position)
    this.clock.root.quaternion.copy(station.quaternion)
    if(cameraSide<0){
      this.clock.root.rotateY(Math.PI)
      this.clock.root.position.addScaledVector(z,-11.8)
    }
    this.far.uniforms.uLamp.value.copy(m.phase>=5?blue:amber)
    this.far.uniforms.uLamp.value.lerp(white,m.sync)
    this.far.uniforms.uSignal.value=selected?m.sync:0
    const delta=selected?m.offset*(1-smooth(0,1,m.sync)):0
    this.clock.update(m.far-delta,m.far,selected&&m.received<Infinity)
    this.clock.face.material=selected?this.far:this.unlit
    this.clock.near.material=selected?this.far:this.unlit
    const jump=g.now-m.collected
    if(jump>=0&&jump<1.18){
      const palm=this.palm(g,2.61)
      for(let i=0;i<41;i++){
        const f=smooth(.007*i,.84+.007*i,jump)
        const h=Math.sin(Math.PI*f)*3.94
        const t=i*.4+f*8
        a.lerpVectors(FAR,palm,f).addScaledVector(g.up,h*Math.sin(t)).addScaledVector(g.right,h*Math.cos(t))
        fx.point(a,amber,.86+.61*h,.37*h)
      }
    }
  }
  private vessel(g:Game,m:PhotonSea,fx:Effects){
    const {root,left,right,clock,small}=this.skiff
    const {frame}=m
    root.visible=frame.scale>0
    if(!root.visible)return
    root.position.copy(frame.hull.position)
    root.quaternion.copy(frame.hull.quaternion)
    root.scale.setScalar(frame.scale)
    for(const [mesh,pose] of [[left,frame.left],[right,frame.right]] as const){
      mesh.quaternion.copy(pose.quaternion);mesh.position.copy(pose.position)
    }
    const distance=root.position.distanceTo(g.pos)
    small.visible=distance>365||frame.scale<.43
    clock.root.visible=!small.visible
    if(!small.visible){
      clock.update(m.near,m.reference,m.attached)
      this.repeater.update(g,m,fx.bolts)
    }
    const heat=this.near.uniforms.uSignal
    heat.value=m.attached?m.wind*.94:0
    this.near.uniforms.uLamp.value.copy(red).lerp(amber,Math.min(1,m.wind*.31))
    const bright=(.4+.24*Math.cos(g.world*3.87))*(m.phase===1?1:.27)
    if(distance>79)fx.point(root.position,red,Math.max(52,distance*.094),bright)
    for(const k of [-1,1]){
      const nozzle=a.set(k*20.4,-6.7,-6).multiplyScalar(root.scale.x).applyQuaternion(root.quaternion).add(root.position)
      fx.point(nozzle,red,18.9,bright)
      fx.point(nozzle,red,6.4,.69+heat.value)
    }
    if(!m.attached)return
    const palm=this.palm(g,1.52)
    const watch=p.copy(hub).applyQuaternion(root.quaternion).add(root.position)
    this.repeater.transmit(m,fx,palm,watch)
    for(let j=0;j<5;j++){
      for(let i=0;i<=40;i++){
        const f=i*.025,t=g.world*(1.78+.24*j)+f*tau*.81+j*1.257
        const r=(.071*j+.14)*Math.sin(Math.PI*f)*(.81+f*1.47)
        a.lerpVectors(palm,watch,f).addScaledVector(g.right,.4*r*Math.cos(t)).addScaledVector(g.up,.4*r*Math.sin(t)-r)
        if(i)fx.line(b,a,j===0?amber:red,j===0?.87:.27)
        if(i%3===0)fx.point(a,red,.83+f*1.7,.051)
        b.copy(a)
      }
    }
  }
  private secondary(g:Game,m:PhotonSea,fx:Effects){
    const {root,left,right,clock}=this.image
    const fade=1-smooth(0,1.64,g.now-m.fired)
    root.visible=m.phase>=3&&m.coverage>.64&&fade>0
    if(!root.visible)return
    const emergence=smooth(.64,.96,m.coverage)
    const amount=emergence*fade
    const arc=pole(p,g.pos)
    z.copy(m.imageDirection).negate()
    y.copy(arc).negate().addScaledVector(z,z.dot(arc)).normalize()
    x.crossVectors(y,z).normalize()
    root.position.copy(m.image)
    root.quaternion.setFromRotationMatrix(matrix.makeBasis(x,y,z))
    root.rotateY(-.29+.082*Math.sin(m.echo.angle))
    root.rotateX(.09)
    root.rotateZ(.054*Math.sin(m.echo.proper*.67))
    root.scale.set(-2.67,.56+1.26*amount,1.61).multiplyScalar(.02+.98*Math.sqrt(amount))
    clock.update(m.echo.proper,m.echo.proper,false)
    left.rotation.z=-.082;right.rotation.z=.082
    const u=this.blue.uniforms
    u.uSignal.value=.77*m.lock
    u.uCenterImage.value.copy(root.position)
    u.uArc.value.copy(y)
    fx.point(root.position,blue,68,.28*amount)
    fx.point(root.position,white,16,.67*amount)
  }
  update(g:Game,m:PhotonSea,fx:Effects,coarse:boolean){
    this.relay(g,m,fx)
    this.vessel(g,m,fx)
    this.secondary(g,m,fx)
    const closest=this.clock.root.visible?this.clock.root:this.skiff.root
    // The crystal transmits the raking light to the escapement below.
    this.repeater.crystal.visible=false
    this.light.update(this.root,closest,g.pos,coarse||!!g.spatial||!closest.visible)
    this.repeater.crystal.visible=true
  }
  dispose(){
    const meshes=new Set<T.BufferGeometry>()
    this.root.traverse(m=>{if(m instanceof T.Mesh)meshes.add(m.geometry)})
    for(const geometry of meshes)geometry.dispose()
    this.light.dispose()
    this.repeater.crystal.material.dispose()
    this.far.dispose();this.unlit.dispose();this.near.dispose();this.blue.dispose()
  }
}
