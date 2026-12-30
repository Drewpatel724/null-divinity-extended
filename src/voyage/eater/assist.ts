import type {Vector3} from 'three'
import {V,clamp} from '../../math'

// In the moving frame of the two trapped bodies. One local unit is the
// length of an arch on the gill. Times and masses are compressed together.
export const cradle=V(-164,25,0)
export const outbound=V(.49,0,-.872).normalize()
export const above=V(0,1,0)
export function point(x:number,y:number,out:Vector3){
  return out.copy(cradle).addScaledVector(outbound,x).addScaledVector(above,y)
}
const sx=525,sy=237,mx=251,my=15
export const sun=point(sx,sy,V())
export const sunRadius=99,moonRadius=24
const orbit=Math.hypot(mx-sx,my-sy),phase=Math.atan2(my-sy,mx-sx)
const MU=310000,spin=-Math.sqrt(MU/orbit**3)
const soften=25,moonMU=245000
const HZ=180,N=5*HZ,stride=5
export type Strike='star'|'moon'|'lost'

// The moon is held in one of the animal's filters. Releasing the filter
// gives it back its circular orbital velocity. The shard is a test mass.
// Pre-integrating five seconds makes aim prediction, stasis, replay and
// arbitrary fractional rewind all read from precisely the same ephemeris.
export class Assist {
  private readonly data=new Float64Array((N+1)*stride)
  strike:Strike='lost'
  duration=0
  work=0
  closest=Infinity
  speed=0
  readonly impact=V()
  readonly cursor=V()
  readonly moon=V()
  time=0

  constructor(){this.cast(32)}
  cast(speed:number,strength=1){
    this.speed=speed
    let x=0,y=0,vx=speed,vy=.07*speed,work=0
    const mu=strength*moonMU
    let ax=0,ay=0,rate=0
    this.closest=Infinity
    this.strike='lost'
    for(let n=0;n<=N;n++){
      const t=n/HZ
      if(n){
        vx+=ax*(.5/HZ);vy+=ay*(.5/HZ)
        x+=vx/HZ;y+=vy/HZ
      }
      const angle=phase+spin*t
      const rx=orbit*Math.cos(angle),ry=orbit*Math.sin(angle)
      const u=sx-x,v=sy-y,dx=u+rx,dy=v+ry
      const m2=dx*dx+dy*dy,s2=u*u+v*v
      const k=mu/((m2+soften)*Math.sqrt(m2+soften)),l=MU/(s2*Math.sqrt(s2))
      ax=l*u+k*dx;ay=l*v+k*dy
      // Work transferred by the moving gravitational potential. A fixed
      // attractor bends the trajectory but cannot supply this energy.
      const power=spin*k*(rx*dy-ry*dx)
      if(n){
        vx+=ax*(.5/HZ);vy+=ay*(.5/HZ)
        work+=(rate+power)*(.5/HZ)
      }
      rate=power
      const i=n*stride
      this.data[i]=x;this.data[i+1]=y
      this.data[i+2]=vx;this.data[i+3]=vy;this.data[i+4]=work
      this.closest=Math.min(this.closest,Math.sqrt(m2))
      if(m2<=moonRadius**2||s2<=sunRadius**2||n===N){
        this.strike=m2<=moonRadius**2?'moon':s2<=sunRadius**2&&work>600?'star':'lost'
        this.duration=t;this.work=work
        point(x,y,this.impact)
        break
      }
    }
    this.seek(0)
  }
  sample(seconds:number,out:Vector3,velocity=false){
    const step=clamp(seconds,0,this.duration)*HZ
    const floor=Math.floor(step),fraction=step-floor
    const a=floor*stride+(velocity?2:0),b=fraction?a+stride:a
    const table=this.data
    const x=table[a]+(table[b]-table[a])*fraction,y=table[a+1]+(table[b+1]-table[a+1])*fraction
    point(x,y,out)
    if(velocity)out.sub(cradle)
    return out
  }
  seek(seconds:number){
    this.time=clamp(seconds,0,this.duration)
    this.sample(this.time,this.cursor)
    return this.orbiter(this.time,this.moon)
  }
  orbiter(seconds:number,out:Vector3){
    const a=phase+seconds*spin
    return point(sx+orbit*Math.cos(a),sy+orbit*Math.sin(a),out)
  }
}
