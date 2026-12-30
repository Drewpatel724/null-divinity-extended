import * as T from 'three'
import type {Game} from '../../game'
import type {Effects} from '../../fx'
import type {FrameContext} from '../types'
import type {Vespers} from './sim'
import {V,X,Y,Z,basis,rng,mix,smooth,tau} from '../../math'
import {Forge,Mat,Swarm,q,spin} from '../../forge'
import {AMBER,SEA,DANGER} from './course'
import {N,EX} from './kepler'
import sky from './sky.frag'
import foil from './foil.frag'
import vertex from './foil.vert'

const petals=16
const a=V(),b=V(),end=V(),position=V(),origin=V(),axis=V(),scale=V(),east=V()
const turn=new T.Quaternion(),pitch=new T.Quaternion(),twist=new T.Quaternion(),mat=new T.Matrix4()
const white=V(2.11,1.77,1.62),frost=V(.09,.51,1.32)

function leaf(){
  const pos:number[]=[],uv:number[]=[],index:number[]=[]
  for(let j=0;j<=14;j++){
    for(let i=0;i<=8;i++){
      const u=i/8,v=j/14,s=u*2-1
      const h=(1-.36*smooth(.82,1,v))*(.77+.23*smooth(.0,.13,v))
      const x=s*(7.1+17.3*v)*h
      const y=89*v-4.48*s*s*v
      const z=(s*s-1)*2.2*v+v*v*7.5-2.13*Math.sin(v*Math.PI)
      pos.push(x,y,z)
      uv.push(u,v)
      const k=i+j*9
      if(i*j)index.push(k-10,k-9,k,k,k-1,k-10)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

function machinery(ctx:FrameContext){
  const hot=Mat.Amber,gold=Mat.Gold,pale=Mat.Porcelain
  const shell=new Forge(ctx.steel,366),engine=new Forge(ctx.steel,475)
  const h=new Forge(ctx.steel),l=new Forge(ctx.steel)
  h.box(Mat.Dark,V(0,33),V(8.74,11.4,6))
  h.box(Mat.City,V(0,33,3),V(6,5.4,2))
  h.put('flute',Mat.Steel,V(0,38,2),V(2.31,9,2.81))
  h.put('bar',gold,V(0,37.3),V(3,11.4,3),q(0,0,Math.PI*.5))
  h.put('shaft',pale,V(0,37.3),V(4.2,4.03,4.2),q(0,0,Math.PI*.5))
  h.box(hot,V(0,31,4),V(4.93,.19,.76))
  h.box(Mat.White,V(0,35,4),V(2.21,.13,.76))
  for(const sign of [-1,1]){
    h.put('flute',gold,V(3*sign,32,4),V(.81,6.14,.81))
    h.beam(V(1*sign,31,3),V(4.93*sign,44,-1),.48,Mat.Brass)
    h.box(pale,V(3.73*sign,32,2.11),V(.69,8.13,2.79))
    h.box(Mat.Black,V(3.88*sign,37.3,0),V(.59,3.93,3.93))
  }
  shell.band(V(),31.5,6.36,4.5,Mat.Rib,undefined,64)
  shell.band(V(),28.3,1.41,4.36,gold,undefined,72)
  shell.band(V(0,0,3),32.3,.36,.22,hot,undefined,96,.86)
  shell.band(V(0,0,4),35.6,.24,.22,Mat.White,undefined,80,.78)
  shell.band(V(0,0,4),27.7,.51,.62,pale,undefined,72)
  shell.band(V(0,0,-6),36.7,.84,1.17,Mat.Brass,undefined,72)
  for(let i=0;i<petals;i++){
    const angle=i*tau/petals
    shell.stamp(h,V(),spin(Z,angle))
    shell.beam(V(0,31,-6).applyAxisAngle(Z,angle),V(0,40,0).applyAxisAngle(Z,angle+.1),.69,pale)
  }
  l.box(Mat.Black,V(0,25.1),V(3.95,6,3.76))
  l.box(Mat.Gold,V(0,24.9,2.02),V(2.02,4.84,.52))
  l.box(Mat.White,V(0,22.5,2.35),V(1.26,.31,.34))
  l.beam(V(-1.33,25,2),V(-3.46,26,3),.47,Mat.Steel)
  for(let i=0;i<32;i++)engine.stamp(l,V(),spin(Z,i*tau/32))
  engine.band(V(),25.4,3.41,3.6,Mat.Steel,undefined,64)
  engine.band(V(0,0,1),23.4,.51,1.81,Mat.Cyan,undefined,64)
  engine.band(V(0,0,1),21.9,.49,.77,gold,undefined,64)
  const cell=new Forge(ctx.steel)
  cell.put('orb',Mat.Gold,V(),V(19,19,19))
  cell.put('torus',hot,V(),V(25,25,25))
  cell.put('torus',Mat.Porcelain,V(),V(21,21,21))
  cell.put('orb',Mat.White,V(0,0,4),V(13,13,13))
  cell.band(V(),17,.51,.8,hot,undefined,36,.91)
  for(let i=0;i<8;i++){
    const a=tau*i/8
    cell.beam(V(0,8).applyAxisAngle(Z,a),V(0,21).applyAxisAngle(Z,a+.18),.41,Mat.Brass)
  }
  return {shell:shell.bake('Heliostat • brass gimbal'),engine:engine.bake('Rotation brake'),cell:cell.bake('Furnace')}
}

export class Mirror {
  root=new T.Group()
  disk=new T.Group()
  gears
  leaves
  shutters
  fingers
  aperture
  seed:number[]=[]
  constructor(ctx:FrameContext,public m:Vespers,light:T.Vector3){
    this.gears=machinery(ctx)
    this.aperture=new T.Mesh(new T.CircleGeometry(23.18,64),new T.ShaderMaterial({
      uniforms:{...ctx.u,vAxis:{value:m.axis},vDomain:{value:2},vPole:{value:N},vEquator:{value:EX}},
      defines:{WINDOW:1},
      vertexShader:`varying vec2 vUV;
        varying vec3 vPortal;
        void main(){
          vUV=uv;
          vPortal=(modelMatrix*vec4(position,1.)).xyz;
          gl_Position=projectionMatrix*viewMatrix*vec4(vPortal,1.);
        }`,
      side:T.DoubleSide,fragmentShader:sky
    }))
    this.aperture.name='Image of the coming orbit'
    this.aperture.position.z=-7
    this.root.add(this.aperture)
    const film=new T.ShaderMaterial({
      uniforms:{...ctx.u,uAlloy:ctx.steel.uniforms.uAlloy,vDirection:{value:light},vHeat:{value:0}},
      vertexShader:vertex,fragmentShader:foil,side:T.DoubleSide
    })
    const rnd=rng(79314)
    this.leaves=new T.InstancedMesh(leaf(),film,petals)
    this.leaves.name='The heliostat • silver petals'
    this.leaves.frustumCulled=false
    this.leaves.instanceMatrix.setUsage(T.DynamicDrawUsage)
    for(let i=0;i<petals;i++){
      this.leaves.setColorAt(i,new T.Color().setRGB(rnd(),rnd(),rnd()))
      this.seed.push(rnd())
    }
    this.shutters=new Swarm('shell',ctx.steel,12)
    this.fingers=new Swarm('block',ctx.steel,129)
    this.disk.add(this.gears.shell,this.gears.engine,this.gears.cell,this.leaves,this.shutters,this.fingers)
    this.root.add(this.disk)
  }

  update(g:Game,fx:Effects){
    const m=this.m,mini=m.domain===2
    if(!(this.root.visible=m.phase>=2&&m.phase<=9))return
    const {root,disk,gears,leaves,fingers,shutters}=this
    const t=g.world
    const unfold=m.phase<4?0:mini?1:smooth(.04,1.28,g.now-m.since)
    this.aperture.visible=!mini&&unfold>.003
    this.aperture.scale.setScalar(unfold)
    const fire=m.phase===3&&m.open>.63,lock=m.phase<4
    const hit=1-smooth(.02,.71,g.now-m.shotAt)
    const heat=lock?(fire?1:hit*.54):mini?m.tug*.81+(m.inWindow?.65:.12):1
    const size=mini?m.planetRadius*.00249:1
    const open=lock?m.open:1
    root.scale.setScalar(size)
    if(mini){
      // A companion in a high orbit. Let the reflector face its pilot,
      // but never move it through Ione when the observer goes behind.
      root.position.copy(m.sail)
      axis.subVectors(g.pos,root.position).normalize()
      if(axis.lengthSq()<.1)axis.copy(N)
    }else{
      root.position.copy(m.lens)
      axis.copy(m.axis)
    }
    root.quaternion.copy(basis(axis))
    disk.rotation.z=t*.113
    gears.engine.rotation.z=-t*.917
    gears.engine.visible=!mini
    gears.cell.position.z=-17
    gears.cell.scale.setScalar(1-unfold)
    gears.cell.visible=!mini&&unfold<.99
    gears.cell.rotation.z=.86*t
    shutters.reset();fingers.reset()
    leaves.material.uniforms.vHeat.value=heat
    leaves.count=petals
    for(let i=0;i<petals;i++){
      const ang=tau*i/petals
      const seed=this.seed[i]
      const broken=i===1||i===6||i===7||i===13
      const tilt=(i%2?.23:-.13)+(broken?.77*seed+.33:0)+.063*Math.cos(.57*t+7*i)
      const flap=mix(tilt,-.23+.032*Math.cos(.41*t+9*i),unfold)
      turn.setFromAxisAngle(Z,ang)
      origin.set(0,37,0).applyQuaternion(turn)
      pitch.setFromAxisAngle(X,flap)
      twist.setFromAxisAngle(Y,mix(broken?.85*seed:.27*seed,.084,unfold))
      turn.multiply(pitch).multiply(twist)
      scale.set(.986,mix(broken?.71:1,1,unfold),1)
      leaves.setMatrixAt(i,mat.compose(origin,turn,scale))
      for(let j=-1;j<=1;j++){
        if(mini&&j)continue
        a.set(6.42*j,1,1.37).applyQuaternion(turn).add(origin)
        b.set(15.74*j,85*scale.y,8.4).applyQuaternion(turn).add(origin)
        end.lerpVectors(a,b,.5)
        const length=b.distanceTo(a)
        pitch.setFromUnitVectors(Y,position.subVectors(b,a).normalize())
        fingers.draw(j?Mat.Brass:Mat.Porcelain,end,position.set(j?.48:.72,length,.51),pitch)
        if(!mini){
          fingers.draw(j?Mat.White:Mat.Amber,b,position.set(.72,2.27,.68),pitch,seed,heat+.21)
          a.copy(b).applyQuaternion(disk.quaternion).applyQuaternion(root.quaternion).add(root.position)
          fx.point(a,j?frost:AMBER,6.2,.28+heat*1.13)
        }
      }
    }
    leaves.instanceMatrix.needsUpdate=true
    if(!mini){
      for(let i=0;i<12;i++){
        const a=i*tau/12+t*.93+.56*open
        turn.setFromAxisAngle(Z,a)
        origin.set(0,10.74+21.39*open,-1.6-.38*(i%3)).applyQuaternion(turn)
        pitch.copy(turn).multiply(twist.setFromAxisAngle(Z,.171+.381*open))
        shutters.draw(i%2?Mat.Rib:Mat.Dark,origin,scale.set(10.32,23.22,1.48),pitch,i/12)
        b.set(2.11,-1.96,.791).applyQuaternion(pitch).add(origin)
        fingers.draw(Mat.Brass,b,scale.set(1.31,16.6,.21),pitch)
        b.set(.18,-1.74,.83).applyQuaternion(pitch).add(origin)
        fingers.draw(fire?Mat.Amber:Mat.Steel,b,scale.set(.46,16.1,.17),pitch)
      }
      east.set(0,0,1).applyQuaternion(root.quaternion)
      for(let i=0;i<18;i++){
        const ang=i*tau/18+t*.93
        a.set(Math.sin(ang)*22,Math.cos(ang)*22,3.2).applyQuaternion(root.quaternion).add(root.position)
        fx.point(a,lock?fire?AMBER:DANGER:SEA,8.21,.33+.73*heat)
      }
      b.copy(root.position).addScaledVector(east,-6)
      if(fire){
        fx.point(b,AMBER,104,1.42)
        fx.point(b,white,38,3.41)
      }else if(unfold>0){
        fx.point(b,SEA,109,1.14*unfold*(1-unfold))
        fx.point(b,white,35,1.63*unfold*(1-unfold))
      }else if(hit){
        fx.point(b.copy(root.position).addScaledVector(east,13),DANGER,73,hit*1.43)
      }
    }else{
      fx.point(root.position,m.inWindow?AMBER:SEA,27*size*4,.51+2*heat)
    }
    fingers.push();shutters.push()
  }
}
