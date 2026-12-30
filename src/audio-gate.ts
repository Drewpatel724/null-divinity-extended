// A pending Web Audio resume can finish after P has paused a new preview.
// suspend() on an already suspended context is then a no-op. Reapply the
// latest intent after that resume, without resuming a browser interruption.
type Clock=Pick<AudioContext,'state'|'resume'|'suspend'>
export class AudioGate{
  private paused=false
  private active?:Clock
  watch(ctx:AudioContext){
    this.active=ctx
    ctx.addEventListener('statechange',()=>this.settle(ctx))
  }
  private settle(ctx:Clock){
    if(this.active===ctx&&this.paused&&ctx.state==='running')void ctx.suspend().catch(()=>{})
  }
  play(ctx:Clock){
    this.active=ctx
    this.paused=false
    // Call synchronously, inside the original user gesture.
    void ctx.resume().then(()=>this.settle(ctx)).catch(()=>{})
  }
  pause(ctx:Clock){
    this.active=ctx
    this.paused=true
    void ctx.suspend().catch(()=>{})
  }
}
