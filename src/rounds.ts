import * as T from 'three'
import {V,tau} from './math'
import type {Shared} from './sky'
import type {Effects} from './fx'
import type {Game} from './game'
import {flightTime} from './history'
import skin from './shaders/round.vert'
import surface from './shaders/round.frag'
import plume from './shaders/plume.vert'
import plasma from './shaders/plume.frag'

const colors=[V(2.9,.041,.058),V(.046,1.76,2.84),V(1.39,.162,2.63)]
const white=V(2.39,1.73,1.18),p=V(),v=V()
const count=64

// Eight filaments share a converging tip but occupy different winding
// surfaces. The wake and the iron seed share the same instance stream.
function ribbons(){
  const vertices:number[]=[],index:number[]=[]
  function strip(n:number,layer:number,phase:number){
    const first=vertices.length/3
    for(let i=0;i<=n;i++){
      vertices.push(i/n,-layer,phase,i/n,layer,phase)
      if(!i)continue
      const a=first+2*i
      index.push(a-2,a-1,a,a-1,a+1,a)
    }
  }
  for(let i=0;i<4;i++)strip(34,1,tau*i/4)
  for(let i=0;i<3;i++)strip(32,2,tau*i/3)
  for(let i=0;i<3;i++)strip(40,3,tau*i/3)
  for(let i=0;i<2;i++)strip(10,4,tau*i/4)
  const g=new T.InstancedBufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.setIndex(index)
  return g
}
function channel(size:number){
  return new T.InstancedBufferAttribute(new Float32Array(size*count),size).setUsage(T.DynamicDrawUsage)
}
export class Rounds extends T.Group{
  private center=channel(4)
  private motion=channel(4)
  private kind=channel(2)
  private shell=new T.InstancedBufferGeometry()
  private filament=ribbons()
  constructor(u:Shared){
    super()
    this.name='Custody • fragments of a captive star'
    const geo=new T.SphereGeometry(1,22,14)
    this.shell.setIndex(geo.index)
    this.shell.setAttribute('position',geo.attributes.position)
    this.shell.setAttribute('uv',geo.attributes.uv)
    for(const g of [this.shell,this.filament]){
      const wake=g===this.filament
      g.setAttribute('centerRadius',this.center)
      g.setAttribute('velocityTail',this.motion)
      g.setAttribute('species',this.kind)
      const m=new T.ShaderMaterial({
        uniforms:{uTime:u.uTime,uNoise:u.uNoise},side:wake?T.DoubleSide:T.FrontSide,
        vertexShader:wake?plume:skin,fragmentShader:wake?plasma:surface,
        blending:wake?T.AdditiveBlending:T.NormalBlending,depthWrite:!wake,transparent:wake
      })
      m.forceSinglePass=true
      const mesh=new T.Mesh(g,m)
      mesh.frustumCulled=false
      if(wake)mesh.renderOrder=4
      this.add(mesh)
    }
  }
  update(g:Game,fx:Effects){
    let i=0
    for(const [id,b] of g.shots.entries()){
      if(b.life<=0||b.age!==g.age)continue
      const type=b.returned?1:b.echo?2:0
      const tint=colors[type]
      const k=g.stage===6?1.16:1
      if(b.delay>0){
        fx.point(b.p,tint,k*4.27,.71)
        fx.line(b.p,p.copy(b.p).addScaledVector(b.v,.11),tint,1.12,0)
        if(b.delay>.075)continue
      }
      const speed=b.v.length()
      if(speed<.01)continue
      const scale=k*(1-b.delay/.075*.72)
      v.copy(b.v).multiplyScalar(1/speed)
      // The filaments use only the distance travelled along this leg.
      // On a parry even the first few millimetres reverse direction.
      const length=Math.min(speed*flightTime(b),b.returned?36:17*k)
      this.center.setXYZW(i,b.p.x,b.p.y,b.p.z,scale)
      this.motion.setXYZW(i,v.x,v.y,v.z,length)
      this.kind.setXY(i,type,id*1.7549)
      fx.point(p.copy(b.p).addScaledVector(v,.74*k),white,.98*scale,.53)
      fx.point(b.p,tint,6.8*scale,.58)
      if(length>1){
        for(let j=1;j<=10;j++){
          const t=(j/11)**1.43
          p.copy(b.p).addScaledVector(v,-length*t)
          fx.point(p,tint,(3+t*.7)*scale,.19*(1-t))
        }
      }
      i++
    }
    this.visible=i>0
    this.shell.instanceCount=this.filament.instanceCount=i
    if(i)this.center.needsUpdate=this.motion.needsUpdate=this.kind.needsUpdate=true
  }
}
