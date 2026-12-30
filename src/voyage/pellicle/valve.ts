import * as T from 'three'
import {rng,tau} from '../../math'
import {Grid} from './grid'
import {current,lumen} from './frame'
import type {Finish} from './finish'
import valveShader from './valve.frag'

// The two pinches of the pressure stream have banks of overlapping
// lamellae. Each starts and ends buried in the wall. Its concave lip
// lies just outside the navigable boundary defined by lumen().
export function valve(finish:Finish,index:number){
  const grid=new Grid()
  const random=rng(index?2304:7483),count=index?27:19
  const gate=index?.753:.253
  const sign=index?-1:1
  for(let i=0;i<count;i++){
    const az=tau*i/count
    const span=tau/count*random(1.05,1.32)
    const length=random(.142,.213)
    const turn=random(.28,.58)*sign
    const wind=random(.87,1.04)
    const offset=.011*Math.sin(az*3+.9)+random(-.006,.006)
    grid.patch(7,19,(u,v,p,_n,uv)=>{
      const arch=Math.sin(v*Math.PI),edge=2*u-1
      const shoulders=1.-.63*edge*edge
      const sector=az+(u-.5)*span*(.09+.91*arch)+turn*(v-.5)+sign*.226*arch
      const t=gate+offset+(v-.51)*length+.016*arch*edge*edge
      const wave=1.6*Math.sin(18*v+3*u+az*4)
      const r=lumen(t)+38-38*Math.min(1,arch*wind)*shoulders+wave
      current(t,p)
      p.x+=r*Math.cos(sector)
      p.y+=r*Math.sin(sector)
      uv.y=t
    })
  }
  const material=finish.material(valveShader,undefined,{side:T.DoubleSide})
  const mesh=new T.Mesh(grid.geometry(true),material)
  mesh.name='Saint • pressure valve '+(index+1)
  return mesh
}
