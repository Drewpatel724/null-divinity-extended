import * as T from 'three'
import {structureRange} from './culling'
import {Mat as M,shapes,Swarm} from './forge'
import {V,SOURCE,rng,smooth,clamp} from './math'
import type {Game} from './game'
import type {Effects} from './fx'
import type {Shared} from './sky'
import vertexShader from './shaders/district.vert'
import shadow from './shaders/penumbra.glsl'
import shell from './shaders/district.glsl'
import rooms from './shaders/domicile.frag'
import streets from './shaders/avenue.frag'
import cabVS from './shaders/transit.vert'
import cabFS from './shaders/transit.frag'

// A shared address book. Four radiance fields encode occupied homes, shops,
// the emergency grid and the reconstruction. The same addresses are sampled
// through glass at arm's length and as filtered banks of light in the sky.
function districts(){
  const r=rng(20731),n=512,data=new Uint8Array(n*n*4)
  for(let y=0;y<64;y+=4)for(let x=0;x<64;x+=4){
    const retail=r()<.256,warm=r(.48,1),loss=r(),hive=r()
    for(let j=y;j<y+4;j++){
      const open=r()<.68,lit=r()<loss*.59,signal=r()<hive*.81
      for(let i=x;i<x+4;i++){
        const shop=retail!==(r()<.105),on=open?r()<.82:r()<.155
        const level=on?warm*r(.385,1):r(.008,.059)
        const backup=lit&&r()<.63?r(.35,.93):r(.001,.035)
        const machine=signal?r(.51,1):r()<.83?r(.01,.064):r(.18,.42)
        for(let v=1;v<=6;v++)for(let u=1;u<=6;u++){
          const a=((j*8+v)*n+i*8+u)*4
          const glow=v===6?1:v===1?.48:u===1||u===6?.65:.82
          data[a]=255*level*glow*(shop?.085:1)
          data[a+1]=255*level*glow*(shop?1:.055)
          data[a+2]=255*backup*glow
          data[a+3]=255*machine*glow
        }
      }
    }
  }
  const t=new T.DataTexture(data,n,n)
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter
  t.generateMipmaps=true;t.needsUpdate=true
  return t
}

type Vec=T.Vector3
enum Finish{Homes,Exchange,Concourse,Roof,Octagon,Round,Freeway,Tramway,Crown,Keel}
type Face={at:Vec,right:Vec,rise:Vec,out:Vec,width:number,length:number,seed:number,taper:number,
  offset:number,kind:Finish,rail:boolean,evac:number,plane:number,data:Float32Array,distance:number}
type Building={p:Vec,radius:number,faces:Face[],garden:boolean,cutoffSq:number}
const amber=V(1.91,.67,.138),ice=V(.27,1.17,2.4),arc=V(.9,.44,1.94)
const white=V(2.1,1.8,1.5),red=V(1.46,.135,.027)
const xAxis=V(),yAxis=V(),zAxis=V(),head=V(),base=V()
const m=new T.Matrix4(),c=new T.Color()

// Each trapezoid is fitted to the actual batch, including tapered, canted and
// non-uniformly scaled spires. Unpack before visibility compacts the matrices.
// No collision meshes, shadow casters or moving assemblies are replaced.
function survey(city:T.Group,garden:T.Group){
  const buildings:Building[]=[]
  const frame=new T.Matrix4(),r=rng(5311)
  for(const root of [city,garden]){
    const live=root===garden
    let km=0
    const prev=V()
    root.updateWorldMatrix(true,true)
    root.traverse(node=>{
      if(!(node instanceof T.InstancedMesh)||!node.instanceColor)return
      const geo=node.geometry,pos=geo.getAttribute('position'),idx=geo.index
      const vertex=(i:number)=>V().fromBufferAttribute(pos,idx?idx.getX(i):i).applyMatrix4(frame)
      for(let i=0;i<node.count;i++){
        const id=node.instanceColor.getX(i)
        node.getMatrixAt(i,frame)
        frame.premultiply(node.matrixWorld)
        const sx=V().setFromMatrixColumn(frame,0),sy=V().setFromMatrixColumn(frame,1),sz=V().setFromMatrixColumn(frame,2)
        const block=geo===shapes.block,drum=geo===shapes.drum
        const bridge=live&&block&&sy.length()>15&&(id===M.Alloy||id===M.Brass)
        const terrace=!live&&block&&id===M.Dark&&sx.length()>45
        const exchange=!live&&geo===shapes.shaft&&(id===M.Dark||id===M.Brass)
        const crown=!live&&drum&&id===M.Amber
        if(!bridge&&!terrace&&!exchange&&!crown&&id!==M.City)continue
        const p=V().setFromMatrixPosition(frame),faces:Face[]=[]
        const radius=.51*Math.sqrt(sx.lengthSq()+sy.lengthSq()+sz.lengthSq())
        // Each roof and its street film retire with the actual deck.
        const cutoffSq=terrace||exchange?structureRange(radius)**2:Infinity
        buildings.push({p,faces,garden:live,radius,cutoffSq})
        const seed=node.instanceColor.getY(i)
        const source=Math.hypot(p.x-SOURCE.x,p.z-SOURCE.z)<10
        const rescue=Math.hypot(p.x+283,p.z+502)<28
        const evac=source?.3:rescue?1.53:-1
        function fit(kind:Finish,at:Vec,widthAxis:Vec,run:Vec,variant=seed,taper=1,offset=0){
          const length=run.length(),width=widthAxis.length()
          const rise=run.clone().normalize(),right=widthAxis.clone().normalize(),out=V().crossVectors(right,rise).normalize()
          if(out.dot(at.clone().sub(p))<0){right.negate();out.negate()}
          const rail=kind===Finish.Homes&&width>2.7&&length>16&&r()<.39
          const data=new Float32Array([...at.toArray(),kind,...right.toArray(),width,...rise.toArray(),length,
            offset,taper,variant,(rail?4:0)+evac+1])
          faces.push({at,right,rise,out,width,length,seed:variant,taper,offset,kind,rail,evac,plane:out.dot(at),data,distance:0})
        }
        if(bridge){
          // The local +Y axis of each beam is the actual track direction.
          // The brass keel runs four metres below the load-bearing span.
          const a=p.clone().addScaledVector(sy,-.5)
          if(id===M.Alloy){
            if(prev.distanceToSquared(a)>4)km=0
            prev.copy(a).add(sy)
            fit(Finish.Freeway,a.clone().addScaledVector(sx,-.5),sz,sy,seed,1,km)
            for(const sign of [-1,1]){
              const s=p.clone().addScaledVector(sz,sign*.5).addScaledVector(sx,-.5)
              fit(Finish.Concourse,s,sy,sx,seed)
            }
          }
          fit(id===M.Alloy?Finish.Freeway:Finish.Tramway,a.addScaledVector(sx,.5),sz,sy,seed,1,km)
          if(id===M.Brass)km+=sy.length()
          continue
        }
        if(block){
          for(const sign of [-1,1]){
            const foot=p.clone().addScaledVector(sy,.5)
            if(!terrace){
              fit(Finish.Homes,foot.clone().addScaledVector(sx,sign*.5),sz,sy.clone().negate(),r())
              fit(Finish.Homes,foot.clone().addScaledVector(sz,sign*.5),sx,sy.clone().negate(),r())
            }
            fit(Finish.Roof,p.clone().addScaledVector(sy,sign*.5).addScaledVector(sz,-.5),sx,sz)
          }
          continue
        }
        if(crown){
          fit(Finish.Keel,p.clone().addScaledVector(sy,-.5).addScaledVector(sz,-.5),sx,sz)
          if(sy.length()<.5)continue
        }
        const count=drum?24:exchange?6:8
        for(let k=0;k<count;k++){
          const j=k*6
          let a=vertex(j),b=vertex(j+2),d=vertex(j+1),e=vertex(j+4)
          // Here, the plane of the city pulls its inhabitants toward +Y.
          if(a.y<d.y){const bottom=a,last=b;a=d;b=e;d=bottom;e=last}
          const start=a.clone().lerp(b,.5),end=d.clone().lerp(e,.5)
          fit(crown?Finish.Crown:exchange?Finish.Exchange:Finish.Homes,start,b.clone().sub(a),
            end.sub(start),r(),e.distanceTo(d)/a.distanceTo(b),k)
        }
        if(crown||exchange)continue
        for(const sign of [-1,1]){
          const scale=drum||sign<0?1:.64
          fit(drum?Finish.Round:Finish.Octagon,p.clone().addScaledVector(sy,.5*sign).addScaledVector(sz,-.5*scale),
            sx.clone().multiplyScalar(scale),sz.clone().multiplyScalar(scale))
        }
      }
    })
  }
  return buildings
}

const stride=16
class Facades{
  private buffer:T.InstancedInterleavedBuffer
  private geometry=new T.InstancedBufferGeometry()
  readonly mesh:T.Mesh
  private next=0
  constructor(capacity:number,uniforms:Record<string,T.IUniform>,shader:string){
    const geo=this.geometry
    geo.setAttribute('position',new T.Float32BufferAttribute([-.5,0,0,.5,0,0,.5,1,0,-.5,1,0],3))
    geo.setIndex([0,1,2,0,2,3])
    const data=this.buffer=new T.InstancedInterleavedBuffer(new Float32Array(stride*capacity),stride)
    data.setUsage(T.DynamicDrawUsage)
    for(const [i,name] of ['aFoot','aWidth','aHeight','aService'].entries())
      geo.setAttribute(name,new T.InterleavedBufferAttribute(data,4,4*i))
    const mat=new T.ShaderMaterial({
      vertexShader,fragmentShader:[shadow,shell,shader].join('\n'),uniforms,
      transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetUnits:-3
    })
    this.mesh=new T.Mesh(geo,mat)
    this.mesh.frustumCulled=false;this.mesh.renderOrder=-6
  }
  add(f:Face){
    this.buffer.array.set(f.data,this.next++*stride)
  }
  finish(){
    this.mesh.visible=this.next>0
    this.geometry.instanceCount=this.next
    if(this.next){
      this.buffer.clearUpdateRanges()
      this.buffer.addUpdateRange(0,this.next*stride)
      this.buffer.needsUpdate=true
    }
    this.next=0
  }
}

// Hexagonal glazed coaches use the same running gear for a road or a lift.
// Even the taller double-deck cars fit under the 0.69 m pilot clearance.
function coach(){
  const points:number[]=[]
  const body=[[-.5,-.5],[.5,-.5],[.5,.06],[.32,.5],[-.32,.5],[-.5,.06]]
  const rib=(i:number,z:number)=>{
    const [x,y]=body[i%body.length]
    const inset=z>0?.18:.059
    return V(x,y,z-Math.sign(z)*(y+.5)*inset)
  }
  function tri(a:Vec,b:Vec,d:Vec){points.push(...a.toArray(),...b.toArray(),...d.toArray())}
  for(let i=0;i<body.length;i++){
    const a=rib(i,-.5),b=rib(i+1,-.5),d=rib(i,.5),e=rib(i+1,.5)
    tri(a,b,d);tri(d,b,e)
    if(i>0&&i<body.length-1){
      tri(rib(0,.5),d,e)
      tri(rib(0,-.5),b,a)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geo.computeVertexNormals()
  return geo
}

class Transit{
  readonly mesh:T.InstancedMesh
  constructor(u:Shared){
    const mat=new T.ShaderMaterial({vertexShader:cabVS,fragmentShader:cabFS,uniforms:u})
    const mesh=this.mesh=new T.InstancedMesh(coach(),mat,480)
    mesh.frustumCulled=false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(mesh.count*3),3).setUsage(T.DynamicDrawUsage)
    mesh.count=0
  }
  private draw(f:Face,fx:Effects,eye:Vec,x:number,y:number,sign:number,lift:boolean,seed:number,
    power:number,tint:Vec,width:number,height:number,length:number,coarse:boolean,east=false){
    const mesh=this.mesh
    base.copy(f.at).addScaledVector(f.right,x).addScaledVector(f.rise,y).addScaledVector(f.out,height*.5+.012)
    const d=base.distanceToSquared(eye)
    if(d>(coarse?11000:37000))return
    const fade=smooth(coarse?11000:37000,2000,d)
    const along=east?f.right:f.rise
    head.copy(base).addScaledVector(along,sign*length*.47)
    fx.point(head,tint,.27,.69*power*fade)
    head.addScaledVector(along,-sign*length*.94)
    fx.point(head,red,.17,.53*power*fade)
    if(mesh.count>=mesh.instanceMatrix.count||d>(coarse?1380:8200))return
    xAxis.copy(east?f.rise:f.right).multiplyScalar((east?sign:-sign)*width)
    yAxis.copy(f.out).multiplyScalar(height)
    zAxis.copy(along).multiplyScalar(sign*length)
    m.makeBasis(xAxis,yAxis,zAxis).setPosition(base)
    c.setRGB(seed,power,lift?1:0)
    mesh.setMatrixAt(mesh.count,m)
    mesh.setColorAt(mesh.count++,c)
  }
  // Two timed directions of travel. Every crossing receives northbound and
  // southbound vehicles together, then eastbound and westbound half a beat
  // later. The projected headlamps on the streets use the same phase.
  private deck(f:Face,g:Game,fx:Effects,eye:Vec,coarse:boolean){
    const reach=coarse?13:26
    if(f.out.dot(eye)-f.plane>reach)return
    const cx=head.copy(eye).sub(f.at).dot(f.right),cy=head.dot(f.rise)-.5*f.length
    const clock=g.age===1?.211:g.world*(g.age===0?.281:.414)
    for(let k=0;k<2;k++){
      const east=!!k,t=clock+.5*k,ph=t-Math.floor(t)
      const dx=east?11.75:7.31,dy=east?7.31:11.75
      const ix=Math.round((east?cy:cx)/dx),iy=Math.round((east?cx:cy)/dy)
      const across=Math.ceil(reach/dx),along=Math.ceil(reach/dy)
      for(let i=ix-across;i<=ix+across;i++)for(let j=iy-along;j<=iy+along;j++)for(const sign of [-1,1]){
        const lane=i*dx+.54*sign,road=dy*(j+ph*sign)
        const x=east?road:lane,y=east?lane:road
        if(Math.abs(x)>.5*f.width-.38||Math.abs(y)>.5*f.length-.38||(x-cx)**2+(y-cy)**2>reach*reach)continue
        const serial=(j-sign*Math.floor(t))*127+i*71+k*13
        const seed=.5+.5*Math.sin(serial)
        const power=g.age===1?.04+.15*(.5+.5*Math.sin(g.world*5+serial)):1
        this.draw(f,fx,eye,x,y+.5*f.length,sign,false,seed,power,g.age===2?arc:white,
          .284,.134,.624,coarse,east)
      }
    }
  }
  approach(f:Face,g:Game,fx:Effects,eye:Vec,coarse:boolean){
    const t=g.world
    if(f.kind===Finish.Crown){
      // Suspended tramcars follow the twenty-four actual collar facets.
      // Restoring the circuit keeps this line alive in its two later ages.
      const restored=g.stage>=2&&g.now-g.diverted>f.evac
      const state=restored?0:g.age,sign=Math.round(f.at.y)%2?-1:1
      const clock=state===1?0:t*(state===0?1.246:1.77)
      for(let k=0;k<3;k++){
        const a=f.offset+sign*(clock-.731*k/f.width)+f.at.y*.13
        const q=a-6*Math.floor(a/6)
        if(q>=1)continue
        const level=state===1?.044:1
        this.draw(f,fx,eye,(q-.5)*f.width,.322,sign,false,.741,level,state===2?arc:ice,.263,.131,.657,coarse,true)
      }
    }else if(f.kind===Finish.Roof&&f.length>18&&f.width>18){
      this.deck(f,g,fx,eye,coarse)
    }else if(f.rail){
      const saved=f.evac>0&&g.stage>=2&&g.now-g.diverted>f.evac
      const dark=g.age===1&&!saved
      const machine=g.age===2&&!saved
      const phase=f.seed*41+(dark?0:t)*(machine?6.12:3.76)/f.length
      const journey=.5+.5*Math.sin(phase)
      const y=.59+journey*(f.length-1.18)
      const sign=Math.cos(phase)>0?1:-1
      this.draw(f,fx,eye,0,y,sign,true,f.seed,dark?.07:1,machine?arc:amber,.29,.142,.62,coarse)
    }else if(f.kind===Finish.Freeway||f.kind===Finish.Tramway){
      const tram=f.kind===Finish.Tramway
      for(const sign of [-1,1]){
        for(let j=0;j<(tram?1:2);j++){
          const lane=tram?1.08:3.76+j*.84,spacing=tram?19:7.5+1.73*j
          const start=sign*(t*(tram?11.51:6.29+j*2.41)+j*1.43+4.186)-f.offset
          const first=start-Math.floor(start/spacing)*spacing
          for(let y=first;y<f.length;y+=spacing){
            const n=Math.round((start-y)/spacing)
            const seed=.5+.5*Math.sin(277.51*n+217*j)
            for(let k=0;k<(tram?3:1);k++){
              const at=y+(k-(tram?1:0))*1.14
              this.draw(f,fx,eye,sign*lane,at,sign,false,seed,1,tram?ice:white,tram?.46:.262,
                tram?.238:.122,tram?1.1:.55+seed*.17,coarse)
            }
          }
        }
      }
    }
  }
  finish(){
    const mesh=this.mesh
    mesh.visible=mesh.count>0
    if(!mesh.visible)return
    for(const b of [mesh.instanceColor!,mesh.instanceMatrix]){
      b.clearUpdateRanges()
      b.addUpdateRange(0,mesh.count*b.itemSize)
      b.needsUpdate=true
    }
  }
}

// The final scale change happens within a few metres of the wall. Projecting
// jambs, sunshades, conductor shoes and gantry rails catch the real key light
// and cast shadows onto the glass. Their furthest projection is 18 cm.
class Fittings{
  readonly parts:Swarm
  private selected:Face[]=[]
  private cap=0
  constructor(steel:T.ShaderMaterial){
    this.parts=new Swarm('block',steel,264)
  }
  consider(f:Face,eye:Vec,coarse:boolean){
    if(f.kind>=Finish.Roof&&f.kind<Finish.Freeway||f.kind===Finish.Keel)return
    head.copy(eye).sub(f.at)
    const y=head.dot(f.rise),width=f.width*(1.+(f.taper-1)*clamp(y/f.length))
    const dx=Math.max(0,Math.abs(head.dot(f.right))-.5*width)
    const dy=y-clamp(y,0,f.length)
    const d=dx*dx+dy*dy+head.dot(f.out)**2
    if(d>(coarse?121:729))return
    f.distance=d
    this.selected.push(f)
  }
  private blade(f:Face,x:number,y:number,z:number,w:number,h:number,d:number,id:M,lean=0){
    const b=this.parts
    if(b.count>=this.cap)return
    base.copy(f.at).addScaledVector(f.right,x).addScaledVector(f.rise,y).addScaledVector(f.out,z)
    xAxis.copy(f.right).multiplyScalar(w)
    yAxis.copy(f.rise).multiplyScalar(h).addScaledVector(f.right,lean)
    zAxis.copy(f.out).multiplyScalar(d)
    m.makeBasis(xAxis,yAxis,zAxis).setPosition(base)
    b.setMatrixAt(b.count,m)
    b.setColorAt(b.count++,c.setRGB(id,f.seed,.51))
  }
  private street(f:Face,level:number){
    const tram=f.kind===Finish.Tramway
    for(const sign of [-1,1]){
      const edge=sign*(f.width*.5-.105)
      this.blade(f,edge,.5*f.length,.04*level,.172,f.length,.081*level,M.Dark)
      this.blade(f,edge,.5*f.length,.103*level,.046,f.length,.048*level,M.Brass)
      this.blade(f,sign*(tram?.43:3.16),.5*f.length,.039*level,.086,f.length,.078*level,M.Rib)
      if(tram){
        for(const j of [-1,1])this.blade(f,1.08*sign+j*.22,.5*f.length,.013*level,.039,f.length,.025*level,M.Steel)
      }else if(level>.48){
        for(let i=1;i<9;i++){
          const t=f.length*i/9
          this.blade(f,edge,t,.112*level,.121,.098,.131*level,M.Dark)
          this.blade(f,edge,t,.174*level,.101,.076,.011*level,i%4?M.White:M.Amber)
        }
      }
    }
  }
  private glazing(f:Face,eye:Vec,coarse:boolean,level:number){
    const terminal=f.kind!==Finish.Homes
    const floors=Math.max(1,Math.round(f.length/(terminal?1.17:.92)))
    const pitch=f.length/floors
    const columns=(1+Number(f.rail))*Math.max(1,Math.round(f.width*(1+f.taper)*.5/
      ((terminal?1.84:1.31)*(1+Number(f.rail)))))
    const cy=head.copy(eye).sub(f.at).dot(f.rise)
    const span=coarse?4:11
    const begin=Math.max(0,Math.floor((cy-span)/pitch)),end=Math.min(floors,Math.ceil((cy+span)/pitch))
    const upper=level*(terminal?.152:.112)
    for(let j=begin;j<=end;j++){
      const y=clamp(pitch*j,.018,f.length-.018)
      const width=f.width*(1+(f.taper-1)*y/f.length)
      const blade=j%4===0||terminal
      const depth=blade?upper:upper*.37
      this.blade(f,0,y,depth*.48,width-.024,.034,depth,j%3?M.Rib:M.Brass)
      if(blade&&(terminal||!coarse))this.blade(f,0,y,depth,width-.052,.012,.009*level,M.Steel)
    }
    if(begin>=end)return
    const y=.5*(begin+end)*pitch,h=(end-begin)*pitch
    const width=f.width*(1+(f.taper-1)*y/f.length)
    for(let j=0;j<=columns;j++){
      if(j%2!==0&&(coarse||columns>11))continue
      const t=(j/columns-.5)*.992
      const lean=f.width*(f.taper-1)*h/f.length*t
      const thick=level*(j%3?.036:.069)
      this.blade(f,t*width,y,.48*thick,.036,h,thick,j%3?M.Dark:M.Steel,lean)
    }
    if(f.rail){
      for(const sign of [-1,1]){
        this.blade(f,sign*.164,y,.024*level,.035,h,.048*level,M.Brass)
      }
    }
  }
  finish(eye:Vec,coarse:boolean){
    this.cap=coarse?86:this.parts.instanceMatrix.count
    this.parts.reset()
    this.selected.sort((a,b)=>a.distance-b.distance)
    for(const f of this.selected){
      if(this.parts.count>=this.cap)break
      const level=Math.max(.014,smooth(coarse?121:729,coarse?4:77,f.distance))
      if(f.kind===Finish.Crown){
        for(const sign of [-1,1])this.blade(f,0,.322+.155*sign,.022*level,f.width,.029,.043*level,M.Brass)
      }else if(f.kind>=Finish.Freeway)this.street(f,level)
      else this.glazing(f,eye,coarse,level)
    }
    this.selected.length=0
    this.parts.visible=this.parts.count>0
    if(this.parts.visible)this.parts.push()
  }
}

export class Metropolis{
  readonly root=new T.Group()
  private buildings:Building[]
  private walls:Facades
  private decks:Facades
  private transit:Transit
  private trim:Fittings
  private saved={value:0}
  private observer={value:V()}
  private view=new T.Frustum()
  private combined=new T.Matrix4()
  constructor(steel:T.ShaderMaterial,u:Shared,city:T.Group,garden:T.Group){
    this.buildings=survey(city,garden)
    const uniforms={...u,uAlloy:steel.uniforms.uAlloy,uAtlas:steel.uniforms.uAtlas,
      uHomes:{value:districts()},uSaved:this.saved,uObserver:this.observer}
    let n=0,d=0
    for(const b of this.buildings)for(const f of b.faces)if(f.kind<Finish.Roof)n++;else d++
    this.walls=new Facades(n,uniforms,rooms)
    this.decks=new Facades(d,uniforms,streets)
    this.transit=new Transit(u)
    this.trim=new Fittings(steel)
    this.root.name='Vesper • boroughs'
    this.root.add(this.walls.mesh,this.decks.mesh,this.transit.mesh,this.trim.parts)
  }
  update(g:Game,fx:Effects,coarse:boolean,camera:T.PerspectiveCamera){
    this.root.visible=!g.beyond
    if(!this.root.visible)return
    this.saved.value=g.stage>=2?g.now-g.diverted:-1
    this.transit.mesh.count=0
    const eye=camera.position,observer=this.observer.value.copy(g.spatial?g.pos:eye)
    const planes=this.view.setFromProjectionMatrix(this.combined.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)).planes
    outer:for(const b of this.buildings){
      if(b.garden&&g.age!==0)continue
      const {p,radius}=b,d=eye.distanceToSquared(p)
      if(d>(radius+(coarse?218:1030))**2)continue
      if(coarse&&(d>b.cutoffSq||d>625&&radius*radius<d*.008*.008))continue
      const transit=d<(radius+(coarse?105:193))**2,close=d<(radius+(coarse?11:27))**2
      // Freeze the nearest fittings and the inhabitants' gaze to the centre
      // of the helmet. Parallax through the windows still uses each eye.
      if(g.spatial&&close&&g.spatial.front.dot(p)-g.spatial.front.dot(observer)>-radius){
        for(const f of b.faces)if(f.out.dot(observer)>f.plane)this.trim.consider(f,observer,coarse)
      }
      for(let j=0;j<6;j++)if(planes[j].distanceToPoint(p)<-radius)continue outer
      for(const f of b.faces){
        if(f.out.dot(eye)<f.plane)continue
        if(f.kind<Finish.Roof)this.walls.add(f)
        else this.decks.add(f)
        if(close&&!g.spatial)this.trim.consider(f,observer,coarse)
        if(transit)this.transit.approach(f,g,fx,observer,coarse)
      }
    }
    this.trim.finish(observer,coarse)
    this.transit.finish()
    this.walls.finish()
    this.decks.finish()
  }
}
