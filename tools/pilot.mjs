// Reproducible camera work for a single uncut flight. The pilot can read
// the instruments, move the mouse and operate the game's normal controls.
// It never sets a transform, health, inventory, clock or story flag.
export class Pilot {
  stage=-1
  shell=-1
  started=0
  exposed=0
  keyset=new Set()
  firstParry=0
  frozen=false
  portal=false
  held=0
  yawSpeed=0
  pitchSpeed=0
  once=new Set()
  steer(g,dt,control){
    const next=new Set()
    const hold=k=>next.add(k)
    const pulse=(k,id=k)=>{
      if(!this.once.has(id)){hold(k);this.once.add(id)}
    }
    const follow=()=>hold('KeyG')
    const beat=(a,b)=>t>=a&&t<b
    const t=g.elapsed
    let auto=false
    const aim=(at,ease=3.6,cap=1.25)=>{
      auto=true
      const x=at.x-g.pos.x,y=at.y-g.pos.y,z=at.z-g.pos.z
      const yaw=Math.atan2(x,-z),pitch=Math.atan2(y,Math.hypot(x,z))
      const d=yaw-g.yaw
      const clamp=v=>Math.min(cap,Math.max(-cap,v))
      const k=1-Math.exp(-dt*7.9)
      this.yawSpeed+=k*(clamp(Math.atan2(Math.sin(d),Math.cos(d))*ease)-this.yawSpeed)
      this.pitchSpeed+=k*(clamp((pitch-g.pitch)*ease)-this.pitchSpeed)
      g.look(this.yawSpeed*dt/.00235,-this.pitchSpeed*dt/.00235)
    }
    const target=(e,s)=>aim(g.objective,e,s)
    if(g.stage!==this.stage){
      this.stage=g.stage
      this.started=t
    }
    const a=t-this.started
    if(g.stage===0){
      if(beat(5.42,7.12))aim({x:12,y:2,z:64},2.32,.41)
      if(beat(7.12,8.07))hold('Mouse2')
      if(beat(7.83,10.71))aim({x:264,y:90,z:-911},3,.74)
      if(beat(9.29,10.21))hold('KeyR')
      if(beat(10.34,11.09))hold('KeyT')
      if(beat(10.91,11.85))target(2.94)
      if(t>=11.8)follow()
      if(t>=13.96&&g.distance<24)pulse('KeyE','seed')
    }else if(g.stage===1){
      if(a>.76&&a<4.41)target(2.86,.67)
      if(a>3.06&&g.age!==0)hold('Digit1')
      if(a>=4.41)follow()
      if(a>=8.17&&g.distance<24)pulse('KeyE','city')
    }else if(g.stage===2){
      if(a>1.18&&a<3.42)target(2.69,.95)
      if(a>2.91&&g.age!==1)hold('Digit2')
      if(a>3.44)follow()
      if(a>3.67&&a<4.31)hold('ShiftLeft')
      if(a>5.46&&a<6.81)hold('Mouse2')
      if(a>7.47)hold('Mouse0')
    }else if(g.stage===3){
      if(a>.92&&a<2.58)target(2.79,.86)
      if(a>1.68&&g.age!==2)hold('Digit3')
      if(a>2.6)follow()
      if(g.distance<67&&g.gateWidth>9.4)pulse('KeyF','iris')
    }else if(g.stage===4){
      if(a>.53&&g.mode===1)pulse('KeyF','resume')
      if(a<.94)target(3.11,1.06)
      if(a>.98)follow()
      if(a>1.24&&a<1.71)hold('KeyD')
      if(a>3.54&&!this.firstParry&&g.shots.some(s=>s.life>0&&s.p.distanceTo(g.pos)<33)){
        hold('Mouse2');this.firstParry=t
      }
      if(a>4.94)hold('Mouse0')
      if(a>5.61&&a<6.27)hold('KeyA')
      if(a>7.05&&g.age!==1)hold('Digit2')
    }else if(g.stage===5){
      if(a>=.57&&a<2.17)target(2.74,.83)
      if(a>=2.16)follow()
      if(a>4.17&&g.distance<25)pulse('KeyE','choir')
    }else if(g.stage===6){
      if(g.armor!==this.shell){this.shell=g.armor;this.exposed=t}
      const e=t-this.exposed
      if(a<1.6)target(2.94,.87)
      if(a>1.6)follow()
      if(a>4.45&&e>.93&&g.wrong)hold('Digit'+(g.desiredAge+1))
      if(!g.wrong&&e>2.14&&a>6.41)hold('Mouse0')
      if(a>3.1&&a<3.96)hold('KeyD')
      if(g.armor===1&&e>.23&&e<1.54)hold('KeyA')
      if(g.armor===1&&e>1.02&&e<1.76)pulse('KeyF','boss-stop')
      if(g.reflecting&&e>3.86&&g.readyShots&&g.mode===1)pulse('KeyF','release-mirror')
      if(g.reflecting&&e>5.3&&g.mode===0&&g.freezeCharge>.51)hold('KeyF')
      if(g.copying){
        if(e>2.63&&e<3.88)hold('KeyD')
        if(e>4.52&&e<6.11)hold('KeyA')
        if(e>5.62&&e<6.74)hold('KeyC')
      }
      if(g.armor===2&&e>.38&&g.mode===1)pulse('KeyF','boss-wake')
      if(g.armor===2&&e>1.03&&e<1.84)hold('Space')
    }else if(g.stage===7){
      if(a>1.19&&a<3.22)target(2.47,.58)
      if(a>3.22)follow()
      if(a>4.07&&g.distance>115)hold('ShiftLeft')
    }else if(g.stage===8){
      if(a>2.73)follow()
      if(a>.59&&a<2.47)aim({x:9,y:7,z:-63},2.47,.32)
    }else if(g.stage===9&&g.journey.rescued){
      // Stay for the passing launch before tracking the berth.
      if(a>11.8)aim({x:-33,y:a<20?-13:-10,z:-136},1.82,.28)
      if(a>16.4&&a<18.2)hold('KeyW')
    }
    if(!auto)this.yawSpeed=this.pitchSpeed=0
    for(const k of this.keyset)if(!next.has(k))control.release(k)
    for(const k of next)if(!this.keyset.has(k))control.down(k)
    this.keyset=next
  }
}
