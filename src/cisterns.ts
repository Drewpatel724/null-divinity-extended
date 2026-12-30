import {Euler,type Quaternion} from 'three'
import type {Game} from './game'
import type {Flight} from './flight'
import type {StructureField} from './contact'
import {V,clamp,SOURCE} from './math'
export const cisterns=[
  {p:V(-198,109,-79),r:23},{p:V(-374,142,-82),r:37},
  {p:V(-303,176,-286),r:24},{p:V(-79,116,-239),r:28},
  {p:V(-196,205,-424),r:39},{p:V(332,135,-204),r:36}
]
// The fourth district shares the redirected circuit at Vesper. Its
// ocean survives the present collapse and the machines' reconstruction.
export const refuge=3
export function cisternAge(g:Flight,index:number){
  return g.stage>=2&&index===refuge?0:g.age
}
const rotation=new Euler()
export function cisternRotation(q:Quaternion,index:number,age:0|2,t:number){
  if(age===0)rotation.set(.22*Math.cos(index*11.4),t*.21,.23)
  else rotation.set(0,t*(index%2?.64:-.51),0)
  return q.setFromEuler(rotation)
}

const contacts=new WeakMap<StructureField,(g:Game)=>void>()
export function registerDistricts(field:StructureField,resolve:(g:Game)=>void){
  const previous=contacts.get(field)
  contacts.set(field,previous?g=>{previous(g);resolve(g)}:resolve)
}

// Includes the tilted rail, the outermost printer vanes and the tips of
// the six longest spires. No two districts can occupy the same column.
export function districtAt(g:Flight){
  for(let i=0;i<cisterns.length;i++){
    const {p,r}=cisterns[i],dx=g.pos.x-p.x,dz=g.pos.z-p.z
    if(dx*dx+dz*dz<=(r*1.56+3)**2&&Math.abs(g.pos.y-p.y)<=r*2.89+3)return i
  }
  return -1
}

const foot=V()
export function vesperCollision(g:Game){
  const y=g.pos.y-SOURCE.y
  if(y>5&&y<130){
    foot.copy(SOURCE).setY(SOURCE.y+clamp(y,9,118))
    g.solid(foot,y<16?4.45:y<61?10.9:8.1)
  }
  // Bare simulation and previews can run without the world geometry.
  const resolve=g.field&&contacts.get(g.field)
  if(resolve){resolve(g);return}
  for(let j=0;j<cisterns.length;j++){
    const {p,r}=cisterns[j],age=cisternAge(g,j),height=g.pos.y-p.y
    if(age===1||Math.abs(height)>r*2.61||Math.abs(g.pos.x-p.x)>r*1.7)continue
    const top=age===2?1.17:1.36
    foot.copy(p).setY(p.y+clamp(height,0,r*top))
    const k=height<.22*r?1.035:age===0?.79:.83
    g.solid(foot,r*k+.96)
  }
}
