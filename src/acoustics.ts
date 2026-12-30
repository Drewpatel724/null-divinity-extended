import {propagation} from './propagation'
import {Escapements} from './chronometry'
import type {Game} from './game'
import type {PhotonSea} from './voyage/umbra/sim'
import type {Pellicle} from './voyage/pellicle/sim'
import {V,clamp} from './math'

// Mechanical sound conducted through the suit is independent of external
// time. Sound from other solid objects is reconstructed by its contact map.
// Only discrete events and material changes are sent to the audio thread.
const offset=V()
export class Acoustics{
  private escapements=new Escapements()
  private wet=-1
  private room=-1
  private lastFlow=-1
  private lastSide=0
  private lastSample=-99
  private lastPass=-99
  private lastPulse=-99
  private nextBreath=10.4
  private far=0
  private near=0
  private lastMission=''
  private phase=-1
  private first=false
  private tuned=false
  private nextSweep=0
  // Returning from preview reinstates this simulation with a fresh audio
  // graph. Publish continuous properties again without replaying cues.
  invalidate(){
    this.wet=this.room=this.lastFlow=-1
    this.lastSample=-99
  }
  update(g:Game,worldStep:number){
    this.escapements.update(g)
    const m=g.mission
    if(this.lastMission!==(m?.id??'')){
      this.phase=-1;this.lastMission=m?.id??''
      this.first=false;this.tuned=false
      this.nextSweep=0
    }
    if(!m&&g.stage===9)return
    if(g.now-this.lastSample>.116){
      this.lastSample=g.now
      const response=propagation(g)
      if(Math.abs(this.wet-response.absorption)>.024||Math.abs(this.room-response.room)>.024){
        this.wet=response.absorption;this.room=response.room
        g.cue('medium',undefined,undefined,this.wet)
        g.cues[g.cues.length-1].room=this.room
      }
      const flow=(g.beyond||g.mortal?.14:1)*clamp(.48*g.fall+.55*g.surge+.36*g.boost+.21*g.grip)
      if(Math.abs(flow-this.lastFlow)>.026||Math.abs(g.strafe-this.lastSide)>.095){
        this.lastFlow=flow;this.lastSide=g.strafe
        g.cue('pressure',undefined,undefined,flow)
        g.cues[g.cues.length-1].pan=g.strafe*.33
      }
      if(g.elapsed>this.nextBreath){
        g.cue('breath',undefined,undefined,g.hp<60?1.32:g.beyond?.57:.79)
        this.nextBreath=g.elapsed+(g.hp<60?6.3:10.77)+.5*Math.sin(g.elapsed)
      }
      if(!m&&!g.beyond&&g.now-this.lastPass>.84&&g.speed>19){
        // Closest approach to a real tracked piece at the current
        // relative velocity, including frozen and reversing bodies.
        let closest=13,who=-1,closing=0
        const rate=g.mode===1?0:g.mode===-1?-1.6:g.mode===2?2.75:1
        for(let i=0;i<g.bodies.length;i++){
          const b=g.bodies[i]
          if(!b.life||i===g.held||g.pos.distanceToSquared(b.p)>45*45)continue
          const vx=g.vel.x-b.v.x*rate,vy=g.vel.y-b.v.y*rate,vz=g.vel.z-b.v.z*rate
          const v2=vx*vx+vy*vy+vz*vz
          if(v2<22*22)continue
          const rel=offset.subVectors(b.p,g.pos)
          const d=(rel.x*vx+rel.y*vy+rel.z*vz)/v2
          if(d<0||d>.24)continue
          const gap=Math.sqrt(Math.max(0,rel.lengthSq()-d*d*v2))-b.radius
          if(gap<closest){who=i;closest=gap;closing=Math.sqrt(v2)}
        }
        if(who>=0){
          g.cue('flyby',g.bodies[who].p,undefined,clamp((1-closest/17)*closing/76,.17,1.32))
          this.lastPass=g.now
        }
      }
    }
    if(!m){
      if(g.inBattle){
        for(const a of g.actors){
          if(a.hp<=0||a.boss!==(g.stage===6)||g.now-this.lastPulse<.62)continue
          if(a.charge>.7&&a.charge<.8&&worldStep>0&&g.pos.distanceToSquared(a.p)<217*217){
            this.lastPulse=g.now
            g.cue('watch',a.p,undefined,a.boss?3:2)
          }
        }
      }
      return
    }
    if(m.id==='umbra'){
      const sea=m as PhotonSea
      if(this.phase!==-1&&worldStep!==0){
        if(Math.floor(sea.far)!==this.far&&m.phase<7)g.cue('watch',undefined,undefined,0)
        if(Math.floor(sea.near)!==this.near&&m.phase>=1&&m.phase<=3)
          g.cue('watch',sea.skiff,undefined,1)
      }
      this.near=Math.floor(sea.near)
      this.far=Math.floor(sea.far)
    }
    if(m.id==='pellicle'){
      const saint=m as Pellicle
      if(m.phase===2&&saint.echo<0)this.first=false
      if(m.phase===2&&!this.first&&saint.echo>=0){this.first=true;g.cue('sonar',m.objective,undefined,.72)}
      if(m.phase===4&&saint.tuned&&!this.tuned)g.cue('watch',saint.knot,undefined,4)
      this.tuned=saint.tuned
    }
    if(m.id==='shoal'&&worldStep>0&&g.world>=this.nextSweep&&m.phase<8){
      this.nextSweep=g.world+6.9+1.4*Math.cos(g.world)
      g.cue('flock',m.objective,undefined,m.phase===1?1.33:.83)
    }
    if(m.id==='vespers'&&m.phase>=9&&this.phase<9)g.cue('shore',m.objective)
    if(m.id==='umbra'&&m.phase===7&&this.phase!==7)g.cue('shore',m.objective)
    this.phase=m.phase
  }
}
