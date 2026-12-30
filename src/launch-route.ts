import {Euler,Quaternion} from 'three'
import type {Game} from './game'
import {V,basis,clamp,mix,smooth,rad} from './math'

export const quay=V(-33,-19.6,-136),bearing=Math.atan2(-quay.x,-quay.z-52)
const P=V()

// Timed knots with a common derivative at either side of each turn. The
// first pass comes down from Aster. Later visits launch from the refuge.
type Knot=readonly [number,number,number,number,number,number,number]
const reference=V(0,4.097,-51.985)
const greet:Knot=[8.9,-4.408,4.746,-58.532,.622,-.062,.019]
const cycle=40.8
const berth=quay.clone().add(V(Math.sin(bearing)*16.79,2.087,Math.cos(bearing)*16.79))
const route:Knot[]=[
  [2.42,-7.1,14.04,-71,-.96,.378,-.392],
  [4.46,-8.32,10.2,-68.92,-1.07,.421,-.358],
  [6.67,-6.383,6.886,-60.164,-.46,.184,-.199],
  [7.83,-4.923,5.162,-58.981,.25,.043,-.071],
  greet,
  [12.75,-4.365,4.419,-58.326,.55,-.034,.004],
  [14.21,-5.108,4.775,-58.79,1.51,-.21,.127],
  [16.3,-6.739,2.643,-67.14,1.971,-.074,-.136],
  [17.63,-8.206,1.842,-71.57,1.903,-.099,-.098],
  [19.97,-12.824,.344,-83.642,1.906,-.077,-.187],
  [21.72,-19.468,-4.308,-102.95,1.899,-.095,-.345],
  [24.96,berth.x,berth.y+.052,berth.z,1.17,.004,.017],
  [27.38,berth.x,berth.y,berth.z,bearing,.007,.019],
  [30.54,berth.x,berth.y+.45,berth.z+.67,-1.714,.136,.107],
  [33.84,-35.407,-11.218,-99.88,-1.715,.119,.127],
  [36.56,-35.591,-5.179,-74.193,-1.175,.176,.197],
  [40.66,-16.71,5.32,-61.032,-.425,-.103,.156],
  [44.65,-9.431,5.731,-58.194,-.159,-.211,-.049],
  [47.42,-5.662,4.961,-58.55,.207,-.079,-.082],
  [greet[0]+cycle,greet[1],greet[2],greet[3],greet[4],greet[5],greet[6]]
]
function slope(i:number,j:number){
  if(i===0||i===4||i===route.length-1)return 0
  const a=route[i-1],b=route[i],c=route[i+1]
  const l=(b[j]-a[j])/(b[0]-a[0]),r=(c[j]-b[j])/(c[0]-b[0])
  return l*r<=0?0:2*l*r/(l+r)
}
const derivatives=route.map((p,i)=>p.map((_,j)=>slope(i,j)))
const pose=new Float32Array(7)
function sample(t:number){
  let i=0
  while(i<route.length-2&&t>route[i+1][0])i++
  const a=route[i],b=route[i+1],h=b[0]-a[0]
  const w=clamp((t-a[0])/h),s=w*w*(3-2*w)
  for(let j=1;j<=6;j++){
    const m=derivatives[i][j]*(1-w)-derivatives[i+1][j]*w
    pose[j]=mix(a[j],b[j],s)+m*h*w*(1-w)
  }
}

// The actual canopy and foredeck use these same vertices on both sides.
export function canopy(side:number){
  return {
    a:V(-.617,-.281,.499*side),b:V(.854,-.275,.456*side),
    c:V(.658,.494,.429*side),d:V(-.628,.503,.449*side),
    e:V(1.334,-.304,.349*side),h:V(.881,.418,.314*side)
  }
}

export class LaunchPose{
  readonly position=V()
  readonly quaternion=new Quaternion()
  time=0
  scale=0
  roll=0
  get visible(){return this.scale>0}
  copy(other:LaunchPose){
    this.position.copy(other.position)
    this.quaternion.copy(other.quaternion)
    this.time=other.time
    this.scale=other.scale
    this.roll=other.roll
  }
}

type Lens={x:number,y:number}
function lens(g:Game):Lens{
  // Use the arrival lens once, even if the browser is resized later.
  // Non-rendered flights have the same horizontal framing as a 16:9 window.
  const ratio=typeof window!=='undefined'&&window.innerHeight?window.innerWidth/window.innerHeight:16/9
  const fov=66+25*smooth(1.54,.5,ratio)+(clamp((g.speed-32)/76)*11+g.kick*3)*g.motion
  const y=Math.tan(fov*.5*rad)
  return {x:y*ratio,y}
}

export class LaunchPath {
  readonly previous=new LaunchPose()
  readonly current=new LaunchPose()
  readonly since:number
  private readonly relic=V()
  private last=-Infinity
  private readonly origin=V()
  private readonly anchor=V()
  private readonly radial=V()
  private readonly aim=new Quaternion()
  private readonly bank=new Quaternion()
  private readonly orientation=new Euler()
  private elevation=0
  private depth=1
  private scaleAtEye=1
  constructor(g:Game,focal:Lens=lens(g)){
    this.since=g.ended
    if(g.extended)this.relic.set(0,4,-66)
    else this.relic.copy(g.objective)
    if(g.spatial)this.aim.copy(basis(P.copy(g.spatial.front).negate().normalize()))
    else this.aim.setFromEuler(this.orientation.set(g.pitch,-g.yaw,g.roll??0,'YXZ'))
    this.anchor.copy(g.pos)
    this.radial.subVectors(g.pos,this.relic).normalize()
    this.origin.copy(g.pos).sub(this.relic).applyQuaternion(this.bank.copy(this.aim).invert())
    if(g.spatial){
      // Place the window in the overlap of both eyes. The first eye's
      // asymmetric field of view must never decide the world position.
      this.elevation=-.522
      this.depth=1.14
    }else{
      const narrow=1-smooth(1.016,1.15,focal.x)
      const angle=1.407-1.27*(focal.x-.42)-.195*(1-smooth(.68,.982,focal.y))
      this.elevation=-clamp(angle,0,1.441)*narrow
      this.depth=1+.133*narrow*smooth(.617,.856,focal.x)
    }
    this.scaleAtEye=clamp((g.pos.distanceTo(this.relic)-4.511)/7.984,.054,1)
  }
  // Render samples never advance the collision history. Both eyes can ask
  // for this pose any number of times, including after a pause.
  sample(dawn:number,motion:number,out:LaunchPose){
    if(dawn<=route[0][0]){out.scale=0;return}
    const t=dawn<greet[0]?dawn:greet[0]+(dawn-greet[0])%cycle
    sample(t)
    const b=motion*Math.sin(dawn*1.377)
    const visit=t>38?smooth(39.74,49.26,t):smooth(3.53,8.179,t)*(1-smooth(13.21,18.51,t))
    const scale=smooth(route[0][0],3.81,dawn)*mix(1,this.scaleAtEye,visit)
    out.position.set(pose[1],pose[2]+.067*b,pose[3])
    out.quaternion.identity().slerp(this.aim,visit)
    if(visit>0){
      P.copy(out.position).sub(reference)
      const x=P.x,y=P.y,c=Math.cos(this.elevation),s=Math.sin(this.elevation)
      P.set(c*x-s*y,s*x+c*y,P.z*this.depth).multiplyScalar(this.scaleAtEye).add(this.origin)
      out.position.sub(this.relic).lerp(P,visit).applyQuaternion(out.quaternion).add(this.relic)
      const clearance=4.452+1.841*scale
      P.subVectors(out.position,this.relic)
      if(P.lengthSq()<clearance*clearance){
        if(P.lengthSq()<1e-6)P.set(0,1,0)
        out.position.copy(this.relic).addScaledVector(P.normalize(),clearance)
      }
    }
    // Pass beside the initial eye point even for a very close approach
    // from behind. Move along the tangent so the orb also stays clear.
    const room=.291+1.873*scale
    P.subVectors(out.position,this.anchor)
    if(P.lengthSq()<room*room){
      const h=P.dot(this.radial)
      P.addScaledVector(this.radial,-h)
      if(P.lengthSq()<1e-7)P.set(0,1,0).cross(this.radial)
      if(P.lengthSq()<1e-7)P.set(1,0,0)
      out.position.copy(this.anchor).addScaledVector(this.radial,h)
        .addScaledVector(P.normalize(),Math.sqrt(Math.max(0,room*room-h*h)))
    }
    out.position.y=Math.max(-18.661,out.position.y)
    const tilt=-this.elevation*visit
    this.orientation.set(pose[5]*(.6+.4*motion)+.014*b+.584*Math.sin(tilt),
      pose[4]-.601*(1-Math.cos(tilt))-.078*Math.sin(tilt),pose[6]+.011*b,'YZX')
    out.quaternion.multiply(this.bank.setFromEuler(this.orientation))
    out.scale=scale
    out.roll=this.orientation.z
    out.time=t
  }
  advance(g:Game){
    const now=g.asterTime
    this.previous.copy(this.current)
    if(g.mission?.asterPose)this.current.copy(g.mission.asterPose)
    else this.sample(now,g.spatial?0:g.motion,this.current)
    // An archive seek resets the sweep. Ordinary flight divides the
    // frame into simulation intervals no longer than 10 ms.
    if(!this.previous.visible||now<=this.last||now-this.last>.101)this.previous.copy(this.current)
    this.last=now
  }
}

// Capture the first simulation sample when the clock opens. A standalone
// still frame has no flight history, so its preview cannot commit an anchor.
const flights=new WeakMap<Game['journey'],LaunchPath>()
export function launchPath(g:Game,focal?:Lens){
  const active=flights.get(g.journey)
  if(active?.since===g.ended)return active
  const path=new LaunchPath(g,focal)
  if(!focal)flights.set(g.journey,path)
  return path
}

