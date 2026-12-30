import {Quaternion,type Vector3} from 'three'
import type {Game} from '../../game'
import {clamp,smooth,V} from '../../math'
import {LIGHT} from './gravity'
import type {ProbeFrame} from './structure'
import type {PhotonSea} from './sim'

// The crystal is a shallow spherical cap. The clockmaker and the sight
// use the same glass, hammer reach and point of contact on each bell.
export const aperture=13.23,crown=3.46,lanceRange=490
export const bezel=10.43,lip=1.35,mallet=.594
export const hinge=V(3.847,14.35,3.1)
export const hub=V(0,0,3.51)
const offset=(lip+mallet)*Math.SQRT1_2
export const striker=V(bezel-offset,bezel+offset,hinge.z).sub(hinge)
function pane(side:number,x:number,y:number,r:number,curve:number,height:number,rim:number){
  const z=height-curve
  return {side,x,y,r,curve,z,rim,edge:z+Math.sqrt(curve*curve-r*r)}
}
export const panes=[pane(0,0,0,aperture,109,crown,2.68),
  ...[-1,1].map(k=>pane(k,k*bezel,bezel,.862,1.083,3.729,3.416))]
export const glassHeight=(r:number,p=panes[0])=>p.z+Math.sqrt(p.curve*p.curve-r*r)
const inverse=new Quaternion(),origin=V(),axis=V(),spot=V(),palm=V()

export function muzzle(out:Vector3,g:Game){
  if(g.spatial)return out.copy(g.pos).add(g.spatial.fire)
  return out.copy(g.pos).addScaledVector(g.forward,1.67).addScaledVector(g.right,.72).addScaledVector(g.up,-.48)
}

// The sight converges the controller ray at the skiff's range in XR.
// Use its centre line, accepting only the first front-facing root of
// the main glass or either smaller jewel. The brass lip masks the edge.
export function onGlass(local:Vector3,g:Game,frame:ProbeFrame){
  const {position,quaternion}=frame.hull
  inverse.copy(quaternion).invert()
  origin.subVectors(g.pos,position).applyQuaternion(inverse)
  if(origin.z<=panes[0].rim||frame.scale!==1)return false
  axis.copy(g.forward).applyQuaternion(inverse)
  let best=Infinity
  for(const cap of panes){
    const x=origin.x-cap.x,y=origin.y-cap.y,z=origin.z-cap.z
    const along=-(x*axis.x+y*axis.y+z*axis.z)
    const d=along*along-x*x-y*y-z*z+cap.curve*cap.curve
    if(d<=0||origin.z<=cap.rim)continue
    const t=along-Math.sqrt(d)
    const height=origin.z+t*axis.z
    if(t<=0||t>lanceRange||t>=best||height<cap.edge)continue
    if(height<cap.rim){
      const plane=(cap.rim-origin.z)/axis.z
      if((x+axis.x*plane)**2+(y+axis.y*plane)**2>cap.r*cap.r)continue
    }
    best=t
  }
  if(best===Infinity)return false
  local.copy(origin).addScaledVector(axis,best)
  return true
}

const rest=.068,teeth=2
// A substep may finish a few floating-point units short of a tooth.
// Stasis at that instant should hold the hammer in contact.
const atTick=(value:number,tick=0)=>Math.abs(value-tick)<1e-9?tick:value
export class Hammer{
  readonly contact:Vector3
  elapsed=-1
  private readonly span:number
  private latched=0
  private sounded=false
  private strike=Infinity
  private travel=1
  // Distance along the crystal, then fraction of the stretched cable.
  wave=-1
  pulse=-1
  constructor(readonly side:-1|1){
    const x=lip*Math.SQRT1_2
    this.contact=V(side*(bezel-x),bezel+x,hinge.z)
    this.span=this.contact.distanceTo(hub)
  }
  get angle(){
    const t=this.elapsed
    if(t<0||t>teeth+.42)return rest
    // First tooth catches with a little backlash. The second tooth
    // slips free, accelerating the hammer right up to contact.
    if(t<teeth){
      const first=.134*smooth(0,.23,t)+.037*smooth(.23,.936,t)-.017*smooth(.936,1,t)
      const second=.09*smooth(1,1.23,t)+.017*smooth(1.23,1.91,t)
      return (rest+first+second)*(1-clamp(1-(teeth-t)/.094)**2)
    }
    const a=t-teeth
    return rest*(1-Math.exp(-12*a)*(Math.cos(49*a)-.55*Math.sin(49*a)))
  }
  get arrival(){return this.strike+this.span/LIGHT+this.travel}
  get arrivalAge(){return (this.pulse-1)*this.travel}
  reset(){
    this.elapsed=this.wave=this.pulse=-1
    this.sounded=false
    this.strike=Infinity
  }
  arm(reading:number){
    this.reset()
    this.latched=reading
    this.elapsed=0
  }
  update(g:Game,frame:ProbeFrame,reading:number,dt:number,w:number){
    const old=this.elapsed,t=this.elapsed=atTick(reading-this.latched,teeth)
    if(t<teeth){this.wave=this.pulse=-1;return}
    const {quaternion,position}=frame.hull
    if(old<teeth&&w>0){
      // Interpolate the actual tooth crossing inside the last flight
      // substep. Each spring counts on its own unwrapped twelve-second dial.
      const after=clamp((t-teeth)/(t-old))
      this.strike=g.world-after*w
      spot.copy(hub).applyQuaternion(quaternion).add(position)
      palm.copy(g.pos)
      if(g.spatial)palm.add(g.spatial.grip)
      // The launched wave rides a material section of the line. Stretching
      // the line later cannot make a pulse arrive at the wrist twice.
      this.travel=Math.max(1,palm.distanceTo(spot))/LIGHT
      if(!this.sounded){
        this.sounded=true
        spot.copy(this.contact).applyQuaternion(quaternion).add(position)
        g.cue('watch',spot,undefined,this.side<0?11:12)
        const cue=g.cues[g.cues.length-1]
        cue.world=this.strike;cue.time=g.now-after*dt
      }
    }
    this.wave=(g.world-this.strike)*LIGHT
    this.pulse=atTick(g.world-this.arrival)/this.travel+1
  }
}

// A mechanical repeater answers a single press. Holding fire still fires
// the lance, but cannot keep reloading either spring. Rewind runs the
// motion backwards silently. Rewinding past the press erases the pair.
export class Repeater{
  readonly pair=[new Hammer(-1),new Hammer(1)]
  readonly impact=V()
  readonly point=V()
  lastHit=-Infinity
  private origin=Infinity
  private received=Infinity
  private world=0
  private held=false
  get ready(){
    return !this.held&&(this.origin===Infinity||this.pair.every(h=>h.pulse>=1))
  }
  get age(){return this.origin===Infinity?-1:this.world-this.origin}
  get glint(){
    const t=atTick(this.world-this.received)
    return t<0?0:Math.exp(-1.56*t)*(1-smooth(1.7,2.4,t))
  }
  hit(g:Game,m:PhotonSea){
    const {frame}=m
    if(!m.attached||!onGlass(this.point,g,frame))return null
    this.lastHit=g.now
    const at=spot.copy(this.point).applyQuaternion(frame.hull.quaternion).add(frame.hull.position)
    if(this.ready){
      this.world=this.origin=g.world
      this.impact.copy(this.point)
      this.pair[0].arm(m.reference)
      this.pair[1].arm(m.near)
      g.cue('watch',at,undefined,10)
    }
    this.held=true
    return at
  }
  update(g:Game,m:PhotonSea,dt:number,w:number){
    this.world=g.world
    if(!g.input.fire)this.held=false
    if(this.origin===Infinity){
      // A delivered pulse can still be fading as the pilot lets go.
      if(g.world<this.received||g.world>this.received+2.4)this.received=Infinity
      return
    }
    if(!m.attached||g.world<this.origin-1e-8){
      this.origin=Infinity
      for(const h of this.pair)h.reset()
      if(this.received>g.world)this.received=Infinity
      return
    }
    const [first,second]=this.pair
    first.update(g,m.frame,m.reference,dt,w)
    second.update(g,m.frame,m.near,dt,w)
    if(second.pulse>=1)this.received=second.arrival
    else if(this.received>=this.origin)this.received=Infinity
  }
}
