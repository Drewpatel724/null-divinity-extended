import type {Vector3} from 'three'
import {actions,AIM_RATE} from '../../src/flight'
import type {Game} from '../../src/game'
import {V,angleDiff,clamp} from '../../src/math'

// A list of buoy sightings. The first triplet is the passage to fly.
// The second, when present, is the landmark to keep in sight.
type Mark=[number,number,number,number]|[number,number,number,number,number,number,number]
export function passage(rows:Mark[],arrival?:[number,number,number]){
  const n=rows.length-1,w=rows[0].length
  if(!n||rows.some((r,i)=>r.length!==w||i&&r[0]<=rows[i-1][0]))throw Error('Bad passage')
  // Clamped cubic tangents keep speed and acceleration continuous
  // between marks. When an action splits a manoeuvre in two, carry
  // the velocity from the first leg into the second.
  const tangent=rows.map(()=>Array<number>(w).fill(0)),upper=Array<number>(n+1).fill(0)
  if(arrival)for(let j=0;j<3;j++)tangent[0][j+1]=arrival[j]
  for(let i=1;i<n;i++){
    const l=rows[i-1],c=rows[i],r=rows[i+1]
    const a=c[0]-l[0],b=r[0]-c[0],inv=1/(2*(a+b)-b*upper[i-1])
    upper[i]=a*inv
    for(let k=1;k<w;k++){
      const v=(c[k]!-l[k]!)/a,u=(r[k]!-c[k]!)/b
      tangent[i][k]=(3*(v*b+u*a)-b*tangent[i-1][k])*inv
    }
  }
  for(let i=n-1;i>0;i--)for(let k=1;k<w;k++)tangent[i][k]-=upper[i]*tangent[i+1][k]
  return (t:number,out:Vector3,gaze=false)=>{
    let i=0
    while(i<n-1&&t>rows[i+1][0])i++
    const a=rows[i],b=rows[i+1],d=b[0]-a[0],x=clamp((t-a[0])/d)
    const s=x*x*(3-2*x),u=d*x*(1-x)
    for(let j=0;j<3;j++){
      const k=j+(gaze?4:1)
      out.setComponent(j,a[k]!*(1-s)+b[k]!*s+u*((1-x)*tangent[i][k]-x*tangent[i+1][k]))
    }
    return out
  }
}
export type Passage=ReturnType<typeof passage>

export class Helm{
  private readonly neutral=actions()
  private readonly aim=V()
  private readonly bearing=V()
  private readonly spot=V()
  private readonly thrust=V()
  private rateX=0
  private rateY=0
  private accelX=0
  private accelY=0
  private phase=-1
  private entered=0
  private began=-1
  time=0
  age=0
  begin(g:Game){
    if(this.began<0)this.began=g.now
    if(this.phase!==g.mission!.phase){this.phase=g.mission!.phase;this.entered=g.now}
    this.time=g.now-this.began
    this.age=g.now-this.entered
    Object.assign(g.input,this.neutral)
    return g.input
  }
  // Slew both axes together, with finite acceleration and jerk. Mouse
  // input is the only link from the sight line to the suit orientation.
  look(g:Game,dt:number,target:Vector3,speed=.91,other=target,mix=0){
    const h=this.aim.subVectors(target,g.pos).normalize()
    if(mix)h.lerp(this.bearing.subVectors(other,g.pos).normalize(),mix).normalize()
    const yaw=angleDiff(g.yaw,Math.atan2(h.x,-h.z))
    const pitch=clamp(Math.atan2(h.y,Math.hypot(h.x,h.z)),-1.496,1.496)-g.pitch
    const gain=Math.min(4.41,speed/Math.max(.00001,Math.hypot(yaw,pitch)))
    const x=(yaw*gain-this.rateX)*12.1,y=(pitch*gain-this.rateY)*12.1
    const limit=Math.min(1,3.16/Math.max(.00001,Math.hypot(x,y)))
    const dx=x*limit-this.accelX,dy=y*limit-this.accelY
    const rate=Math.min(1,dt*23/Math.max(.00001,Math.hypot(dx,dy)))
    this.accelX+=dx*rate;this.accelY+=dy*rate
    this.rateX+=this.accelX*dt;this.rateY+=this.accelY*dt
    const s=dt/(AIM_RATE*g.sensitivity)
    g.look(s*this.rateX,-s*this.rateY)
  }
  // Convert a desired world-space velocity to actual input axes. Manual
  // flight uses vertical lift even when the operator is looking down.
  push(g:Game,v:Vector3,boost=false){
    const i=g.input,d=g.forward
    i.boost=boost
    const f=1/(34+79*g.boost)
    const forward=(d.x*v.x+d.z*v.z)/Math.max(.012,1-d.y*d.y)
    const strafe=v.dot(g.right),lift=v.y-d.y*forward
    const factor=Math.min(f,1/Math.max(.001,Math.abs(forward),Math.abs(strafe),Math.abs(lift)))
    i.forward=forward*factor;i.strafe=strafe*factor;i.lift=lift*factor
  }
  reach(g:Game,target:Vector3,speed:number,boost=false,margin=0){
    const t=this.thrust.subVectors(target,g.pos)
    const d=t.length()
    t.multiplyScalar(Math.min(speed,Math.max(0,d-margin)*2.53)/Math.max(.001,d))
    this.push(g,t,boost)
  }
  run(g:Game,path:Passage,t:number,boost=false){
    // Look a fraction of a second ahead to overcome the damping jets.
    // Feedback pulls the passage back after currents or recoil.
    const position=path(t,this.spot)
    const v=path(t+.128,this.thrust).sub(position).multiplyScalar(1/.128)
    v.addScaledVector(position.sub(g.pos),2.42)
    this.push(g,v,boost)
  }
  fly(g:Game,dt:number,path:Passage,t:number,boost=false,speed=.91){
    this.look(g,dt,path(t+.219,this.spot,true),speed)
    this.run(g,path,t,boost)
  }
}
