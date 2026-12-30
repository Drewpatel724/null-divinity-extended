import {BufferGeometry,InstancedMesh,Matrix4,Object3D,Ray,Triangle,Vector3} from 'three'
import {V,Age,clamp} from './math'
import { approach, triangleTime } from './swept'
import type {Flight} from './flight'

type Polygon={a:Vector3,b:Vector3,c:Vector3}
type Surface={
  frame:Matrix4;inverse?:Matrix4;geometry:BufferGeometry
  x:number;y:number;z:number;r:number
  panel:number;era:number;stamp:number;solid:boolean
}
// Moving assemblies expose a local-to-world pose at the simulation time.
// A hit retains its inverse so an impact can follow its own moving plate.
export type FrameQuery=(g:Flight,frame:Matrix4)=>boolean
export type Anchor={inverse:Matrix4,pose:FrameQuery}
export type Footprint={geometry:BufferGeometry,frame:Matrix4}
export type Strike={footprint:Footprint,p:Vector3,n:Vector3,d:number,material:number,era:number,anchor?:Anchor}
const matrix=new Matrix4()
const normal=V(),local=V(),projected=V(),center=V()
const ray=new Ray(),partRay=new Ray()
const a=V(),b=V(),c=V(),touch=V(),closest=V(),leg=V(),escaping=V(),faceNormal=V(),edge=V()
const grid=48
const cell=(x:number)=>Math.floor(x/grid)
const index=(x:number,y:number,z:number)=>(x*257+y)*257+z
// An observer can shoot past the edge of the flight volume. Include a
// 340 m lance, the offset of a stored packet and the pilot's clearance.
const reach=350,minX=-739,maxX=887,minY=-422,maxY=417,minZ=-1245,maxZ=440
const half=V()
const triangles=new WeakMap<BufferGeometry,Polygon[]>()
const triangle=new Triangle()
const traceStart=V(),traceEnd=V(),traceNormal=V(),tracePoint=V(),worldFrame=new Matrix4()

// The query cache owns the original matrices. Visibility culling can freely
// compact the GPU instance buffers without changing the matter on a flight path.
export function faces(g:BufferGeometry){
  const prior=triangles.get(g)
  if(prior)return prior
  const records:Polygon[]=[],p=g.attributes.position,idx=g.index
  const n=idx?.count??p.count
  const read=(j:number)=>V().fromBufferAttribute(p,idx?idx.getX(j):j)
  for(let j=0;j<n;j+=3)records.push({a:read(j),b:read(j+1),c:read(j+2)})
  triangles.set(g,records)
  return records
}
export class StructureField{
  readonly cells=new Map<number,Surface[]>()
  private stamp=0
  count=0
  assembly?:(g:Flight,origin:Vector3,direction:Vector3,range:number)=>Strike|null
  intercept(g:Flight,origin:Vector3,direction:Vector3,range:number){
    const hit=this.shoot(origin,direction,g.age,range)
    return this.assembly?.(g,origin,direction,hit?.d??range)??hit
  }
  movingCast?:(g:Flight,from:Vector3,to:Vector3,radius:number,limit:number)=>Strike|null
  castBall(g:Flight,from:Vector3,to:Vector3,radius:number){
    const first=this.sweep(from,to,radius,g.age)
    return this.movingCast?.(g,from,to,radius,first?.d??Infinity)??first
  }
  // Local coordinates are used for grid rejection only. The final contact
  // is measured in metres, even on non-uniformly scaled moving iris leaves.
  sweep(from:Vector3,to:Vector3,radius:number,age:Age,limit=Infinity,world?:Matrix4,inv?:Matrix4){
    traceStart.copy(from);traceEnd.copy(to)
    let pad=radius
    if(inv){
      traceStart.applyMatrix4(inv)
      traceEnd.applyMatrix4(inv)
      // Frobenius norm bounds the inverse's largest singular value.
      const m=inv.elements
      pad*=Math.hypot(m[0],m[1],m[2],m[4],m[5],m[6],m[8],m[9],m[10])
    }
    const u=cell(Math.min(traceStart.x,traceEnd.x)-pad),v=cell(Math.min(traceStart.y,traceEnd.y)-pad),w=cell(Math.min(traceStart.z,traceEnd.z)-pad)
    const x=cell(Math.max(traceStart.x,traceEnd.x)+pad),y=cell(Math.max(traceStart.y,traceEnd.y)+pad),z=cell(Math.max(traceStart.z,traceEnd.z)+pad)
    const stamp=++this.stamp,distance=from.distanceTo(to)
    let first:Strike|null=null
    for(let i=u;i<=x;i++)for(let j=v;j<=y;j++)for(let k=w;k<=z;k++){
      const row=this.cells.get(index(i,j,k))
      if(!row)continue
      for(const s of row){
        if(s.stamp===stamp||s.era>=0&&s.era!==age)continue
        s.stamp=stamp
        center.set(s.x,s.y,s.z)
        if(approach(traceStart,traceEnd,center)>(s.r+pad)**2)continue
        const frame=world?worldFrame.multiplyMatrices(world,s.frame):s.frame
        for(const f of faces(s.geometry)){
          a.copy(f.a).applyMatrix4(frame)
          b.copy(f.b).applyMatrix4(frame)
          c.copy(f.c).applyMatrix4(frame)
          const t=triangleTime(from,to,a,b,c,radius,tracePoint,traceNormal)
          if(t>1||t*distance>=limit)continue
          limit=t*distance
          first={p:tracePoint.clone(),n:traceNormal.clone(),d:limit,era:s.era,material:s.panel,
            footprint:{geometry:s.geometry,frame:world?frame.clone():frame}}
          if(t===0)return first
        }
      }
    }
    return first
  }
  // Only static terrain is indexed here. The iris, lock and cathedral use
  // their own time-dependent shape functions. Optical fleets remain distant.
  add(group:Object3D,era=-1){
    group.updateWorldMatrix(true,true)
    group.traverse(item=>{
      if(!(item instanceof InstancedMesh)||!item.instanceColor)return
      const materials=item.instanceColor.array
      for(let j=0;j<item.count;j++){
        item.getMatrixAt(j,matrix)
        matrix.premultiply(item.matrixWorld)
        this.insert(item.geometry,matrix,Math.round(materials[j*3]),era)
      }
    })
  }
  // A moving template may have its own units. Its minimum useful size
  // depends on the scale of the assembly, not on the scale of a part.
  insert(geometry:BufferGeometry,frame:Matrix4,panel:number,era=-1,minimum=.30){
    if(!geometry.boundingSphere)geometry.computeBoundingSphere()
    const sphere=geometry.boundingSphere!
    center.copy(sphere.center).applyMatrix4(frame)
    const {x,y,z}=center
    const r=frame.getMaxScaleOnAxis()*sphere.radius
    if(r<minimum||x+r<minX-reach||x-r>maxX+reach||y+r<minY-reach||y-r>maxY+reach||
       z+r<minZ-reach||z-r>maxZ+reach)return
    // Use the actual transformed half extents of long needles and terraces.
    // Their bounding spheres alone would fill thousands of empty cells.
    if(!geometry.boundingBox)geometry.computeBoundingBox()
    geometry.boundingBox!.getSize(half).multiplyScalar(.5)
    const m=frame.elements
    const xSpan=Math.abs(m[0])*half.x+Math.abs(m[4])*half.y+Math.abs(m[8])*half.z+.94
    const ySpan=Math.abs(m[1])*half.x+Math.abs(m[5])*half.y+Math.abs(m[9])*half.z+.94
    const zSpan=Math.abs(m[2])*half.x+Math.abs(m[6])*half.y+Math.abs(m[10])*half.z+.94
    const dx=Math.max(0,minX-x-xSpan,x-maxX-xSpan)
    const dy=Math.max(0,minY-y-ySpan,y-maxY-ySpan)
    const dz=Math.max(0,minZ-z-zSpan,z-maxZ-zSpan)
    if(dx*dx+dy*dy+dz*dz>reach*reach)return
    const near=dx+dy+dz===0
    // Light ribbons can record an impact but do not push the pilot.
    const solid=near&&r>1.25&&(panel<5||panel>=11&&panel<=15||panel===18||panel===20)
    const entry:Surface={frame:frame.clone(),geometry,x,y,z,r,panel,era,stamp:0,solid}
    this.count++
    for(let i=cell(Math.max(minX-reach,x-xSpan));i<=cell(Math.min(maxX+reach,x+xSpan));i++)
      for(let j=cell(Math.max(minY-reach,y-ySpan));j<=cell(Math.min(maxY+reach,y+ySpan));j++)
        for(let k=cell(Math.max(minZ-reach,z-zSpan));k<=cell(Math.min(maxZ+reach,z+zSpan));k++){
          const key=index(i,j,k),row=this.cells.get(key)
          if(row)row.push(entry);else this.cells.set(key,[entry])
        }
  }
  // 3D voxel traversal rejects entire decks. Surviving rays touch the same
  // indexed triangles as the picture, including non-uniformly scaled fins.
  shoot(origin:Vector3,direction:Vector3,age:Age,range:number):Strike|null{
    if(!(range>.0001)||!Number.isFinite(range)||direction.lengthSq()<1e-16)return null
    const stamp=++this.stamp
    ray.origin.copy(origin);ray.direction.copy(direction).normalize()
    const {x,y,z}=ray.direction
    let u=cell(origin.x),v=cell(origin.y),w=cell(origin.z)
    const ix=Math.sign(x),iy=Math.sign(y),iz=Math.sign(z)
    const dx=grid/Math.abs(x),dy=grid/Math.abs(y),dz=grid/Math.abs(z)
    let ex=x===0?Infinity:((u+(x>0?1:0))*grid-origin.x)/x
    let ey=y===0?Infinity:((v+(y>0?1:0))*grid-origin.y)/y
    let ez=z===0?Infinity:((w+(z>0?1:0))*grid-origin.z)/z
    let best:Strike|null=null
    let distance=0
    while(distance<=range){
      const row=this.cells.get(index(u,v,w))
      if(row)for(const s of row){
        if(s.stamp===stamp||s.era>=0&&s.era!==age)continue
        s.stamp=stamp
        center.set(s.x,s.y,s.z).sub(origin)
        const at=center.dot(ray.direction)
        if(at+s.r<0||at-s.r>range||center.lengthSq()-at*at>s.r*s.r)continue
        s.inverse??=s.frame.clone().invert()
        partRay.copy(ray).applyMatrix4(s.inverse)
        for(const f of faces(s.geometry)){
          if(!partRay.intersectTriangle(f.a,f.b,f.c,false,local))continue
          projected.copy(local).applyMatrix4(s.frame)
          const dist=projected.distanceTo(origin)
          if(dist<.0001||dist>=range)continue
          range=dist
          Triangle.getNormal(f.a,f.b,f.c,normal)
          const a=s.inverse.elements,nx=normal.x,ny=normal.y,nz=normal.z
          normal.set(nx*a[0]+ny*a[1]+nz*a[2],nx*a[4]+ny*a[5]+nz*a[6],nx*a[8]+ny*a[9]+nz*a[10]).normalize()
          if(normal.dot(direction)>0)normal.negate()
          best={footprint:{frame:s.frame,geometry:s.geometry},p:projected.clone(),d:dist,n:normal.clone(),material:s.panel,era:s.era}
        }
      }
      if(ex<=ey&&ex<=ez){distance=ex;ex+=dx;u+=ix}
      else if(ey<=ez){distance=ey;ey+=dy;v+=iy}
      else{distance=ez;ez+=dz;w+=iz}
    }
    return best
  }
  // A .01 second flight substep travels at most 1.14 metres. Test the
  // swept center as well as the observer's radius to catch wafer-thin foil.
  slide(player:Flight){
    const p=player.pos,prev=player.prev
    const row=this.cells.get(index(cell(p.x),cell(p.y),cell(p.z)))
    if(!row)return
    const radius=.69
    for(const s of row){
      if(!s.solid||s.era>=0&&s.era!==player.age)continue
      center.set(s.x,s.y,s.z)
      if(p.distanceToSquared(center)>(s.r+radius)**2)continue
      s.inverse??=s.frame.clone().invert()
      local.copy(p).applyMatrix4(s.inverse)
      const m=s.inverse.elements
      if(Math.abs(local.x)>.615+radius*Math.hypot(m[0],m[4],m[8])||
         Math.abs(local.y)>.615+radius*Math.hypot(m[1],m[5],m[9])||
         Math.abs(local.z)>.615+radius*Math.hypot(m[2],m[6],m[10]))continue
      let best=radius*radius,over=false
      // An era change can place the entire camera *inside* a new solid,
      // where a two-sided nearest-triangle test alone would trap it.
      // Indexed architectural pieces are convex. Project through the
      // closest support plane, then test ordinary exterior contacts.
      let inside=true,minimum=Infinity
      leg.subVectors(p,prev)
      const length=leg.length()
      if(length>.002)ray.set(prev,leg.multiplyScalar(1/length))
      for(const f of faces(s.geometry)){
        a.copy(f.a).applyMatrix4(s.frame);b.copy(f.b).applyMatrix4(s.frame);c.copy(f.c).applyMatrix4(s.frame)
        if(inside){
          Triangle.getNormal(a,b,c,faceNormal)
          if(faceNormal.lengthSq()>.9){
            const depth=edge.subVectors(a,p).dot(faceNormal)
            if(depth<-.0001)inside=false
            else if(depth<minimum){escaping.copy(faceNormal);minimum=depth}
          }
        }
        if(length>.002&&ray.intersectTriangle(a,b,c,false,touch)&&touch.distanceToSquared(prev)<=length*length){
          Triangle.getNormal(a,b,c,normal)
          if(normal.dot(leg)>0)normal.negate()
          p.copy(touch).addScaledVector(normal,radius)
          inside=false
          best=0;over=true;break
        }
        triangle.set(a,b,c).closestPointToPoint(p,touch)
        const distance=p.distanceToSquared(touch)
        if(distance<best){closest.copy(touch);over=true;best=distance}
      }
      if(inside&&Number.isFinite(minimum)){
        normal.copy(escaping)
        p.addScaledVector(normal,minimum+radius)
        best=0;over=true
      }
      if(!over)continue
      if(best>1e-12){normal.subVectors(p,closest).normalize();p.copy(closest).addScaledVector(normal,radius)}
      const speed=player.vel.dot(normal)
      if(speed>=0)continue
      player.vel.addScaledVector(normal,-1.105*speed)
      if(speed< -7&&player.now-player.lastCollision>.34){
        player.lastCollision=player.now;player.kick=clamp(-speed*.009,.09,.79)
        player.cue('impact',p,normal,-speed)
      }
    }
  }
}
