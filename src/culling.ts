import * as T from 'three'
import {Mat as M} from './forge'
import {V} from './math'

type Chunk={mesh:T.InstancedMesh,color:Float32Array,mat:Float32Array,bounds:Float32Array,count:number,orbit:boolean,lod:Uint8Array}
const center=V(),camera=V(),inverse=new T.Matrix4(),combined=new T.Matrix4(),frustum=new T.Frustum()

// Give the skyline a close inspection zone measured from the surface.
// Extend it for a large silhouette while its radius subtends ~0.2 rad.
// One byte per instance stores the range in metres. Zero keeps the part.
export function structureRange(radius:number){
  const r=Math.fround(radius)
  return Math.min(255,Math.ceil(Math.max(68+r,5*r)))
}

export class Occlusion {
  chunks:Chunk[]=[]
  register(root:T.Object3D){
    root.traverse(node=>{
      if(!(node instanceof T.InstancedMesh)||node.count<24||!node.instanceColor)return
      const mat=(node.instanceMatrix.array as Float32Array).slice(),color=(node.instanceColor.array as Float32Array).slice()
      const bounds=new Float32Array(node.count*4),lod=new Uint8Array(node.count)
      const mirror=node.name.includes('Molt'),tower=node.name.includes('Vesper • spires'),ship=node.name.includes('Armada'),nave=node.name.includes('Orrery')
      for(let i=0;i<node.count;i++){
        const m=i*16
        let l=0
        for(let j=0;j<11;j++)l+=mat[m+j]**2
        const id=Math.round(color[i*3]),v=color[i*3+1],radius=.51*Math.sqrt(l)
        // Preserve unbroken silhouettes, lit strips and the long hull members.
        // Small trim and bevels matter only when seen up close.
        if(mirror&&id!==M.Dark&&id!==M.Amber)
          lod[i]=Math.max(structureRange(radius),id===M.Mirror||id===M.Rib?175:0)
        if(tower&&id!==M.City&&id!==M.Amber&&id!==M.Neon)
          lod[i]=Math.max(structureRange(radius),id===M.Steel||id===M.Violet?175:0)
        if(ship)lod[i]=id===M.Alloy||id===M.Fire||id===M.Amber||id===M.Neon||id===M.Steel&&v>.58?0:68
        if(nave)lod[i]=id===M.Gold||id===M.Steel?175:0
        bounds.set([mat[m+12],mat[m+13],mat[m+14],radius],i*4)
      }
      this.chunks.push({mesh:node,mat,color,bounds,lod,count:node.count,orbit:node.name.includes('Derelicts')})
      node.instanceMatrix.setUsage(T.DynamicDrawUsage)
      node.instanceColor.setUsage(T.DynamicDrawUsage)
    })
  }
  cull(eye:T.PerspectiveCamera,limit:number,coarse=false){
    const matrix=new T.Matrix4().multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse)
    for(const {mesh,mat,color,bounds,lod,count,orbit} of this.chunks){
      if(!mesh.parent?.visible||mesh.parent.parent?.visible===false)continue
      mesh.updateWorldMatrix(true,false)
      inverse.copy(mesh.matrixWorld).invert()
      camera.copy(eye.position).applyMatrix4(inverse)
      combined.multiplyMatrices(matrix,mesh.matrixWorld)
      frustum.setFromProjectionMatrix(combined)
      const matrices=mesh.instanceMatrix.array,colors=mesh.instanceColor!.array
      let n=0
      const l=orbit?limit*1.31:limit
      outer:for(let i=0;i<count;i++){
        const u=i*4,c=i*3,m=i*16,r=bounds[u+3]
        center.set(bounds[u],bounds[u+1],bounds[u+2])
        const d=camera.distanceToSquared(center)
        if(coarse&&lod[i]&&d>lod[i]*lod[i])continue
        if(coarse&&orbit&&i%11)continue
        if((r*r<d*l*l && d>625) || (orbit&&l>.0036&&!coarse&&i%3))continue
        for(let j=0;j<6;j++)if(frustum.planes[j].distanceToPoint(center)<-r)continue outer
        for(let j=0;j<16;j++)matrices[n*16+j]=mat[m+j]
        for(let j=0;j<3;j++)colors[n*3+j]=color[c+j]
        n++
      }
      mesh.count=n
      if(n){
        mesh.instanceMatrix.clearUpdateRanges()
        mesh.instanceMatrix.addUpdateRange(0,n*16)
        mesh.instanceColor!.clearUpdateRanges()
        mesh.instanceColor!.addUpdateRange(0,n*3)
        mesh.instanceMatrix.needsUpdate=mesh.instanceColor!.needsUpdate=true
      }
    }
  }
}
