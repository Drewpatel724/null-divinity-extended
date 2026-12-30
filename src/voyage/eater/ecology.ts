import * as T from 'three'
import {V,rng,tau} from '../../math'
import {axis,roof,radius,plane,end,egg} from './anatomy'
import {Fabric,lymph} from './fabric'

function attribute(g:T.BufferGeometry,name:string,values:number[],n:number){
  g.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(values),n))
}
// A follicle bends from a fixed foot and sweeps two independent axes.
// All phase offsets and lengths are seeded. Draw a prefix at low quality
// so the visible ones retain their identities during adaptive transitions.
export function follicles(inside:boolean){
  const f=new Fabric(),rand=rng(inside?61968:178)
  f.sheet(3,4,(u,v,p)=>p.set(Math.cos(u*tau)*(1.07-.76*v),v,Math.sin(u*tau)*(1.07-.76*v)),lymph)
  const base=f.geometry(),g=new T.InstancedBufferGeometry()
  for(const k in base.attributes)g.setAttribute(k,base.attributes[k])
  g.setIndex(base.index)
  const seeds:number[]=[],anchors:number[]=[],directions:number[]=[]
  const count=inside?4864:7168
  const tmp=V()
  for(let i=0;i<count;i++){
    const size=rand(.27,1.48)
    if(inside){
      const a=rand(0,tau),z=rand(end,plane)
      const center=axis(z,tmp),r=radius(z)*.956
      anchors.push(center.x+r*Math.cos(a),center.y+r*Math.sin(a),z)
      directions.push(-Math.cos(a),-Math.sin(a),.11)
    }else{
      const k=rand(0,119),z=rand(plane+30,1140)
      const x=(k-59)*13+47*Math.sin(k*.55+z*.011)+11*Math.cos(z*.02)
      anchors.push(x,roof(x,z)-3,z)
      directions.push(.13*Math.cos(z*.027),1,.24*Math.sin(x*.031))
    }
    seeds.push(rand(8,47)*size,size*rand(.43,1.29),rand(0,tau),rand(.48,2.11))
  }
  attribute(g,'seed',seeds,4);attribute(g,'anchor',anchors,3);attribute(g,'direction',directions,3)
  g.instanceCount=count
  return g
}

export function young(){
  const f=new Fabric(),rand=rng(39276)
  for(const side of [-1,1]){
    f.sheet(7,8,(u,v,p)=>{
      const span=v**.74
      const x=side*(.11+span*(.24+.87*Math.sin(Math.PI*u)))
      const y=Math.sin(v*Math.PI)*.19+.09*Math.sin(u*7.34)
      const z=1.41*u-.71+.71*v
      return p.set(x,y,z)
    },lymph)
  }
  f.tube(11,6,(v,p)=>p.set(0,0,-.91+v*1.53),v=>.24*Math.sin(Math.PI*v),lymph,0,.71)
  for(const side of [-1,1])f.tube(12,3,(v,p)=>p.set(side*(.03+.19*v),.13*Math.sin(v*6.),.41+1.47*v),v=>.033*(1.04-v),lymph)
  const base=f.geometry(),g=new T.InstancedBufferGeometry()
  for(const k in base.attributes)g.setAttribute(k,base.attributes[k])
  g.setIndex(base.index)
  const seed:number[]=[],anchor:number[]=[]
  for(let j=0;j<139;j++){
    const a=rand(0,tau),r=rand(16,104)
    seed.push(a,rand(.89,1.77),rand(2.28,5.71),rand(0,1))
    if(j<32)anchor.push(egg.x,egg.y,egg.z)
    else anchor.push(r*Math.cos(a),r*Math.sin(a),rand(-2660,-987))
  }
  attribute(g,'seed',seed,4);attribute(g,'anchor',anchor,3)
  g.instanceCount=139
  return g
}
