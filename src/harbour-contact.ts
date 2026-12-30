import type {Vector3 as Vec} from 'three'
import type {Game} from './game'
import {V,clamp,smooth,tau} from './math'
import {approach,capsuleTime,triangleTime} from './swept'
import {quay,bearing} from './launch-route'
import {prepareLaunch,launchContact} from './launch-contact'

// The artists and the pilot measure from the same waterline. Positive
// local Z points through the open berth towards the last universe.
export {quay,bearing}
export const waterline=(rise:number)=>quay.y-13.4*(1-rise)
export const harbourRise=(dawn:number)=>smooth(7.62,16.62,dawn)
const lastUniverse=V(0,4,-66)
export const glassRadius=2.04
export const glassScale=(progress:number,open:number)=>1-.28*progress+open*1.44
export const bays=32,innerRadius=12.64,outerRadius=15.48
const edge=.212,arc=Math.PI-2*edge
export const wingAngle=(u:number)=>edge+u*arc
export const roofHeight=(u:number)=>.18+2.21*Math.sin(Math.PI*u)**2+.67*u
export const stem=(t:number)=>V(.81*Math.sin(6.51*t)*t-.31*t,1.66+t*13.54,.863*Math.sin(t*4.86)*t)
export const girth=(i:number)=>.72*(1-(i/11)**.81)+.084+(i===0?.304:0)

const body=.66,skin=.0012
const co=Math.cos(bearing),si=Math.sin(bearing)
const from=V(),goal=V(),velocity=V(),drift=V(),normal=V(),center=V()
const axis=V(),n=V(),touch=V(),at=V(),origin=V()
let first=Infinity,push=0

function register(t:number,d:number,x:number,y:number,z:number){
  if(t>first||t===first&&d<=push)return false
  first=t;push=d
  normal.set(x,y,z)
  return true
}

function capsule(a:Vec,b:Vec,r:number){
  const radius=r+body,t=capsuleTime(from,goal,a,b,radius)
  if(t>1||t>first)return
  at.lerpVectors(from,goal,t)
  axis.subVectors(b,a)
  n.subVectors(at,a)
  if(axis.lengthSq()>1e-12)n.addScaledVector(axis,-clamp(n.dot(axis)/axis.lengthSq()))
  const distance=n.length()
  if(distance>1e-8)n.multiplyScalar(1/distance)
  else{
    // A growing stem can wake up at the exact centre of a still camera.
    n.set(1,0,0)
    if(axis.lengthSq()>1e-12){
      n.addScaledVector(axis,-axis.x/axis.lengthSq()).normalize()
      if(n.lengthSq()<.1)n.set(0,1,0)
    }
  }
  register(t,Math.max(0,radius-distance),n.x,n.y,n.z)
}

// Split the annulus at its actual bay boundaries. The sides, roof and
// end faces have thickness. The two openings have no collision surface.
class Panels{
  private readonly vertices:Vec[]=[]
  private x0=Infinity
  private x1=-Infinity
  private y1=-Infinity
  private z0=Infinity
  private z1=-Infinity
  quad(a:Vec,b:Vec,c:Vec,d:Vec){
    this.vertices.push(a,b,d,b,c,d)
    this.x0=Math.min(this.x0,a.x-body,b.x-body,c.x-body,d.x-body)
    this.x1=Math.max(this.x1,a.x+body,b.x+body,c.x+body,d.x+body)
    this.y1=Math.max(this.y1,a.y+body,b.y+body,c.y+body,d.y+body)
    this.z0=Math.min(this.z0,a.z-body,b.z-body,c.z-body,d.z-body)
    this.z1=Math.max(this.z1,a.z+body,b.z+body,c.z+body,d.z+body)
  }
  sweep(){
    if(from.y>this.y1&&goal.y>this.y1||
       from.x<this.x0&&goal.x<this.x0||from.x>this.x1&&goal.x>this.x1||
       from.z<this.z0&&goal.z<this.z0||from.z>this.z1&&goal.z>this.z1)return
    const p=this.vertices
    for(let j=0;j<p.length;j+=3){
      const t=triangleTime(from,goal,p[j],p[j+1],p[j+2],body,touch,n)
      if(t>1||t>first)continue
      register(t,t===0?Math.max(0,body-touch.distanceTo(from)):0,n.x,n.y,n.z)
    }
  }
}
function pier(){
  const faces:Panels[]=[]
  for(const k of [-1,1]){
    const ring=(u:number)=>{
      const a=wingAngle(u),h=roofHeight(u)
      const point=(r:number,y:number)=>V(k*r*Math.sin(a),y,r*Math.cos(a))
      return [point(innerRadius,0),point(innerRadius,9.21),
        point(12.26,9.21),point(12.34,9.548+.32*h),point(12.63,9.426+.32*h),
        point(14.035,9.542+h),point(15.49,9.426+.32*h),point(15.78,9.548+.32*h),
        point(15.844,9.21),point(outerRadius,9.21),point(outerRadius,0)]
    }
    let left=ring(0)
    for(let j=1;j<=bays;j++){
      const right=ring(j/bays),face=new Panels()
      for(let i=1;i<left.length;i++)face.quad(left[i-1],right[i-1],right[i],left[i])
      faces.push(face)
      left=right
    }
    for(const u of [0,1]){
      const a=wingAngle(u),face=new Panels(),sign=u?1:-1
      const point=(r:number,y:number,lip:number)=>V(k*(r*Math.sin(a)+sign*lip*Math.cos(a)),y,
        r*Math.cos(a)-sign*lip*Math.sin(a))
      const end=(r:number,y:number)=>point(r,y,0)
      const door=(r:number,y:number)=>point(r,y,.32)
      face.quad(end(12.61,0),end(15.56,0),end(15.56,9.55),end(12.61,9.55))
      face.quad(door(12.9,.52),door(15.22,.52),door(15.22,9.13),door(12.9,9.13))
      faces.push(face)
    }
  }
  // Only the upper surfaces of these landings are above the sea floor
  // of free flight. Keep the entire channel over each walkway navigable.
  const island:Panels[]=[],deck=new Panels()
  const top=(x:number,z:number,w:number,d:number,h:number)=>{
    deck.quad(V(x-w,h,z-d),V(x+w,h,z-d),V(x+w,h,z+d),V(x-w,h,z+d))
  }
  top(0,16.59,2.44,2.76,1.148)
  top(0,0,.907,13.88,1.15)
  top(0,0,12.47,.95,1.153)
  for(const k of [-1,1])top(0,k*13.627,3.252,.679,1.15)
  const rim=(a:number,r:number,y:number)=>V(Math.sin(a)*r,y,Math.cos(a)*r)
  for(let j=0;j<48;j++){
    const a=tau*j/48,b=tau*(j+1)/48,section=new Panels()
    island.push(section)
    section.quad(rim(a,5.789,1.154),rim(b,5.789,1.154),rim(b,4.13,1.154),rim(a,4.13,1.154))
    section.quad(rim(a,4.13,1.154),rim(b,4.13,1.154),rim(b,3.872,1.608),rim(a,3.872,1.608))
    section.quad(rim(a,3.872,1.608),rim(b,3.872,1.608),rim(b,1.302,1.747),rim(a,1.302,1.747))
  }
  top(0,0,1.302,1.302,1.75)
  const rails=[]
  for(const x of [-2.331,2.331]){
    rails.push({a:V(x,1.127,13.82),b:V(x,1.127,19.38),r:.123})
    for(const z of [14.351,18.838])rails.push({a:V(x,1.207,z),b:V(x,1.86,z),r:.102})
  }
  return {faces,island,deck,rails}
}
let structure:ReturnType<typeof pier>|undefined

// A restored pose or a floor rising underneath an idle pilot can begin a
// step inside a solid. Choose its nearest exit before tracing the motion.
function escapeWing(){
  const x=Math.abs(from.x),z=Math.abs(from.z),r=Math.hypot(x,z)
  if(r<12.6||r>15.51)return
  const side=Math.sign(from.x),a=Math.atan2(x,from.z),u=(a-edge)/arc
  if(u<0||u>1)return
  const half=arc/(2*bays),off=((u*bays)%1-.5)*2*half
  const scale=Math.cos(half)/Math.cos(off)
  const inner=r-innerRadius*scale,outer=outerRadius*scale-r
  const cap=x*Math.cos(edge)-z*Math.sin(edge)+.32
  const localRadius=r/scale,h=roofHeight(u)
  const ridge=1-Math.abs(localRadius-14.035)/(localRadius<14.035?1.405:1.455)
  const top=9.426+.32*h+(.116+.68*h)*ridge-from.y
  const distance=Math.min(inner,outer,cap,top)
  if(distance<0)return
  if(distance===top)register(0,body+top,0,1,0)
  else if(distance===cap)register(0,body+cap,-side*Math.cos(edge),0,Math.sign(from.z)*Math.sin(edge))
  else{
    const f=(distance===inner?-1:1)/r
    register(0,body+distance,from.x*f,0,from.z*f)
  }
}

const trunk=Array.from({length:12},(_,i)=>stem(i/11))
const base=V(),tip=V()
function tree(dawn:number,world:number,motion:number){
  if(dawn<19.32||Math.abs(from.x)>2.6&&Math.abs(goal.x)>2.6&&from.x*goal.x>0||
    Math.abs(from.z)>2.6&&Math.abs(goal.z)>2.6&&from.z*goal.z>0)return
  // Match the bark's vertical growth, radial unfurling and small sway.
  let previous=0
  for(let i=0;i<trunk.length;i++){
    const p=trunk[i],h=clamp((p.y-1.73)/17)
    const spread=smooth(19.32+2.7*h,30.32+2*h,dawn)
    if(spread<=0)break
    const rise=smooth(19+3.31*h,29.53+1.94*h,dawn)
    const wind=Math.sin(world*1.153+(-.467*p.x+.241*p.z)*spread)*h*h*spread*motion
    tip.set(p.x*spread+.173*wind,1.731+(p.y-1.731)*rise,p.z*spread+.097*wind)
    const radius=girth(i)*spread
    if(i>0)capsule(base,tip,previous*1.05)
    previous=radius
    base.copy(tip)
  }
}

function local(v:Vec,out:Vec,floor:number){
  const x=v.x-quay.x,z=v.z-quay.z
  return out.set(x*co-z*si,v.y-floor,z*co+x*si)
}
function world(v:Vec,out:Vec){
  return out.set(v.x*co+v.z*si,v.y,v.z*co-v.x*si)
}

// Sweep the eye volume over the entire substep. A contact spends the
// fraction before impact and preserves the remaining tangent motion. No
// recoil or damage in the quiet interval after time resumes.
export function resolveHarbour(g:Game){
  if(g.stage!==9)return
  const dawn=g.harbourTime
  const morning=g.mission?.id==='morning'
  const glass=glassRadius*glassScale(clamp(g.patience/6.6),smooth(0,4.21,dawn))
  const relic=g.extended?lastUniverse:g.objective
  const harbour=dawn>7.62&&g.journey.rescued>0
  const near=harbour&&approach(g.prev,g.pos,quay)<23**2
  const floor=waterline(harbourRise(dawn)),low=-17.75-floor
  const launch=g.journey.rescued>0&&prepareLaunch(g,floor)
  if(!launch&&!near&&approach(g.prev,g.pos,relic)>(glass+body)**2)return
  local(g.prev,from,floor)
  local(g.pos,goal,floor)
  local(relic,center,floor)
  velocity.set(g.vel.x*co-g.vel.z*si,g.vel.y,g.vel.z*co+g.vel.x*si)
  let changed=false,spent=0
  for(let i=0;i<(launch?14:8);i++){
    first=Infinity;push=0
    let carry=0
    if(!morning)capsule(center,center,glass)
    if(near||changed&&harbour&&approach(from,goal,origin)<23**2){
      const h=Math.min(from.y,goal.y)
      const port=structure??=pier()
      if(h<13.4){
        escapeWing()
        for(const face of port.faces)face.sweep()
      }
      if(h<2.75){
        for(const landing of port.island)landing.sweep()
        port.deck.sweep()
        for(const rail of port.rails)capsule(rail.a,rail.b,rail.r)
      }
      if(h<17)tree(dawn,g.world,g.spatial?0:g.motion)
    }
    if(launch){
      // The moving launch can slide the eye toward the waterline or a
      // mooring post. Resolve the first surface, then trace what remains.
      if(from.y<low)register(0,low-from.y,0,1,0)
      else if(goal.y<low)register((from.y-low)/(from.y-goal.y),0,0,1,0)
      const hit=launchContact(from,goal,spent)
      if(hit&&register(hit.t,hit.push,hit.normal.x,hit.normal.y,hit.normal.z))carry=hit.motion
    }
    if(first>1){from.copy(goal);break}
    spent+=(1-spent)*first
    changed=true
    drift.subVectors(goal,from)
    from.addScaledVector(drift,first).addScaledVector(normal,push+skin)
    drift.multiplyScalar(1-first)
    drift.addScaledVector(normal,Math.max(0,carry-drift.dot(normal)))
    velocity.addScaledVector(normal,-Math.min(0,velocity.dot(normal)))
    goal.copy(from).add(drift)
  }
  if(!changed)return
  world(from,g.pos)
  g.pos.x+=quay.x;g.pos.y=Math.max(-17.75,g.pos.y+floor);g.pos.z+=quay.z
  world(velocity,g.vel)
}


