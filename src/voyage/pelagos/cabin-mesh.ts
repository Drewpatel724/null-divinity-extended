import * as T from 'three'
import {V,Y,Z,tau} from '../../math'

// All rigid parts in the pressure bay share a vertex buffer and a small
// matrix palette. The cloth, joints, work lamp and folded paper are drawn
// together. Finer triangles are appended after the survey-distance model.
export enum Joint {
  Room,Body,Head,Eyes,Lids,Brows,Mouth,UpperR,LowerR,Lamp,Trigger,
  UpperL,LowerL,Palm,Index,Middle,Ring,Little,Thumb,Model,Bridge,Leaf,Count
}
export enum Surface {
  Paint,Alloy,Fabric,Skin,Eye,Hair,Paper,Light,Bulb,Sun,Screen,Leather,Quilt,Photo,CuttingMat,Panel
}
export const Past=1,Present=2,Future=4
export type Ink=number|readonly [number,Surface]
export const ink=(hex:number,finish:Surface)=>[hex,finish] as const
type Row=[number,number,number?,number?,number?]
type Vec=T.Vector3
type Q=T.Quaternion
const identity=new T.Quaternion()
// The completed bay uses fewer than 28k vertices, including its distant
// silhouette. Generate typed attributes directly and share a subview with
// the GPU. The bound is asserted in the mesh regression test.
const capacity=32768*3
const corners=[[-1,-1],[1,-1],[1,1],[-1,1]]
const point=V(),tangent=V(),normal=V(),along=V(),vector=V(),turn=new T.Quaternion()

export class CabinMesh{
  joint=Joint.Room
  ages=Past|Present|Future
  level:0|1|2=0
  private size=0
  private xyz=new Float32Array(capacity)
  private albedo=new Float32Array(capacity)
  private attributes=new Uint8Array(capacity)
  private palette=new Map<number,T.Color>()
  group:'room'|'distant'|'close'='room'
  private levels:number[][]=[[],[],[],[],[]]
  // [silhouette][walls][tools][articulated figure][finest details].
  // Any quality and distance uses a single contiguous run of indices.
  private get indices(){
    if(this.group==='distant')return this.levels[0]
    if(this.level===2)return this.levels[4]
    if(this.group==='close')return this.levels[3]
    return this.levels[1+this.level]
  }
  private vertex(p:Vec,finish:Ink){
    const i=this.size
    this.size+=3
    this.xyz[i]=p.x;this.xyz[i+1]=p.y;this.xyz[i+2]=p.z
    const code=typeof finish==='number'?finish:finish[0]
    let color=this.palette.get(code)
    if(!color){color=new T.Color(code);this.palette.set(code,color)}
    this.albedo[i]=color.r;this.albedo[i+1]=color.g;this.albedo[i+2]=color.b
    this.attributes[i]=this.joint
    this.attributes[i+1]=typeof finish==='number'?Surface.Paint:finish[1]
    this.attributes[i+2]=this.ages
    return i/3
  }
  // Flat folds have hard edges. A second winding is used only for paper
  // surfaces thin enough for both sides to be visible.
  fold(mat:Ink,a:Vec,b:Vec,c:Vec,d?:Vec,both=false){
    const row=this.indices
    const i=this.vertex(a,mat)
    this.vertex(b,mat);this.vertex(c,mat)
    row.push(i,i+1,i+2)
    if(d){this.vertex(d,mat);row.push(i,i+2,i+3)}
    if(both)this.fold(mat,c,b,a,d)
  }
  box(mat:Ink,p:Vec,x:number,y:number,z:number,q=identity){
    const s=[x*.5,y*.5,z*.5],row=this.indices
    for(let a=0;a<3;a++)for(const sign of [-1,1]){
      const b=(a+1)%3,c=(a+2)%3,start=this.size/3
      for(const [u,v] of corners){
        point.setComponent(a,s[a]*sign).setComponent(b,u*sign*s[b]).setComponent(c,v*s[c])
        this.vertex(point.applyQuaternion(q).add(p),mat)
      }
      row.push(start,start+1,start+2,start,start+2,start+3)
    }
  }
  bar(mat:Ink,a:Vec,b:Vec,width:number,depth=width){
    along.subVectors(b,a)
    const h=along.length()
    this.box(mat,vector.lerpVectors(a,b,.5),width,h,depth,turn.setFromUnitVectors(Y,along.normalize()))
  }
  // Open, smooth patches for the eyelids, lips, cables and folded edges.
  patch(mat:Ink,width:number,height:number,shape:(x:number,y:number)=>Vec){
    const row=this.indices
    for(let j=0;j<=height;j++)for(let i=0;i<=width;i++){
      const t=this.vertex(shape(i/width,j/height),mat)
      if(i&&j)row.push(t-width-2,t-width-1,t,t,t-1,t-width-2)
    }
  }
  // Rows of a lathed section are y, horizontal radius, depth radius,
  // centre z, centre x. The optional point function sculpts the face.
  profile(mat:Ink,rows:Row[],steps=12,shape?:(v:Vec,a:number,j:number)=>void){
    const start=this.size/3
    for(const [j,[y,x,z=x,d=0,u=0]] of rows.entries()){
      for(let k=0;k<steps;k++){
        const a=tau*k/steps
        point.set(u+x*Math.sin(a),y,d+z*Math.cos(a))
        shape?.(point,a,j)
        this.vertex(point,mat)
      }
    }
    this.stitch(start,steps,rows.length)
  }
  private stitch(start:number,n:number,count:number){
    const row=this.indices
    for(let j=0;j<count-1;j++)for(let i=0;i<n;i++){
      const a=start+j*n+i,b=start+j*n+(i+1)%n
      row.push(a,b,a+n,b,b+n,a+n)
    }
  }
  ball(mat:Ink,centre:Vec,x:number,y:number,z:number,n=10,rings=6,q:Q=identity){
    const start=this.size/3
    for(let j=0;j<=rings;j++){
      const a=Math.PI*(j/rings-.5),r=Math.max(.002,Math.cos(a))
      for(let i=0;i<n;i++){
        const t=i*tau/n
        point.set(x*Math.sin(t)*r,y*Math.sin(a),z*Math.cos(t)*r).applyQuaternion(q).add(centre)
        this.vertex(point,mat)
      }
    }
    this.stitch(start,n,rings+1)
  }
  // Parallel transport the cross-section so an almost vertical cable
  // cannot change its apparent twist at a bend.
  tube(mat:Ink,path:Vec[],r:number|number[],sides=5,closed=false){
    const start=this.size/3
    for(let j=0;j<path.length;j++){
      along.subVectors(path[Math.min(path.length-1,j+1)],path[Math.max(0,j-1)]).normalize()
      if(!j)tangent.crossVectors(along,Math.abs(along.z)<.93?Z:Y).normalize()
      normal.crossVectors(tangent,along).normalize()
      tangent.crossVectors(along,normal).normalize()
      const radius=typeof r==='number'?r:r[j]
      for(let i=0;i<sides;i++){
        const a=tau*i/sides
        point.copy(path[j]).addScaledVector(tangent,radius*Math.sin(a)).addScaledVector(normal,radius*Math.cos(a))
        this.vertex(point,mat)
      }
    }
    this.stitch(start,sides,path.length)
    if(closed){
      // Duplicate the cap rim to keep its edge crisp under specular light.
      for(const end of [0,1]){
        const base=start+end*(path.length-1)*sides,tip=this.size/3
        for(let i=0;i<sides;i++)this.vertex(point.fromArray(this.xyz,(base+i)*3),mat)
        const row=this.indices
        for(let i=1;i<sides-1;i++)row.push(tip,tip+i+1-end,tip+i+end)
      }
    }
  }
  cylinder(mat:Ink,a:Vec,b:Vec,r:number,n=10){this.tube(mat,[a,b],r,n,true)}
  hoop(mat:Ink,at:Vec,r:number,wire:number,n=18,m=5,q:Q=identity){
    const start=this.size/3
    for(let j=0;j<=m;j++){
      const a=j*tau/m,h=r+wire*Math.cos(a)
      for(let i=0;i<n;i++){
        const t=i*tau/n
        point.set(h*Math.cos(t),h*Math.sin(t),wire*Math.sin(a)).applyQuaternion(q).add(at)
        this.vertex(point,mat)
      }
    }
    this.stitch(start,n,m+1)
  }
  bake(){
    if(this.size>capacity)throw Error('Pelagos cabin vertex budget exceeded')
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.BufferAttribute(this.xyz.subarray(0,this.size),3))
    g.setAttribute('pigment',new T.BufferAttribute(this.albedo.subarray(0,this.size),3))
    g.setAttribute('part',new T.BufferAttribute(this.attributes.subarray(0,this.size),3))
    const index=new Uint16Array(this.levels.reduce((sum,list)=>sum+list.length,0))
    let offset=0
    const ends=this.levels.map(list=>{
      index.set(list,offset)
      return offset+=list.length
    })
    g.setIndex(new T.BufferAttribute(index,1))
    g.setAttribute('normal',new T.BufferAttribute(normals(this.xyz.subarray(0,this.size),index),3))
    g.boundingSphere=new T.Sphere(V(0,0,-1.17),3.35)
    return {geometry:g,skip:ends[0],counts:[ends[1],ends[2],ends[3]-ends[0],ends[4]-ends[0]]}
  }
}

// Compute area-weighted normals without the temporary vectors and per-face
// BufferAttribute reads in computeVertexNormals during a moving approach.
function normals(p:Float32Array,index:Uint16Array){
  const n=new Float32Array(p.length)
  for(let i=0;i<index.length;i+=3){
    const a=index[i]*3,b=index[i+1]*3,c=index[i+2]*3
    const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2]
    const u=p[c]-p[a],v=p[c+1]-p[a+1],w=p[c+2]-p[a+2]
    const dx=y*w-z*v,dy=z*u-x*w,dz=x*v-y*u
    n[a]+=dx;n[a+1]+=dy;n[a+2]+=dz
    n[b]+=dx;n[b+1]+=dy;n[b+2]+=dz
    n[c]+=dx;n[c+1]+=dy;n[c+2]+=dz
  }
  for(let j=0;j<n.length;j+=3){
    const x=n[j],y=n[j+1],z=n[j+2]
    const k=1/Math.sqrt(Math.max(1e-26,x*x+y*y+z*z))
    n[j]*=k;n[j+1]*=k;n[j+2]*=k
  }
  return n
}
