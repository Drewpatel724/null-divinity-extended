import * as T from 'three'
import {rng,tau} from '../../math'
import {COUNT} from './fold'
import vertexShader from './procession.vert'

/** Each address in the procession gets one palm and five separated
 * finger silhouettes. Nearby copies use the jointed model in nave.ts. */
export function procession(uniforms:Record<string,T.IUniform>){
  const g=new T.InstancedBufferGeometry()
  const p:number[]=[]
  const rect=(x:number,y:number,w:number,h:number,lean=0)=>{
    p.push(x,y,0,x+w,y,0,x+lean,y+h,0,x+w,y,0,x+w+lean,y+h,0,x+lean,y+h,0)
  }
  rect(-.48,-.37,.96,.87)
  for(let j=0;j<4;j++)rect(-.491+j*.262,.5,.185,.62+.19*Math.sin(j*1.19),(j-1.5)*.081)
  rect(-.69,-.07,.22,.63,-.087)
  rect(-.33,-.95,.66,.61)
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  const addresses=new Float32Array(COUNT*4),detail=new Float32Array(COUNT*3)
  const r=rng(COUNT)
  for(let i=0;i<COUNT;i++){
    const radius=r(171,978)
    const altitude=r(-1540,-273)
    const theta=(i%17)*tau/17+radius*.0016+altitude*.00026+r(-.061,.061)
    addresses.set([theta,radius,altitude,i+1],i*4)
    detail.set([r(),r(),r()],i*3)
  }
  g.setAttribute('address',new T.InstancedBufferAttribute(addresses,4))
  g.setAttribute('ink',new T.InstancedBufferAttribute(detail,3))
  g.instanceCount=COUNT
  const cloud=new T.Mesh(g,new T.ShaderMaterial({
    vertexShader,uniforms,side:T.DoubleSide,
    fragmentShader:'varying vec3 light;void main(){gl_FragColor=vec4(light,1.);}'
  }))
  cloud.name='The previous 7,429 / closing gesture'
  cloud.frustumCulled=false
  return cloud
}
