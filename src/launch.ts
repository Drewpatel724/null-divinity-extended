import * as T from 'three'
import {Form,detail} from './harbour-form'
import {Origami} from './voyage/shoal/origami'
import {airframe,Finish} from './aster-hull'
import {family} from './aster-crew'
import {sharedAlloy} from './metal'
import {launchPath,LaunchPose,type LaunchPath} from './launch-route'
import {V,smooth} from './math'
import type {Game} from './game'
import {shapes} from './forge'
import type {Shared} from './sky'
import type {Effects} from './fx'
import vertexShader from './shaders/launch.vert'
import surface from './shaders/launch.frag'
import monitor from './shaders/aster.glsl'
import crew from './shaders/crew.glsl'
import windscreen from './shaders/windscreen.frag'
import shadow from '../assets/aster.mesh'
import crewShadow from '../assets/aster-crew.mesh'

const materials=Object.entries(Finish)
  .filter(([,id])=>typeof id==='number')
  .map(([name,id])=>`const float AS_${name}=${id}.;`).join('\n')
const fragmentShader=surface.replace('// ASTER_MONITOR',monitor)
  .replace('// ASTER_CREW',crew).replace('// ASTER_MATERIALS',materials)

type Vec=T.Vector3
const P=V(),brass=Finish.Brass,ice=Finish.Ice
const iceLight=V(.21,1.08,1.98),emberLight=V(1.91,1.16,.47)

function hull(){
  const f=new Form(),glass=new Form()
  airframe(f,glass)
  const plating=f.vertexCount
  f.level('far')
  for(const [x,y,k] of [[-.252,.324,1.13],[.116,.209,.964]]){
    f.part(Finish.Carbon,shapes.gem,V(x,y,.229),V(.219,.281,.214).multiplyScalar(k))
    f.box(Finish.Cloth,V(x,y-.337*k,.17),V(.293,.468,.184).multiplyScalar(k))
  }
  f.level('near')
  const first=f.vertexCount
  family(f,glass)
  const solid=f.geometry(),part=solid.attributes.section
  // Negative rig addresses carry the shell's baked occlusion. Keep the
  // integer joint for the suits and store their shading in its fraction.
  // During modelling a changed mesh remains usable before a fresh bake.
  if(plating===shadow.length){
    for(let i=0;i<plating;i++)part.setY(i,-shadow[i]/255)
  }
  if(f.vertexCount-first===crewShadow.length){
    for(let i=first;i<f.vertexCount;i++)part.setY(i,part.getY(i)+crewShadow[i-first]/1020)
  }
  return [solid,glass.geometry()]
}

// The foil has been folded a little tighter to clear the curved glass.
// Swing the cord about its roof hook and turn the crane about its crown.
// Sampling both motions at dawn keeps successive visits and both eyes aligned.
class Keepsake extends T.Group {
  private readonly swivel=new T.Group()
  private readonly bird=new Origami()
  constructor(exterior:T.ShaderMaterial){
    super()
    this.name='Interval • The returned paper bird'
    // Hang behind the sweep of the child’s arm as it rises for the wave.
    this.position.set(.642,.486,.061)
    const cord=new Form()
    cord.pipe(brass,V(0,.012,0),V(0,-.023,0),.018,.011)
    cord.pipe(Finish.Trim,V(0,-.017,0),V(0,-.394,0),.0039)
    cord.part(brass,shapes.gem,V(0,-.356,0),V(.018,.029,.018))
    cord.part(ice,shapes.gem,V(0,-.378,0),V(.013,.014,.013))
    this.swivel.position.y=-.391
    this.bird.scale.setScalar(.782)
    this.bird.position.set(.009,-.055,0).multiplyScalar(this.bird.scale.x)
    this.swivel.add(this.bird)
    this.add(new T.Mesh(cord.geometry(),exterior),this.swivel)
  }
  swing(dawn:number,motion:number,roll:number){
    const w=dawn*4.946
    const lean=.084*motion*Math.sin(w-.6)
    this.rotation.set(.047*Math.sin(.931*w)*motion,0,lean-.368*roll)
    this.swivel.rotation.set(.359+.078*motion*Math.sin(.63*w),
      .169+.214*motion*Math.sin(.376*w),-.096+.063*motion*Math.sin(w-.94),'YXZ')
    this.bird.fold(-.083+.035*motion*Math.cos(w-1.36))
  }
}

export class Launch extends T.Group {
  private readonly motion=new T.Vector4()
  private readonly reach=new T.Vector4()
  private readonly inverse=new T.Quaternion()
  private lastPassengerTime=-Infinity
  private path?:LaunchPath
  private readonly pose=new LaunchPose()
  private readonly surface
  private readonly canopy
  private readonly exterior
  private keepsake?:Keepsake
  private delivered=false
  constructor(u:Shared){
    super()
    this.name='Interval • Aster dispatch'
    const [hullGeo,glassGeo]=hull()
    const uniforms={...u,uAlloy:{value:sharedAlloy()},uGreeting:{value:this.motion},uReach:{value:this.reach},
      uAsterClock:{value:-1},uWitness:{value:V()},uReply:{value:0},
      uPilotOrigin:{value:V()},uPilotBasis:{value:new T.Matrix3()}}
    const exterior=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,side:T.DoubleSide})
    const glass=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader:windscreen,side:T.DoubleSide,
      transparent:true,depthWrite:false,forceSinglePass:true})
    this.exterior=exterior
    this.surface=hullGeo
    this.canopy=new T.Mesh(glassGeo,glass)
    this.add(new T.Mesh(hullGeo,exterior),this.canopy)
  }
  // Sample just once as the clock starts. A hand-flown approach can
  // have any heading, and a portrait display has its open sky above the
  // orb. Subsequent free flight never pulls the launch with the viewer.
  arrive(g:Game,focal:T.Vector2){
    this.carry(g.journey.paperBird)
    this.path=launchPath(g,focal)
    this.lastPassengerTime=-Infinity
  }
  carry(bird:boolean){
    this.delivered=bird
    if(this.delivered&&!this.keepsake){
      this.keepsake=new Keepsake(this.exterior)
      this.add(this.keepsake)
    }
  }
  update(dawn:number,motion:number,fx:Effects,viewer:Vec,coarse:boolean,override?:LaunchPose,greeting?:number,response=0){
    if(override)this.pose.copy(override)
    else this.path?.sample(dawn,motion,this.pose)
    this.exterior.uniforms.uAsterClock.value=override?dawn:-1
    this.exterior.uniforms.uReply.value=response
    this.visible=this.pose.visible
    if(!this.visible){this.lastPassengerTime=-Infinity;return}
    const {scale}=this.pose
    const t=greeting??this.pose.time
    this.position.copy(this.pose.position)
    this.quaternion.copy(this.pose.quaternion)
    this.scale.setScalar(scale)
    this.updateMatrix()
    // Both eyes and the water reflection share a gaze target. During a
    // stop the observer can still move while the passenger's eyes cannot.
    if(this.lastPassengerTime!==dawn){
      this.lastPassengerTime=dawn
      this.exterior.uniforms.uWitness.value.copy(viewer).sub(this.position)
        .applyQuaternion(this.inverse.copy(this.quaternion).invert()).divideScalar(scale)
    }
    const near=this.position.distanceToSquared(viewer)<(coarse?17:26)**2
    if(near&&!coarse){
      // The ship is static in stasis, the observer is not. The pilot's
      // centre and forward axis stay put when the sea camera reflects.
      const uniforms=this.exterior.uniforms
      uniforms.uPilotOrigin.value.copy(viewer)
      uniforms.uPilotBasis.value.copy(uniforms.uLook.value)
    }
    this.canopy.visible=near
    if(this.keepsake){
      this.keepsake.visible=this.delivered&&near
      if(this.keepsake.visible)this.keepsake.swing(dawn,motion,this.pose.roll)
    }
    detail(this.surface,near)
    const salute=smooth(8.74,9.73,t)*(1-smooth(12.13,13.283,t))
    const look=smooth(7.96,9.027,t)*(1-smooth(13.04,14.29,t))
    // Lead with the eyes, transfer weight into the harness, and let the
    // elbow reverse before the wrist. Sample the pose from the passenger's
    // own clock so a reflection or second eye never advances a spring.
    const cycle=5.51*(t-9.661)
    const phase=cycle+.138*Math.sin(cycle-.64)
    const envelope=salute*(1-smooth(11.87,12.43,t))
    const wave=envelope*Math.sin(phase)
    const dip=smooth(8.52,8.84,t)*(1-smooth(8.84,9.32,t))
    const lean=smooth(8.86,9.67,t)*(1-smooth(11.91,13.29,t))
    const focus=smooth(7.73,8.43,t)*(1-smooth(13.23,14.32,t))
    this.reach.set(envelope*Math.sin(phase+.52),envelope*Math.sin(phase-.33),lean-.51*dip,focus)
    const drive=1-.864*smooth(21.4,24.04,t)*(1-smooth(28,30.5,t))
    this.motion.set(salute,wave,look,drive)
    for(const side of [-1,1]){
      P.set(-1.062,.062,.601*side).applyMatrix4(this.matrix)
      fx.point(P,iceLight,.408*scale,.42*drive)
      P.set(-1.724,-.257,.421*side).applyMatrix4(this.matrix)
      fx.point(P,iceLight,.384*scale,.36*drive)
      if(near){
        // The core in each bell sheds a short, optically thin jet. Sample
        // Aster's clock so stasis, reverse and both eyes agree on its phase.
        const spread=.191+.022*motion*Math.sin(dawn*6.61+side)
        for(let i=1;i<=7;i++){
          const t=i/7
          const wave=1.+.21*motion*Math.sin(dawn*8.23-t*7.04+side*.38)
          P.set(-1.719-spread*t*drive,-.257,.421*side).applyMatrix4(this.matrix)
          fx.point(P,iceLight,(.265-.141*t)*scale,.18*drive*(1.-t*t)*wave)
        }
      }
      P.set(1.539,-.256,.291*side).applyMatrix4(this.matrix)
      fx.point(P,emberLight,.18*scale,.39)
    }
    P.set(-.879,1.008,0).applyMatrix4(this.matrix)
    fx.point(P,emberLight,.296*scale,.32+.633*Math.pow(.5+.5*Math.sin(3.602*dawn),7))
  }
}
