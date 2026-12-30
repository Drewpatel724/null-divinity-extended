import * as T from 'three'
import {V,Y,Z,tau} from './math'
import {pillars} from './nave'
import type {Shared} from './sky'
import vertexShader from './shaders/gallery.vert'
import fragmentShader from './shaders/gallery.frag'

type Point=T.Vector3
enum Finish{Iron,Brass,Bronze,Lamp,Room,Glass,Coat,Porcelain,Sign}
const enum Deck{Nave,Floor,Lift,Cable}

// Local X points into the pipes. A signed origin mirrors the complete
// observation gallery, including its passengers, on the opposite wall.
class Shop{
  points:number[]=[]
  parts:number[]=[]
  coords:number[]=[]
  indices:number[]=[]
  deck=Deck.Nave
  person=0
  wave=false
  center=0
  floor=0
  height=1
  vertex(p:Point,k:Finish,u=0,v=0){
    this.points.push(p.x,p.y,p.z)
    this.parts.push(k,this.deck,this.wave?-this.person:this.person)
    if(this.person)this.coords.push(p.z-this.center,(p.y-this.floor)/this.height)
    else this.coords.push(u,v)
    return this.points.length/3-1
  }
  face(a:number,b:number,c:number,d:number){
    this.indices.push(a,b,c,c,d,a)
  }
  pane(k:Finish,c:Point,w:number,h:number,front=true){
    const corner=(u:number,v:number)=>this.vertex(
      V(c.x+(front?0:w*(u-.5)),c.y+h*(v-.5),c.z+(front?w*(u-.5):0)),k,u,v)
    this.face(corner(0,0),corner(1,0),corner(1,1),corner(0,1))
  }
  bar(k:Finish,a:Point,b:Point,width:number,depth=width,capped=false){
    const along=b.clone().sub(a).normalize()
    const x=V().crossVectors(along,Math.abs(along.z)>.95?Y:Z).normalize()
    const z=V().crossVectors(x,along).multiplyScalar(depth*.5)
    x.multiplyScalar(width*.5)
    const h=this.points.length/3
    for(const p of [a,b])for(let i=0;i<4;i++){
      this.vertex(p.clone().addScaledVector(x,i===1||i===2?1:-1).addScaledVector(z,i<2?1:-1),k)
    }
    for(let i=0;i<4;i++){
      const j=(i+1)%4
      this.face(h+i,h+j,h+4+j,h+4+i)
    }
    if(capped){this.face(h,h+1,h+2,h+3);this.face(h+4,h+5,h+6,h+7)}
  }
  box(k:Finish,x:number,y:number,z:number,w:number,h:number,d:number){
    this.bar(k,V(x,y-h*.5,z),V(x,y+h*.5,z),w,d,true)
  }
  build(bay:T.InstancedBufferAttribute){
    const g=new T.InstancedBufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.points,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(this.coords,2))
    g.setAttribute('part',new T.Float32BufferAttribute(this.parts,3))
    g.setAttribute('bay',bay)
    g.setIndex(this.indices)
    return g
  }
}

function observer(f:Shop,id:number,floor:number,z:number,height:number,watching:boolean){
  f.person=id;f.floor=floor;f.height=height;f.center=z
  const yaw=watching?-.23:.32
  const point=(x:number,y:number,d:number)=>V(.61+x+yaw*d,floor+y*height,z+d-yaw*x)
  const coat=Finish.Coat
  // Hem, waist, shoulders, pressure collar and a closed helmet.
  const profile=[[.245,.165],[.52,.142],[.711,.234],[.773,.18],[.816,.099],[.836,.076],
    [.86,.117],[.93,.132],[.979,.095],[1,.046]]
  const start=f.points.length/3
  const join=(i:number,j:number,m:number,k:number)=>{
    if(j){
      const next=k-i+(i+1)%m
      f.face(k-m,next-m,next,k)
    }
  }
  profile.forEach(([y,w],j)=>{
    for(let i=0;i<6;i++){
      const a=i*tau/6
      const h=f.vertex(point(-Math.cos(a)*w*(j>=6?.95:.76)-(j>5?.037:0),y,Math.sin(a)*w),coat)
      join(i,j,6,h)
    }
  })
  const top=start+(profile.length-1)*6
  f.face(top,top+1,top+2,top+3);f.face(top,top+3,top+4,top+5)
  const limb=(bones:[Point,number][])=>{
    let k=0
    bones.forEach(([p,r],j)=>{
      const along=bones[Math.min(bones.length-1,j+1)][0].clone().sub(bones[Math.max(0,j-1)][0]).normalize()
      const x=V().crossVectors(along,Z).normalize(),z=V().crossVectors(x,along)
      for(let i=0;i<4;i++){
        const a=i*tau/4+.71
        k=f.vertex(p.clone().addScaledVector(x,Math.cos(a)*r).addScaledVector(z,Math.sin(a)*r),coat)
        join(i,j,4,k)
      }
    })
    f.face(k-3,k-2,k-1,k)
  }
  for(const side of [-1,1]){
    const d=side*.083
    limb([[point(0,.37,d),.072],[point(-.012,.077,d),.068],[point(-.042,0,d),.086]])
    const arm=f.wave=watching&&side>0
    const elbow=point(arm?-.138:-.069,arm?.613:.571,.233*side)
    const wrist=point(arm?-.327:-.117,arm?.739:.438,(arm?.328:.207)*side)
    const palm=point(arm?-.36:-.133,arm?.777:.402,(arm?.34:.201)*side)
    const tip=point(arm?-.372:-.15,arm?.827:.366,(arm?.33:.193)*side)
    limb([[point(0,.718,.16*side),.083],[elbow,.07],[wrist,.046],[palm,.056],[tip,.031]])
    f.wave=false
  }
  f.person=0
}

const high=10.72,slot=8.29
function galleries(bay:T.InstancedBufferAttribute){
  const f=new Shop(),glass=new Shop()
  const {Iron,Brass,Bronze,Lamp,Room,Glass,Porcelain,Sign}=Finish
  const width=3.12
  const base=10.14
  const end=base+4*width
  const box=(...args:Parameters<Shop['box']>)=>f.box(...args)
  // Gantry and two guide rails, with the lower stop on the existing sill.
  for(const side of [-1,1]){
    box(Iron,.154,-7,slot+side*1.514,.26,49,.247)
    box(Brass,.01,-7,slot+side*1.514,.096,49,.111)
  }
  box(Iron,1.42,16.74,slot,3.42,.79,3.83)
  box(Sign,-.302,16.7,slot,.06,.53,3.1)
  f.deck=Deck.Floor
  box(Iron,1.42,-.17,slot,3.69,.52,4.13)
  box(Lamp,-.445,-.12,slot,.079,.061,3.6)
  f.deck=Deck.Nave
  box(Iron,2.44,16.358,slot,2.43,.57,3.13)
  box(Bronze,1.278,16.28,slot,.22,.78,1.43)
  // A continuous slab with four backed bays, open to a real interior.
  for(const y of [high-.244,high+3.7]){
    box(Iron,1.52,y,(base+end)*.5,3.886,.51,13.366)
    box(Brass,-.443,y,(base+end)*.5,.101,.32,13.37)
  }
  box(Iron,2.63,high+1.69,(base+end)*.5,.23,3.57,12.93)
  for(let i=0;i<=4;i++){
    const z=base+i*width
    box(Bronze,.07,high+1.69,z,.561,3.49,.238)
    if(i===4)break
    f.pane(Room,V(2.502,high+1.721,z+width*.5),width,3.47)
    glass.pane(Glass,V(-.11,high+1.721,z+width*.5),width,3.47)
  }
  for(const z of [base,end]){
    box(Bronze,2.142,high+1.69,z,.87,3.48,.19)
    glass.pane(Glass,V(.937,high+1.721,z),1.66,3.47,false)
  }
  // The floor of this car travels between both landings. The hoist wire
  // has one end fixed to the roof and the other ends at the moving car.
  f.deck=glass.deck=Deck.Lift
  for(const y of [-.163,3.06]){
    box(Bronze,1.23,y,slot,2.715,.338,2.86)
    box(Lamp,-.153,y,slot,.087,.061,2.57)
  }
  for(const sign of [-1,1]){
    box(Brass,.068,1.42,slot+sign*1.272,.21,3.03,.134)
    glass.pane(Glass,V(1.215,1.448,slot+sign*1.263),2.35,2.89,false)
  }
  for(const sign of [-1,1])box(Bronze,2.28,1.42,slot+sign*1.277,.355,3.02,.162)
  f.pane(Room,V(2.42,1.448,slot),2.63,2.89)
  glass.pane(Glass,V(.023,1.448,slot),2.58,2.89)
  f.deck=Deck.Cable
  f.bar(Brass,V(1.04,0,slot),V(1.04,1,slot),.082)
  f.deck=Deck.Lift
  observer(f,1,.016,slot-.28,1.763,true)
  f.deck=Deck.Nave
  observer(f,2,high+.025,base+1.72,1.701,false)
  observer(f,3,high+.025,end-1.14,1.773,true)
  const low=f.indices.length
  observer(f,4,high+.025,end-1.97,1.583,false)
  const past=f.indices.length
  // Crown, buttresses and hanging lights. The outsides meet pipe rows
  // at 4.14 m intervals, exactly as in the main architecture.
  for(let i=0;i<4;i++){
    const z=base+width*i
    for(const side of [-1,1]){
      f.bar(Brass,V(-.182,high+2.03,z+width*(.5+side*.48)),V(-.182,high+3.457,z+width*(.5+side*.26)),.109)
      f.bar(Bronze,V(.51,high+3.966,z+width*(.5+side*.5)),V(1.67,high+5.42,z+width*.5),.28)
    }
    f.bar(Brass,V(-.265,high+1.028,z),V(-.265,high+1.028,z+width),.055)
    box(Iron,.73,high+3.401,z+width*.5,.51,.18,.461)
    box(Porcelain,.718,high+3.09,z+width*.5,.163,.447,.153)
  }
  box(Iron,1.7,high+5.29,(base+end)*.5,.793,.74,end-base+.33)
  box(Lamp,1.296,high+5.26,(base+end)*.5,.092,.087,end-base)
  for(let i=0;i<3;i++){
    const z=base+2*width*i,pipe=4.14*(i+3)
    const knee=V(1.89,high-1.38,(z+pipe)*.5)
    const bottom=V(3.98,high-5.11,pipe),top=V(3.93,high+10.5,pipe)
    f.bar(Bronze,V(-.27,high-.34,z),knee,.44)
    f.bar(Bronze,knee,bottom,.46)
    f.bar(Iron,V(.46,high+.05,z),V(3.97,high-2.62,pipe),.42)
    f.bar(Brass,V(-.34,high+3.93,z),top,.106)
    f.bar(Brass,V(1.9,high+5.36,z),top,.081)
    box(Iron,3.54,bottom.y,pipe,1.42,.88,1.53)
    box(Brass,3.54,top.y,pipe,1.48,.27,1.51)
  }
  f.deck=Deck.Lift
  box(Iron,1.21,-.427,slot,1.794,.298,1.89)
  box(Iron,1.21,3.33,slot,1.794,.284,1.89)
  box(Brass,.038,1.08,slot,.071,.053,2.58)
  box(Sign,-.153,-.155,slot,.09,.26,1.54)
  const present=f.indices.length
  f.deck=Deck.Nave
  observer(f,5,high+.025,base+4.18,1.844,true)
  return {frame:f.build(bay),panes:glass.build(bay),low,past,present}
}

const bays=pillars.filter(p=>p.index<3).map(({x,z,r,index})=>{
  const origin=x-Math.sign(x)*3.37
  const seed= x>0?.56+index*.29:.3+index*.33
  const at=new T.Vector4(origin,z,-33+.646*r,seed)
  const center=V(x*.97,-4.87,z+14.5)
  const bounds=new T.Box3().setFromCenterAndSize(center,V(9,56,22))
  return {at,bounds}
})

export class Galleries{
  private visible=new T.InstancedBufferAttribute(new Float32Array(24),4).setUsage(T.DynamicDrawUsage)
  private model=galleries(this.visible)
  private frustum=new T.Frustum()
  private projection=new T.Matrix4()
  private view=new T.Matrix4()
  private transform=new T.Matrix4()
  frame;panes
  constructor(m:T.ShaderMaterial,private u:Shared){
    const uniforms={...u,uAlloy:m.uniforms.uAlloy??u.uNoise}
    const solid=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,side:T.DoubleSide})
    const glass=new T.ShaderMaterial({
      uniforms,vertexShader,fragmentShader,side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true
    })
    this.frame=new T.Mesh(this.model.frame,solid)
    this.panes=new T.Mesh(this.model.panes,glass)
    this.frame.name='Orrery • galleries and lifts'
    this.panes.name='Orrery • observation windows'
    this.frame.frustumCulled=this.panes.frustumCulled=false
    this.panes.renderOrder=1
  }
  update(root:T.Group,d:number,coarse:boolean){
    let count=0
    if(d<231){
      const {uLook,uEye,uFocal,uCenter}=this.u
      const f=uFocal.value,c=uCenter.value
      this.transform.compose(root.position,root.quaternion,root.scale)
      this.view.setFromMatrix3(uLook.value).setPosition(uEye.value).invert()
      this.projection.makePerspective((c.x-f.x)*.01,(c.x+f.x)*.01,(c.y+f.y)*.01,(c.y-f.y)*.01,.01,400)
      this.frustum.setFromProjectionMatrix(this.projection.multiply(this.view).multiply(this.transform))
      for(const bay of bays){
        if(!this.frustum.intersectsBox(bay.bounds))continue
        const p=bay.at
        this.visible.setXYZW(count++,p.x,p.y,p.z,p.w)
      }
    }
    this.frame.visible=this.panes.visible=count>0
    if(!count)return
    this.visible.needsUpdate=true
    this.model.frame.instanceCount=this.model.panes.instanceCount=count
    const past=this.u.uAge.value===0
    const compact=coarse||d>98
    this.model.frame.setDrawRange(0,compact?(past?this.model.past:this.model.low):(past?Infinity:this.model.present))
  }
}
