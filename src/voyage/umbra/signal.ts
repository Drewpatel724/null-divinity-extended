import * as T from 'three'
import {smooth,tau,V,Y} from '../../math'
import type {Game} from '../../game'
import type {Effects} from '../../fx'
import type {PhotonSea} from './sim'
import type {Machines} from './machines'
import fragment from './receiver.frag'

const vertex=`
varying vec2 lens;
varying vec3 view;
uniform vec3 uEye;
void main(){
  lens=position.xy/9.62;
  // The crystal rises clear of the central jewel. Its rim remains seated
  // just inside the hour marks, even with the eyepiece viewed obliquely.
  vec3 p=position;
  p.z=1.06+max(0.,1.-dot(lens,lens))*2.48;
  vec3 w=(modelMatrix*vec4(p,1.)).xyz;
  view=(uEye-modelMatrix[3].xyz)*mat3(modelMatrix);
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}`
const amber=V(1.94,.46,.079),white=V(2.71,2.51,2.34),ice=V(.078,.81,1.86)
const a=V(),b=V(),c=V(),right=V(),up=V(),axis=V(),centre=V(),shade=V()

export class Signal{
  crystal
  constructor(shared:Record<string,T.IUniform>){
    const material=new T.ShaderMaterial({
      uniforms:{...shared,uLife:{value:0}},
      vertexShader:vertex,fragmentShader:fragment
    })
    this.crystal=new T.Mesh(new T.PlaneGeometry(19.24,19.24,30,30),material)
    this.crystal.name='Last light • receiving crystal'
    this.crystal.visible=false
  }
  private sweep(g:Game,m:PhotonSea,fx:Effects,coarse:boolean){
    const {ray,packet}=m
    const distance=ray.distance*m.signal
    const end=1-smooth(.02,.74,g.now-m.received)
    if(end<=0)return
    const to=g.pos.distanceTo(packet)
    const intensity=smooth(1.2,12,to)*end
    fx.point(packet,white,Math.max(11.41,to*.018),3.21*intensity)
    fx.point(packet,ice,Math.max(47.7,to*.066),1.12*intensity)
    fx.point(packet,ice,Math.max(140,to*.14),.14*intensity)
    // The same inverse arclength map drives the packet and each wake.
    // Two bands separate on the way out of the well, then recombine.
    const span=Math.min(258,distance),n=coarse?54:108
    const split=Math.sin(m.signal*Math.PI)
    for(let i=0;i<n;i++){
      const f=i/n,s=distance-span*f
      ray.at(centre,s)
      ray.at(axis,s>3?s-3:s+3)
      axis.sub(centre).normalize().multiplyScalar(s>3?-1:1)
      right.crossVectors(axis,Y).normalize()
      up.crossVectors(right,axis)
      const bright=end*(1-f)**2*smooth(0,82,span)*(108/n)
      fx.point(centre,ice,23+f*51,.048*bright)
      fx.point(centre,white,5+f*9,.19*bright)
      const h=(2+split*24)*Math.sin(Math.PI*f)*(.97+.26*Math.sin(s*.046))
      const t=tau*f*.68-1.32*m.signal
      for(const k of [-1,1]){
        a.copy(centre).addScaledVector(right,h*Math.cos(t)*k).addScaledVector(up,h*Math.sin(t)*k)
        const color=k===1?ice:amber
        fx.point(a,color,18,.23*bright)
        if(i)fx.line(a,k===1?b:c,color,.62*bright*n/108)
        ;(k===1?b:c).copy(a)
      }
    }
  }
  private rings(g:Game,m:PhotonSea,fx:Effects,frame:T.Mesh){
    const t=g.now-m.received
    if(t<0||t>2.7)return
    right.set(1,0,0).applyQuaternion(frame.quaternion)
    up.set(0,1,0).applyQuaternion(frame.quaternion)
    axis.set(0,0,1).applyQuaternion(frame.quaternion)
    fx.point(m.returnTo,white,86,(1-smooth(0,.76,t))*3.2)
    for(let j=0;j<3;j++){
      const w=t-j*.14
      if(w<0)break
      const radius=5+w*98
      const opacity=(1-smooth(0,2.38,w))**2
      centre.copy(m.returnTo).addScaledVector(axis,9+w*34)
      shade.lerpVectors(ice,amber,j*.41)
      for(let i=0;i<=80;i++){
        const angle=tau*i/80
        a.copy(centre).addScaledVector(right,radius*Math.cos(angle)).addScaledVector(up,radius*Math.sin(angle))
        if(i)fx.line(a,b,shade,.56*opacity)
        if(i%2===0)fx.point(a,shade,6+radius*.21,opacity*.31)
        b.copy(a)
      }
    }
  }
  update(g:Game,m:PhotonSea,fx:Effects,coarse:boolean,machines:Machines){
    const lens=this.crystal,clock=machines.clock
    lens.visible=false
    if(m.phase<5)return
    this.sweep(g,m,fx,coarse)
    this.rings(g,m,fx,machines.stations[m.destination])
    if(m.phase!==7||!clock.root.visible||clock.root.position.distanceToSquared(m.returnTo)>20**2)return
    const age=g.now-m.heard
    const emerge=smooth(0,.72,age)
    for(const needle of [clock.far,clock.near]){
      needle.scale.setScalar(1-.999*emerge)
      needle.position.z=-4*emerge
    }
    lens.visible=true
    lens.position.copy(clock.root.position)
    lens.quaternion.copy(clock.root.quaternion)
    lens.material.uniforms.uLife.value=age
  }
  dispose(){
    this.crystal.geometry.dispose()
    this.crystal.material.dispose()
  }
}
