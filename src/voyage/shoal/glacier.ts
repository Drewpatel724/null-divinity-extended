import * as T from 'three'
import {V,clamp,mix,rng,smooth,tau} from '../../math'
import type {Shared} from '../../sky'
import {CLEFT,PULSAR,axis,altitude,bed,escape,floes,floe,width} from './course'
import surface from './glacier.frag'

const vertex=`
attribute vec4 mineral;
varying vec3 wall,normalW,stone,localN;
varying vec4 amount;
void main(){
  vec4 w=modelMatrix*vec4(position,1.);
  wall=w.xyz;
  stone=position;
  localN=normal;
  normalW=mat3(modelMatrix)*normal;
  amount=mineral;
  gl_Position=projectionMatrix*viewMatrix*w;
}`

// Tileable, broken ice. RG = orientation of the freshly exposed face,
// B = distance to a boundary, A = fraction of trapped air. Two independent
// scales read the texture, plus a third set of cracks near the camera.
function faults(){
  const size=384,count=16,r=rng(16583),a=new Uint8Array(size*size*4)
  const cells=Array.from({length:count*count},()=>{
    const az=r(0,tau),k=r(36,121)
    return [r(),r(),128+k*Math.cos(az),128+k*Math.sin(az),r(16,246)]
  })
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=x*count/size,v=y*count/size,sx=Math.floor(u),sy=Math.floor(v)
    let first=99,second=99,rank=0
    for(let j=sy-1;j<=sy+1;j++)for(let i=sx-1;i<=sx+1;i++){
      const index=(j&15)*count+(i&15),cell=cells[index]
      const dx=u-i-cell[0],dy=v-j-cell[1]
      const test=dx*dx+dy*dy
      if(test<first){second=first;first=test;rank=index}
      else if(test<second)second=test
    }
    const k=(x+size*y)*4,c=cells[rank]
    a[k]=c[2];a[k+1]=c[3]
    a[k+2]=255*clamp(1-(Math.sqrt(second)-Math.sqrt(first))*9.35)
    a[k+3]=c[4]
  }
  const t=new T.DataTexture(a,size,size)
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.minFilter=T.LinearMipMapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.needsUpdate=true
  return t
}

function hash(x:number,y:number){
  let n=Math.imul(x,171719)^Math.imul(y,843091)
  n=Math.imul(n^(n>>>14),198491317)
  return ((n^(n>>>14))>>>0)/4294967296
}
function noise(x:number,y:number){
  const i=Math.floor(x),j=Math.floor(y),f=smooth(0,1,x-i),g=smooth(0,1,y-j)
  return mix(mix(hash(i,j),hash(i+1,j),f),mix(hash(i,j+1),hash(i+1,j+1),f),g)
}

type Point=T.Vector3
type Rand=ReturnType<typeof rng>
class Shelf {
  positions:number[]=[]
  mineral:number[]=[]
  constructor(public r:Rand){}
  tri(a:Point,b:Point,c:Point,kind:number,tint:number,shade:number,u=0,v=0,w=0){
    this.positions.push(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z)
    this.mineral.push(kind,tint,shade,u,kind,tint,shade,v,kind,tint,shade,w)
  }
  quad(a:Point,b:Point,c:Point,d:Point,kind:number,tint:number,shade:number,facet=false){
    const u=facet?1:0
    this.tri(a,b,c,kind,tint,shade,-u,u,-u)
    this.tri(b,c,d,kind,tint,shade,u,-u,u)
  }
  glacier(from:number,step:number){
    const n=320/step
    const row=(s:number)=>{
      const x=axis(s),y=bed(s),rad=width(s)
      const u:Point[]=[]
      for(let i=0;i<=16;i++){
        const dx=(i-8)/8
        const skew=dx+.107*Math.sin(s*.013+1.1)+.08*Math.sin(s*.033)
        const fx=x+dx*rad
        const a=noise(fx*.014,s*.021),b=noise(fx*.052,s*.063)
        const split=1-smooth(.09,.31+.36*a,Math.abs(skew))
        const sag=1-smooth(1084,1170,s)*(1-smooth(1200,1340,s))*.91
        const depth=split*(73+138*b+126*noise(s*.0073,dx))*sag
        const fracture=-435*smooth(2290+74*a,2560,s)
        u.push(V(fx,y-18+16*a+18*b+5*Math.abs(dx)-depth+fracture,-s))
      }
      for(const side of [-1,1]){
        const h=height(s,side)
        const profile:Point[]=[]
        for(let j=1;j<=6;j++){
          const f=j/6
          const m=noise(s*.036,3.7*f+side)
          const q=noise(s*.013,side*77+f*.95)
          const t=side*(rad+65*f+33*(q-.55)+22*(m-.34))
          profile.push(V(x+t,y+h*f+(m-.34)*39,-s))
        }
        const outer=h*.71+117*noise(s*.009,45.3*side)
        profile.push(V(x+side*(rad+174),y+outer,-s))
        profile.push(V(x+side*(rad+393),y-73,-s))
        profile.push(V(x+side*(rad+593),y+104+147*noise(s*.013,side*22.5),-s))
        profile.push(V(x+side*(rad+984),y-63,-s))
        profile.push(V(x+side*(rad+1820),y+191+239*noise(s*.0041,side*.3),-s))
        profile.push(V(x+side*(rad+3507),y-329,-s))
        if(side<0)u.unshift(...profile.reverse())
        else u.push(...profile)
      }
      return u
    }
    let a=row(from)
    for(let i=1;i<=n;i++){
      const b=row(from+i*step)
      for(let j=1;j<a.length;j++){
        const bank=Math.abs(j-20.5)-8
        const light=bank<0?.94:.61+.33*smooth(0,6,bank)
        this.quad(a[j-1],a[j],b[j-1],b[j],bank<0?0:1,this.r(.32,.66),light)
      }
      a=b
    }
  }

  // Skewed prismatic cleavage, a sharp bevel and an irregular cap. Small
  // splinters share the local fault direction of the larger crystal.
  spike(base:Point,dx:number,dz:number,h:number,x:number,z:number,kind:number,n=6){
    const r=this.r,phase=r(0,tau)
    const top=V(x,h,z).add(base)
    const high=top.clone().add(V(r(-.44,.44)*dx,r(.036,.23)*h,r(-.24,.24)*dz))
    const shoulder=r(.63,.95),tip=r(.32,.88),v=r(.29,.96)
    const A:Point[]=[],B:Point[]=[],C:Point[]=[]
    for(let j=0;j<n;j++){
      const angle=phase+tau*(j+r(-.14,.14))/n,rad=r(.83,1.15)
      const u=Math.cos(angle)*dx*rad,w=Math.sin(angle)*dz*rad
      A.push(base.clone().add(V(u,0,w)))
      const f=shoulder+r(-.27,.018)
      B.push(base.clone().add(V(x*f+u*.93,h*f,z*f+w*.93)))
      C.push(top.clone().add(V(u*tip,-h*(.075+.061*Math.sin(angle)),w*tip)))
    }
    for(let i=0;i<n;i++){
      const j=(i+1)%n,s=v*r(.72,1.15)
      this.quad(A[i],A[j],B[i],B[j],kind,s,.81,true)
      this.quad(B[i],B[j],C[i],C[j],kind,s,1,true)
      this.tri(C[i],C[j],high,kind,s,1,-1,1,0)
      this.tri(A[i],A[j],base,kind,v,.42)
    }
  }
  bury(from:number){
    const r=this.r
    for(const sign of [-1,1])for(let i=0;i<11;i++){
      const s=from+320*(i+r())/11
      const h=height(s,sign)*r(.35,1.05)
      const base=V(axis(s)+sign*(width(s)+r(24,61)),bed(s)-21,-s)
      const lx=sign*h*r(-.148,.35),lz=h*r(-.26,.29)
      this.spike(base,r(29,77),r(23,67),h,lx,lz,r()>.32?2:3)
      for(let j=0;j<4;j++){
        const t=r(.08,.86),k=h*t
        const toe=base.clone().add(V(-sign*r(8,42),r(-8,9),r(-34,37)))
        this.spike(toe,r(2,16),r(2,13),k,lx*t+r(-13,13),lz*t+r(-16,16),2,j%2?4:5)
      }
    }
    // Sheet fragments jut from the bottom of the crevasse.
    for(let j=0;j<68;j++){
      const s=from+r(0,320),f=r(.52,1)
      const k=r(.31,1.25)*f**2
      const base=V(axis(s)+Math.sign(r(-1,1))*f*width(s),bed(s)-9,-s)
      this.spike(base,k*r(5,34),k*r(5,28),12+k*r(8,84),k*r(-14,15),k*r(-8,18),j%4?2:3,4)
    }
  }
  gate(sign:number){
    const r=this.r
    for(let j=0;j<14;j++){
      const s=CLEFT+r(-49,49)
      const d=sign*r(85,159)
      const h=r(121,369),x=r(11,27)
      this.spike(V(30+d,bed(s)-18,-s),x,26,h,sign*r(-2,29),r(-28,25),j===2?3:2)
    }
    for(let j=0;j<9;j++){
      const s=CLEFT+42-j*10
      this.spike(V(30+sign*(67+.83*Math.abs(4-j)),bed(s)-29,-s),r(8,16),15,
        319+45*Math.sin(.59*j+sign),sign*r(0,15),r(-13,21),2)
    }
  }
  // A shelf breaks along existing bedding planes. Slabs have a chipped cap,
  // a band of deep ice and a dark porous keel. A cluster of splintered spars
  // rises along one edge of each slab carried away by the tide.
  slab(centre:Point,rx:number,ry:number,rz:number,n:number,shards:number){
    const r=this.r
    const phi=r(0,tau),strata=r(.17,.63),tilt=r(-.29,.21),slope=r(-.26,.32)
    const top=centre.clone().add(V(rx*r(-.28,.24),ry*.53,rz*r(-.29,.21)))
    const keel=centre.clone().add(V(rx*r(-.25,.33),-ry*.91,rz*r(-.36,.17)))
    const rings:Point[][]=[]
    for(let i=0;i<n;i++){
      const a=phi+tau*(i+r(-.16,.17))/n
      const ridge=1+.24*Math.sin(3*a-phi)+.11*Math.sin(7*a)
      const d=r(.73,1.14)*ridge
      const x=Math.cos(a)*d,z=Math.sin(a)*d
      const toe=r(.56,.92),crown=r(.54,.92),y=tilt*x+slope*z
      const at=(X:number,Y:number,Z:number)=>V(X*rx,Y*ry,Z*rz).add(centre)
      rings.push([
        at(x*toe,y*.26-r(.58,.81),z*toe),
        at(x*r(.71,1.04),y*.44-r(.18,.55),z*r(.61,1.08)),
        at(x,y+r(-.12,.29),z),
        at(x*crown*1.12,y+r(.28,.41),z*crown*1.08),
        at(x*crown,y+r(.44,.58),z*crown)
      ])
    }
    for(let i=0;i<n;i++){
      const a=rings[i],b=rings[(i+1)%n],l=strata+r(-.16,.23)
      this.tri(keel,a[0],b[0],3,l,.52)
      this.quad(a[0],a[1],b[0],b[1],i%3?3:1,l,.59)
      this.quad(a[1],a[2],b[1],b[2],1,l,.83)
      this.quad(a[2],a[3],b[2],b[3],2,l,1)
      this.quad(a[3],a[4],b[3],b[4],2,l,1,true)
      this.tri(top,a[4],b[4],0,l,1)
    }
    for(let j=0;j<shards;j++){
      const h=r(.11,.49)*ry
      const lip=rings[j%n][4]
      const base=lip.clone().lerp(top,r(.09,.89))
      base.y-=.087*ry
      this.spike(base,rx*r(.049,.137),rz*r(.043,.21),h,h*(.31+tilt),-h*.14,j%4?2:1,4)
    }
  }
  rim(s:number){
    const r=this.r
    // The distant fragments maintain a rough arc around the shear plane.
    // The open sky widens rapidly as the player rises over the near ridge.
    for(const sign of [-1,1]){
      const weight=1-smooth(3430,4140,s)
      const y=altitude(s)-316-314*(1-weight)
      const rock=weight*r(226,372)
      if(rock>61)this.slab(V(axis(s)+sign*(565+rock*.62),y,-s),
        rock*1.73,rock*r(1.36,2.57),rock*1.34,19,14)
      for(let j=0;j<9;j++){
        const z=s+r(-193,186),a=r(-1.45,1.16)
        const k=(1+r())*(.72+Math.abs(a)),offset=r(551,832)+179*(1-weight)
        const p=escape(z,V())
        p.x+=sign*offset*(.56+Math.cos(a))
        p.y+=Math.sin(a)*448+r(-99,148)-184*(1-weight)
        const rad=k*r(8,39)
        this.slab(p,rad*r(.84,1.7),rad*r(.73,1.68),rad,8,3)
      }
      for(let j=0;j<24;j++){
        const z=s+r(-185,173),wide=r(345,1361)
        const p=V(axis(z)+sign*wide,altitude(z)+r(-373,356),-z)
        const r0=r(3,35)
        this.slab(p,r0*r(.58,1.83),r0*r(.6,1.31),r0,5,0)
      }
    }
    for(let j=0;j<6;j++){
      const z=s+r(-151,154)
      const p=V(axis(z)+r(-278,223),altitude(z)-r(389,659),-z)
      const rad=r(47,164)
      this.slab(p,rad*1.4,rad*r(.61,1.41),rad,11,4)
    }
  }
  mesh(material:T.ShaderMaterial){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.positions,3))
    g.setAttribute('mineral',new T.Float32BufferAttribute(this.mineral,4))
    g.computeVertexNormals()
    g.computeBoundingSphere()
    const mesh=new T.Mesh(g,material)
    mesh.name='Roche ice'
    return mesh
  }
}
function height(s:number,side:number){
  const rise=.46+.43*smooth(935,1421,s)
  const end=1-.71*smooth(2270,2600,s)
  const m=noise(s*.0076,side*3.57),h=noise(s*.026,13.6*side)
  const y=midHeight(s)
  return (82+rise*(m*212+h*96)+y)*end
}
function midHeight(s:number){return 111*smooth(812,1122,s)*(1-smooth(1183,1420,s))}

export class Glacier {
  root=new T.Group()
  readonly faults=faults()
  material:T.ShaderMaterial
  tiles:{s:number,cliff:T.Mesh,near:T.Mesh}[]=[]
  private readonly belt:T.Mesh[]=[]
  private readonly banks:{s:number,mesh:T.Mesh}[]=[]
  constructor(u:Shared){
    const material=this.material=new T.ShaderMaterial({
      side:T.DoubleSide,vertexShader:vertex,fragmentShader:surface,
      uniforms:{...u,uPulsar:{value:PULSAR},uFaults:{value:this.faults}}
    })
    for(let j=-3;j<8;j++){
      const s=j*320,base=new Shelf(rng(8416+j))
      base.glacier(s,16)
      const cliff=base.mesh(material)
      const relief=new Shelf(rng(1578+j))
      relief.bury(s)
      const near=relief.mesh(material)
      this.tiles.push({s:s+160,cliff,near})
      this.root.add(cliff,near)
    }
    const gate=new Shelf(rng(1406))
    gate.gate(-1);gate.gate(1)
    this.root.add(gate.mesh(material))
    for(let s=2490;s<=4570;s+=388){
      const debris=new Shelf(rng(17025+s))
      debris.rim(s)
      const mesh=debris.mesh(material)
      mesh.name='Shattered rim'
      this.banks.push({mesh,s});this.root.add(mesh)
    }
    floes.forEach((f,i)=>{
      const ice=new Shelf(rng(7223+i)),k=f.radius
      ice.slab(V(),k*.74,k*.83,k*.65,i%3?13:15,11)
      const mesh=ice.mesh(material)
      this.belt.push(mesh);this.root.add(mesh)
      mesh.name='Drifting floe • '+i
    })
  }
  update(p:Point,coarse:boolean,t:number){
    for(const tile of this.tiles){
      const range=Math.abs(tile.s+p.z)
      tile.cliff.visible=range<2870
      tile.near.visible=range<(coarse?633:1116)
    }
    for(const bank of this.banks){
      const s=bank.s+p.z
      bank.mesh.visible=s>-1180&&s<(coarse?1310:1880)
    }
    for(let i=0;i<this.belt.length;i++){
      const mesh=this.belt[i],f=floes[i]
      mesh.visible=Math.abs(f.base.z-p.z)<(coarse?854:1286)
      if(!mesh.visible)continue
      floe(i,t,mesh.position)
      mesh.quaternion.setFromAxisAngle(f.axis,f.phase+t*f.speed*.31)
    }
  }
}
