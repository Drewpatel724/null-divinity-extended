import * as T from 'three'
import type {Cuff} from './voyage/penumbra/cuff'
import {metal} from './metal'
import {irisPivot,echoWrist,ECHO_SCALE} from './trajectory'
import {joints,echoFinger} from './echo-joints'
import {readPose,type Reading} from './dial'
import {Instrument} from './instrument'
import {Gauntlet,taper} from './gauntlet'
import {Forge,Mat as M,Part,q,Shape,Swarm,shapes} from './forge'
import {Shared} from './sky'
import {V,tau,clamp} from './math'

const face=q(Math.PI/2),side=q(0,0,Math.PI/2)
type Bone={local:T.Object3D,parts:Part[],fast?:Part[]}
type Pose={cuff?:Cuff,reply?:number,rest?:number,inspect?:number,reading?:Reading,now:number,opening:number,fall:number,power:number,grip:number,fire:number,speed:number,strafe:number,
  recoil:number,heat:number,shots:number,banked:number,surge:number,turnX:number,turnY:number,rewind:boolean,motion:number}
function palm(s:T.ShaderMaterial){
  const f=new Forge(s,967)
  // Flexible palm and a set of overlapping dorsal plates.
  f.put('shell',M.Leather,V(0,49,0),V(88,103,34),q(0,0,Math.PI))
  f.put('shell',M.Black,V(0,47,6),V(82,98,29),q(0,0,Math.PI))
  for(const k of [-1,1]){
    f.put('shell',M.Steel,V(k*35,45,6),V(13,82,21),q(.04,.14*k,-k*.15))
    f.put('nail',M.Black,V(k*30,49,14),V(19,68,13),q(.09,.26*k,-k*.14))
    f.beam(V(k*29,19,17),V(k*36,68,19),1.9,M.Gold,'cable')
    f.beam(V(k*31,25,17),V(k*36,64,18),.9,M.Neon,'cable')
    f.put('nail',M.Dark,V(k*23,31,19),V(17,57,7),q(.06,.22*k,-k*.21))
    f.beam(V(k*10,0,16),V(k*21,77,22),4,M.Brass,'shaft')
    f.beam(V(k*9,0,16),V(k*21,77,22),1.8,M.Cyan,'shaft')
    for(let i=0;i<5;i++)f.box(M.Black,V(k*(24+i*.32),29+i*4,22),V(8,1.95,2.9),q(.05,.3*k,-.46*k))
  }
  for(let i=0;i<4;i++){
    const x=(i-1.5)*21.5
    const tilt=(1.5-i)*.11
    f.put('nail',i===2?M.Steel:M.Dark,V(x*.78,69,19),V(19,52,11),q(.06,0,tilt))
    f.put('shell',M.Black,V(x*.96,87,13),V(20,29,18),q(-.19,0,tilt*.5))
    f.put('nail',M.Steel,V(x*.95,86,21),V(17,21,6.7),q(-.15,0,tilt*.52))
    f.box(M.Black,V(x*.94,86,24),V(4.7,13,1.6),q(-.15,0,tilt*.52))
    f.box(M.Cyan,V(x*.94,88.5,25),V(1.52,6,1),q(-.15,0,tilt*.52),1.66)
  }
  // Recessed pupil, brass retainer and ceramic bezel.
  for(const [shape,mat,z,w,h] of [
    ['shaft',M.Black,22,59,7],['drum',M.Brass,25,49,5],['drum',M.Steel,27,45,5],
    ['drum',M.Black,30,41,4],['drum',M.Gold,31,36.5,2],['drum',M.Glass,32,34,3],
    ['torus',M.Neon,34,29,29],['drum',M.Black,33,23,2.7],['shaft',M.Dark,34,19,2.4],
    ['drum',M.Cyan,35,12,1.7],['gem',M.White,36,8,4]
  ] as [Shape,M,number,number,number][]){
     const flat=shape==='torus'||shape==='gem'
     f.put(shape,mat,V(-1,50,z),flat?V(w,w,h):V(w,h,w),flat?q():face,1.68)
  }
  for(let i=0;i<16;i++){
    const a=tau*i/16
    f.box(i%4?M.Black:M.Cyan,V(Math.cos(a)*19-1,Math.sin(a)*19+50,32.4),V(i%4?2:6,1.4,1.4),q(0,0,a))
    if(i%2===0){
      f.put('shaft',M.Dark,V(Math.cos(a)*23-1,Math.sin(a)*23+50,28.6),V(3.4,3,3.4),face)
      f.put('shaft',M.Gold,V(Math.cos(a)*23-1,Math.sin(a)*23+50,30.2),V(1.9,.6,1.9),face)
    }
  }
  f.put('shell',M.Dark,V(-36,31,-4),V(32,59,37),q(-.35,-.07,.54))
  f.put('drum',M.Black,V(0,3,0),V(67,33,48))
  for(let i=0;i<7;i++){
    f.put('sleeve',i===0?M.Brass:M.Dark,V(0,8-i*5),V(69-i*.51,3.5,49-i*.37))
    if(i===3)f.put('sleeve',M.Cyan,V(0,6-i*5),V(68,1.65,48))
  }
  f.put('flute',M.Black,V(0,-98,-3),V(115,162,89))
  f.put('shell',M.Dark,V(0,-100,13),V(106,158,62))
  f.put('nail',M.Black,V(0,-85,34),V(74,153,24))
  for(let i=0;i<3;i++){
    f.put('shaft',[M.Gold,M.Black,M.Steel][i],V(0,-21-i*6),V(89+2*i,5.8,64+2*i))
  }
  for(const k of [-1,1]){
    f.put('nail',M.Steel,V(k*32,-84,28),V(25,109,29),q(.1,0,k*.12))
    f.put('nail',M.Brass,V(k*29,-79,40),V(7.5,93,8),q(-.08,0,k*.1))
    f.beam(V(k*25,-145,47),V(k*19,-32,37),3,M.Neon,'cable')
    f.beam(V(k*14,-153,48),V(k*11,-33,37),1.4,M.Gold,'cable')
    for(let i=0;i<6;i++)f.box(M.Leather,V(k*41,-48-7*i,25),V(13,4,18),q(.25,.28*k,.6*k))
  }
  f.put('nail',M.Neon,V(0,-82,47),V(4,55,4))
  return f.list
}

function phalanx(s:T.ShaderMaterial,l:number,w:number,index:number,thumb=false){
  const f=new Forge(s,24+index)
  const last=index===2
  // Exposed knuckle axle. Each joint has its own pivot.
  f.put('bar',M.Leather,V(),V(w*.87,w*1.01,w*.87),side)
  for(const k of [-1,1]){
    f.put('bar',M.Brass,V(k*w*.495),V(w*.58,w*.085,w*.58),side)
    f.put('shaft',M.Black,V(k*w*.553),V(w*.377,w*.036,w*.377),side)
    f.put('shaft',M.Steel,V(k*w*.58),V(w*.206,w*.038,w*.206),side)
  }
  f.put('shell',M.Leather,V(0,l*.47,-1),V(w*.87,l*1.09,w*.81))
  f.put(last?'nail':'shell',M.Black,V(0,l*.51,1.2),V(w*1.02,l*.87,w*.92))
  f.put(last?'nail':'shell',M.Steel,V(0,l*.52,w*.392),V(w*.92,l*.79,w*.43),q(-.044))
  f.put('shell',M.Dark,V(0,l*.49,w*.547),V(w*.66,l*.68,w*.175),q(-.044))
  f.put('nail',M.Black,V(0,l*.45,w*.621),V(w*.32,l*.54,w*.08))
  f.box(thumb?M.Amber:M.Cyan,V(0,l*.45,w*.67),V(w*.09,l*.36,w*.061),q(-.06),last?1.4:.94)
  f.put('sleeve',M.Gold,V(0,l*.22,0),V(w*1.05,1.6,w*1.04))
  for(const k of [-1,1]){
    f.beam(V(k*w*.42,l*.17,-w*.15),V(k*w*.41,l*.88,-w*.14),w*.134,M.Gold,'cable')
    f.beam(V(k*w*.435,l*.19,w*.11),V(k*w*.45,l*.8,w*.08),w*.079,M.Steel,'cable')
  }
  if(last){
    f.put('nail',M.Dark,V(0,l*.834,-w*.08),V(.9*w,l*.49,.85*w),q(-.25))
    f.put('nail',M.Gold,V(0,l*.834,w*.29),V(.57*w,l*.41,.29*w),q(-.25))
    f.box(M.Neon,V(0,l*.87,w*.421),V(.22*w,l*.12,1),q(-.25))
  }
  return f.list
}

// At distant or reduced rendering sizes the fingers retain all 15 pivots
// while the recessed fasteners and the smallest axles drop out.
const cheaper:Partial<Record<Shape,T.BufferGeometry>>={
  shell:new T.CylinderGeometry(.51,.55,1,4,1,false,Math.PI/4).scale(1.24,1,1.27),
  nail:new T.CylinderGeometry(.37,.54,1,4,1,false,Math.PI/4).scale(1.32,1,1.31),
  bar:shapes.shaft,drum:shapes.shaft,torus:new T.TorusGeometry(.5,.019,3,24),gem:shapes.jewel
}
export class Hand{
  coarse=false
  coarsePrev=false
  root=new T.Group()
  bones:Bone[]=[]
  fingers:T.Object3D[][]=[]
  aperture=new T.Group()
  meshes=new Map<Shape,Swarm>()
  private bind?:(low:boolean)=>void
  private reflected=new T.Matrix4()
  constructor(public side:number,mat:T.ShaderMaterial,public scene:T.Object3D,glove?:Gauntlet){
    const group=new T.Group()
    group.scale.x=side
    scene.add(group)
    this.bones.push({local:this.root,parts:palm(mat)})
    for(const [i,a] of joints.entries()){
      const chain:T.Object3D[]=[]
      for(let j=0;j<3;j++){
        const pivot=new T.Object3D()
        if(!j)pivot.position.set(a[0],a[1],a[2])
        else pivot.position.set(0,a[j+2],0)
        ;(j?chain[j-1]:this.root).add(pivot)
        this.bones.push({local:pivot,parts:phalanx(mat,a[j+3],a[6]*taper[j],j,i===4)})
        chain.push(pivot)
      }
      this.fingers.push(chain)
    }
    const halo=new Forge(mat)
    for(let i=0;i<3;i++){
      const a=i*tau/3
      halo.box(M.Cyan,V(Math.cos(a)*10.5,Math.sin(a)*10.5,0),V(1.65,7,1.1),q(0,0,a))
    }
    this.root.add(this.aperture)
    this.aperture.position.set(...irisPivot)
    this.bones.push({local:this.aperture,parts:halo.list})
    const counts=new Map<Shape,number>()
    for(const b of this.bones){
      b.fast=b.parts.filter(part=>{
        const size=part.size,w=Math.max(size.x,size.y,size.z)
        if(part.mat===M.Cyan||part.mat===M.Neon||part.mat===M.Amber||part.mat===M.White||part.mat===M.Gold&&w>23)return true
        if(w<13.1||part.shape==='cable')return false
        if(part.shape==='bar'&&size.y<3)return false
        if(b.local!==this.root&&part.shape==='shell'&&part.mat===M.Leather)return false
        if(b.local!==this.root&&part.shape==='nail'&&part.mat===M.Black&&size.x<7)return false
        return true
      })
      if(!glove)for(const a of b.parts)counts.set(a.shape,(counts.get(a.shape)||0)+1)
    }
    if(glove){this.bind=glove.bind(group,this.bones,side);return}
    for(const [key,n] of counts){
      const m=new Swarm(key,mat,n)
      this.meshes.set(key,m);group.add(m)
    }
  }
  update(p:Pose,aspect:number,pose?:T.Matrix4|null,parallax=0){
    const right=this.side>0,t=p.now+(right?0:1.32)
    const grip=(right?.14:1)*p.grip
    const fire=right?p.fire:0,reach=clamp(.46*p.power+.42*grip+.39*fire)
    const moving=p.speed*.55+p.surge*.41
    const recoil=right?p.recoil*p.motion:0
    const hold=right?.0:.83*clamp(p.banked/4)
    const lift=.5+.5*Math.sin(t*1.68)
    const motion=p.motion
    // Frame-relative wrist anchoring. Do not stretch the hand on portrait screens.
    const scale=Math.min(1,aspect*.843)
    const x=Math.min(357*aspect/1.78,263*aspect-71*scale)+(right?8:-5)*scale
    const y=-266+scale*(1+lift*6*motion+(right?0:8))
    this.root.position.set(x+(19*moving-52*reach+6*Math.sin(t)*motion)*scale,
      y+scale*(reach*57-p.fall*46-moving*39+fire*13-(1-p.opening)*28),
      -493+(p.surge*39-reach*45-fire*15+(right?0:12))*scale)
    this.root.position.x+=this.side*(p.strafe*14+p.turnX*17)*motion
    this.root.position.y-=(p.rest??0)*scale*(right?138:142)
    this.root.position.y+=p.turnY*14*motion+scale*(recoil*17+hold*19)
    this.root.position.z+=scale*(recoil*33-hold*21)
    this.root.position.x-=scale*(recoil*7.4+hold*15)
    this.root.scale.setScalar(scale)
    const inspect=right||pose||!p.inspect?0:p.inspect
    const curl=clamp(.097+.56*inspect+.19*moving+.18*(1-p.opening)+.42*grip-.105*p.power-.12*fire+(right?.07:0))
    this.root.rotation.set((right?-.45:-.28)-.36*moving-.19*fire+.19*p.power+Math.sin(t*1.4)*.03*motion,
      .17-.14*reach+(right?.09:-.14)+.09*Math.cos(t*.8)*motion,(right?.64:.48)+.19*reach-.06*p.surge+.058*Math.cos(t*.9)*motion,'ZXY')
    this.root.rotation.x+=recoil*.217+hold*.135
    const line=!right&&!pose&&motion>0?p.cuff:undefined
    const effort=motion*(1-inspect)
    if(line){
      // The mirrored left forearm leans into the load. At separation
      // the detent releases, rebounds and settles before the fingers do.
      const brace=effort*line.travel,impact=effort*line.shock
      this.root.position.x-=scale*(32*brace+18*impact+11*line.side*brace)
      this.root.position.y+=scale*(37*brace-13*impact)
      this.root.position.z+=scale*(32*impact-23*brace)
      this.root.rotation.x+=.14*brace+.185*impact
      this.root.rotation.z+=.21*brace+.32*impact-.09*line.side*brace
      this.root.rotation.y+=.15*line.side*brace
    }
    if(right&&p.reply&&!pose){
      // A hand returned to the small passenger on the other side of the glass.
      const f=p.reply,arc=Math.sin(6.28*t)*motion
      this.root.position.x-=scale*f*(x*.54+15*arc)
      this.root.position.y+=scale*f*127
      this.root.position.z+=scale*f*79
      this.root.rotation.z-=f*(.48-.18*arc)
      this.root.rotation.x+=.37*f
    }
    this.aperture.rotation.z=p.now*(2+reach*5)+recoil*.32+(right?p.shots%12*Math.PI/6:hold)
    this.aperture.position.z=irisPivot[2]+(recoil*3.7+hold*1.92)
    this.aperture.scale.setScalar(1+(right?p.heat*.16:hold*.21))
    for(let i=0;i<4;i++){
      const f=this.fingers[i]
      const squeeze=line?effort*line.tendons[i]*(.163+.051*i):0
      const a=curl+(i>1?i*.056:0)+Math.sin(t*1.7+i)*.035*motion+squeeze
      const spread=[.34,.094,-.18,-.48][i]
      f[0].rotation.set(.069-a*.67-.058*i,.051*(1.5-i),spread*(1.18-.74*curl+p.power*.46),'ZXY')
      // The index braces against the discharge while the other fingers
      // close in sequence. Each joint retains its own independent pivot.
      const stagger=right?fire*[-.19,.17,.46,.59][i]+recoil*.072:hold*(i*.061+.062)
      f[0].rotation.x-=stagger*.58
      f[0].rotation.z-=spread*squeeze*.76
      f[1].rotation.x=-a*1.12-.04-stagger*1.3
      f[2].rotation.x=-a*.83-.06-stagger*.84
    }
    const thumb=this.fingers[4]
    thumb[0].rotation.set(-.24-curl*.2,-.66,.995-curl*.31,'ZXY')
    thumb[1].rotation.set(.31,-.19,-.23+curl*.17)
    thumb[2].rotation.set(-.11-curl*.34,.18,-.16)
    if(line)thumb[1].rotation.z+=effort*.18*line.tendons[2]
    if(inspect>0)readPose(this.root,aspect,inspect,p.now,motion)
    if(pose){
      // The left mesh is mirrored by its parent. Reflect both frame and
      // handedness around the tracked wrist without an improper quaternion.
      this.reflected.copy(pose)
      if(this.side<0){
        const e=this.reflected.elements
        e[1]*=-1;e[2]*=-1;e[3]*=-1;e[4]*=-1;e[8]*=-1;e[12]*=-1
      }
      this.reflected.decompose(this.root.position,this.root.quaternion,this.root.scale)
      this.root.rotateX(.06*recoil)
    }else if(parallax){
      this.root.position.x+=parallax*this.side
    }
    this.flush()
  }
  echo(t:number,reach:number,jam=0){
    // The opponent carries a pair of the player's own articulated hands,
    // now some thirty metres from wrist to fingertip.
    echoWrist(reach,this.root.position,this.root.quaternion)
    this.root.scale.setScalar(ECHO_SCALE)
    this.aperture.rotation.z=t*(2.4+reach)
    for(let i=0;i<5;i++){
      const a=this.fingers[i]
      echoFinger(i,t,reach,jam,a[0].rotation,a[1].rotation,a[2].rotation)
    }
    this.flush(jam)
  }
  private flush(jam=0){
    this.root.updateMatrixWorld()
    if(this.bind){this.bind(this.coarse);return}
    for(const m of this.meshes.values())m.reset()
    if(this.coarse!==this.coarsePrev){
      this.coarsePrev=this.coarse
      for(const [key,m] of this.meshes)m.geometry=(this.coarse&&cheaper[key])||shapes[key]
    }
    for(const {local,parts,fast} of this.bones)for(const part of this.coarse?fast!:parts){
      const mesh=this.meshes.get(part.shape)!
      mesh.part(part,local.matrixWorld)
      if(jam>.001&&(part.mat===M.Cyan||part.mat===M.White||part.mat===M.Neon)){
        const id=mesh.count-1
        mesh.instanceColor!.setXYZ(id,jam>.82?M.Black:M.Fire,part.variation,(1-jam)*1.27)
      }
    }
    for(const m of this.meshes.values())m.push()
  }
}
export class Hands{
  camera=new T.PerspectiveCamera(56,1,5,1200)
  scene=new T.Scene()
  hands:Hand[]
  private readonly instrument:Instrument
  private readonly sweep=new T.Vector2(-1,-1)
  constructor(u:Shared){
    const mat=metal(u,true)
    // Share the live counter even when the dial is below the frustum.
    // Its glow still reaches the inside of the cuff.
    mat.uniforms.uCuffSweep={value:this.sweep}
    const glove=new Gauntlet(mat,joints,cheaper)
    this.hands=[new Hand(-1,mat,this.scene,glove),new Hand(1,mat,this.scene,glove)]
    this.instrument=new Instrument(this.scene,mat)
  }
  update(p:Pose,aspect:number){
    this.sweep.set(p.reading?.lightAge??-1,p.reading?.arrival??-1)
    if(aspect!==this.camera.aspect){this.camera.aspect=aspect;this.camera.updateProjectionMatrix()}
    for(const hand of this.hands)hand.update(p,aspect)
    this.instrument.update(this.hands[0].root.matrixWorld,p.reading,p.inspect??0,false,this.hands[0].coarse)
  }
  updateEye(p:Pose,projection:T.Matrix4,wrists:[T.Matrix4|null,T.Matrix4|null],eyeOffset:number){
    this.sweep.set(p.reading?.lightAge??-1,p.reading?.arrival??-1)
    // Perspective asymmetry and physical interocular separation are the
    // same as the world pass. Convert metre clip planes into millimetres.
    this.camera.projectionMatrix.copy(projection)
    this.camera.projectionMatrix.elements[14]*=1000
    this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert()
    this.camera.aspect=-1
    for(const [k,hand] of this.hands.entries())hand.update(p,1.5,wrists[k],-eyeOffset*1000)
    this.instrument.update(this.hands[0].root.matrixWorld,p.reading,0,!!wrists[0],this.hands[0].coarse)
  }
  // The visor and canopy use the same animated hand as the foreground.
  // Reduce it to a palm, a luminous bore and five moving capsules. Inputs
  // in millimetres, reflected scene in metres, no second camera render.
  visitor(u:Shared){
    const hand=this.hands[1],out=u.uVisitor.value
    const project=(v:T.Vector3,m:T.Matrix4)=>{
      v.applyMatrix4(m).multiplyScalar(.001).applyMatrix3(u.uLook.value).add(u.uEye.value)
    }
    project(out[0].set(0,45,0),hand.root.matrixWorld)
    project(out[1].set(0,0,0),hand.aperture.matrixWorld)
    for(let j=0;j<5;j++){
      const bones=hand.fingers[j]
      project(out[2+j*2].setScalar(0),bones[0].matrixWorld)
      project(out[3+j*2].set(0,joints[j][5],0),bones[2].matrixWorld)
    }
  }
  render(renderer:T.WebGLRenderer){
    this.instrument.prepare(renderer,this.camera,this.scene,this.hands[0].coarse)
    renderer.clearDepth()
    renderer.render(this.scene,this.camera)
  }
}
