import * as T from 'three'
import {V,Y,clamp,smooth,tau} from '../../math'
import {Joint as J} from './cabin-mesh'
import {knuckle,lampFace,upper,lower} from './engineer'
import type {Signal} from './signal'

const fingers=Array.from({length:4},(_,i)=>knuckle(i))
const shoulder=V(),elbow=V(),ray=V(),bend=V(),wrist=V(),axis=V()
const orientation=new T.Quaternion(),angles=new T.Euler()
const normal=V(0,0,1)

// Bones use metres, in the frame of the window. Their positions are solved
// from the hand targets rather than approximated with a swinging forearm.
export class Gesture{
  readonly pose=Array.from({length:J.Count},()=>new T.Matrix4())
  readonly bulb=V()
  readonly lens=V()
  readonly core=V()
  private turn(j:J,parent:J,x:number,y:number,z:number,a=0,b=0,c=0){
    const matrix=this.pose[j]
    matrix.makeRotationFromEuler(angles.set(a,b,c,'YXZ')).setPosition(x,y,z)
    if(parent!==J.Room)matrix.premultiply(this.pose[parent])
    return matrix
  }
  private arm(right:boolean,x:number,y:number,z:number){
    const sign=right?-1:1
    shoulder.set(sign*.205,.564,.011).applyMatrix4(this.pose[J.Body])
    wrist.set(x,y,z)
    ray.subVectors(wrist,shoulder)
    const length=clamp(ray.length(),.12,upper+lower-.003)
    ray.normalize()
    const h=(length*length+upper*upper-lower*lower)/(2*length)
    bend.set(sign*.64,-1,-.031)
    bend.addScaledVector(ray,-ray.dot(bend)).normalize()
    elbow.copy(shoulder).addScaledVector(ray,h).addScaledVector(bend,Math.sqrt(upper*upper-h*h))
    wrist.copy(shoulder).addScaledVector(ray,length)
    this.segment(right?J.UpperR:J.UpperL,shoulder,elbow)
    this.segment(right?J.LowerR:J.LowerL,elbow,wrist)
  }
  private segment(j:J,from:T.Vector3,to:T.Vector3){
    axis.subVectors(to,from).normalize()
    this.pose[j].makeRotationFromQuaternion(orientation.setFromUnitVectors(Y,axis)).setPosition(from)
  }
  update(s:Signal,t:number,light:number,built:number){
    const lift=s.raised(t),since=s.greeting(t)
    const wave=smooth(.14,.74,since)*smooth(2.39,1.73,since)
    const smile=smooth(.04,.54,since)*smooth(4.49,2.11,since)
    const phase=Number.isFinite(since)?since:0
    const listen=s.listening(t)
    const beat=Math.sin(phase*8.71-1.6)
    const glance=Math.max(lift,smile,listen,s.gaze.z)
    const breathing=Math.sin(t*1.95)+.22*Math.sin(t*3.17)
    const idle=.5+.5*Math.sin(t*.95-.74)
    const yaw=s.gaze.x*glance+(1-glance)*(.48*idle-.13)
    const pitch=-s.gaze.y*glance+(1-glance)*(.13+idle*.34)
    const nod=smile*.144*Math.sin(phase*6.57-1.13)*Math.exp(-phase*.45)
    const lean=.03*Math.sin(t*.91)+.042*glance+.048*listen
    this.turn(J.Body,J.Room,-.156+.014*Math.sin(.82*t),-.44+.005*breathing,-.868+lean,
      .061+.016*breathing+.053*wave+.035*listen,.12*yaw-.073*wave,.031*Math.sin(.76*t)-.047*wave)
    this.turn(J.Head,J.Body,0,.806,.032,pitch-.11+nod+.02*Math.sin(t*2.14),
      yaw*.81+.034*Math.cos(2.18*t),.047*Math.sin(t*.87)+.093*smile-.118*listen)
    const blink=(t+.3)%5.79
    const shut=Math.max(smooth(.096,.019,Math.abs(blink-.96)),smooth(.088,.02,Math.abs(blink-4.29)))
    this.turn(J.Eyes,J.Head,0,.0021*shut,.00036*smile)
      .scale(axis.set(1,1-.943*shut-.034*smile,1))
    this.turn(J.Lids,J.Head,0,-shut*.0043-.0008*smile,0)
    this.turn(J.Brows,J.Head,0,.0027*smile+.0018*lift+.0017*listen-.001*shut,.00061*smile,0,0,.038*smile)
    this.turn(J.Mouth,J.Head,0,-.064+smile*.0003,.0007*smile)
      .scale(axis.set(1+.043*smile,.61+.56*smile,1))

    this.arm(true,-.481-.052*lift,-.085+.242*lift+.015*breathing,-.48+.156*lift+.008*light)
    const lamp=this.turn(J.Lamp,J.Room,wrist.x,wrist.y,wrist.z,
      .55*(1-lift)+pitch*lift+.035*Math.sin(t*2),.48*(1-lift)+lift*(yaw*.63+.14),-.16+.074*Math.sin(t*1.34))
    this.turn(J.Trigger,J.Lamp,0,-light*.005,-light*.009)
    this.bulb.copy(lampFace).applyMatrix4(lamp)
    this.lens.copy(normal).transformDirection(lamp)

    // Start the elbow before the wrist. Fingers uncurl in succession,
    // lagging the palm slightly each time the hand changes direction.
    this.arm(false,.231+.018*Math.sin(t*1.67)+wave*(.016+.054*Math.sin(phase*8.71-1.16)),
      -.243+.499*wave+.004*breathing,-.48+.32*wave)
    this.turn(J.Palm,J.Room,wrist.x,wrist.y,wrist.z,
      1.37*(1-wave)+.062*wave,-.41*(1-wave)+wave*yaw*.31,-.82*(1-wave)+wave*(beat*.29-.16))
    for(let i=0;i<4;i++){
      const p=fingers[i]
      const open=smooth(.19+i*.031,.652+i*.031,since)*smooth(2.391,1.813,since)
      const a=open*(.18+.113*Math.sin(phase*8.71-i*.41))+(1-open)*(.58+i*.063)
      this.turn(J.Index+i,J.Palm,p.x,p.y,p.z,a,.06*(i-2),(1.53-i)*(.041+.147*open))
    }
    this.turn(J.Thumb,J.Palm,-.03,.047,.01,.24,0,.053+.57*wave)

    // The final two districts hinge up from behind the paper ring.
    const angle=-(1-built)*1.79+.084*Math.sin(5*tau*built)*built*(1-built)
    const ring=this.turn(J.Model,J.Room,.772,.026,-.55,.111,-.318,-.756+.012*Math.sin(t*.92))
    this.turn(J.Bridge,J.Model,0,-.054*Math.sin(angle),-.054*(1-Math.cos(angle)),angle)
    this.core.set(0,0,.067).applyMatrix4(ring)
    this.turn(J.Leaf,J.Model,.251,.005,.064,.21+.127*Math.sin(t*1.6),-.32,-.64+.097*Math.cos(t*1.3))
  }
}
