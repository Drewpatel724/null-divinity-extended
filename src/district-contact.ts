import {Matrix4,Quaternion,type BufferGeometry,type Vector3} from 'three'
import {Articulation,Link} from './articulation'
import {cisterns,cisternAge,cisternRotation,registerDistricts,districtAt} from './cisterns'
import {StructureField,type FrameQuery} from './contact'
import type {cisternDesign} from './districts'
import {Mat,shapes,type Pattern} from './forge'
import type {Game} from './game'
import {V,type Age} from './math'

const frame=new Matrix4(),turn=new Quaternion(),fixed=new Quaternion()

// The small, the large and the preserved reservoir use the very same
// templates. Only five sets of face data are needed for all six districts.
function layer(pattern:Pattern,glass?:BufferGeometry){
  const batch=new StructureField(),link=new Link(pattern)
  for(const p of pattern.list){
    frame.compose(p.at,p.orient,p.size)
    batch.insert(shapes[p.shape],frame,p.mat,-1,0)
  }
  if(glass){
    batch.insert(glass,frame.identity(),Mat.Glass,-1,0)
    link.panel(glass,new Matrix4(),V())
  }
  const {min,max}=link.bounds
  const extent=Math.hypot(Math.max(-min.x,max.x),Math.max(-min.y,max.y),Math.max(-min.z,max.z))
  return {batch,link,extent}
}
type Layer=ReturnType<typeof layer>

function place(index:number,age:Age,part:Layer,moving=false){
  const {p,r}=cisterns[index],s=V(r,r,r)
  const pose:FrameQuery=(g,out)=>{
    if(cisternAge(g,index)!==age)return false
    const rotation=moving&&age!==1?cisternRotation(turn,index,age,g.world):fixed
    out.compose(p,rotation,s)
    return true
  }
  return {pose,batch:part.batch,link:part.link,center:p,reach:r*part.extent}
}
type Placement=ReturnType<typeof place>

// On a fracture an entire building can appear around an observer. Verify
// the exit of the ordinary slide in the new age, including a pilot lodged
// between adjacent piers. Use actual facets to keep the open bays open.
const exits:Vector3[]=[],start=V(),candidate=V()
for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++)
  if(x||y||z)exits.push(V(x,y,z).normalize())

function recover(g:Game,parts:Placement[]){
  if(!parts.some(p=>p.link.intersects(g.pos,.54)))return
  for(let d=.79;d<91;d=d*1.43+.12)for(const exit of exits){
    candidate.copy(start).addScaledVector(exit,d)
    if(parts.some(p=>p.link.intersects(candidate,.7))||g.field?.sweep(candidate,candidate,.54,g.age))continue
    g.pos.copy(candidate)
    g.vel.addScaledVector(exit,-Math.min(0,exit.dot(g.vel)))
    return
  }
}

export function registerReservoirs(field:StructureField,design:ReturnType<typeof cisternDesign>){
  const past=layer(design.intact,design.surface),present=layer(design.remains),future=layer(design.armature)
  const rail=layer(design.halo),rotor=layer(design.rotor)
  const districts=cisterns.map((_,i)=>[
    [place(i,0,past),place(i,0,rail,true)],
    [place(i,1,present)],
    [place(i,2,future),place(i,2,rotor,true)]
  ])
  const solver=new Articulation()
  let previous:Placement[]|undefined,last=-Infinity
  registerDistricts(field,g=>{
    // These bounds are disjoint in XZ. One pilot can touch only one
    // district, so the five links can retain their previous poses here.
    const i=districtAt(g)
    if(i<0){previous=undefined;return}
    const parts=districts[i][cisternAge(g,i)],dt=g.now-last
    const changed=parts!==previous||dt<0||dt>.01001||g.fractureTime===g.now
    previous=parts;last=g.now
    solver.begin(g.now,dt,changed)
    for(const part of parts){
      part.pose(g,frame)
      solver.attach(part.link,frame)
    }
    start.copy(changed?g.pos:g.prev)
    if(solver.resolve(g,start)&&(changed||g.pos.distanceToSquared(start)>2.56))recover(g,parts)
  })
  return districts.flat(2)
}
