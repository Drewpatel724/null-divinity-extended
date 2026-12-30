import * as T from 'three'
import {V} from '../../math'

// Append curved patches to a single draw. A large surface is written
// straight into its final buffers. Small joined pieces grow geometrically.
type Surface=(u:number,v:number,p:T.Vector3,n:T.Vector3,uv:T.Vector2)=>void
export class Grid{
  private pos=new Float32Array()
  private norm=new Float32Array()
  private uv=new Float32Array()
  private elements=new Uint16Array()
  private count=0
  private end=0
  private reserve(needed:number){
    const capacity=this.uv.length/2
    if(needed<=capacity)return
    if(needed>65535)throw new RangeError('Hollow Saint patch exceeds 16-bit vertex limit')
    const n=Math.max(needed,2*capacity)
    const pos=new Float32Array(3*n),norm=new Float32Array(3*n)
    const uv=new Float32Array(2*n),elements=new Uint16Array(6*n)
    pos.set(this.pos);norm.set(this.norm);uv.set(this.uv);elements.set(this.elements)
    this.pos=pos;this.norm=norm;this.uv=uv;this.elements=elements
  }
  patch(cols:number,rows:number,point:Surface,flip=false){
    this.reserve(this.count+(cols+1)*(rows+1))
    const p=V(),n=V(),uv=new T.Vector2()
    const data=this.elements
    for(let iy=0;iy<=rows;iy++){
      const v=iy/rows
      for(let ix=0;ix<=cols;ix++){
        const u=ix/cols
        uv.set(u,v)
        n.set(0,0,1)
        point(u,v,p,n,uv)
        const j=this.count++
        p.toArray(this.pos,j*3)
        n.toArray(this.norm,j*3)
        uv.toArray(this.uv,j*2)
        if(!ix||!iy)continue
        const i=j-cols-2
        data[this.end++]=i
        data[this.end++]=flip?j:i+1
        data[this.end++]=flip?i+1:j
        data[this.end++]=i
        data[this.end++]=flip?j-1:j
        data[this.end++]=flip?j:j-1
      }
    }
    return this
  }
  geometry(recompute=false){
    const data=new T.BufferGeometry()
    data.setAttribute('position',new T.BufferAttribute(this.pos.subarray(0,this.count*3),3))
    data.setAttribute('normal',new T.BufferAttribute(this.norm.subarray(0,this.count*3),3))
    data.setAttribute('uv',new T.BufferAttribute(this.uv.subarray(0,this.count*2),2))
    data.setIndex(new T.BufferAttribute(this.elements.subarray(0,this.end),1))
    if(recompute)data.computeVertexNormals()
    return data
  }
}
