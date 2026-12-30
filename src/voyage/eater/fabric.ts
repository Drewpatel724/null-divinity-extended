import * as T from 'three'
import {V,tau} from '../../math'

type Point=T.Vector3
type Vessel=(t:number,p:Point)=>Point
type Surface=(u:number,v:number,p:Point)=>Point
const d=V(),origin=V(),previous=V(),along=V(),span=V(),across=V(),wp=V()
const up=V(0,1,0),side=V(1,0,0)

// One indexed skin per organ. Texture directions follow its growth axes.
// Store a material index and bending leverage at each vertex. No matrices
// or per-joint updates cross to the GPU during a heartbeat.
export class Fabric {
  constructor(private readonly adaptive=false){}
  private readonly distant:number[]=[]
  readonly positions:number[]=[]
  readonly directions:number[]=[]
  readonly traits:number[]=[]
  readonly index:number[]=[]
  private sample(p:Point,u:number,v:number,kind:number,bend:number){
    this.positions.push(p.x,p.y,p.z)
    this.directions.push(u,v)
    this.traits.push(kind,bend)
  }
  private quad(i:number,cols:number){
    this.index.push(i,i+1,i+cols,i+cols,i+1,i+cols+1)
  }
  private reduce(columns:number,rows:number){
    if(!this.adaptive)return
    const stride=columns+1,offset=this.positions.length/3
    const du=columns>6?2:1,dv=rows>5?2:1
    for(let v=0;v<rows;v+=dv)for(let u=0;u<columns;u+=du){
      const a=offset+v*stride+u,b=a+Math.min(columns-u,du)
      const gap=Math.min(rows-v,dv)*stride
      this.distant.push(a,b,a+gap,b+gap,a+gap,b)
    }
  }
  sheet(columns:number,rows:number,surface:Surface,kind:number,bend=0){
    this.reduce(columns,rows)
    for(let j=0;j<=rows;j++){
      const v=j/rows
      for(let k=0;k<=columns;k++){
        const u=k/columns
        if(k<columns&&j<rows)this.quad(this.positions.length/3,columns+1)
        this.sample(surface(u,v,wp),u,v,kind,bend*v)
      }
    }
  }
  tube(rows:number,columns:number,path:Vessel,width:(t:number)=>number,kind:number,bend=0,flat=1,twist=0){
    this.reduce(columns,rows)
    let distance=0
    for(let j=0;j<=rows;j++){
      const v=j/rows
      path(v,origin)
      path(Math.min(1,v+.0004),d)
      path(Math.max(0,v-.0004),along)
      along.subVectors(d,along).normalize()
      if(!j)span.copy(Math.abs(along.y)>.92?side:up)
      else distance+=previous.distanceTo(origin)
      previous.copy(origin)
      across.crossVectors(span,along).normalize()
      span.crossVectors(along,across).normalize()
      const w=width(v)
      for(let k=0;k<=columns;k++){
        const a=tau*k/columns+twist*v
        wp.copy(origin).addScaledVector(across,Math.cos(a)*w).addScaledVector(span,Math.sin(a)*w*flat)
        if(k<columns&&j<rows)this.quad(this.positions.length/3,columns+1)
        this.sample(wp,k/columns,distance*.01,kind,bend*v)
      }
    }
  }
  geometry(){
    const mesh=new T.BufferGeometry()
    mesh.setAttribute('position',new T.Float32BufferAttribute(this.positions,3))
    mesh.setAttribute('uv',new T.Float32BufferAttribute(this.directions,2))
    mesh.setAttribute('tissue',new T.Float32BufferAttribute(this.traits,2))
    if(this.distant.length){
      // Both quality levels occupy one element buffer, avoiding a buffer
      // allocation or upload during an adaptive switch.
      mesh.setIndex(this.index.concat(this.distant))
      mesh.userData.full=this.index.length
      mesh.setDrawRange(0,this.index.length)
    }else mesh.setIndex(this.index)
    mesh.computeVertexNormals()
    mesh.computeBoundingSphere()
    return mesh
  }
}

export function detail(g:T.BufferGeometry,coarse:boolean){
  const full=g.userData.full
  if(full&&g.index){
    if(coarse)g.setDrawRange(full,g.index.count-full)
    else g.setDrawRange(0,full)
  }
}

// Material codes. Bright fibres and pale bone share a response to the same
// pressure front. A thin transparent film uses its own surface scattering.
export const shell=0,bone=1,cord=2,lymph=3,amber=4,knot=5,tissue=6,stone=7,film=8
