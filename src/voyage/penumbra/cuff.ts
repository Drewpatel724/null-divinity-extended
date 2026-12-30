import {clamp,ease} from '../../math'

// The glove follows the force applied to the suit, never its camera. The
// spool has four pads with separate return springs in series. Ring and
// little fingers carry the line first, leaving the index free for aiming.
export class Cuff{
  load=0
  travel=0
  shock=0
  side=0
  speed=0
  impulse=0
  readonly tendons=[0,0,0,0]
  private release=1
  get active(){return this.release<1}

  pull(dt:number,extension:number,deflection:number,bend:number,branchTime:number){
    // The magnetic spring in tether() accelerates at 18 per metre.
    // Bending the carrier path adds a lateral reaction even as extension
    // approaches zero. Scale forces into the actuator's finite travel.
    const force=Math.hypot(18*extension,.68*bend)
    this.load=force/(force+58)
    this.side+=(clamp(deflection/4,-1,1)-this.side)*ease(14,dt)
    this.release=0
    // The branch impulse travels on the seed's clock. Pausing holds the
    // twist and rewinding below the split removes the impulse completely.
    const t=branchTime
    this.shock=t>=0&&t<.86?1.42*Math.exp(-6.4*t)*Math.sin(26*t):0
    this.advance(dt,.12+.79*this.load)
  }

  slack(dt:number){
    if(this.release>=1)return
    this.release=Math.min(1,this.release+dt)
    this.side*=Math.exp(-10*dt)
    this.load=0
    this.shock=-1.25*Math.exp(-8.7*this.release)*Math.sin(23*this.release)
    this.advance(dt,0)
    if(this.release>=1){
      this.shock=this.travel=this.speed=this.side=this.impulse=0
      this.tendons.fill(0)
    }
  }

  private advance(dt:number,target:number){
    // Exact damped step response at constant extension during a suit tick.
    // No frame-count dependence or vulnerable explicit spring integration.
    const x=this.travel-target,y=this.speed+13*x
    const c=Math.cos(16*dt),s=Math.sin(16*dt),e=Math.exp(-13*dt)
    this.travel=target+e*(x*c+y*s/16)
    this.speed=e*(this.speed*c-(13*y/16+16*x)*s)
    this.impulse=clamp(.86*this.travel+.49*this.shock)
    const k=ease(39,dt)
    for(let j=0;j<4;j++){
      const source=j===3?this.impulse:this.tendons[j+1]
      this.tendons[j]+=(source-this.tendons[j])*k
    }
  }
}
