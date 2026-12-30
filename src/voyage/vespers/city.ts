import * as T from 'three'
import type {Game} from '../../game'
import type {Effects} from '../../fx'
import type {FrameContext} from '../types'
import type {Vespers} from './sim'
import {V,Y,Z,basis,rng,smooth,tau} from '../../math'
import {Forge,Mat,q,spin} from '../../forge'
import {AMBER,BEACON,IONE,SEA,VIEW,place,spires} from './course'
import {cityShadows,type Borough} from './estuary'
import {Bridges} from './bridges'
import windows from './windows.frag'
import tower from './windows.vert'
import orb from './beacon.frag'
import shell from './planet.vert'

const p=V(),end=V(),point=V(),side=V(),white=V(2.16,1.98,1.14)
const rot=new T.Quaternion(),centre=V()
const radial=(x:number,y:number,a:number)=>V(x*Math.sin(a),y,x*Math.cos(a))
const shape=()=>{
  const g=new T.BufferGeometry(),xyz:number[]=[],uv:number[]=[]
  const ends=[[-.5,-.34],[-.34,-.5],[.34,-.5],[.5,-.34],[.5,.34],[.34,.5],[-.34,.5],[-.5,.34]]
  for(let i=0;i<8;i++){
    const [x,z]=ends[i],[u,v]=ends[(i+1)%8]
    const s=i*.5,t=s+(i%2?.68:.23)
    xyz.push(x,0,z,x*.86,1,z*.86,u,0,v,
      u,0,v,x*.86,1,z*.86,u*.86,1,v*.86,
      u*.86,1,v*.86,x*.86,1,z*.86,0,1,0)
    uv.push(s,0,s,1,t,0,t,0,s,1,t,1,t,1,s,1,0,0)
  }
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.computeVertexNormals()
  return g
}

function lighthouse(ctx:FrameContext){
  const {steel}=ctx
  const building=new Forge(steel,513)
  const steelBlue=Mat.Glass,brite=Mat.Brass,warm=Mat.Amber
  building.put('drum',Mat.City,V(0,-69),V(36,76,36))
  building.put('dish',steelBlue,V(0,-37),V(36,49,36))
  building.put('drum',Mat.Porcelain,V(0,-23),V(40,1.1,40))
  building.put('dish',Mat.Rib,V(0,-21),V(35,1.9,35))
  building.put('drum',Mat.Black,V(0,-19),V(29,1,29))
  building.put('drum',warm,V(0,-18.3),V(28,.34,28))
  building.put('dish',Mat.Porcelain,V(0,-16),V(19,4,19))
  const core=new T.Mesh(new T.SphereGeometry(5.47,48,32),new T.ShaderMaterial({
    uniforms:ctx.steel.uniforms,vertexShader:shell,fragmentShader:orb
  }))
  core.position.copy(BEACON)
  core.name='Ione • signal lamp'
  for(let i=0;i<12;i++){
    const a=tau*i/12,o=spin(Y,a)
    building.put('flute',Mat.Porcelain,radial(17,-61,a),V(3.6,81,5),o)
    building.beam(radial(19.5,-28,a),radial(26,-2,a),.94,brite)
    building.beam(radial(25.8,-2,a),radial(29,3,a),.61,warm)
    building.beam(radial(16,-26,a),radial(25,-8,a),1.26,Mat.Dark)
    building.put('shaft',Mat.Window,radial(19.4,-47,a),V(.44,37,.44),o)
    building.beam(radial(19.5,-29,a),radial(19.5,-29,a+tau/12),.84,brite)
    if(i%3===0){
      building.beam(radial(13,-26,a),radial(18,-7,a),.95,Mat.Porcelain)
      building.put('spire',brite,radial(18,-6,a),V(1.4,6,1.4),o)
    }
  }
  const halo=new Forge(steel,139)
  for(const j of [-1,1]){
    halo.band(V(0,0,j*1.17),11,.63,.32,brite,undefined,56)
    halo.band(V(0,0,j*1.17),10.64,.12,.12,warm,undefined,56,.63)
  }
  halo.band(V(),12.7,.12,.12,brite,undefined,57)
  for(let i=0;i<24;i++){
    const a=tau*i/24
    const orient=spin(Z,a)
    halo.put('block',i%3?Mat.White:Mat.Cyan,V(0,11,0).applyQuaternion(orient),V(.12,i%3?.75:4.74,.21),orient)
    halo.put('block',Mat.Gold,V(0,11.23,0).applyQuaternion(orient),V(.32,.41,2.84),orient)
  }
  const foot=building.bake('Daybreak • City tower')
  foot.position.copy(BEACON)
  const up=V().subVectors(BEACON,IONE).normalize()
  foot.quaternion.setFromUnitVectors(Y,up)
  const orbit=halo.bake('The first light')
  orbit.position.copy(BEACON)
  return {foot,orbit,core}
}

export class City {
  root=new T.Group()
  shade=cityShadows()
  bridges
  lantern
  neighbours
  skyline
  flashes:T.Vector3[]=[]
  lamps:{at:T.Vector3,up:T.Vector3,delay:number,stride:number,speed:number}[]=[]
  rail:{a:T.Vector3,b:T.Vector3,rate:number,phase:number}[]=[]
  coarse=0
  constructor(ctx:FrameContext,towns:Borough[],public m:Vespers,light:T.Vector3,phase:T.IUniform<number>){
    const random=rng(38841)
    this.shade.cast(1074,13,22,105)
    this.bridges=new Bridges(ctx)
    this.root.add(this.bridges.root)
    const windowsShader=new T.ShaderMaterial({
      uniforms:{...ctx.u,vDirection:{value:light},vMorning:{value:0},vBeacon:{value:m.beacon},vTide:phase},
      vertexShader:tower,fragmentShader:windows
    })
    const mesh=this.skyline=new T.InstancedMesh(shape(),windowsShader,2790)
    mesh.name='Ione • Terraced lights along the islands'
    const up=V(),at=V(),size=V(),matrix=new T.Matrix4(),colour=new T.Color()
    let i=0
    const block=(s:number,x:number,w:number,h:number,d:number,az:number,start=-.92)=>{
      const anchor=place(s,x,start,at)
      this.shade.cast(s,x,.53*Math.max(w,d),h+start)
      up.subVectors(anchor,IONE).normalize()
      rot.setFromUnitVectors(Y,up).multiply(spin(Y,az))
      mesh.setMatrixAt(i,matrix.compose(anchor,rot,size.set(w,h,d)))
      mesh.setColorAt(i++,colour.setRGB(random(),random(),random()))
    }
    const crown=new Forge(ctx.steel,13152)
    for(const [s,x,h,r,style] of spires){
      const shell=new Forge(ctx.steel)
      const a=random(-.2,.82)
      block(s,x,r*1.62,h*.82,r*1.7,a)
      block(s,x,r*1.2,h*.167,r*1.2,a,h*.801)
      shell.put('spire',Mat.Brass,V(0,h*.983),V(.91,h*.13,.91))
      for(let k=0;k<4;k++){
        const z=a+k*tau/4
        const b=radial(r*.92,h*.037,z)
        const t=radial(r*.66,h*.856,z)
        shell.beam(b,t,r*.184,Mat.Porcelain)
        shell.beam(radial(r*.868,h*.679,z),radial(r*.59,h*.982,z),.52,Mat.Amber)
        if(style)shell.beam(radial(r*.94,h*.57,z),radial(r*.87,h*.734,z),1.31,Mat.Gold)
      }
      for(const k of [.32,.61,.81]){
        shell.put('shaft',Mat.Dark,V(0,h*k),V(2.14*r,1.35,2.14*r),spin(Y,a))
        shell.put('shaft',style?Mat.Amber:Mat.Cyan,V(0,h*k+.93),V(2*r,.33,2*r),spin(Y,a))
      }
      // The roofs carry a different sun vane for the two families
      // of towers. The fins lower the apparent centre of gravity.
      for(const sign of [-1,1]){
        const bend=style?.87:.57
        shell.beam(V(sign*r*.81,h*.26,0),V(sign*r*.46,h*.93,0),r*.19,Mat.Steel)
        shell.beam(V(sign*r*.91,h*.18,0),V(sign*r*.72,h*.71,0),r*.16,Mat.Brass)
        shell.put('flute',Mat.City,V(sign*r*.86,h*bend*.5,0),V(r*.39,h*bend,r*.54))
        shell.put('spire',Mat.Gold,V(sign*r*.59,h*.927,0),V(.89,h*.17,.89))
        shell.box(Mat.Window,V(sign*r*.91,h*.54,-r*.347),V(.26,h*.16,.41))
        shell.beam(V(sign*r*1.67,2,0),V(sign*r*.94,h*.37,0),r*.143,Mat.Porcelain)
      }
      if(style){
        const cant=q(Math.PI*.5,0,.21)
        shell.put('torus',Mat.Gold,V(0,h*.86,0),V(2.41*r,2.41*r,2.41*r),cant)
      }else{
        shell.put('flute',Mat.Dark,V(0,h*.905,0),V(1.47*r,.11*h,1.47*r))
        shell.put('shaft',Mat.Amber,V(0,h*.952,0),V(1.39*r,.47,1.39*r))
      }
      crown.stamp(shell,place(s,x,0),rot.setFromUnitVectors(Y,up))
      this.flashes.push(place(s,x,h*1.046))
    }
    for(let pass=0;pass<2;pass++){
      for(let j=0;j<towns.length;j++){
        const {s,x,r,grid}=towns[j]
        const count=(j<20?pass?43:39:pass?4:3)
        for(let k=0;k<count;k++){
          const a=random(0,tau),b=random(.03,.73)
          const along=s+Math.sin(a)*r*b,across=x+Math.cos(a)*r*b
          const w=random(1.1,4.7),h=random(3,26)*(1.-b*.74)
          block(along,across,w,h,random(2.13,6.84),grid)
          if(k%17===2)this.flashes.push(place(along,across,h-1))
        }
      }
      mesh.count=i
      if(!pass)this.coarse=mesh.count
    }
    mesh.computeBoundingSphere()
    this.neighbours=mesh.count
    for(let i=0;i<26;i++){
      const t=towns[i%18],s=towns[(i+3)%18]
      for(let j=0;j<4;j++)this.rail.push({
        a:place(t.s+random(-45,45),t.x+random(-48,48),random(15,44)),
        b:place(s.s+random(-45,45),s.x+random(-48,48),random(21,49)),
        phase:random(),rate:random(.023,.077)
      })
    }
    this.lantern=lighthouse(ctx)
    for(let i=0;i<457;i++){
      const x=random(-354,354),s=random(923,1614)
      const at=place(s,x,random(6,48)),up=V().subVectors(at,IONE).normalize()
      this.lamps.push({at,up,delay:random(0,.24)+.61*at.distanceTo(BEACON)/496,stride:random(3,29),speed:random(51,134)})
    }
    this.root.add(this.lantern.foot,this.lantern.orbit,this.lantern.core,mesh,crown.bake('The solar columns'))
  }

  update(g:Game,fx:Effects,coarse:boolean){
    const m=this.m
    if(!(this.root.visible=m.domain===1))return
    this.root.quaternion.copy(m.frame)
    this.skyline.count=coarse?this.coarse:this.neighbours
    this.skyline.material.uniforms.vMorning.value=+(m.phase>=10)
    const t=g.world
    this.bridges.update(t,m,fx,coarse)
    const dawn=m.phase>=10
    const age=m.complete?g.now-m.since:0
    const {orbit,core}=this.lantern
    core.rotation.y=-.39*t
    core.rotation.x=.36*Math.cos(.63*t)
    core.scale.setScalar(1+.24*smooth(.0,1.3,age))
    orbit.quaternion.copy(basis(side.copy(VIEW).negate(),Y)).multiply(spin(Z,t*.53))
    orbit.scale.setScalar(1+2.8*smooth(0,1.81,age))
    centre.copy(BEACON).applyQuaternion(m.frame)
    const call=dawn?1+.64*Math.cos(4.37*t)+smooth(0,.83,age):.41
    fx.point(centre,AMBER,12,1.64*call)
    fx.point(centre,SEA,42,.36*call)
    fx.point(centre,white,101,.11*call)
    side.subVectors(BEACON,IONE).normalize().applyQuaternion(m.frame)
    if(dawn){
      p.copy(centre).addScaledVector(side,68+221*smooth(0,.87,age))
      fx.line(centre,p,SEA,.74*call,.01)
      for(let i=0;i<124;i++){
        const a=7.7*(i%7)+t*.71,b=(i/124+t*.14)%1
        end.copy(centre).lerp(p,b)
        point.set(Math.cos(a),Math.sin(a),0).applyQuaternion(orbit.quaternion).applyQuaternion(m.frame)
        end.addScaledVector(point,(2.47+age*5.31)*(1-b))
        fx.point(end,i%3?AMBER:SEA,i%3?.64:1.36,1.41*(1-b))
      }
    }
    // The first answer travels through the city lights. As it passes,
    // each district sends up a small lantern of its own.
    if(age>0){
      for(let j=0;j<(coarse?217:this.lamps.length);j++){
        const {at,up,delay,speed,stride}=this.lamps[j]
        const local=age-delay
        if(local<=0)continue
        const h=(Math.sqrt(1+local*2)-1)*speed
        p.copy(at).addScaledVector(up,h)
        p.x+=stride*Math.sin(local*.81+stride)
        end.copy(p).addScaledVector(up,-2.41)
        p.applyQuaternion(m.frame);end.applyQuaternion(m.frame)
        const lamp=j%3?AMBER:SEA
        const bright=smooth(.0,.32,local)*(.67+.27*Math.sin(local*1.91+j))
        fx.line(end,p,lamp,0,bright)
        fx.point(p,lamp,3.71,bright*1.21)
      }
    }
    for(let i=0;i<this.flashes.length;i++){
      const h=this.flashes[i]
      const ring=age?1-smooth(0,86,Math.abs(h.distanceTo(BEACON)-age*496)):0
      const pulse=.28+1.73*Math.pow(.5+.5*Math.cos(t*2.38+i*8.44),6)
      p.copy(h).applyQuaternion(m.frame)
      fx.point(p,i%4?AMBER:SEA,i<12?6.17:2.4,pulse)
      if(ring)fx.point(p,SEA,47,ring*1.47)
    }
    for(let i=0;i<this.rail.length;i++){
      const {a,b,phase,rate}=this.rail[i]
      const f=(t*rate+phase)%1
      p.lerpVectors(a,b,f).applyQuaternion(m.frame)
      end.lerpVectors(a,b,f-.011).applyQuaternion(m.frame)
      fx.line(end,p,AMBER,.023,.89)
      fx.point(p,i%3?white:SEA,2,1.7)
    }
  }
}
