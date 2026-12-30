import * as T from 'three'
import type {Game} from '../../game'
import type {Effects} from '../../fx'
import type {Finish} from './finish'
import {V,rng,tau} from '../../math'
import water from './water.frag'
import clouds from './cloud.frag'
import {cumulus} from './cumulus'
import {seaLevel} from './frame'

const waves=`
varying vec3 vWorld,vNormal;
uniform float uTime;
void main(){
  vec3 p=position;
  float a=.015*p.x+.012*p.z+.49*uTime;
  float b=.023*p.z-.005*p.x+.74*uTime;
  float c=.071*p.x+.042*p.z-.96*uTime;
  p.y+=sin(a)*7.+sin(b)*4.+sin(c)*1.5;
  float x=.105*cos(a)-.02*cos(b)+.1065*cos(c);
  float z=.084*cos(a)+.092*cos(b)+.063*cos(c);
  vNormal=normalize(vec3(-x,1.,-z));
  vWorld=p;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`
// Draw only the entry surface of each volume. Use the exit surface if
// this eye or its near plane is inside so a clipped face never drops an
// entire cloud. Swapping the shared diagonal reverses both triangles.
const cloudVertex=`
uniform vec3 uEye;
uniform vec2 uFocal,uCenter;
varying vec3 vWorld,vCenter,vRadii,vSeed;
void main(){
  vCenter=instanceMatrix[3].xyz;
  vRadii=vec3(instanceMatrix[0].x,instanceMatrix[1].y,instanceMatrix[2].z);
  vec3 p=position;
  float nearClip=projectionMatrix[3].z/(projectionMatrix[2].z-1.);
  float guard=nearClip*length(vec3(uFocal+abs(uCenter),1.));
  if(uv.x==uv.y&&all(lessThanEqual(abs(uEye-vCenter),vRadii+guard)))p=2.*normal-p;
  p=(instanceMatrix*vec4(p,1.)).xyz;
  vWorld=p;
  vSeed=instanceColor;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`
function layers(){
  const random=rng(3317)
  const clouds:{p:T.Vector3,s:T.Vector3,c:T.Color,d:number}[]=[]
  function add(x:number,y:number,z:number,w:number,h:number,l:number,opacity=1,dust=0){
    clouds.push({p:V(x,y,z),s:V(w,h,l),c:new T.Color(random(),opacity,dust),d:0})
  }
  for(let j=0;j<15;j++){
    const a=j*tau/15,r=random(817,993)
    add(r*Math.cos(a),random(-511,-407),r*Math.sin(a),random(325,514),random(175,252),random(284,422))
  }
  for(const [x,z] of [[-923,-426],[-954,501],[1021,-547],[912,631]]){
    add(x,-314,z,372,229,325)
    add(x+24,-161,z+57,248,208,231)
    add(x-48,-118,z+33,317,133,208,.81)
    add(x-95,12,z+72,175,122,129)
  }
  add(-221,-548,181,470,179,439)
  add(244,-481,-63,435,154,339)
  add(-320,436,-1003,461,174,275,.77)
  add(315,551,-947,391,126,319,.64)
  add(-1149,312,99,218,203,453,.88)
  add(1073,218,101,298,143,498,.92)
  add(-91,-187,1680,86,201,192,.36,1)
  add(171,169,1660,126,197,233,.33,1)
  return clouds
}
function bolts(){
  const random=rng(6703)
  const segments:{a:T.Vector3,b:T.Vector3,s:number}[]=[]
  function branch(p:T.Vector3,v:T.Vector3,a:number,n:number){
    for(let i=0;i<n;i++){
      const end=p.clone().add(v).add(V(random(-18,18),random(-11,9),random(-14,14)))
      segments.push({a:p,b:end,s:a})
      if(a>.67&&random()<.21)branch(end,V(random(-14,14),-8,random(-3,3)),a*.41,9)
      p=end
    }
  }
  branch(V(-896,424,-365),V(5,-23,7),1,37)
  branch(V(-456,581,-864),V(-4,-23,11),.83,24)
  branch(V(849,176,-177),V(4,-16,7),.72,24)
  return segments
}
const matrix=new T.Matrix4(),light=V(.89,1.13,2.47)
export class Weather{
  root=new T.Group()
  private vapour:T.InstancedMesh
  private cells=layers()
  readonly volume=cumulus()
  private forks=bolts()
  private low
  private sea
  constructor(private finish:Finish){
    const ocean=(segments:number)=>{
      const plane=new T.PlaneGeometry(2850,2850,segments,segments)
      plane.rotateX(-Math.PI*.5)
      plane.translate(0,seaLevel,0)
      const mesh=new T.Mesh(plane,finish.material(water,waves))
      mesh.name='Saint • inland sea'
      return mesh
    }
    this.sea=ocean(87)
    this.low=ocean(43)
    const fog=finish.material(clouds,cloudVertex,{transparent:true,depthWrite:false,
      uniforms:{...finish.uniforms,vapourMap:{value:this.volume}}})
    this.vapour=new T.InstancedMesh(new T.BoxGeometry(2,2,2),fog,this.cells.length)
    this.vapour.name='Saint • thunderheads'
    this.vapour.frustumCulled=false
    this.vapour.renderOrder=23
    this.root.add(this.sea,this.low,this.vapour)
  }
  update(g:Game,fx:Effects,coarse:boolean){
    this.root.visible=g.pos.z<2010&&g.pos.z>-1150
    if(!this.root.visible)return
    this.sea.visible=!coarse&&g.pos.z<1480
    this.low.visible=!this.sea.visible
    const glow=this.finish.uniforms.tremor.value
    if(glow>.013){
      for(const b of this.forks)fx.line(b.a,b.b,light,b.s*glow*4.3,b.s*glow*3.1)
    }
    for(const cell of this.cells)cell.d=cell.p.distanceToSquared(g.pos)
    this.cells.sort((a,b)=>b.d-a.d)
    let count=0
    for(const {p,s,c,d} of this.cells){
      if(coarse&&d>1680*1680)continue
      this.vapour.setMatrixAt(count,matrix.makeScale(s.x,s.y,s.z).setPosition(p))
      this.vapour.setColorAt(count++,c)
    }
    this.vapour.count=count
    this.vapour.instanceMatrix.needsUpdate=true
    if(this.vapour.instanceColor)this.vapour.instanceColor.needsUpdate=true
  }
}
