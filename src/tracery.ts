import * as T from 'three'
import {V,Z,tau,GATE_DIR,CHOIR} from './math'
import type {Shared} from './sky'
import vertexShader from './shaders/tracery.vert'
import fragmentShader from './shaders/tracery.frag'
import lancet from './shaders/lancet.frag'

type Point=T.Vector3
const polar=(a:number,r:number,z=0)=>V(-Math.sin(a)*r,Math.cos(a)*r,z)
const teeth=156,meshing=12,ring=19.78,pinion=ring*meshing/teeth
const pitch=ring-pinion,sector=tau/12
const enum Mount{Dial,Fixed,Carrier,Bridge,Wheel}
const enum Metal{Brass,Shadow,Scale,Bearing,Spoke,Blade,Pointer,Rim,Pinion,Glass}

// Build one twelfth of the face. Every tooth, pivot, and bridge in the
// other eleven sectors comes from the same indexed geometry.
class Sector{
  positions:number[]=[]
  normals:number[]=[]
  uv:number[]=[]
  types:number[]=[]
  indices:number[]=[]
  vertex(p:Point,n:Point,u:number,v:number,id:Metal,m:Mount){
    this.positions.push(p.x,p.y,p.z);this.normals.push(n.x,n.y,n.z)
    this.uv.push(u,v);this.types.push(id,m)
  }
  ribbon(n:number,id:Metal,m:Mount,fn:(s:number,t:number,j:number)=>[Point,Point]){
    for(let j=0;j<=n;j++){
      const k=this.positions.length/3
      for(let t=0;t<=1;t++){
        const [p,axis]=fn(j/n,t,j)
        this.vertex(p,axis,j/n,t,id,m)
      }
      if(j<n)this.indices.push(k,k+1,k+2,k+2,k+1,k+3)
    }
  }
  strip(id:Metal,m:Mount,fn:(s:number,t:number)=>Point){
    const a=fn(0,0),b=fn(1,0),c=fn(1,1)
    const normal=V().crossVectors(b.sub(a),c.sub(a)).normalize()
    this.ribbon(1,id,m,(s,t)=>[fn(s,t),normal])
  }
  band(n:number,m:Mount,r:number,w:number,z:number,id:Metal){
    this.ribbon(n,id,m,(s,t)=>[polar((s-.5)*sector,r+w*t,z),Z])
  }
  bearing(m:Mount,r:number,y:number,z:number){
    this.ribbon(12,Metal.Bearing,m,(s,t)=>[polar(s*tau,r*t,z).add(V(0,y)),Z])
  }
  // Follow the sloping faces of the original octahedral arrowheads.
  bevel(m:Mount,y:number,z:number,w:number,h:number,d:number){
    for(const side of [-1,1])for(const end of [-1,1]){
      this.strip(end===1?Metal.Blade:Metal.Pointer,m,(a,t)=>{
        const k=.049+.951*t
        const f=.208+.737*a
        return V(side*w*f*k,y+end*h*(1-k),z+d*(1-f)*k+.044)
      })
    }
  }
  build(){
    const g=new T.InstancedBufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.positions,3))
    g.setAttribute('normal',new T.Float32BufferAttribute(this.normals,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
    g.setAttribute('part',new T.Float32BufferAttribute(this.types,2))
    g.setIndex(this.indices)
    g.instanceCount=12
    g.boundingSphere=new T.Sphere(V(),43)
    return g
  }
}

function mechanism(){
  const f=new Sector()
  f.band(6,Mount.Dial,22.48,.995,-4.38,Metal.Scale)
  f.band(5,Mount.Dial,24.76,.414,-4.42,Metal.Rim)
  f.bevel(Mount.Dial,31,-5.33,2.005,11,3.05)
  f.bevel(Mount.Carrier,16.94,0,1.85,4.56,1.6)

  // The outer ring is stationary. A matching 12-tooth wheel sits at
  // every gold connection, on a carrier driven by the instrument clock.
  const waves=(j:number)=>j%4<2?.128:-.128
  const angle=(t:number)=>.27+t*sector
  f.ribbon(4*teeth/12,Metal.Rim,Mount.Fixed,(s,t,j)=>
    [polar(angle(s),t?20.29:ring+.012+waves(j),-.89),Z])
  f.ribbon(4*meshing,Metal.Pinion,Mount.Wheel,(s,t,j)=>
    [polar(s*tau,t?pinion+waves(j):.958,-.799),Z])
  for(let i=0;i<6;i++){
    const a=i*tau/6
    f.strip(Metal.Spoke,Mount.Wheel,(s,t)=>polar(a+(s-.5)*(.4-.23*t),.23+t*.79,-.872))
  }
  f.strip(Metal.Spoke,Mount.Bridge,(s,t)=>V((s-.5)*(.59-.24*t),15.46+t*(pitch-15.46),1.56-t*.99))
  f.bearing(Mount.Bridge,.421,pitch,.603)
  f.bearing(Mount.Bridge,.47,15.43,1.584)
  const low=f.indices.length
  // Thickness becomes apparent on an oblique pass through the clock.
  f.ribbon(4*teeth/12,Metal.Shadow,Mount.Fixed,(s,t,j)=>
    [polar(angle(s),ring+.012+waves(j),-.89-.62*t),polar(angle(s),-1)])
  f.ribbon(4*meshing,Metal.Shadow,Mount.Wheel,(s,t,j)=>
    [polar(s*tau,pinion+waves(j),-.799-.72*t),polar(s*tau,1)])
  f.ribbon(12,Metal.Shadow,Mount.Wheel,(s,t)=>
    [polar(s*tau,.958,-.799-.72*t),polar(s*tau,-1)])
  f.ribbon(12,Metal.Brass,Mount.Bridge,(s,t)=>
    [polar(s*tau,.414,.603-2.12*t).add(V(0,pitch)),polar(s*tau,1)])
  f.ribbon(6,Metal.Brass,Mount.Fixed,(s,t)=>
    [polar(angle(s),20.29,-.89-.62*t),polar(angle(s),1)])
  f.ribbon(6,Metal.Shadow,Mount.Dial,(s,t)=>
    [polar((s-.5)*sector,22.48,-4.38-.27*t),polar((s-.5)*sector,-1)])
  for(const side of [-1,1]){
    f.strip(Metal.Shadow,Mount.Bridge,(s,t)=>V(side*(.295-.12*t),15.46+t*(pitch-15.46),1.56-t*.99-.29*s))
  }
  f.strip(Metal.Brass,Mount.Bridge,(s,t)=>V((s-.5)*(.59-.24*t),15.46+t*(pitch-15.46),1.27-t*.99))
  const front=f.indices.length
  f.ribbon(4*teeth/12,Metal.Rim,Mount.Fixed,(s,t,j)=>
    [polar(angle(s),t?20.29:ring+.012+waves(j),-1.51),Z])
  f.ribbon(4*meshing,Metal.Pinion,Mount.Wheel,(s,t,j)=>
    [polar(s*tau,t?pinion+waves(j):.958,-1.519),Z])
  f.bearing(Mount.Bridge,.414,pitch,-1.52)
  return {geo:f.build(),low,front}
}

function glasswork(){
  const f=new Sector()
  // Sample the same six intervals as the brass ribs in Architecture.
  for(const side of [-1,1])for(let i=0;i<2;i++){
    f.ribbon(6,Metal.Glass,Mount.Dial,(s,t)=>{
      const k=(i+t)*.5
      const p=polar(side*k*.26*Math.pow(s,.77),39-s*14,-6.97+.61*(1-k*k)*Math.sin(s*Math.PI))
      return [p,V(-side*.17*k,.1*Math.cos(s*Math.PI),1).normalize()]
    })
  }
  return f.build()
}

export class Tracery{
  private gear=mechanism()
  private clock={value:0}
  private span={value:1}
  face;glass
  constructor(m:T.ShaderMaterial,private u:Shared){
    const material=new T.ShaderMaterial({
      uniforms:{...u,uAlloy:m.uniforms.uAlloy??u.uNoise,uClock:this.clock,uSpan:this.span,uPitch:{value:pitch},uRatio:{value:teeth/meshing}},
      vertexShader,fragmentShader,side:T.DoubleSide
    })
    this.face=new T.Mesh(this.gear.geo,material)
    this.face.name='Orrery • calendar and pinions'
    const panes=new T.ShaderMaterial({
      uniforms:material.uniforms,vertexShader,fragmentShader:lancet,side:T.DoubleSide,
      transparent:true,depthWrite:false,forceSinglePass:true
    })
    this.glass=new T.Mesh(glasswork(),panes)
    this.glass.name='Orrery • zodiac glass'
    this.glass.renderOrder=1
  }
  update(angle:number,extent:number,d:number,coarse:boolean){
    this.clock.value=angle;this.span.value=extent
    this.face.visible=d<324
    this.glass.visible=d<298
    const rear=this.u.uEye.value.dot(GATE_DIR)-CHOIR.dot(GATE_DIR)>1
    this.gear.geo.setDrawRange(0,coarse||d>74?this.gear.low:rear?Infinity:this.gear.front)
  }
}
