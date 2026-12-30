import {Vector3} from 'three'
import {V,GATE_DIR,CHOIR,basis,clamp} from './math'
import type {Flight} from './flight'

// The very same centerlines feed the visible vaults and the swept flight
// contacts. Local positive Z looks back through the iris.
export const naveRotation=basis(GATE_DIR.clone().negate())
export const navePosition=(p:Vector3)=>p.clone().applyQuaternion(naveRotation).add(CHOIR)
export interface Rib {
  p:Vector3,q:Vector3,r:number,span:number,n:Vector3,world:Vector3,kind:'vault'|'column'|'rail'
}
export const ribs:Rib[]=[]
function rib(a:Vector3,b:Vector3,r:number,kind:Rib['kind']){
  const world=navePosition(a),end=navePosition(b)
  ribs.push({p:a,q:b,r,kind,world,n:end.sub(world).normalize(),span:a.distanceTo(b)})
}
export const pillars:{x:number,y:number,z:number,r:number,index:number}[]=[]
for(let j=0;j<4;j++)for(const side of [-1,1]){
  const x=side*(j===3?54:45+j*1.5),z=-34+j*29
  const r=j===1?5.7:j===3?3:4.4
  const y=j===3?53:83-j*4
  pillars.push({x,y,z,r,index:j})
  rib(V(x,-54,z),V(x,y,z),r,'column')
  // Two asymmetric pointed arcs meet on the spine of the nave.
  const arc=(f:number)=>V(x*(1-Math.pow(f,2.18)),15+(1-(1-f)**1.49)*(y-22)+f*14,z-f*6.2)
  for(let k=0;k<12;k++)rib(arc(k/12),arc((k+1)/12),r*.32,'vault')
  if(j<3)rib(V(x,-33,z),V(side*(j===2?54:46.5+j*1.5),-33,z+29),r*.5,'rail')
}
const v=V(),near=V(),local=V(),fromWorld=naveRotation.clone().invert()
const hub=V()
export function naveCollision(g:Flight){
  if(g.pos.distanceToSquared(CHOIR)>140*140)return
  if(g.stage<6)g.solid(CHOIR,9.3)
  for(const h of ribs){
    const s=clamp(v.subVectors(g.pos,h.world).dot(h.n),0,h.span)
    near.copy(h.world).addScaledVector(h.n,s)
    g.solid(near,h.r+.65)
  }
  local.subVectors(g.pos,CHOIR).applyQuaternion(fromWorld)
  const r=Math.hypot(local.x,local.y)
  if(r>3&&r<33&&Math.abs(local.z+7)<6){
    hub.set(local.x*24.2/r,local.y*24.2/r,-7).applyQuaternion(naveRotation).add(CHOIR)
    g.solid(hub,3.1)
  }
}

