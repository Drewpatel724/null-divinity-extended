import * as T from 'three'
import {Bench,Finish as F,turn,radial} from './voyage/umbra/bench'
import {pivot,tilt,turnRate,type Reading} from './dial'
import {tau,V} from './math'
import {axes,depth,toothProfile} from './escapement'
import vertexShader from './shaders/gauge.vert'
import surfaceShader from './shaders/gauge.frag'
import orbitalLight from './shaders/orbital-light.glsl'
const fragmentShader=orbitalLight+'\n'+surfaceShader

// Turned stock, hard enamel, an open escapement and three independent
// sweep hands. Millimetres throughout. The dial is screwed into the
// articulated left bracer, with a glass rim proud of the crown.
function casework(low:boolean){
  const b=new Bench(7441),n=low?36:96
  const head=(x:number,y:number,z:number,r:number,rotation:number)=>{
    b.boss(x,y,z,r,.51,F.Brass,low?7:14)
    if(!low){
      b.boss(x,y,z+.49,.76*r,.29,F.Steel,10)
      b.box(V(x,y,z+.8),V(r*1.25,.24,.046),F.Ink,turn(rotation))
    }
  }
  b.lathe(V(),[[0,-6],[33,-5],[38,-1.2],[37,3.2],[34.5,5.8],[0,5.8,.46]],F.Iron,n)
  b.ring(36.6,2.78,3.5,1.4,F.Copper,n,.23)
  b.ring(36.31,2.67,5.13,2.04,F.Steel,n,.49)
  b.ring(35.67,1.17,7,1.83,F.Carbon,n,.25)
  b.ring(34.72,.5,7.2,1.97,F.Gold,n,.13)
  b.ring(30.61,7.08,6.23,1.12,F.Ink,n)
  b.ring(27.06,.42,6.64,.79,F.Gold,n)
  b.ring(24.29,5.11,6.27,.87,F.Ivory,n)
  b.ring(21.32,.75,6.63,.92,F.Brass,n,.11)
  b.ring(19.84,.47,6.01,.43,F.Brass,n)
  b.boss(0,0,5.84,19.62,.26,F.Carbon,n)
  // The small dial at six is a mechanical counter with four seats. The
  // first count is the number of previous cycles. Exodus inherits it.
  b.box(V(0,-11,7.49),V(24.55,10.24,1.28),F.Brass)
  b.box(V(0,-11,8.04),V(23.97,9.26,.91),F.Ink)
  // One continuous bed keeps the decimal lens between adjacent digits.
  // Recessed slats on its perimeter retain the four individual seats.
  b.box(V(0,-11,8.559),V(22.16,7.72,.39),F.Iron)
  if(!low)for(let k=0;k<4;k++){
    const x=(k-1.5)*5.63
    for(const s of [-1,1])b.box(V(x,-11+3.67*s,8.78),V(3.15,.21,.13),F.Steel)
  }
  for(const k of [-1,1]){
    b.beam(V(k*20,0,7.31),V(k*6,2.4,7.31),2.1,F.Steel,1.55)
    b.beam(V(k*6,2.4,7.41),V(0,0,7.41),2.2,F.Copper,1.25)
    b.beam(V(k*19,-8,7.21),V(k*11,-11,7.21),3.09,F.Iron,1.12)
    head(k*17.98,-8.27,7.89,1.33,1.1*k)
    head(k*18.76,.22,8.31,1.23,-.8*k)
    // Lugs fasten the bezel to rails running up the gauntlet.
    for(const s of [-1,1]){
      const x=k*15.29,y=s*35.16
      b.box(V(x,y,-4.37),V(9.06,14.37,11.14),F.Carbon,turn(-k*s*.13))
      b.box(V(x,y,1.04),V(6.85,12.01,1.88),F.Steel,turn(-k*s*.13))
      head(x,y,2.01,2.08,k+.27*s)
    }
  }
  // The sixty indices correspond to five divisions per local second.
  for(let i=0;i<60;i++){
    const a=i*tau/60,main=i%5===0
    const long=main?4.62:2.49
    b.box(radial(33.41-long*.5,a,6.99),V(long,main?1.29:.33,.38),main?F.Gold:F.Pearl,turn(a))
    if(main){
      b.box(radial(31.52,a,7.218),V(2.77,.57,.219),F.Ice,turn(a))
      const fast=radial(36.12,a+.244)
      head(fast.x,fast.y,7.98,.917,a*1.9)
      b.ring(37.44,.55,6.08,.9,F.Brass,8,.12,a+.029,a+.46)
    }
    if(!low)for(let s=0;s<3;s++){
      const angle=a+tau*s/180
      b.box(radial(37.83,angle,4.77),V(.83,.76,2.43),F.Iron,turn(angle))
    }
  }
  // Jewelled differential at twelve o'clock.
  for(let i=0;i<5;i++){
    const [x,y,r]=axes[i]
    b.boss(x,y,7.09,1.46,.87,F.Copper,10)
    b.boss(x,y,8.04,.88,.32,i===1?F.Amber:F.Steel,10)
    if(r>4.2)b.boss(x,y,8.47,.5,.13,F.Signal,10)
  }
  b.boss(0,0,7.26,3.61,1.25,F.Copper,18)
  b.boss(0,0,8.23,2.75,4.78,F.Iron,24)
  b.boss(0,0,12.83,2.31,1.07,F.Gold,20)
  b.boss(0,0,13.91,1.47,.63,F.Ink,18)
  b.boss(0,0,14.61,.88,.13,F.Pearl,16)
  return b
}
// The two trains have matching tooth pitch. The neighbours turn in
// opposite directions with angular speed inversely proportional to radius.
function wheel(i:number,low:boolean){
  const r=axes[i][2],b=new Bench(520+i),n=low?12:24
  const mat=i===0?F.Brass:i<=2?F.Copper:F.Steel
  const root=r-depth
  const wall=i?.575:.745,teeth=i?16:32
  const rim=low?r:root
  b.ring(rim-wall/2,wall,6.63,.88,mat,low?n:teeth*2,.108)
  b.boss(0,0,6.25,1.44,.91,mat,10)
  for(let j=0;j<3;j++)b.box(V(0,0,6.56),V(2*rim-.49,.52,.6),mat,turn(j*tau/6))
  if(!low){
    const profile=toothProfile(r)
    for(let j=0;j<teeth;j++){
      const a=j*tau/teeth
      // Close the root into the rim. The tooth has a slightly recessed
      // upper face so it cannot flicker against the chamfered stock.
      const start=root-.153,z=6.994,bottom=6.294
      for(let k=1;k<profile.length;k++){
        const [u,s]=profile[k-1],[v,t]=profile[k]
        const end=radial(v,a+t,z),begin=radial(u,a+s,z)
        const p=radial(start,a+s,z),q=radial(start,a+t,z)
        const e=radial(v,a+t,bottom),f=radial(u,a+s,bottom)
        if(s!==t){
          b.face(p,begin,end,q,mat,1)
          b.face(radial(start,a+t,bottom),e,f,radial(start,a+s,bottom),mat,.62)
        }
        b.face(f,e,end,begin,mat,k===profile.length/2?1.08:.91)
      }
    }
  }
  return b
}

function sweep(i:number){
  const b=new Bench(),len=[32.06,26.57,29.37][i],mat=[F.Ice,F.Gold,F.Signal][i]
  const z=9.26+i*1.046,w=i===1?1.76:1.08
  b.box(V(0,len*.466-1.3,z),V(w+.72,len+.96,.59),F.Carbon)
  b.box(V(0,len*.47-.6,z+.354),V(w,len+.79,.21),mat)
  b.box(V(0,2.85,z),V(w*.7,18,.57),mat)
  b.boss(0,-5.68,z-.12,1.39,.54,mat,14)
  b.boss(0,-5.68,z+.42,.79,.11,F.Ink,12)
  b.box(V(0,len-.57,z+.37),V(.43,3,.27),F.Pearl)
  return b
}

// Pack every independently moving element into one draw. Give each
// vertex a part number and spin the trains directly in the vertex shader.
function build(material:T.ShaderMaterial,low:boolean){
  const list=[casework(low),sweep(0),sweep(1),sweep(2),...axes.map((_,i)=>wheel(i,low))]
  const position:number[]=[],normal:number[]=[],finish:number[]=[],idx:number[]=[],id:number[]=[]
  for(let j=0;j<list.length;j++){
    const g=list[j].build('movement',material).geometry
    const p=g.attributes.position
    const start=position.length/3
    for(let i=0;i<p.count;i++){
      position.push(p.getX(i)+(j>=4?axes[j-4][0]:0),p.getY(i)+(j>=4?axes[j-4][1]:0),p.getZ(i))
      id.push(j)
    }
    for(const v of g.attributes.normal.array)normal.push(v)
    for(const v of g.attributes.finish.array)finish.push(v)
    for(const v of g.index!.array)idx.push(v+start)
    g.dispose()
  }
  const g=new T.BufferGeometry()
  for(const [name,data,size] of [['position',position,3],['normal',normal,3],['finish',finish,3],['piece',id,1]] as const)
    g.setAttribute(name,new T.Float32BufferAttribute(data,size))
  g.setIndex(idx)
  return g
}


const reflect=new T.Matrix4().makeScale(-1,1,1)
const mount=new T.Matrix4().makeRotationZ(-tilt).multiply(reflect).setPosition(pivot)
export class Instrument {
  private body:T.Mesh<T.BufferGeometry,T.ShaderMaterial>
  private parts?:T.BufferGeometry
  private lite?:T.BufferGeometry
  private material:T.ShaderMaterial
  constructor(scene:T.Scene,shared:T.ShaderMaterial){
    this.material=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:{
      ...shared.uniforms,
      uSweep:{value:new T.Vector2(-1,-1)},uProbe:{value:new T.Vector2(-1,0)},uClockRatio:{value:new T.Vector2(-1,0)},uGift:{value:0},uChime:{value:0},uScaleTime:{value:turnRate},rotationClock:{value:V()},uManifest:{value:new T.Vector4()},
      uPin:{value:axes.map(a=>new T.Vector2(a[0],a[1]))}
    }})
    this.body=new T.Mesh(new T.BufferGeometry(),this.material)
    this.body.visible=false
    this.body.frustumCulled=false
    this.body.matrixAutoUpdate=false
    this.body.name='Instrument • two times'
    scene.add(this.body)
  }
  // Prepare on the first glove pass, while the renderer has the actual
  // linear suit target bound. Waiting until the wrist enters the camera
  // otherwise builds every gear and compiles its shader during the wave.
  private primed=false
  prepare(renderer:T.WebGLRenderer,camera:T.Camera,scene:T.Scene,coarse:boolean){
    if(this.primed)return
    this.primed=true
    const b=this.body
    if(b.visible)return
    b.geometry=this.detail(coarse)
    renderer.compile(b,camera,scene)
  }
  private detail(coarse:boolean){
    return coarse?(this.lite??=build(this.material,true)):(this.parts??=build(this.material,false))
  }
  update(arm:T.Matrix4,read:Reading|undefined,inspect:number,tracked:boolean,coarse:boolean){
    const b=this.body
    b.visible=false
    if(!read)return
    b.matrix.multiplyMatrices(reflect,arm).multiply(mount)
    b.matrixWorldNeedsUpdate=true
    const e=b.matrix.elements
    // Cull the entire assembly before binding the mesh when the forearm
    // lies below the bottom edge of the 56 degree glove projection.
    if(!tracked&&inspect<=0&&e[13]+56<.5317*e[14])return
    b.visible=true
    b.geometry=this.detail(coarse)
    const u=this.material.uniforms
    u.uClockRatio.value.set(read.rateRatio??-1,read.gain)
    u.uChime.value=read.chime
    u.uSweep.value.set(read.lightAge??-1,read.arrival)
    u.uProbe.value.set(read.probeRadius??-1,read.probeTurns)
    u.uGift.value=+read.gift
    u.rotationClock.value.set(read.suit,read.local,read.near??0)
    u.uManifest.value.set(read.count,+read.roster,+(read.near!=null),read.charge)
  }
}
