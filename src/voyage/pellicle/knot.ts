import * as T from 'three'
import {V,Z,tau} from '../../math'
import {Forge,Mat as M} from '../../forge'
import {tangent,fibre,lid,eye} from './frame'
import {Grid} from './grid'
import type {Game} from '../../game'
import type {Pellicle} from './sim'
import type {Finish} from './finish'
import shader from './knot.frag'

function clutch(finish:Finish){
  const mesh=new Grid()
  // 11 interlocking nacre shields. Each turns through a quarter rotation
  // over the length of the central bundle and narrows at both ends.
  for(let k=0;k<11;k++){
    mesh.patch(8,15,(u,v,p,n,uv)=>{
      const w=Math.sin(v*Math.PI)
      const a=(k+(u-.5)*(.32+.63*w))*tau/11+(v-.5)*1.54
      const r=6.7+w*(2.03+1.49*Math.sin(Math.PI*u))
      p.set(r*Math.cos(a),r*Math.sin(a),30*(v-.5))
      n.set(Math.cos(a),Math.sin(a),.36*Math.sin((v-.5)*Math.PI)).normalize()
      uv.set(k+u*.999,v)
    })
  }
  const mat=finish.material(shader,undefined,{side:T.DoubleSide})
  const petals=new T.Mesh(mesh.geometry(true),mat)
  petals.name='Saint • pulse clutch'
  return petals
}
function ferrule(finish:Finish){
  const f=new Forge(finish.metal)
  const at=(x:number,y:number,z:number)=>V(x,y,z).add(lid)
  for(const s of [-1,1]){
    let p=at(0,s*7,0)
    for(let i=1;i<=17;i++){
      const u=i/17
      const end=at((191+46*s)*u,96*u+(1-u)*7*s+32*Math.sin(u*Math.PI)*s,-173*u)
      f.beam(p,end,7-3*u,M.Dark,'shaft')
      f.beam(p.clone().add(V(0,4,2)),end.clone().add(V(0,4,2)),1.2,M.Window)
      p=end
    }
  }
  f.put('gem',M.Ice,lid,V(22,31,23))
  f.put('gem',M.Amber,lid.clone().add(V(3,4,5)),V(16,22,17))
  return f.bake('Saint • terminal')
}
const turn=new T.Quaternion().setFromUnitVectors(Z,tangent),spin=new T.Quaternion()
export class Knot{
  root=new T.Group()
  private mesh
  constructor(finish:Finish){
    this.mesh=clutch(finish)
    this.root.add(this.mesh,ferrule(finish))
  }
  update(g:Game,m:Pellicle){
    this.root.visible=g.pos.z<1480&&g.pos.z>eye.z-119
    if(!this.root.visible)return
    const mesh=this.mesh
    fibre(.5,m.displacement,m.travel,mesh.position)
    mesh.quaternion.copy(turn).multiply(spin.setFromAxisAngle(Z,.23*g.world))
    const amp=1+.11*(m.phase===4?Math.min(1,m.stretch/205):0)
    mesh.scale.set(amp,amp,1)
  }
}
