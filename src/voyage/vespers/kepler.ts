import {V,clamp,smooth,tau} from '../../math'
import type {Vector3} from 'three'

// The orrery is measured in the giant observer's local metres and seconds.
// Coordinates in this file are physical, relative to the new sun. Only the
// lens in Transfer changes the observer's magnification during the flight.
export const MU=166400,INITIAL=178,LOW=411,HIGH=521,SAFE=354
export const RADIUS=24,STANDOFF=348,BURN=5.2
export const EX=V(.92,.194,.344).normalize()
export const N=V().crossVectors(EX,V(-.227,.82,.38)).normalize()
export const EY=V().crossVectors(N,EX)
export const SUN=V(-176,-37,-435)
const force=V(),offset=V(),cross=V(),opposite=V()
const historySize=2048,stride=7

export class Orbit {
  readonly p=V()
  readonly v=V()
  readonly tangent=V()
  readonly major=V()
  readonly minor=V()
  readonly radial=V()
  radius=INITIAL
  time=0
  energy=0
  momentum=0
  eccentricity=0
  a=0
  low=0
  high=0
  eta=0
  private history=new Float64Array(historySize*stride)
  private head=0
  private length=0

  constructor(){this.reset()}
  reset(){
    this.time=this.head=this.length=0
    this.p.copy(EX).multiplyScalar(INITIAL)
    this.v.copy(EY).multiplyScalar(Math.sqrt(MU/INITIAL))
    this.measure()
    this.record()
  }
  // Osculating ellipse, using a vector eccentricity so the flight path
  // updates continuously even as the line of apsides rotates under thrust.
  measure(){
    const r=this.radius=this.p.length(),speed2=this.v.lengthSq()
    this.radial.copy(this.p).divideScalar(r)
    this.tangent.crossVectors(N,this.radial)
    this.momentum=cross.crossVectors(this.p,this.v).dot(N)
    this.energy=speed2*.5-MU/r
    this.major.copy(this.p).multiplyScalar(speed2/MU-1/r).addScaledVector(this.v,-this.p.dot(this.v)/MU)
    const e=this.eccentricity=this.major.length()
    if(e<1e-6)this.major.copy(this.radial)
    else this.major.divideScalar(e)
    this.minor.crossVectors(N,this.major)
    this.low=this.momentum**2/(MU*(1+e))
    if(e>=1){
      this.a=this.high=this.eta=Infinity
      return
    }
    const a=this.a=-MU/(2*this.energy)
    this.high=a*(1+e)
    const E=e<1e-6?0:Math.atan2(this.p.dot(this.v)/Math.sqrt(MU*a),1-r/a)
    this.eta=(Math.PI-E+e*Math.sin(E))*Math.sqrt(a**3/MU)
  }
  private record(){
    if(this.length&&this.time-this.history[this.head*stride]<.0032)return
    this.head=(this.head+1)%historySize
    this.length=Math.min(historySize,this.length+1)
    const i=this.head*stride
    this.history[i]=this.time
    this.p.toArray(this.history,i+1)
    this.v.toArray(this.history,i+4)
  }
  private reverse(seconds:number){
    const target=Math.max(0,this.time-seconds)
    while(this.length>1&&this.history[this.head*stride]>target){
      this.head=(this.head+historySize-1)%historySize
      this.length--
    }
    const i=this.head*stride,j=(this.head+1)%historySize*stride
    const a=this.history[i],b=this.history[j]
    const f=b>a?clamp((target-a)/(b-a)):0
    this.p.fromArray(this.history,i+1).lerp(offset.fromArray(this.history,j+1),f)
    this.v.fromArray(this.history,i+4).lerp(offset.fromArray(this.history,j+4),f)
    this.time=Math.max(a,target)
    this.measure()
  }
  // Velocity Verlet. The opened sail can turn the pull of the observer
  // into an in-plane force. Off-axis placement really changes the orbit.
  private acceleration(hand:Vector3|null){
    force.copy(this.p).multiplyScalar(-MU/this.p.length()**3)
    if(!hand)return force
    offset.subVectors(hand,this.p)
    const reach=offset.lengthSq()+48**2
    offset.addScaledVector(N,-offset.dot(N))
    const reef=1-.814*smooth(LOW-131,LOW,this.high)
    return force.addScaledVector(offset,reef*108000/Math.pow(reach,1.5))
  }
  advance(w:number,hand:Vector3|null=null){
    if(!w)return
    if(w<0){this.reverse(-w);return}
    this.record()
    this.v.addScaledVector(this.acceleration(hand),w*.5)
    this.p.addScaledVector(this.v,w)
    this.v.addScaledVector(this.acceleration(hand),w*.5)
    this.time+=w
    this.measure()
    this.record()
  }
  impulse(delta:number,radial=0){
    this.v.addScaledVector(this.tangent,delta).addScaledVector(this.radial,radial)
    this.measure()
  }
}

export class Transfer {
  readonly source=V()
  readonly center=V()
  readonly goal=V()
  readonly major=V()
  readonly minor=V()
  a=0
  b=0
  e=0
  started=0
  finish=0
  zoom=1
  eta=0
  capture(o:Orbit){
    this.source.copy(o.p)
    this.major.copy(o.major)
    this.minor.copy(o.minor)
    this.started=o.time
    this.finish=o.time+o.eta
    this.e=o.eccentricity
    this.a=o.a;this.b=Math.sqrt(o.high*o.low)
    this.track(o.time)
  }
  track(time:number){
    this.eta=this.finish-time
    this.zoom=1+1.19*smooth(0,2.77,time-this.started)
    this.center.copy(SUN).addScaledVector(this.source,1-this.zoom)
    // The second burn must come from behind. Stand off the flight plane
    // to leave room for the planet and its mirror to pass underneath.
    this.goal.copy(this.center).addScaledVector(this.major,-this.zoom*this.a*(1+this.e))
      .addScaledVector(this.minor,STANDOFF).addScaledVector(N,134)
  }
  // A route expressed in eccentric anomaly keeps both focus assistance
  // and manual flight outside the expanding photosphere, even near low point.
  route(E:number,out:Vector3){
    return out.copy(this.center).addScaledVector(this.major,this.zoom*this.a*(Math.cos(E)-this.e))
      .addScaledVector(this.minor,this.zoom*this.b*Math.sin(E)).addScaledVector(N,143+61*Math.sin(E))
  }
  guide(pos:Vector3,out:Vector3){
    opposite.subVectors(pos,this.center)
    const x=opposite.dot(this.major)/(this.zoom*this.a)+this.e
    const y=opposite.dot(this.minor)/(this.zoom*this.b)
    let E=Math.atan2(y,x)
    if(E< -Math.PI*.5)E+=tau
    E=Math.max(0,E)+143/(this.zoom*this.a)
    if(E>=Math.PI-Math.asin(clamp(STANDOFF/(this.zoom*this.b))))return out.copy(this.goal)
    return this.route(E,out)
  }
}
