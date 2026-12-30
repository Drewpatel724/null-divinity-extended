import * as T from 'three'
import type {Game} from '../../game'
import {rng, V, tau} from '../../math'
import type {Effects} from '../../fx'
import type {FrameContext} from '../types'
import type {Penumbra} from './sim'
import vertexShader from './cinders.vert'
import fragmentShader from './cinders.frag'

// Suspended grains trace the orbital motion of the ionized skin. A single
// deterministic population for every observer and both directions of time.
// Draw a prefix on small devices. No reseeding, recycling or camera warp.
const n=55808,viewport=new T.Vector4()
export function annularPopulation(count:number){
  const random=rng(7429261)
  const cloud=new Float32Array(count*4)
  const grain=new Float32Array(count*4)
  for(let i=0;i<count;i++){
    // Center the inclined streamlets on two opposing plasma currents.
    const a=random()*tau
    const r=1.26*Math.pow(13.5,random())
    const elevation=(.032+.015*Math.max(0,1-(r-1.4)*.31))
    const incl=(random()<.5?-1:1)*(elevation*(.68+random()*.68)+random()**10*.279)
    cloud.set([r,a,incl,random()],i*4)
    const weight=random()**8
    grain.set([random(),random(),random(),.037+.154*random()+.691*weight],i*4)
  }
  return {cloud,grain}
}

function currents(){
  const {cloud,grain}=annularPopulation(n)
  const g=new T.InstancedBufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0, 1,-1,0, 1,1,0, -1,1,0],3))
  g.setIndex([0,1,2,0,2,3])
  g.setAttribute('orbit',new T.InstancedBufferAttribute(cloud,4))
  g.setAttribute('kind',new T.InstancedBufferAttribute(grain,4))
  g.instanceCount=n
  g.boundingSphere=new T.Sphere(V(),5700)
  return g
}

export class Embers{
  private readonly geometry=currents()
  private readonly size=new T.Vector2()
  private readonly burst=new T.Vector4()
  private readonly sheet=new T.Vector4()
  private readonly data
  readonly root
  constructor(ctx:FrameContext){
    this.data=new T.ShaderMaterial({vertexShader,fragmentShader,
      uniforms:{...ctx.u,uEmberSize:{value:this.size},uImpulse:{value:this.burst},uCold:{value:this.sheet}},
      depthWrite:false,transparent:true,blending:T.AdditiveBlending,side:T.DoubleSide})
    this.data.forceSinglePass=true
    this.root=new T.Mesh(this.geometry,this.data)
    this.root.name='Iron rain'
    this.root.onBeforeRender=(renderer)=>{
      renderer.getCurrentViewport(viewport)
      this.size.set(1/Math.max(1,viewport.z),1/Math.max(1,viewport.w))
    }
    this.root.renderOrder=149
  }
  update(g:Game,m:Penumbra,_fx:Effects,coarse:boolean){
    const {seed}=m
    this.burst.set(seed.x,seed.y,seed.z,m.divided&&!m.fault?m.after:-1)
    this.sheet.set(g.stopped>0?0:g.mode===-1?-1:g.mode===2?2:1,m.ready?1:0,m.call,m.answer)
    this.geometry.instanceCount=coarse?8768:n
  }
  dispose(){this.geometry.dispose();this.data.dispose()}
}
