import * as T from 'three'

const local=new T.Frustum()
const worldToClip=new T.Matrix4()
const modelToClip=new T.Matrix4()
const ball=new T.Sphere()
const matrix=new T.Matrix4()

function push(attribute:T.InstancedBufferAttribute,count:number){
  attribute.clearUpdateRanges()
  attribute.addUpdateRange(0,count*attribute.itemSize)
  attribute.needsUpdate=true
}

// Over a sphere the maximum increase in signed distance to a moving
// plane is its increase at the centre plus r times the normal's change.
function advance(from:T.Plane,to:T.Plane,{center,radius}:T.Sphere){
  return to.distanceToPoint(center)-from.distanceToPoint(center)+radius*to.normal.distanceTo(from.normal)
}

// A rigid batch keeps the same bounds and original draw order. Only the
// selected prefix of its two instance buffers is uploaded after a change.
class Batch {
  private readonly bounds
  private readonly transforms
  private readonly colours
  private readonly slots
  private readonly clip=new T.Frustum()
  private readonly previous=new T.Frustum()
  private capacity=0
  private count
  private readonly full
  constructor(private mesh:T.InstancedMesh,private low:number){
    this.count=this.full=mesh.count
    this.transforms=mesh.instanceMatrix.array.slice()
    this.colours=mesh.instanceColor!.array.slice()
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.instanceColor!.setUsage(T.DynamicDrawUsage)
    this.slots=new Uint32Array(mesh.count)
    this.bounds=new Float32Array(mesh.count*4)
    if(!mesh.boundingSphere)mesh.computeBoundingSphere()
    if(!mesh.geometry.boundingSphere)mesh.geometry.computeBoundingSphere()
    const sphere=mesh.geometry.boundingSphere!
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,matrix)
      ball.copy(sphere).applyMatrix4(matrix)
      ball.center.toArray(this.bounds,4*i)
      this.bounds[4*i+3]=ball.radius
      this.slots[i]=i
    }
  }
  private covers(){
    for(let j=0;j<6;j++){
      if(advance(this.clip.planes[j],local.planes[j],this.mesh.boundingSphere!)>-.001)return false
    }
    return true
  }
  update(coarse:boolean){
    const {mesh}=this
    let parent:T.Object3D|null=mesh
    while(parent){
      if(!parent.visible)return
      parent=parent.parent
    }
    mesh.updateWorldMatrix(true,false)
    local.setFromProjectionMatrix(modelToClip.multiplyMatrices(worldToClip,mesh.matrixWorld))
    const size=coarse?this.low:this.full
    if(size!==this.capacity||!this.covers()){
      // A canted headset may turn the second lens several degrees. Keep
      // both recent views in the enlarged clip volume to avoid repacking
      // twice per stereo pair. A sharp turn can always force a fresh test.
      const sphere=mesh.boundingSphere!
      this.clip.copy(local)
      for(let j=0;j<6;j++){
        const plane=this.clip.planes[j]
        const overlap=advance(plane,this.previous.planes[j],sphere)
        plane.constant+=sphere.radius*.06+.07
        if(this.capacity&&overlap>0&&overlap<sphere.radius*.48)plane.constant+=overlap
      }
      this.capacity=size
      this.pack()
    }
    this.previous.copy(local)
    mesh.count=this.count
  }
  private pack(){
    const {mesh,slots,bounds,transforms,colours}=this
    const matrices=mesh.instanceMatrix.array,paints=mesh.instanceColor!.array
    let count=0,dirty=false
    for(let i=0;i<this.capacity;i++){
      ball.center.fromArray(bounds,4*i)
      ball.radius=bounds[4*i+3]
      if(!this.clip.intersectsSphere(ball))continue
      if(slots[count]!==i){
        slots[count]=i
        for(let j=0;j<16;j++)matrices[count*16+j]=transforms[16*i+j]
        for(let j=0;j<3;j++)paints[count*3+j]=colours[3*i+j]
        dirty=true
      }
      count++
    }
    if(count&&(dirty||count>this.count)){
      push(mesh.instanceMatrix,count)
      push(mesh.instanceColor!,count)
    }
    this.count=count
  }
}

// These roots can move, but their baked instances must stay fixed in
// local space. The optional low-detail prefix belongs to the Ione skyline.
export function staticBatches(roots:T.Object3D[],limit?:{mesh:T.InstancedMesh,low:number}){
  const batches:Batch[]=[]
  for(const root of roots)root.traverse(o=>{
    if(!(o instanceof T.InstancedMesh)||!o.frustumCulled||!o.instanceColor)return
    if(o.instanceMatrix.usage!==T.StaticDrawUsage||o.instanceColor.usage!==T.StaticDrawUsage)return
    // Whole-object frustum tests suffice for small clusters.
    const corners=o.geometry.index?.count??o.geometry.attributes.position.count
    if(o.count*corners<18000||o.count<128)return
    batches.push(new Batch(o,o===limit?.mesh?limit.low:o.count))
  })
  return (camera:T.PerspectiveCamera,coarse:boolean)=>{
    // Cover the mirrored lens as well so opposite eyes normally reuse
    // one selection. Canted headsets still check both actual matrices.
    const p=worldToClip.copy(camera.projectionMatrix).elements
    p[0]/=1+Math.abs(p[8])
    p[5]/=1+Math.abs(p[9])
    p[8]=p[9]=0
    worldToClip.multiply(camera.matrixWorldInverse)
    for(const batch of batches)batch.update(coarse)
  }
}

