import * as T from 'three'
import type {Game} from './game'
import type {Actions} from './flight'
import {pivot} from './dial'
import {clamp,V,Y} from './math'

// All tracking spaces are right handed. The helmet, tracking origin and
// rendered eyes use metres. Only the workshop models of the gauntlets use mm.
export type TrackedHand={wrist:T.Matrix4,ray:T.Matrix4}
export type Extremities=[TrackedHand|null,TrackedHand|null]
export type EyeFrame={
  camera:T.PerspectiveCamera
  offset:number
  hands:[T.Matrix4|null,T.Matrix4|null]
  output:T.WebGLRenderTarget
  overlay:T.Scene
}
const forward=V(),p=V(),turn=new T.Quaternion(),noScale=V(1,1,1)
const axis=(n=0)=>Number.isFinite(n)?clamp(n,-1,1):0
const slope=(n:number)=>Math.sign(n)*clamp((Math.abs(n)-.159)/.841)
const pair=(side:Gamepad|undefined,i:number)=>side?.buttons[i]
export function manualMatrix(camera:T.PerspectiveCamera,pose:T.Matrix4,projection?:ArrayLike<number>){
  camera.matrix.copy(pose)
  camera.matrix.decompose(camera.position,camera.quaternion,noScale)
  camera.updateMatrixWorld(true)
  if(projection){
    camera.projectionMatrix.fromArray(projection)
    const e=camera.projectionMatrix.elements
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    camera.aspect=e[5]/e[0]
    camera.fov=2*Math.atan(1/e[5])*180/Math.PI
  }
}
export function lensParams(camera:T.PerspectiveCamera,focal:T.Vector2,center:T.Vector2){
  const e=camera.projectionMatrix.elements
  focal.set(1/e[0],1/e[5])
  center.set(e[8]/e[0],e[9]/e[5])
}

// A snap only fires on a new deflection, with hysteresis. Looking away
// from a lock never rotates the room and reaching for it never leans the eye.
export class TrackedPilot{
  private raw=0
  private block=0
  private latched=false
  private centered=true
  private initialized=false
  private prior=0
  private stickMask=0
  left?:Gamepad
  right?:Gamepad
  step=0
  private steering={forward:0,strafe:0,lift:0}
  private held=new Set<string>()
  active=false
  update(left?:Gamepad,right?:Gamepad){
    const keys=['Mouse2','ShiftLeft','KeyR','KeyF','Pause','Mouse0','KeyG','KeyT','KeyE','KeyQ']
    const binding=[0,1,3,4,5]
    this.left=left;this.right=right
    const old=this.raw
    this.raw=0;this.step=0
    this.held.clear()
    const edges:string[]=[]
    const connected=(left?1:0)|(right?2:0)
    const reacquired=this.initialized?connected&~this.prior:0
    this.stickMask=(this.stickMask&connected)|reacquired
    this.active=!!(left&&right)
    for(let i=0;i<keys.length;i++){
      const button=pair(i<5?left:right,binding[i%5])
      if(!button)continue
      const bit=1<<i
      if(button.pressed||button.value>((old&bit)?.27:.6))this.raw|=bit
    }
    if(reacquired&1)this.block|=this.raw&31
    if(reacquired&2)this.block|=this.raw&992
    this.initialized=true
    this.prior=connected
    this.block&=this.raw
    for(let i=0;i<keys.length;i++){
      const bit=1<<i
      if(!(this.raw&bit)||this.block&bit)continue
      this.held.add(keys[i])
      if(!(old&bit))edges.push(keys[i])
    }
    const x=axis(left?.axes[2]),y=axis(left?.axes[3]),z=axis(right?.axes[3])
    const yaw=axis(right?.axes[2])
    if(Math.hypot(x,y)<.27)this.stickMask&=~1
    if(Math.abs(z)<.27&&Math.abs(yaw)<.35)this.stickMask&=~2
    if(Math.abs(yaw)<.35)this.latched=false
    if(!this.centered&&Math.hypot(x,y,z)<.27&&Math.abs(yaw)<.35)this.centered=true
    if(!this.latched&&Math.abs(yaw)>.71&&Math.abs(yaw)>Math.abs(z)&&this.centered&&!(this.stickMask&2)){
      this.step=Math.sign(yaw)*Math.PI/6
      this.latched=true
    }
    this.steering.strafe=this.centered&&!(this.stickMask&1)?slope(x):0
    this.steering.forward=this.centered&&!(this.stickMask&1)?-slope(y):0
    this.steering.lift=this.centered&&!(this.stickMask&2)&&Math.abs(z)>Math.abs(yaw)?-slope(z):0
    return edges
  }
  merge(a:Actions){
    const {strafe,forward,lift}=this.steering
    a.strafe=clamp(a.strafe+strafe,-1,1);a.forward=clamp(a.forward+forward,-1,1)
    a.lift=clamp(a.lift+lift,-1,1)
    a.boost||=this.held.has('ShiftLeft');a.focus||=this.held.has('KeyG')
    a.absorb||=this.held.has('KeyE');a.grab||=this.held.has('Mouse2')
    a.fire||=this.held.has('Mouse0');a.rewind||=this.held.has('KeyR');a.fast||=this.held.has('KeyT')
  }
  clear(){
    this.block=this.raw;this.held.clear();this.step=0;this.latched=true;this.centered=false
    this.steering.strafe=this.steering.forward=this.steering.lift=0
  }
  cue(kind:string,enabled:boolean){
    if(!enabled||!this.active)return
    const hand=kind==='loan'||kind==='grip'||kind==='throw'?this.left:kind==='fire'||kind==='hit'?this.right:null
    const both=kind==='drain'||kind==='stasis'||kind==='hurt'||kind==='break'
    if(!hand&&!both)return
    for(const pad of both?[this.left,this.right]:[hand]){
      const motor=(pad as any)?.hapticActuators?.[0] as GamepadHapticActuator|undefined
      try{void motor?.pulse?.(both?.4:.24,both?110:40)?.catch(()=>{})}catch{}
    }
  }
}
const handTurn=new T.Matrix4().makeRotationX(-Math.PI*.5+.17)
const brace=new T.Matrix4().makeTranslation(0,-49,-4)
export class TrackingSpace{
  private root=new T.Matrix4()
  yaw=0
  head=new T.PerspectiveCamera(80,1,.035,11000)
  eye=new T.PerspectiveCamera(80,1,.035,11000)
  front=V(0,0,-1)
  side=V(1,0,0)
  private physical=V()
  private old=V()
  private calibrated=false
  private transformed=new T.Matrix4()
  private relative=new T.Matrix4()
  private palm=[new T.Matrix4(),new T.Matrix4()]
  private wrists=[new T.Matrix4(),new T.Matrix4()]
  private tracked=[false,false]
  output:[T.Matrix4|null,T.Matrix4|null]=[null,null]
  private offsets={front:this.front,right:this.side,fire:V(),grip:V(),reading:false}
  private dial=new T.Matrix4()
  private lineOfSight=V()
  get spatial(){return this.offsets}
  reset(){this.calibrated=false}
  update(g:Game,pose:T.Matrix4,hands:Extremities,snap=0){
    this.physical.setFromMatrixPosition(pose)
    if(!this.calibrated){
      forward.set(0,0,-1).transformDirection(pose)
      this.yaw=g.yaw-Math.atan2(forward.x,-forward.z)
      this.old.copy(this.physical)
      this.calibrated=true
    }
    if(g.active)this.yaw+=snap
    turn.setFromAxisAngle(Y,-this.yaw)
    // Physical motion goes through the same suit collision radius as normal
    // thrust. Begin a new baseline on tracking reset to avoid world jumps.
    p.subVectors(this.physical,this.old).applyQuaternion(turn)
    if(g.active&&p.lengthSq()<.81)g.pos.add(p)
    this.old.copy(this.physical)
    const root=this.root
    root.makeRotationFromQuaternion(turn)
    root.setPosition(p.copy(this.physical).applyQuaternion(turn).negate())
    this.transformed.multiplyMatrices(root,pose)
    this.front.set(0,0,-1).transformDirection(this.transformed)
    this.side.set(1,0,0).transformDirection(this.transformed)
    this.side.y=0
    if(this.side.lengthSq()<.01)this.side.set(1,0,0).applyQuaternion(turn)
    this.side.normalize()
    g.spatial=this.offsets
    for(let k=0;k<2;k++){
      const h=hands[k],position=k?this.offsets.fire:this.offsets.grip
      this.tracked[k]=!!h
      if(!h){
        position.set(k?.28:-.28,-.21,-.43).applyMatrix4(this.transformed)
        continue
      }
      this.wrists[k].multiplyMatrices(root,h.ray)
      // Pointing direction follows targetRaySpace, translation follows the
      // controller's true grip point. This keeps the fingertips on the beam.
      position.setFromMatrixPosition(h.wrist).applyMatrix4(root)
      this.wrists[k].setPosition(position)
      position.addScaledVector(forward.set(0,0,-1).transformDirection(this.wrists[k]),.143)
    }
    // Locate the actual bezel between the two eyes, in millimetres. A
    // low wrist beside the torso or a turned-away face is inaudible. A
    // small hysteresis keeps minor controller jitter from toggling focus.
    const was=this.offsets.reading
    this.offsets.reading=false
    if(this.tracked[0]&&!g.input.fire){
      const dial=this.dial.copy(this.transformed).invert().multiply(this.wrists[0])
      dial.setPosition(p.setFromMatrixPosition(dial).multiplyScalar(1000))
      dial.multiply(handTurn).multiply(brace)
      const sight=this.lineOfSight.copy(pivot).applyMatrix4(dial)
      const distance=sight.length()
      const cosine=-sight.z/Math.max(1,distance)
      const facing=forward.set(0,0,1).transformDirection(dial).dot(sight.normalize())* -1
      this.offsets.reading=distance>95&&distance<(was?480:426)&&cosine>(was?.874:.915)&&facing>(was?.58:.7)
    }
    if(g.active&&!g.input.focus){
      if(this.tracked[1]){
        forward.set(0,0,-1).transformDirection(this.wrists[1])
        // Converge the left/right views and shot at the objective distance.
        forward.multiplyScalar(clamp(g.distance,4,250)).add(this.offsets.fire).normalize()
      }else forward.copy(this.front)
      g.yaw=Math.atan2(forward.x,-forward.z)
      g.pitch=clamp(Math.asin(clamp(forward.y,-1,1)),-1.56,1.56)
      g.aim()
    }
    this.center(g)
  }
  center(g:Game){
    this.relative.copy(this.transformed).setPosition(g.pos)
    manualMatrix(this.head,this.relative)
  }
  view(g:Game,pose:T.Matrix4,projection:ArrayLike<number>){
    this.relative.multiplyMatrices(this.root,pose)
    for(let k=0;k<2;k++){
      if(!this.tracked[k]){this.output[k]=null;continue}
      const local=this.palm[k].copy(this.relative).invert().multiply(this.wrists[k])
      local.setPosition(p.setFromMatrixPosition(local).multiplyScalar(1000))
      local.multiply(handTurn).multiply(brace)
      this.output[k]=local
    }
    this.relative.setPosition(p.setFromMatrixPosition(this.relative).add(g.pos))
    manualMatrix(this.eye,this.relative,projection)
    return this.eye
  }
}

