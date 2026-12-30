import * as T from 'three'
import { Shared } from './sky'
import { V,tau,clamp,smooth,SOURCE,SEAL,IRIS} from './math'
import {glow,Seed,starCore} from './energy'
import {Game} from './game'
import {lockOrientation} from './lock'
import {Effects} from './fx'
import {Architecture,irisRotation,generatorRotation,trainPose,halfFrame,aperture,bladeAngle,ringRate,socketPhase,toothAngle,brokenSeal} from './architecture'

const amber=V(2.36,.72,.12),violet=V(1.1,.18,2.38),cyan=V(.056,1.35,2.21)
const point=V(),last=V()
const haloTexture=`varying vec3 n,w;uniform float uTime;uniform vec3 uColor;
uniform sampler2D uNoise;
void main(){
 float f=1.-abs(n.z);
 float arc=sin(w.y*75.+uTime*1.7)*.5+.5;
 vec2 uv=vec2(atan(w.x,w.z)*.15915494,w.y);
 float cells=texture2D(uNoise,uv*4.+uTime*.037).g;
 float al=.05+.09*arc+.66*pow(f,3.)+smoothstep(.63,.83,cells)*.23;
 gl_FragColor=vec4(uColor*al,1.);
}`
export function shield(u:Shared,col:T.Vector3,size:number){
 return new T.Mesh(new T.SphereGeometry(size,48,24),new T.ShaderMaterial({
   uniforms:{...u,uColor:{value:col}},transparent:true,blending:T.AdditiveBlending,depthWrite:false,
   vertexShader:`varying vec3 n,w;void main(){n=normalize(normalMatrix*normal);w=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:haloTexture
 }))
}

function polar(a:number,r:number,z=0){return V(-Math.sin(a)*r,Math.cos(a)*r,z)}

class Crown {
  root=new T.Group()
  socket;lamp;links;conductor;shuttle;seed
  constructor(m:T.ShaderMaterial,u:Shared,works:Architecture){
    const {links,shuttle,socket,conductor}=works.generator
    this.links=links;this.shuttle=shuttle;this.socket=socket;this.conductor=conductor
    this.lamp=glow(amber,21,1)
    this.seed=new Seed(m,u,V())
    this.root.add(this.socket,this.lamp,this.conductor,this.seed.root)
    this.root.position.copy(SOURCE)
    this.root.quaternion.copy(generatorRotation)
  }
  update(g:Game){
    const live=g.age===0&&g.stage<2
    const t=g.world
    this.socket.rotation.z=socketPhase(g)
    this.conductor.rotation.copy(this.socket.rotation)
    this.conductor.visible=live
    this.links.visible=this.shuttle.visible=g.age===0
    this.lamp.visible=live
    this.seed.update(t,g.pos,live,1.53)
    if(live)this.seed.root.quaternion.identity()
    trainPose(g,this.shuttle.matrix)
    this.shuttle.matrix.decompose(this.shuttle.position,this.shuttle.quaternion,this.shuttle.scale)
  }
}

// The lock of a vessel built around two broken crescent arms.
class Lock {
  root=new T.Group()
  core;cage;bands;halves:T.Group[]=[];flare;barrier
  constructor(_m:T.ShaderMaterial,u:Shared,works:Architecture){
    const {halves,cage,bands}=works.lock
    this.halves=halves;this.cage=cage;this.bands=bands
    this.core=starCore(u,V(1.46,.14,.033),5.2)
    this.flare=glow(V(1.6,.17,.014),48,.91)
    this.barrier=shield(u,cyan,14.48)
    this.root.position.copy(SEAL)
    this.root.quaternion.copy(lockOrientation)
    this.root.add(...this.halves,this.core,this.cage,this.bands,this.flare,this.barrier)
  }
  update(g:Game){
    const active=g.stage===2&&g.age===1
    const destroyed=g.stage>=3&&g.age!==0
    const time=g.world
    this.root.visible=g.stage>=1||g.pos.distanceTo(SEAL)<169
    const broken=brokenSeal(g)
    this.cage.visible=broken<1
    this.cage.scale.set(1+broken*1.34,1+broken*1.34,1-broken*.99)
    this.cage.rotation.z=toothAngle(time,broken)
    this.bands.rotation.z=-time*.35
    this.bands.visible=this.flare.visible=this.core.visible=!destroyed
    this.barrier.visible=!active&&!destroyed
    this.core.material.uniforms.uStrength.value=active?.53:0
    this.flare.material.uniforms.uIntensity.value=active?.69+clamp(1-(g.now-g.sealedHit)*6)*1.82:0
    this.halves.forEach((arm,i)=>arm.rotation.z=halfFrame(g,i,arm.position))
    this.bands.rotation.y=time*.66
  }
}

class Gate{
  root=new T.Group()
  frame;spokes;blades:T.Group[]=[];rim;membrane;light
  constructor(_m:T.ShaderMaterial,u:Shared,works:Architecture){
    const {frame,spokes,rim,blades}=works.iris
    this.frame=frame;this.spokes=spokes;this.rim=rim;this.blades=blades
    this.light=glow(violet,91,.71)
    this.membrane=shield(u,violet,24.7)
    this.membrane.scale.z=.124
    this.root.add(this.frame,this.spokes,this.rim,this.membrane,this.light)
    this.root.quaternion.copy(irisRotation)
    this.root.position.copy(IRIS)
  }
  update(g:Game,fx:Effects){
    const active=g.age===2&&g.stage>=3
    const t=g.world
    this.root.visible=g.stage>=2||g.pos.distanceTo(IRIS)<153
    if(!this.root.visible)return
    this.frame.rotation.z=t*ringRate.frame
    this.spokes.rotation.z=t*ringRate.spokes
    this.rim.rotation.z=t*ringRate.rim
    this.membrane.visible=!active
    this.light.visible=this.spokes.visible=g.age===2
    this.light.material.uniforms.uIntensity.value=(active?.36:.75)*smooth(3,34,g.pos.distanceTo(IRIS))
    const r=aperture(g)
    this.blades.forEach((b,i)=>{
      const a=bladeAngle(i)
      b.rotation.z=a
      b.position.copy(polar(a,r))
      b.scale.y=26-r
    })
    if(active){
      for(let i=0;i<220;i++){
        const a=i*.723+t*.51,h=25*(.5-Math.sin(i*593+t*.55)*.5)
        point.copy(polar(a,r-.52+Math.sin(i)*1.5,-h)).applyQuaternion(this.root.quaternion).add(IRIS)
        fx.point(point,violet,.63,1)
      }
    }
  }
}
export class Landmarks{
  root=new T.Group()
  crown;lock;gate
  constructor(m:T.ShaderMaterial,u:Shared,works:Architecture){
    this.crown=new Crown(m,u,works);this.lock=new Lock(m,u,works);this.gate=new Gate(m,u,works)
    this.root.add(this.crown.root,this.crown.links,this.crown.shuttle,this.lock.root,this.gate.root)
  }
  update(g:Game,fx:Effects){
    this.root.visible=!g.beyond
    if(!this.root.visible)return
    this.crown.update(g);this.lock.update(g);this.gate.update(g,fx)
    if(g.stage>=2){
      const flow=clamp((g.now-g.diverted)/1.18)
      for(let i=0;i<=76;i++){
        const t=i/76*flow
        point.lerpVectors(SOURCE,SEAL,t)
        point.x+=Math.sin(t*8)*7
        point.y-=Math.sin(t*3.14)*13
        const strength=clamp(1-(g.now-g.diverted)*.154)
        if(i)fx.line(point,last,amber,strength)
        if(i%2===0)fx.point(point,cyan,.85,strength)
        last.copy(point)
      }
    }
    if(g.stage===3&&g.age===2){
      for(let i=0;i<140;i++){
        const f=(i/140+g.world*.12)%1
        point.lerpVectors(SEAL,IRIS,f)
        point.y+=Math.cos(i*tau/23)*5.2;point.x+=Math.sin(i*tau/23)*5.25
        fx.point(point,violet,.97,Math.sin(f*3.14)*1.15)
      }
    }
  }
}
