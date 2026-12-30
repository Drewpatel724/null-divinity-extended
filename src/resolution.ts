import {clamp} from './math'

// The renderer may be quantised by vsync. Use short fixed windows rather than
// reacting to one shader compile or a single long event between two frames.
export class AutoDetail{
  coarse=false
  private count=0
  private sum=0
  private worst=0
  private slow=0
  private reserve=0
  private delay=0
  private retry=0
  private lastRise=-1
  private steps=0
  private clearWindow(){
    this.count=this.sum=this.worst=this.slow=0
  }
  reset(){
    this.coarse=false
    this.clearWindow()
    this.reserve=this.delay=this.retry=this.steps=0
    this.lastRise=-1
  }
  update(dt:number,scale:number,pixels:number){
    if(!Number.isFinite(dt)||!Number.isFinite(pixels)||dt<=0||pixels<=0)return scale
    const minimum=clamp(Math.sqrt(198000/pixels),.36,1)
    scale=clamp(scale,minimum,1)
    this.steps++
    const ms=Math.min(dt*1000,52)
    this.sum+=ms
    this.worst=Math.max(this.worst,ms)
    if(ms>19.5)this.slow++
    if(++this.count<32)return scale
    const mean=(this.sum-this.worst)/31,slow=this.slow
    this.clearWindow()
    if(mean>19.4&&slow>=6){
      // A failed attempt to restore MSAA, temporal resolve or the higher
      // mesh tier gets a longer cooldown. Avoid oscillation at this boundary.
      if(this.lastRise>=0&&this.steps-this.lastRise<=96){
        this.retry=Math.min(5,this.retry+1)
        this.lastRise=-1
      }
      this.reserve=0
      this.delay=this.steps+32*(6+this.retry*5)
      if(scale>minimum+.005){
        const next=Math.max(minimum,scale*clamp(Math.sqrt(16.3/mean),.83,.935))
        if(next<.54)this.coarse=true
        return next
      }
      this.coarse=true
      return minimum
    }
    if(mean<=17.5&&slow<=3)this.reserve++
    else this.reserve=0
    if(this.reserve>=6&&this.steps>=this.delay){
      this.reserve=0
      if(this.coarse&&scale>=.62){
        this.coarse=false
        this.lastRise=this.steps
      }else if(scale<.9999){
        this.lastRise=this.steps
        return Math.min(1,scale*1.083)
      }else this.retry=0
    }
    return scale
  }
}
