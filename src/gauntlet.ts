import * as T from 'three'
import {V,tau} from './math'
import {Forge,Mat as M,type Part,q,type Shape,shapes} from './forge'
import vertexShader from './shaders/gauntlet.vert'
import surfaceShader from './shaders/gauntlet.frag'
import orbitalLight from './shaders/orbital-light.glsl'
const fragmentShader=orbitalLight+'\n'+surfaceShader

type Bone={local:T.Object3D,parts:Part[],fast?:Part[]}
type Forms=Partial<Record<Shape,T.BufferGeometry>>
export const taper=[.945,.84,.71] as const

// A shallow compound curve catches a narrow glint along both edges of
// each plate. The end faces have separate normals from the rolled lip.
function rolled(nose:number,compact=false){
  const section=compact?[
    [-.75,.9,-.36,.93],[.75,.9,.36,.93],[1,-.145,.99,.12],
    [.72,-.94,.33,-.95],[-.72,-.94,-.33,-.95],[-1,-.145,-.99,.12]
  ]:[
    [-.74,.93,-.23,.97],[0,1,0,1],[.74,.93,.23,.97],[.99,.49,.94,.37],[1,-.46,.94,-.32],
    [.67,-.91,.28,-.96],[0,-.98,0,-1],[-.67,-.91,-.28,-.96],[-1,-.46,-.94,-.32],[-.99,.49,-.94,.37]
  ]
  const levels=compact?[[-1,.976,-.011,-.13],[1,nose,-.04,.18]]:[[-1,.73,-.046,-.61],[-.82,.971,.016,-.15],[-.27,1,.052,0],[.75,nose+.081,-.009,.128],[1,nose*.67,-.119,.69]]
  return mould(section,levels)
}

function mould(section:number[][],levels:number[][]){
  const xyz:number[]=[],norm:number[]=[],index:number[]=[]
  const n=section.length
  for(const [j,[y,w,d,t]] of levels.entries()){
    for(const [i,[x,z,a,b]] of section.entries()){
      xyz.push(.5*x*w,.5*y,.5*(z*w+d))
      const r=1/Math.hypot(a,b,t)
      norm.push(a*r,t*r,b*r)
      if(!j)continue
      const h=(j-1)*n+i,k=(j-1)*n+(i+1)%n
      index.push(h,k,k+n,h,k+n,h+n)
    }
  }
  for(const s of [-1,1]){
    const h=xyz.length/3
    xyz.push(0,s*.5,0)
    norm.push(0,s,0)
    for(let i=0;i<n;i++){
      const z=3*(i+(s>0?(levels.length-1)*n:0))
      xyz.push(xyz[z],s*.5,xyz[z+2])
      norm.push(0,s,0)
      const a=h+i+1,b=h+1+(i+1)%n
      index.push(h,s>0?a:b,s>0?b:a)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
  return g.setIndex(index)
}

// Indexed lathe stock. The cast world components have separate vertices
// for each triangle. Here a common shoulder serves both neighbouring faces.
function turned(n:number){
  const section=Array.from({length:n},(_,i)=>{
    const angle=tau*(i+.5)/n,x=Math.sin(angle),z=Math.cos(angle)
    return [x,z,x,z]
  })
  return mould(section,[[-1,1,0,0],[1,1,0,0]])
}

// Tactile islands on the thenar and hypothenar eminences, segmented
// finger pads and a contact coil on the inside of the user's hand.
// The bracer continues into a telescopic pressure cuff. Its nested bellows
// overlap the cast shell so a lifted arm has no exposed cut across the elbow.
function sleeve(f:Forge){
  f.put('shell',M.Black,V(0,-327,-11),V(96,359,82),q(.046,0,.063))
  f.put('bar',M.Leather,V(-1,-241,-4),V(97,167,79))
  for(let i=0;i<11;i++){
    const y=-164-11.08*i,w=111+Math.cos(i*.69)*4
    f.put('sleeve',i%6===0?M.Steel:i<3?M.Dark:M.Rib,V(-1,y,-3),V(w,9.7,w*.814),q(.031,0,.014))
    if(i===2||i===3||i===6)f.put('sleeve',M.Brass,V(-1,y+5.4,-3),V(w-.7,1.86,w*.804))
  }
  for(const sign of [-1,1]){
    f.put('nail',M.Dark,V(sign*27.9,-197,35),V(25.3,97,24),q(.049,.19*sign,.043*sign))
    f.put('nail',M.Brass,V(sign*28.5,-193,46),V(5.9,91,4),q(.092,0,.052*sign))
    f.beam(V(sign*22,-152,46),V(sign*22,-217,49.6),1.81,M.Neon,'cable')
    f.put('bar',M.Black,V(sign*31,-161,47),V(9.8,4,9.8),q(Math.PI/2))
    f.put('bar',M.Steel,V(sign*31,-161,49.1),V(6.72,1.51,6.72),q(Math.PI/2))
    f.put('shaft',M.Gold,V(sign*31,-161,50),V(2.89,.71,2.89),q(Math.PI/2))
    f.put('nail',M.Black,V(sign*48,-204,10),V(25.5,108,52),q(.16,.51*sign,-.068*sign))
    for(let j=0;j<8;j++)f.box(M.Steel,V(sign*51,-187-j*4,26),V(12.72,2.53,4.46),q(-.25,.37*sign,-.24*sign))
  }
  f.put('shell',M.Leather,V(0,-208,37),V(36,102,13),q(.051))
  for(let i=0;i<9;i++){
    const y=-174-i*7
    f.box(M.Dark,V(0,y,43-(i-1)*.25),V(23,4.9,2.92),q(-.38))
    f.box(i===1?M.Amber:M.Brass,V(0,y+1.3,44.8-(i-1)*.25),V(10,.98,.76))
  }
}
// The end of each wrist runner seats against a stamped bracket.
// A curved bridge covers the free end of the bellows. Fit this only to
// the detailed glove so that the lower tier keeps its triangle budget.
function clamps(f:Forge){
  const face=q(Math.PI/2)
  for(const side of [-1,1]){
    const carrier=q(.16,.51*side,-.068*side)
    const position=(y:number,z:number)=>V(0,y,z).applyQuaternion(carrier).add(V(side*48,-204,10))
    f.put('shell',M.Dark,position(45,0),V(20,31,44),carrier)
    f.put('nail',M.Steel,position(41.4,10),V(17.5,34,24),carrier)
    f.put('bar',M.Black,position(42.5,22.1),V(9.1,2.4,9.1),carrier.clone().multiply(face))
    f.put('shaft',M.Brass,position(42.5,23.41),V(5.74,1.23,5.74),carrier.clone().multiply(face))
    f.put('shaft',M.Black,position(42.5,24.05),V(2.46,.17,2.46),carrier.clone().multiply(face))
    f.put('bar',M.Brass,position(58,0),V(15.2,2.05,30.5),carrier)
    f.put('bar',M.Black,position(59,0),V(11.86,2.45,24.1),carrier)
    // Quarter-turn heads and their inner drives sit proud of the seam.
    for(const y of [-141,-37]){
      const stem=y===-141?44.5:40.9
      const x=y===-141?9.4:6.7
      f.put('bar',M.Black,V(side*x,y,stem),V(6.4,4.1,6.4),face)
      f.put('shaft',M.Steel,V(side*x,y,stem+2.3),V(4.21,.89,4.21),face)
      f.box(M.Black,V(side*x,y,stem+2.76),V(2.69,.57,.089),q(0,0,side*(y===-141?.92:.37)))
    }
    // A small nonluminous shoe physically terminates each optical lead.
    for(const y of [-151,-146]){
      f.put('shell',M.Dark,V(side*23.53,y,46.25),V(9.8,5.06,6.16),q(.1,.09*side,.016*side))
      f.put('sleeve',M.Brass,V(side*23.63,y,46.25),V(10.1,.78,6.42),q(.1,.09*side,.016*side))
    }
    // Shallow recesses over the slender pressure conduits.
    for(const y of [-130,-44]){
      const t=(-y-32)/113
      const x=side*(19+6*t),z=37+10*t
      f.put('shell',M.Black,V(x,y,z-.43),V(10.5,5.4,6.7),q(-.09,0,.053*side))
      f.put('sleeve',M.Steel,V(x,y,z-.43),V(11.1,1.67,7.21),q(-.09,0,.053*side))
    }
  }
}
function pads(mat:T.ShaderMaterial,low:boolean){
  const f=new Forge(mat,7753),axle=q(Math.PI/2)
  f.put('nail',M.Leather,V(-24,32,-15),V(29,51,15),q(-.059,-.24,-.37))
  f.put('nail',M.Leather,V(23,39,-15),V(26,56,13),q(.074,.43,.156))
  f.put('nail',M.Brass,V(-30,28,-21),V(2.5,27,2.9),q(-.029,-.18,-.37))
  for(let i=0;i<4;i++){
    const x=(i-1.5)*18
    f.put('shell',M.Leather,V(x,78-Math.abs(x)*.16,-14),V(17,23,10),q(.17,x*.009,x*.004))
    f.box(M.Brass,V(x,79-Math.abs(x)*.16,-18.8),V(5.8,1.7,1),q(.2,x*.009,x*.004))
  }
  for(const side of [-1,1]){
    // Pair of nested wrist springs, with a stanchion at each end.
    f.beam(V(side*23,-29,26),V(side*14,22,17.9),3.4,M.Black,'shaft')
    f.beam(V(side*23,-29,28),V(side*17,5,23.5),1.83,M.Gold,'cable')
    f.beam(V(side*17,5,23.5),V(side*14,22,19),1.47,M.Steel,'cable')
    f.put('shaft',M.Brass,V(side*17,3.8,23.4),V(3.7,5.4,3.7),q(-.28,0,.17*side))
    f.beam(V(side*30,49,21),V(side*25,21,22.6),1.4,M.Brass,'cable')
  }
  f.put('shaft',M.Black,V(-2,48,-17),V(36,4,36),axle)
  f.put('bar',M.Brass,V(-2,48,-19),V(28,2,28),axle)
  f.put('bar',M.Glass,V(-2,48,-20),V(24,1.6,24),axle)
  f.put('bar',M.Neon,V(-2,48,-20.91),V(13,.4,13),axle,.61)
  f.put('shaft',M.Black,V(-2,48,-21.15),V(11,.39,11),axle)
  sleeve(f)
  if(!low)clamps(f)
  return f.list
}

function touch(mat:T.ShaderMaterial,length:number,width:number,last:boolean){
  const f=new Forge(mat,632)
  const y=(last?.621:.565)*length
  f.put('nail',M.Rib,V(0,y,-.408*width-.77),V(.749*width,.594*length,.181*width),q(-.03))
  return f.list[0]
}

// Approximate short-range occlusion from the closest surface of each
// neighbouring rigid component in its own oriented frame. This runs once
// in the bind pose. Articulated gaps have an additional flex term on GPU.
function blocker(part:Part){
  const {at,size,orient}=part
  const extent=size.clone().multiplyScalar(part.shape==='block'?.47:.425)
  const x=V(1,0,0).applyQuaternion(orient),y=V(0,1,0).applyQuaternion(orient)
  const z=V().crossVectors(x,y)
  const reach=(size.length()*.5+12)**2
  return {part,at,extent,x,y,z,reach}
}
type Blocker=ReturnType<typeof blocker>
function outside(x:number,r:number){return x>r?x-r:x< -r?x+r:0}
const delta=V()
function contact(p:T.Vector3,n:T.Vector3,own:Part,near:Blocker[]){
  let total=0,peak=0
  for(let j=0;j<near.length;j++){
    const b=near[j]
    if(b.part===own)continue
    delta.subVectors(b.at,p)
    if(delta.lengthSq()>b.reach)continue
    const a=outside(delta.dot(b.x),b.extent.x)
    const k=outside(delta.dot(b.y),b.extent.y)
    const c=outside(delta.dot(b.z),b.extent.z)
    const d=a*a+k*k+c*c
    if(d>142)continue
    const face=(a*n.dot(b.x)+k*n.dot(b.y)+c*n.dot(b.z))/Math.sqrt(.11+d)
    const w=Math.max(0,.33+.67*face)/(1+d*.064)
    peak=Math.max(peak,w)
    total+=w
  }
  return Math.max(.31,1-.46*peak-.089*total)
}

// Sample the six lobes once per rigid part. Interpolate by squared
// normal components, preserving bevels without tracing from every vertex.
const probes=[V(1,0,0),V(-1,0,0),V(0,1,0),V(0,-1,0),V(0,0,1),V(0,0,-1)]
const sample=V(),direction=V()
function exposure(a:Part,neighbours:Blocker[],out:Float32Array){
  const reach=a.size.length()*.5
  const near=neighbours.filter(b=>b.at.distanceToSquared(a.at)<(reach+Math.sqrt(b.reach))**2)
  for(let j=0;j<6;j++){
    direction.copy(probes[j]).applyQuaternion(a.orient)
    sample.copy(probes[j]).multiply(a.size).multiplyScalar(.49).applyQuaternion(a.orient).add(a.at)
    out[j]=contact(sample,direction,a,near)
  }
}

type Wire={base:number,tip:number,from:T.Vector3,to:T.Vector3,radius:number}
function tendons(layout:number[][],low:boolean){
  const wires:Wire[]=[]
  for(const [i,m] of layout.entries()){
    for(let j=0;j<3;j++){
      const tip=1+i*3+j
      const base=j?tip-1:0
      const w=m[6]*taper[j]
      for(const side of low?[1]:[-1,1]){
        const from=j?V(side*w*.251,m[j+2]*.794,w*.591):
          i===4?V(-43+side*6,29,8):V((i-1.5)*20.1+side*5,89,22)
        const to=V(side*w*.239,m[j+3]*.247,w*.58)
        wires.push({base,tip,from,to,radius:w*(low?.057:.046)})
      }
    }
  }
  return wires
}

const stride=16
function assemble(bones:Bone[],forms:Forms,layout:number[][],mat:T.ShaderMaterial,low:boolean){
  const extra=pads(mat,low)
  const joints=bones.map((b,i)=>{
    let parts=low?b.fast!:b.parts
    if(low&&i>0&&i<16){
      // The under-sleeve is hidden by the joint. The gold collar is
      // drawn by the material in this tier.
      parts=parts.filter(a=>a.shape!=='sleeve'&&a.shape!=='cable')
      if(!parts.includes(b.parts[0]))parts.push(b.parts[0])
    }
    if(i===0)return [...parts,...extra.filter(a=>!low||a.shape!=='block'&&a.shape!=='cable')]
    if(i>15||low)return parts
    const d=layout[Math.floor((i-1)/3)],j=(i-1)%3
    return [...parts,touch(mat,d[j+3],d[6]*taper[j],j===2)]
  })
  const wires=tendons(layout,low),sides=low?3:5,steps=low?2:5
  const shell=rolled(.86,low),nail=rolled(.59,low)
  const core=rolled(.978,true)
  const shaft=turned(6),bar=turned(low?6:10)
  const stock:Forms={...forms,shaft,bar,cable:turned(5),sleeve:low?shaft:turned(10),drum:turned(low?12:22)}
  const form=(a:Part)=>{
    if(a.shape==='shell'||a.shape==='nail'){
      // A compact mould suffices beneath the exposed plates.
      if(a.mat===M.Black&&(low||a.size.x<24)||a.mat===M.Leather&&a.size.x<27||a.mat===M.Rib)return core
      return a.shape==='shell'?shell:nail
    }
    if(a.mat===M.Leather&&a.shape==='bar')return shaft
    return stock[a.shape]||shapes[a.shape]
  }
  let vertices=wires.length*(steps+1)*sides,indices=wires.length*steps*sides*6
  for(const parts of joints)for(const part of parts){
    const shape=form(part)
    const n=shape.attributes.position.count
    vertices+=n;indices+=shape.index?.count??n
  }
  const data=new Float32Array(vertices*stride)
  const index=vertices>65535?new Uint32Array(indices):new Uint16Array(indices)
  const p=V(),n=V(),frame=new T.Matrix4()
  const ambient=new Float32Array(6).fill(1)
  let cursor=0,end=0
  for(const [joint,parts] of joints.entries()){
    const neighbours=low?[]:parts.filter(a=>a.mat<=4||a.mat>=11&&a.mat!==M.Neon).map(blocker)
    // Visit exposed plates first. Early depth tests then hide the inner
    // layers on the ordinary dorsal view without a depth pre-pass.
    const order=parts.slice().sort((a,b)=>b.at.z-a.at.z)
    for(const a of order){
      const shape=form(a)
      const {position,normal}=shape.attributes
      const xyz=position.array,nrm=normal.array
      if(!low)exposure(a,neighbours,ambient)
      const e=frame.makeRotationFromQuaternion(a.orient).elements
      const {x:w,y:h,z:d}=a.size
      // Six central samples suffice on small links. On broad exposed
      // faces this misses the actual edge of a bracket or washer. Visit
      // those vertices once while the immutable shared buffer is packed.
      const near=!low&&joint===0&&a.at.z>8&&w>12&&
        (a.shape==='shell'||a.shape==='nail')?
        neighbours.filter(b=>a.at.distanceToSquared(b.at)<(.5*a.size.length()+Math.sqrt(b.reach))**2):null
      const start=cursor/stride
      for(let j=0;j<xyz.length;j+=3){
        const x=xyz[j],y=xyz[j+1],z=xyz[j+2],sx=x*w,sy=y*h,sz=z*d
        const nx=nrm[j],ny=nrm[j+1],nz=nrm[j+2]
        const a0=nx/w,b0=ny/h,c0=nz/d
        const scale=1/Math.sqrt(a0*a0+b0*b0+c0*c0)
        const top=Math.abs(ny)>.76,front=Math.abs(nz)>.55,lateral=Math.abs(nx)>.55
        data[cursor]=sx*e[0]+sy*e[4]+sz*e[8]+a.at.x
        data[cursor+1]=sx*e[1]+sy*e[5]+sz*e[9]+a.at.y
        data[cursor+2]=sx*e[2]+sy*e[6]+sz*e[10]+a.at.z
        data[cursor+3]=(a0*e[0]+b0*e[4]+c0*e[8])*scale
        data[cursor+4]=(a0*e[1]+b0*e[5]+c0*e[9])*scale
        data[cursor+5]=(a0*e[2]+b0*e[6]+c0*e[10])*scale
        data[cursor+6]=x;data[cursor+7]=y;data[cursor+8]=z
        data[cursor+9]=!top&&!front&&lateral?sz:sx
        data[cursor+10]=top||!front&&!lateral?sz:sy
        data[cursor+11]=a.mat;data[cursor+12]=a.variation
        data[cursor+13]=a.energy;data[cursor+14]=joint
        let shade=nx*nx*ambient[nx>0?0:1]+ny*ny*ambient[ny>0?2:3]+nz*nz*ambient[nz>0?4:5]
        if(near){
          p.fromArray(data,cursor);n.fromArray(data,cursor+3)
          shade=.24*shade+.76*contact(p,n,a,near)
        }
        data[cursor+15]=shade
        cursor+=stride
      }
      const count=shape.index?.count??position.count
      for(let j=0;j<count;j++)index[end++]=start+(shape.index?shape.index.array[j]:j)
    }
  }
  // A negative shade encodes an adjacent bone. The second attachment is
  // stored in place of plate coordinates and bends over the joint axle.
  for(const {base,tip,from,to,radius} of wires){
    const start=cursor/stride
    for(let j=0;j<=steps;j++)for(let i=0;i<sides;i++){
      const angle=i*tau/sides
      n.set(Math.cos(angle),0,-Math.sin(angle))
      p.copy(from).addScaledVector(n,radius).toArray(data,cursor)
      n.toArray(data,cursor+3)
      p.copy(to).addScaledVector(n,radius).toArray(data,cursor+6)
      data[cursor+9]=i/sides
      data[cursor+10]=j/steps
      data[cursor+11]=M.Brass;data[cursor+12]=.47
      data[cursor+13]=1;data[cursor+14]=base;data[cursor+15]=-tip
      cursor+=stride
      if(!j)continue
      const z=start+(j-1)*sides,h=z+i,k=z+(i+1)%sides
      index[end++]=h;index[end++]=k;index[end++]=k+sides
      index[end++]=h;index[end++]=k+sides;index[end++]=h+sides
    }
  }
  const g=new T.BufferGeometry(),interleaved=new T.InterleavedBuffer(data,stride)
  function attribute(name:string,size:number,offset:number){
    g.setAttribute(name,new T.InterleavedBufferAttribute(interleaved,size,offset))
  }
  attribute('position',3,0);attribute('normal',3,3);attribute('piece',3,6)
  attribute('uv',2,9);attribute('paint',4,11);attribute('shade',1,15)
  g.setIndex(new T.BufferAttribute(index,1))
  return g
}

// Link length, width and distance from the wrist are in millimetres.
// The same dimensions drive the articulated plates and their power strips.
function dimensions(layout:number[][]){
  const data=[V(1,1,0)]
  for(const a of layout){
    let d=a[1]
    for(let i=0;i<3;i++){
      data.push(V(a[3+i],a[6]*taper[i],d))
      d+=a[3+i]
    }
  }
  data.push(V(1,1,50))
  return data
}

export class Gauntlet{
  private full?:T.BufferGeometry
  private fast?:T.BufferGeometry
  constructor(private shader:T.ShaderMaterial,private layout:number[][],private cheap:Forms){}
  bind(group:T.Group,bones:Bone[],side:number){
    const material=new T.ShaderMaterial({vertexShader,fragmentShader,
      uniforms:{...this.shader.uniforms,dimensions:{value:dimensions(this.layout)},
        joints:{value:bones.map(b=>b.local.matrixWorld)},handed:{value:side},
        uSocket:{value:V()},uSight:{value:V()},
        uDigits:{value:this.layout.map(()=>new T.Vector4())}
      }})
    const mesh=new T.Mesh<T.BufferGeometry,T.ShaderMaterial>(shapes.block,material)
    mesh.frustumCulled=false
    mesh.visible=false
    mesh.name=side<0?'Gauntlet • left':'Gauntlet • right'
    group.add(mesh)
    // Allocate only the requested tier. Both hands and both eyes share
    // the buffers. The live matrix palette is the sole per-pose update.
    return (low:boolean)=>{
      const socket=material.uniforms.uSocket.value as T.Vector3,sight=material.uniforms.uSight.value as T.Vector3
      // Each proximal segment occludes its own solid angle, also when
      // the fingers close. This is camera space, with the mirrored hand
      // reflected once, just like vPoint. No shadow atlas for the hands.
      const digits=material.uniforms.uDigits.value as T.Vector4[]
      for(let i=0;i<5;i++){
        const bone=bones[1+i*3].local.matrixWorld,e=bone.elements
        const half=this.layout[i][3]*.6,scale=Math.hypot(e[4],e[5],e[6])
        digits[i].set((e[12]+half*e[4])*side,e[13]+half*e[5],e[14]+half*e[6],this.layout[i][6]*.575*scale)
      }
      socket.setFromMatrixPosition(bones[16].local.matrixWorld);socket.x*=side
      // The induction arc on the back of the glove is a short luminous
      // cylinder, from the pivot past the knuckles. Both points stay in
      // the same millimetre frame as the surface being shaded.
      sight.set(-18,204,48).applyMatrix4(bones[0].local.matrixWorld);sight.x*=side
      if(low)mesh.geometry=this.fast??=assemble(bones,this.cheap,this.layout,this.shader,true)
      else mesh.geometry=this.full??=assemble(bones,{},this.layout,this.shader,false)
      mesh.visible=true
    }
  }
}
