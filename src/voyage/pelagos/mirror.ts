import * as T from 'three'
import { Forge,Mat as M,q,Swarm } from '../../forge'
import { V,X,Z,rng,smooth,tau } from '../../math'
import type { Game } from '../../game'
import type { Effects } from '../../fx'
import { honey,light,mint,polar,relay,sun } from './frame'
import type { Finish } from './materials'
import type { Pelagos } from './sim'
import fragmentShader from './heliostat.frag'

const face=q(Math.PI*.5)
function reflector(f:Forge,finish:Finish){
  const position:number[]=[],normal:number[]=[],panels:number[]=[],seeds:number[]=[]
  const r=rng(286)
  for(let a=-3;a<=3;a++)for(let b=-3;b<=3;b++){
    if(Math.abs(a+b)>3)continue
    const x=a*1.5,y=(b+a*.5)*Math.sqrt(3)
    const z=(x*x+y*y)*.021
    const n=V(-x*.049,-y*.049,1).normalize()
    const orientation=new T.Quaternion().setFromUnitVectors(Z,n)
    const t=r()
    function vertex(i:number,rad:number){
      const u=Math.cos(i*tau/6)*rad,v=Math.sin(i*tau/6)*rad
      const p=V(u,v,0).applyQuaternion(orientation)
      position.push(x+p.x,y+p.y,z+p.z)
      normal.push(n.x,n.y,n.z)
      panels.push(u,v)
      seeds.push(t)
    }
    for(let j=0;j<6;j++){
      vertex(0,0);vertex(j,.97);vertex(j+1,.97)
    }
    f.put('shaft',M.Black,V(x,y,z-.21),V(1.98,.32,1.98),orientation.multiply(face))
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(position,3))
  geo.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
  geo.setAttribute('facet',new T.Float32BufferAttribute(panels,2))
  geo.setAttribute('seed',new T.Float32BufferAttribute(seeds,1))
  const mat=new T.ShaderMaterial({
    uniforms:finish.uniforms,fragmentShader,vertexShader:`
      attribute vec2 facet;attribute float seed;
      varying vec3 vWorld,vNormal;
      varying vec2 panel;
      varying float cell;
      void main(){
        vec4 w=modelMatrix*vec4(position,1.);
        vWorld=w.xyz;vNormal=mat3(modelMatrix)*normal;
        cell=seed;panel=facet;
        gl_Position=projectionMatrix*viewMatrix*w;
      }
    `
  })
  const mesh=new T.Mesh(geo,mat)
  mesh.name='Heliostat • 37 independently figured mirrors'
  return mesh
}
function cradle(f:Forge){
  f.band(V(0,0,.063),6.4,.59,1.03,M.Dark,q(),42)
  f.band(V(0,0,.638),6.41,.54,.36,M.Gold,q(),42,.95)
  f.band(V(0,0,.916),6.65,.14,.24,M.White,q(),42,.82)
  f.band(V(0,0,-2),6.93,.44,.53,M.Steel,q(),42)
  for(let i=0;i<12;i++){
    const a=i*tau/12,r=q(0,0,a+Math.PI*.5)
    f.box(i%3?M.Porcelain:M.Brass,polar(a,6.83,-1),V(2.48,.635,2.59),r)
    f.box(i%3?M.Dark:M.Leather,polar(a,7.18,-.823),V(2,.24,1.34),r)
    f.box(M.Black,polar(a,6.68,.632),V(1.42,.53,.317),r)
    f.box(i%3?M.Amber:M.Cyan,polar(a,6.68,.839),V(1.22,.175,.16),r,1.11)
    f.beam(polar(a,6.8,-1.62),polar(a+.21,.92,-.56),.48,M.Dark)
  }
  f.put('drum',M.Black,V(0,0,-.739),V(10.2,1.31,10.2),face)
  f.put('drum',M.Brass,V(0,0,-1.53),V(4.28,.74,4.28),face)
  f.put('drum',M.Steel,V(0,0,-2.13),V(3.56,.86,3.56),face)
  f.put('drum',M.Cyan,V(0,0,-2.693),V(2.74,.31,2.74),face)
}
const position=V(),half=V(),toRelay=V(),tail=V(),size=V(),p=V()
const azimuth=new T.Quaternion(),hinge=new T.Quaternion(),gimbal=new T.Quaternion()
const idle=new T.Quaternion()
export class Mirror{
  root=new T.Group()
  dish=new T.Group()
  petals
  constructor(finish:Finish){
    const f=new Forge(finish.steel)
    this.dish.add(reflector(f,finish))
    cradle(f)
    this.petals=new Swarm('block',finish.steel,118)
    this.petals.name='Heliostat • folding auxiliary petals'
    this.dish.add(f.bake('Heliostat • annular gimbal'),this.petals)
    this.root.add(this.dish)
  }
  update(g:Game,m:Pelagos,fx:Effects,coarse:boolean){
    const mirror=m.mirror
    this.root.position.copy(mirror.p)
    this.root.quaternion.copy(mirror.q)
    const opening=smooth(.34,2.41,g.world-m.dockedAt)
    // The optical normal bisects the incident and reflected sun vectors.
    // The yoke continues to turn with the wheel underneath the mirror.
    half.copy(sun).add(toRelay.subVectors(relay,mirror.p).normalize()).normalize()
    half.applyQuaternion(gimbal.copy(mirror.q).invert())
    this.dish.quaternion.copy(idle).slerp(gimbal.setFromUnitVectors(Z,half),opening)
    const petals=this.petals
    petals.reset()
    const angle=.049+1.587*opening
    for(let i=0;i<12;i++){
      const a=tau*i/12
      azimuth.setFromAxisAngle(Z,a+Math.PI*.5).multiply(hinge.setFromAxisAngle(X,Math.PI*.5-angle))
      const place=(length:number,h:number)=>{
        const r=7.31+length*Math.sin(angle)-h*Math.cos(angle)
        return polar(a,r,-1.69-length*Math.cos(angle)+h*Math.sin(angle),position)
      }
      const total=7.8+4.2*opening
      petals.draw(M.Gold,place(total*.5,.0),size.set(.78,total,.41),azimuth)
      for(let j=0;j<3;j++){
        const y=total*(j+.5)/3,width=2.63+opening*y*.49
        petals.draw(M.Dark,place(y,.216),size.set(width,total/3-.041,.25),azimuth,.55)
        petals.draw(j===1?M.Gold:M.Mirror,place(y,.367),size.set(width-.244,total/3-.26,.091),azimuth,.117+.173*j)
      }
      petals.draw(i%3?M.Cyan:M.White,place(total,.297),size.set(1.72,.244,.144),azimuth,.5,.73)
    }
    petals.push()
    if(m.phase===1||m.phase===2){
      const color=m.ready?mint:light
      for(let j=0;j<(coarse?29:73);j++){
        const a=(j*2.399+g.now*1.46)%tau
        const z=2.36*Math.sin(j*41.06+g.now*.68)-.57
        const r=7.94+.19*Math.cos(j*3.144)
        polar(a,r,z,p).applyQuaternion(mirror.q).add(mirror.p)
        polar(a-.066,r,z,tail).applyQuaternion(mirror.q).add(mirror.p)
        fx.point(p,color,.17,.91)
        if(j%4===0)fx.line(p,tail,color,.52,0)
      }
      fx.point(position.set(0,0,-.107).applyQuaternion(mirror.q).add(mirror.p),honey,9,.14)
    }
  }
}
