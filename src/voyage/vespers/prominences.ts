import * as T from 'three'
import type {Effects} from '../../fx'
import type {Game} from '../../game'
import type {FrameContext} from '../types'
import type {Vespers} from './sim'
import {V,Y,rng,smooth,tau} from '../../math'
import {place,AMBER,SEA,ACROSS,NORTH,ALONG} from './course'
import {N} from './kepler'
import vertex from './plume.vert'
import fragment from './plume.frag'

const tangent=V(),p=V(),prev=V(),tip=V()
const white=V(1.86,1.74,1.33),foam=V(.27,1.14,1.82)
const matrix=new T.Matrix4()

class Filaments {
  positions:number[]=[]
  tangents:number[]=[]
  info:number[]=[]
  indices:number[]=[]
  draw(curve:T.CubicBezierCurve3,width:number,amplitude:number,seed:number,flare:number,subdivisions=28){
    for(let i=0;i<=subdivisions;i++){
      const f=i/subdivisions,at=this.positions.length/3
      curve.getPoint(f,p)
      curve.getTangent(f,tangent)
      const w=width*(1+flare*f)*(.91+.19*Math.sin(f*12+seed*13))
      for(let j=-1;j<=1;j+=2){
        this.positions.push(p.x,p.y,p.z)
        this.tangents.push(tangent.x,tangent.y,tangent.z)
        this.info.push(w*j,f,seed,amplitude)
      }
      if(i>0)this.indices.push(at-2,at-1,at,at,at-1,at+1)
    }
  }
  create(ctx:FrameContext,type:number,label:string){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(this.positions,3))
    geo.setAttribute('tangentLine',new T.Float32BufferAttribute(this.tangents,3))
    geo.setAttribute('stream',new T.Float32BufferAttribute(this.info,4))
    geo.setIndex(this.indices)
    const material=new T.ShaderMaterial({
      uniforms:{...ctx.u,vKind:{value:type},vIntensity:{value:1}},
      vertexShader:vertex,fragmentShader:fragment,
      side:T.DoubleSide,forceSinglePass:true,transparent:true,
      blending:T.AdditiveBlending,depthWrite:false
    })
    const mesh=new T.Mesh(geo,material)
    mesh.name=label;mesh.frustumCulled=false;mesh.renderOrder=-4
    return mesh
  }
}

function sun(ctx:FrameContext){
  const threads=new Filaments()
  const random=rng(5291)
  for(let k=0;k<19;k++){
    const h=random(-.86,.86),w=Math.sqrt(1-h*h),angle=k*tau/19
    const dir=V(w*Math.cos(angle),h,w*Math.sin(angle))
    const side=V().crossVectors(dir,Y).normalize().applyAxisAngle(dir,random(0,tau))
    const out=V().crossVectors(side,dir)
    const start=(x:number,y:number,z:number)=>V().addScaledVector(dir,x).addScaledVector(side,y).addScaledVector(out,z)
    const height=k%3?random(.157,.48):random(.51,.71)
    const spread=random(.071,.17),wind=random(-.17,.17)
    for(let j=0;j<4;j++){
      const lane=spread*(1+.13*j)
      const offset=random(-.03,.03)
      const bend=j*.017
      const curve=new T.CubicBezierCurve3(
        start(.91,-lane,0),
        start(1+height+bend,-lane*1.56,wind+offset),
        start(1+height*.63+bend,lane*2.21,.41*wind+offset),
        start(.88,lane,0)
      )
      threads.draw(curve,j===0?.136:.045,j===0?.46:.78,random(),.16,23)
    }
  }
  return threads.create(ctx,0,'Chromosphere • coronal loops')
}

function limb(ctx:FrameContext){
  const threads=new Filaments()
  const random=rng(4631)
  for(let j=0;j<14;j++){
    const d=random(-.18,.18)
    const curve=new T.CubicBezierCurve3(
      V(-.08,.86,-.16),
      V(-1.33+d,2.58,.17+d*.49),
      V(-3.41,2.14+d,1.21+d*.52),
      V(-.83,.41,.041)
    )
    threads.draw(curve,j%4?.095:.27,j%4?.43:.19,random(),.13,38)
  }
  return threads.create(ctx,-1,'Coronal mass ejection')
}

function tide(ctx:FrameContext){
  const threads=new Filaments()
  const random=rng(9976)
  for(let j=0;j<31;j++){
    const offset=random(-84,84)
    const angle=j*2.37
    const drift=Math.cos(angle)*offset
    const curve=new T.CubicBezierCurve3(
      place(768+drift*.31,342+offset*.43,-56),
      place(800+drift,417+offset*.81,274),
      place(973+drift*1.63,243+offset*2.41,502),
      place(920+drift*3,-371+offset*.53,672+offset*1.97)
    )
    threads.draw(curve,j%6?random(5,42):93,j%6?random(.131,.45):.126,random(),1.16,29)
  }
  for(let j=0;j<16;j++){
    const offset=random(-79,79)
    threads.draw(new T.CubicBezierCurve3(
      place(1426,253+offset,-54),
      place(1558,387+offset,517),
      place(1674,221+offset,623),
      place(1480,-320+offset,831+2.17*offset)
    ),42,.087,random(),2.13,28)
  }
  return threads.create(ctx,1,'Tidal escape • the upper ocean')
}

function prisms(ctx:FrameContext){
  const threads=new Filaments()
  const random=rng(8761)
  for(let i=0;i<21;i++){
    const x=random(-710,-194),z=random(-1046,-104)
    const start=V(x,424,z)
    const end=V(x+381,-284,z+519)
    const p=start.clone().lerp(end,.31),q=start.clone().lerp(end,.69)
    threads.draw(new T.CubicBezierCurve3(start,p,q,end),random(13,81),random(.026,.12),random(),.49,8)
  }
  return threads.create(ctx,2,'Dust under the clerestory')
}

const spray=new T.CubicBezierCurve3(place(768,342,-5),place(800,417,274),place(973,243,502),place(920,-371,672))
const source=place(768,342,4)
function plumes(t:number,fx:Effects,intensity:number,coarse:boolean){
  const random=rng(31788)
  const n=coarse?593:1579
  for(let j=0;j<n;j++){
    const f=(random()+t*random(.034,.097))%1
    const angle=j*2.71+f*8.91
    const r=random(13,53)*(1+f*3)
    spray.getPoint(f,p)
    spray.getPoint(Math.min(1,f+.004),prev)
    tip.copy(ACROSS).multiplyScalar(r*Math.cos(angle)).addScaledVector(ALONG,r*Math.sin(angle))
    p.add(tip);prev.add(tip)
    const power=(.041+random()**4)*.73*intensity*(1-f)
    const color=j%3?f>.54?AMBER:foam:white
    fx.point(p,color,random(.57,3.91),power)
    if(j%2)fx.line(p,prev,color,.047*power,.32*power)
  }
  fx.point(source,SEA,121,intensity*.96)
  fx.point(source,white,37,intensity*.93)
  for(let i=0;i<7;i++){
    const r=(t*.077+i/7)%1
    for(let j=0;j<=96;j++){
      const theta=tau*j/96
      p.copy(source).addScaledVector(ACROSS,132*r*Math.sin(theta))
        .addScaledVector(ALONG,132*r*Math.cos(theta)).addScaledVector(NORTH,-4*r*r)
      if(j)fx.line(prev,p,SEA,intensity*.37*(1-r))
      prev.copy(p)
    }
  }
}

export class Prominences {
  root=new T.Group()
  solar
  arch
  spray
  light
  constructor(ctx:FrameContext,public m:Vespers){
    this.solar=sun(ctx)
    this.arch=limb(ctx)
    this.spray=tide(ctx)
    this.light=prisms(ctx)
    this.root.add(this.light,this.spray,this.solar,this.arch)
  }
  update(g:Game,fx:Effects,coarse:boolean){
    const {m,solar,arch,spray,light}=this
    light.visible=m.domain===0
    spray.visible=m.domain===1&&m.phase<5
    solar.visible=m.domain===2
    arch.visible=m.phase>=7&&m.phase<=9
    if(spray.visible){
      const strength=m.phase<4?1:1-smooth(.0,2.11,g.now-m.since)
      spray.material.uniforms.vIntensity.value=strength*.59
      plumes(g.world,fx,strength,coarse)
    }
    if(solar.visible){
      solar.position.copy(m.sun)
      solar.scale.setScalar(m.solarRadius)
      solar.rotation.y=m.orbit.time*.016
      if(arch.visible){
        arch.position.copy(m.sun)
        arch.scale.setScalar(m.zoom*(147+16*smooth(7,23,m.orbit.time-m.course.started)))
        arch.quaternion.setFromRotationMatrix(matrix.makeBasis(m.course.major,m.course.minor,N))
        arch.material.uniforms.vIntensity.value=smooth(1,7,m.orbit.time-m.course.started)
      }
    }
  }
}
