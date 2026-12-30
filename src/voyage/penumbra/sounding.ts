import {V} from '../../math'
import type {Game} from '../../game'
import {second} from './orbit'
import {Beacon} from './tracers'

// A range gate in time. The observation is a past-directed photon,
// whereas the gun solver is future-directed. Kerr is unchanged under
// (t,phi) -> (-t,-phi). Reflect the azimuthal component about the
// observer's own meridian. Radius, polar motion and elapsed time agree.
export function pastBearing(origin:ReturnType<typeof V>,dir:ReturnType<typeof V>,out=V()){
  const a=origin.z,b=-origin.x,d=a*a+b*b
  const k=d>1e-16?2*(a*dir.x+b*dir.z)/d:0
  return out.set(dir.x-k*a,dir.y,dir.z-k*b).normalize()
}
export class Sounding{
  private readonly probe=new Beacon()
  private readonly bearing=V()
  private start=-Infinity
  private last=-Infinity
  target=-1
  delay=0
  active=false
  matched=false
  // A grazing ray can orbit for much longer than the first broad sweep.
  // Start fading only after its own arrival, retaining a rewind margin.
  get end(){return Math.max(43,this.target+2.2)}
  get reading(){return this.active&&this.delay>=0&&this.delay<this.end}
  get unresolved(){return this.target<0&&this.probe.path.outcome==='limit'}
  get strength(){
    if(!this.active||this.delay<0)return 0
    return Math.min(1,this.delay/.31,Math.max(0,(this.end-this.delay)/2))
  }
  strike(g:Game){
    if(g.input.rewind||g.now-this.last<.31)return
    this.last=g.now
    this.probe.send(g.pos,pastBearing(g.pos,g.spatial?.front??g.forward,this.bearing),0,1)
    // Clock the first radiant photosphere under the reticle.
    this.target=this.probe.flares[0]?.z??-1
    this.start=g.world;this.delay=0;this.matched=false;this.active=true
    g.cue('sonar',g.pos,undefined,.44)
  }
  step(g:Game,available:boolean){
    if(!this.active)return
    const before=this.delay
    this.delay=(g.world-this.start)*4
    if(!available||this.delay>this.end+4*5.8){this.active=false;return}
    this.matched=this.target>0&&this.delay>=this.target
    if(this.matched&&before<this.target){
      g.markAt=g.now
      g.cue('watch',g.pos,undefined,1)
    }
  }
  // Lookback in geometric units. Negative means that no gate is open.
  get gate(){return this.strength>0?this.delay/second:-1}
}
