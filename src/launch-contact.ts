import {Quaternion,type Vector3 as Vec} from 'three'
import type {Game} from './game'
import {V,Y,clamp,tau} from './math'
import {canopy,launchPath,bearing,quay} from './launch-route'
import {approach,capsuleTime,triangleTime} from './swept'

// A head-sized clearance lets the viewer look through the little canopy.
// The exact glass triangles close the gaps between the rounded hull parts.
export const windowClearance=.267
function hull(){
  const spans:{a:Vec,b:Vec,r:number}[]=[],windows:Vec[]=[]
  const beam=(a:Vec,b:Vec,r:number)=>spans.push({a,b,r})
  const pane=(a:Vec,b:Vec,c:Vec,d:Vec)=>windows.push(a,b,d,b,c,d)
  const front=canopy(1),back=canopy(-1)
  pane(back.e,front.e,front.h,back.h)
  beam(V(-.697,.687,0),V(-.879,1.008,0),.041)
  beam(V(-.893,.106),V(.658,.106),.391)
  beam(V(1.067,-.376),V(1.601,-.321),.098)
  beam(V(-1.062,.062,-.06),V(-1.062,.062,.06),.578)
  for(const side of [-1,1]){
    const p=(x:number,y:number,z:number)=>V(x,y,z*side)
    const {a,b,c,d,e,h}=side===1?front:back
    pane(a,b,c,d)
    pane(b,e,h,c)
    beam(a,b,.051)
    beam(b,c,.047)
    beam(c,d,.042)
    beam(d,a,.042)
    beam(e,h,.038)
    // Keel, lower bulwark, roof, prow and the two small jets.
    beam(p(-.828,-.439,.247),p(.549,-.439,.247),.268)
    beam(p(-.874,-.239,.331),p(.772,-.239,.331),.192)
    beam(p(-.768,.542,.254),p(.484,.542,.254),.211)
    beam(p(.553,-.398,.249),p(1.222,-.343,.204),.189)
    beam(p(-1.584,-.269,.423),p(-.953,-.315,.452),.143)
    // Each turbine has a projecting hub and a separate outer hoop.
    beam(p(-1.062,.062,.349),p(-1.062,.062,.51),.167)
    const rim=(i:number)=>p(-1.062+.568*Math.cos(i*tau/12),.062+.568*Math.sin(i*tau/12),.433)
    for(let j=0;j<12;j++)beam(rim(j),rim(j+1),.073)
  }
  return {spans,windows}
}
let shell:ReturnType<typeof hull>|undefined
const from=V(),goal=V(),delta=V(),touch=V(),n=V(),normal=V()
const before=V(),after=V(),start=V()
const berth=new Quaternion().setFromAxisAngle(Y,-bearing)
const old=new Quaternion(),current=new Quaternion(),frame=new Quaternion(),inverse=new Quaternion()
const hit={t:0,push:0,normal:V(),motion:0}
let scale=1

// Sample both poses once per simulation step, independently of rendering.
// Only transform the hull to harbour coordinates for a nearby sweep.
export function prepareLaunch(g:Game,floor:number){
  const path=launchPath(g)
  path.advance(g)
  const {previous:a,current:b}=path
  if(!b.visible)return false
  scale=Math.max(a.scale,b.scale)
  const reach=1.866*scale+windowClearance+a.position.distanceTo(b.position)+.81
  if(approach(g.prev,g.pos,b.position)>reach*reach)return false
  delta.set(quay.x,floor,quay.z)
  before.subVectors(a.position,delta).applyQuaternion(berth)
  after.subVectors(b.position,delta).applyQuaternion(berth)
  old.multiplyQuaternions(berth,a.quaternion)
  current.multiplyQuaternions(berth,b.quaternion)
  return true
}

// Measure each end of the remaining eye path in the launch's frame at
// that time. This also catches the launch crossing a stationary pilot.
// The harbour solver compares this time to the deck, rail and floor times.
export function launchContact(eyeFrom:Vec,eyeTo:Vec,spent:number){
  const {spans,windows}=shell??=hull()
  const eye=windowClearance/scale
  start.lerpVectors(before,after,spent)
  frame.slerpQuaternions(old,current,spent)
  from.subVectors(eyeFrom,start).applyQuaternion(inverse.copy(frame).invert()).divideScalar(scale)
  goal.subVectors(eyeTo,after).applyQuaternion(inverse.copy(current).invert()).divideScalar(scale)
  let first=Infinity,push=0
  for(const {a,b,r} of spans){
    const radius=r+eye
    const t=capsuleTime(from,goal,a,b,radius)
    if(t>1||t>first)continue
    n.lerpVectors(from,goal,t).sub(a)
    delta.subVectors(b,a)
    n.addScaledVector(delta,-clamp(n.dot(delta)/delta.lengthSq()))
    const size=n.length(),depth=Math.max(0,radius-size)
    if(t===first&&depth<=push)continue
    first=t;push=depth
    if(size>1e-8)normal.copy(n).divideScalar(size)
    else normal.set(0,0,from.z<0?-1:1)
  }
  for(let j=0;j<windows.length;j+=3){
    const t=triangleTime(from,goal,windows[j],windows[j+1],windows[j+2],eye,touch,n)
    if(t>1||t>first)continue
    const depth=t===0?Math.max(0,eye-touch.distanceTo(from)):0
    if(t===first&&depth<=push)continue
    first=t;push=depth
    normal.copy(n)
  }
  if(first>1)return
  frame.slerp(current,first)
  start.lerp(after,first)
  hit.t=first
  hit.push=push*scale
  hit.normal.copy(normal).applyQuaternion(frame)
  // Carry the viewer only by the normal displacement of the point hit.
  // The suit keeps its tangent velocity, with no launch engine impulse.
  touch.lerpVectors(from,goal,first).multiplyScalar(scale)
  delta.copy(touch).applyQuaternion(current).add(after)
    .sub(touch.applyQuaternion(frame).add(start))
  hit.motion=delta.dot(hit.normal)
  return hit
}
