import {Box3,Matrix4,Triangle,type BufferGeometry,type Vector3} from 'three'
import {faces} from './contact'
import {type Pattern,shapes} from './forge'
import {V,clamp} from './math'
import {approach,capsuleTime,triangleTime} from './swept'
import type {Flight} from './flight'

// All tests take place in the rigid frame of a moving part. The two ends
// of the flight segment use their respective poses. Turning a wing through
// the pilot therefore counts even if the pilot has no velocity at all.
type Round={a:Vector3,b:Vector3,r:number}
type Panel={at:Vector3,frame:Matrix4,bounds:Box3,triangles:ReturnType<typeof faces>,groups?:Box3[]}
const box=new Box3(),from=V(),to=V(),center=V(),touch=V(),normal=V()
const axis=V(),edge=V(),a=V(),b=V(),c=V(),side=V(),escape=V(),plane=V()
const radius=.69,skin=.004,groupSize=18

export class Link{
  readonly panels:Panel[]=[]
  readonly rounds:Round[]=[]
  readonly bounds=new Box3()
  readonly frame=new Matrix4()
  readonly inverse=new Matrix4()
  readonly before=new Matrix4()
  scale=1
  step=-1
  constructor(pattern?:Pattern){
    if(pattern)for(const p of pattern.list){
      // The tiny decorative toroids lie inside the central optic.
      if(p.shape==='torus'||p.shape==='wire')continue
      const frame=new Matrix4().compose(p.at,p.orient,p.size)
      this.panel(shapes[p.shape],frame,p.at)
    }
  }
  panel(shape:BufferGeometry,frame:Matrix4,at:Vector3){
    if(!shape.boundingBox)shape.computeBoundingBox()
    const bounds=shape.boundingBox!.clone().applyMatrix4(frame)
    const triangles=faces(shape),panel:Panel={at,frame,bounds,triangles}
    // On a smooth pressure case the pilot sweeps only a few of hundreds
    // of facets. Bound consecutive patches once in the part's rigid frame.
    if(triangles.length>192){
      panel.groups=[]
      for(let i=0;i<triangles.length;i+=groupSize){
        const group=new Box3()
        for(let j=i;j<Math.min(i+groupSize,triangles.length);j++){
          const f=triangles[j]
          group.expandByPoint(f.a).expandByPoint(f.b).expandByPoint(f.c)
        }
        panel.groups.push(group.applyMatrix4(frame))
      }
    }
    this.panels.push(panel)
    this.bounds.union(bounds)
  }
  round(a:Vector3,b:Vector3,r:number){
    this.rounds.push({a,b,r})
    this.bounds.union(box.makeEmpty().expandByPoint(a).expandByPoint(b).expandByScalar(r))
    return this
  }
  // Check the result of a materialization, including an eye which began
  // completely inside a solid and is further than r from every surface.
  intersects(p:Vector3,r:number){
    const margin=r/this.scale
    center.copy(p).applyMatrix4(this.inverse)
    for(const bar of this.rounds)if(approach(bar.a,bar.b,center)<(margin+bar.r)**2)return true
    outer:for(const part of this.panels){
      if(part.bounds.distanceToPoint(center)>margin)continue
      let inside=true
      for(const f of part.triangles){
        a.copy(f.a).applyMatrix4(part.frame)
        b.copy(f.b).applyMatrix4(part.frame)
        c.copy(f.c).applyMatrix4(part.frame)
        Triangle.getNormal(a,b,c,normal)
        if(normal.lengthSq()<.5)continue
        if(edge.subVectors(a,part.at).dot(normal)<0)normal.negate()
        const d=edge.subVectors(center,a).dot(normal)
        if(d>=margin)continue outer
        if(d>0)inside=false
        if(d> -margin&&closest.set(a,b,c).closestPointToPoint(center,touch).distanceToSquared(center)<margin*margin)return true
      }
      if(inside)return true
    }
    return false
  }
}
const closest=new Triangle()

// A projection against the closest face preserves travel along a deck.
// Treat the moving machinery as driven, with passive contact at the suit.
// It may displace the viewer, but cannot launch them at the tip velocity
// of a wing, particularly when the external clock runs backwards.
export class Articulation{
  private live:Link[]=[]
  private step=0
  private last=-Infinity
  private time=Infinity
  private remove=0
  private opposed=0
  private localRadius=0
  private anchor=V()
  private push=V()
  private counter=V()
  private previous=V()
  private start=V()
  begin(now:number,dt:number,reset=false){
    this.live.length=0
    // Teleports, detachment and re-entry invalidate the previous pose.
    this.step+=!reset&&Math.abs(this.last+dt-now)<1e-6?1:2
    this.last=now
  }
  attach(link:Link,world:Matrix4){
    const continuous=link.step===this.step-1
    link.step=this.step
    if(continuous)link.before.copy(link.inverse)
    link.frame.copy(world)
    link.scale=world.getMaxScaleOnAxis()
    link.inverse.copy(world).invert()
    if(!continuous)link.before.copy(link.inverse)
    this.live.push(link)
  }
  private consider(link:Link,t:number,n:Vector3,p:Vector3,r=this.localRadius){
    if(t>this.time+1e-9)return
    const distance=r-edge.subVectors(to,p).dot(n)
    const remove=distance*link.scale+skin
    if(remove<=skin+1e-9)return
    if(t===0&&this.time===0){
      // Retain a second, opposing support. Resolving just one can put
      // the pilot all the way through the other side of a narrow gap.
      const rival=edge.copy(n).transformDirection(link.frame)
      const opposed=rival.dot(this.push)<-.5
      if(remove<=this.remove){
        if(opposed&&remove>this.opposed){this.counter.copy(rival);this.opposed=remove}
        return
      }
      if(opposed){this.counter.copy(this.push);this.opposed=this.remove}
      else if(rival.dot(this.counter)>=-.5)this.opposed=0
    }else if(t>=this.time-1e-9&&remove<=this.remove)return
    this.time=t
    this.remove=remove
    this.anchor.lerpVectors(from,to,t)
    const gap=edge.subVectors(this.anchor,p).dot(n)
    this.anchor.addScaledVector(n,r-gap+skin/link.scale).applyMatrix4(link.frame)
    this.push.copy(n).transformDirection(link.frame)
  }
  private capsule(link:Link,part:Round){
    const r=this.localRadius+part.r
    const t=capsuleTime(from,to,part.a,part.b,r)
    if(t>1)return
    center.lerpVectors(from,to,t)
    axis.subVectors(part.b,part.a)
    const h=clamp(edge.subVectors(center,part.a).dot(axis)/Math.max(1e-12,axis.lengthSq()))
    touch.copy(part.a).addScaledVector(axis,h)
    normal.subVectors(center,touch)
    if(normal.lengthSq()<1e-12){
      normal.set(0,0,1)
      if(Math.abs(axis.normalize().z)>.88)normal.set(1,0,0)
      normal.addScaledVector(axis,-normal.dot(axis))
    }
    this.consider(link,t,normal.normalize(),touch,r)
  }
  private panel(link:Link,part:Panel){
    if(!box.intersectsBox(part.bounds))return
    // A newly deployed feature can start with the eye completely inside
    // it. In that case take the nearest outward support plane. A two-sided
    // triangle normal alone would return the viewer to the interior.
    let inside=part.bounds.containsPoint(from),depth=Infinity
    for(let i=0;i<part.triangles.length;i++){
      if(part.groups&&!inside&&i%groupSize===0&&!box.intersectsBox(part.groups[i/groupSize])){
        i+=groupSize-1;continue
      }
      const f=part.triangles[i]
      a.copy(f.a).applyMatrix4(part.frame)
      b.copy(f.b).applyMatrix4(part.frame)
      c.copy(f.c).applyMatrix4(part.frame)
      if(inside){
        Triangle.getNormal(a,b,c,side)
        if(side.lengthSq()<.5)continue
        if(edge.subVectors(a,part.at).dot(side)<0)side.negate()
        const d=edge.subVectors(a,from).dot(side)
        if(d< -1e-8)inside=false
        else if(d<depth){depth=d;escape.copy(side);plane.copy(a)}
      }
      const t=triangleTime(from,to,a,b,c,this.localRadius,touch,normal)
      if(t<=1){
        if(t===0&&edge.subVectors(touch,part.at).dot(normal)<0)continue
        this.consider(link,t,normal,touch)
      }
    }
    if(inside&&Number.isFinite(depth))this.consider(link,0,escape,plane)
  }
  private test(link:Link,pass:number,end:Vector3){
    const first=pass===0
    from.copy(this.start).applyMatrix4(first?link.before:link.inverse)
    to.copy(end).applyMatrix4(link.inverse)
    // Looking directly through an orientation pole can reverse a frame
    // within one update. Do not sweep its discontinuity across the flight.
    if(first&&from.distanceToSquared(to)*link.scale**2>16**2&&this.start.distanceToSquared(end)<9){
      from.copy(this.start).applyMatrix4(link.inverse)
    }
    this.localRadius=(pass<5?radius:.37)/link.scale
    box.makeEmpty().expandByPoint(from).expandByPoint(to).expandByScalar(this.localRadius)
    if(!box.intersectsBox(link.bounds))return
    for(const part of link.rounds)this.capsule(link,part)
    for(const part of link.panels)this.panel(link,part)
  }
  resolve(g:Flight,from=g.prev){
    this.start.copy(from)
    for(let pass=0;pass<9;pass++){
      // Inside a closing pinch, prioritise clearance for the eye and
      // both near planes after the full suit has tried to slide clear.
      if(pass>=5)this.start.copy(g.pos)
      this.time=Infinity
      this.remove=this.opposed=0
      for(const link of this.live)this.test(link,pass,g.pos)
      if(!this.remove)return pass>0
      if(this.opposed){
        // Solve both normal constraints together. Parallel faces have
        // no common exit, so centre the eye between them.
        const c=this.push.dot(this.counter),s2=1-c*c
        if(s2<1e-6)edge.copy(this.push).multiplyScalar(.5*(this.remove-this.opposed))
        else edge.copy(this.push).multiplyScalar((this.remove-c*this.opposed)/s2)
          .addScaledVector(this.counter,(this.opposed-c*this.remove)/s2)
        g.pos.add(edge.clampLength(0,.55))
        this.start.copy(g.pos)
        if(edge.lengthSq()>1e-10)this.push.copy(edge).normalize()
      }else{
        this.start.copy(this.anchor)
        g.pos.addScaledVector(this.push,this.remove)
      }
      // Slide tangentially along a second contact when possible.
      if(!this.opposed&&pass!==0&&pass!==5&&this.time===0){
        const c=this.push.dot(this.previous),s2=1-c*c
        if(c<0&&s2>1e-8){
          const k=Math.min(.32/Math.sqrt(s2),-c*this.remove/s2)
          g.pos.addScaledVector(this.previous,k).addScaledVector(this.push,-c*k)
        }
      }
      this.previous.copy(this.push)
      const speed=g.vel.dot(this.push)
      if(speed>=0)continue
      g.vel.addScaledVector(this.push,-1.06*speed)
      if(speed< -8&&g.now>g.lastCollision+.5){
        g.lastCollision=g.now
        g.kick=Math.min(-speed*.009,.69)
        g.cue('impact',g.pos,this.push,-speed)
      }
    }
    return true
  }
}
