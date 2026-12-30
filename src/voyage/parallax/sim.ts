import {Euler,Quaternion,Vector3} from 'three'
import type {Game} from '../../game'
import {AGES,basis,clamp,ease,smooth,tau,V} from '../../math'
import type {Mission} from '../types'
import {pose,Trace} from './track'

export const LENS=V(0,0,-148)
const CHANNEL=[LENS.clone().add(V(-3.74,4.19,0)),LENS.clone().add(V(3.74,4.19,0))]
export const REST=[V(-164,-66,46),V(164,-66,46)]
export const SEAT=[V(164,66,-342),V(-164,66,-342)]
export const GATE=V(0,0,-483)
export const MIRROR=-868
export const GOLD=V(2.65,.94,.17),ICE=V(.054,1.23,2.05),IVORY=V(1.65,1.47,1.37)
export const INKS=[GOLD,ICE]
const aim=V(),d=V(),target=V(),contact=V()
const reach=51
const cuePoint=V(88,-52,-247)
const normals=SEAT.map(s=>basis(V().subVectors(LENS,s).normalize()))
const shafts=SEAT.map(s=>s.clone().sub(LENS).normalize())
const pivot=V(),obstacle=V(),orientation=new Quaternion(),rotation=new Euler()
const face=V()

// Tracked palms are player-relative offsets already oriented in world
// space. Flat-screen hands use the camera frame instead.
export function handPoint(out:Vector3,g:Game,side:'grip'|'fire',forward:number,right:number,up:number){
  out.copy(g.pos)
  const palm=g.spatial?.[side]
  if(palm)return out.add(palm)
  return out.addScaledVector(g.forward,forward).addScaledVector(g.right,right).addScaledVector(g.up,up)
}

// Kinematics shared by the visible brass and its contact volumes.
export function cord(out:Vector3,t:number,k:number){
  const u=1-t,s=2*k-1
  out.copy(REST[k]).add(aim.set(0,-21,0)).multiplyScalar(u*u*u)
  out.addScaledVector(aim.set(s*297,-89,-31),3*u*u*t)
  out.addScaledVector(aim.set(s*237,-96,-227),3*u*t*t)
  out.addScaledVector(contact.copy(SEAT[1-k]).add(aim.set(s*18,9,-21)),t*t*t)
  return out
}
const rails=REST.map((_,k)=>Array.from({length:22},(_,j)=>cord(V(),j/21,k)))

export function lensPose(g:Game,m:Palimpsest,i:number,position:Vector3,q:Quaternion){
  const k=i*2-1,t=g.world
  const merge=smooth(0,2.79,g.now-m.joined)
  const flash=clamp(1-(g.now-m.impact[2])*1.51)
  const open=1-smooth(31,84,g.pos.distanceTo(LENS))
  const theta=.57+.11*Math.sin(t*.63)+.14*g.age+merge*1.43
  const h=-(open*14.17+merge*103+flash*6.17)*k
  position.copy(LENS)
  position.x-=Math.sin(theta)*h
  position.y+=Math.cos(theta)*h
  q.setFromEuler(rotation.set(0,.31*k*Math.cos(t*.568),theta+i*Math.PI))
}
export function latchPose(k:number,open:number,rest:number,p:Vector3,q:Quaternion){
  p.set(k*7.36*open,-3*open-5*(1-rest),0)
  q.setFromAxisAngle(face.set(0,0,1),-k*(.47*open+.18*(1-rest)))
}

// The touch event and the two-bone arm solve against the same wrist.
export function wrist(out:Vector3,k:number,t:number,reach:number,fire:number){
  return out.set(k*(5.31+1.38*reach),-6.03+reach*2.13+.46*Math.sin(t*1.61+k),2.81+3.71*reach+fire*.94)
}
export function mirrorAngle(g:Game){
  const mirror=basis(face.copy(g.forward).setZ(-g.forward.z))
  return mirror.multiply(orientation.setFromAxisAngle(face.set(0,0,1),-g.bank))
}
export function mirrorReach(g:Game,m:Palimpsest){
  const close=smooth(118,29,g.pos.distanceTo(m.reflection))
  return close*(.76+.24*Math.max(g.grip,smooth(0,.51,g.now-m.touched)))
}
export function erosion(g:Game,m:Palimpsest){return clamp((g.now-m.touched-.39)/1.62)}

const tasks=[
  'Lift the gold weight','Carry gold through the lens','Reach the gold cradle',
  'Unseal the blue weight','Carry blue through the lens','Reach the blue cradle',
  'Return to the crossing','Freeze both echoes together','Fly through the seam',
  'Touch your reflection',''
]

export class Palimpsest implements Mission{
  readonly id='parallax' as const
  readonly title='The Palimpsest'
  phase=0
  complete=false
  objective=V()
  targetRadius=25
  hint=''
  task=tasks[0]
  progress:number|null=null
  get requiredAge(){return this.phase<3?0:this.phase<6?1:this.phase<8?2:null}
  tracks=[new Trace(),new Trace()]
  echoes=[pose(),pose()]
  stone=REST.map(p=>p.clone())
  velocity=V()
  carrying=-1
  seated=false
  unwind=0
  shutter=0
  // The signed playhead runs from departure to arrival and then back.
  beat=0
  aligned=false
  overlap=0
  playback=1
  // A short history of real playhead positions, including changes in
  // direction, supplies each suit's wake. It stands still under stasis.
  wake=new Float32Array(39).fill(1)
  private wakeTime=-1
  joined=Infinity
  touched=Infinity
  opening=0
  reflection=V()
  impact=[-100,-100,-100]
  nextShot=-100
  private returnBeat=0
  private recoil=V()
  private released=-100
  private alignedCue=-100
  private latchCue=-100
  private detent=0

  start(g:Game){
    g.pos.set(0,6,501)
    g.vel.set(0,0,-10)
    g.pitch=.018
    this.guide(g)
  }
  press(g:Game,key:string){
    if(this.complete)return
    if(this.seated&&g.age!==this.requiredAge)this.depart(g)
    if(key==='Mouse2')this.lift(g)
    if(key==='KeyE')this.touch(g)
    if(key==='Mouse0')this.lance(g)
    this.guide(g)
  }
  private lift(g:Game){
    if(this.phase!==0&&this.phase!==3)return
    const k=this.phase===0?0:1
    if(g.age!==k||this.stone[k].distanceTo(g.pos)>reach||k&&this.shutter<.83)return
    this.carrying=k
    this.phase++
    this.velocity.setScalar(0)
    this.tracks[k].record(g,this.stone[k])
    g.ignite(this.stone[k],INKS[k],3.2)
    g.cue('grip',this.stone[k])
    g.power=1;g.kick=.31
  }
  private carry(g:Game,dt:number){
    const k=this.carrying,p=this.stone[k],track=this.tracks[k]
    const crossing=this.phase===1||this.phase===4
    const point=crossing?LENS:SEAT[k]
    // Critically damped gravity grip. A heavy weight swings wide on a
    // course reversal. Its last few metres are drawn into the socket.
    const dist=point.distanceTo(g.pos)
    const socket=crossing?CHANNEL[k]:point
    const magnet=smooth(crossing?47:38,22,dist)*(g.age===k?1:0)
    const goal=target.copy(g.pos).addScaledVector(g.forward,17.24)
      .addScaledVector(g.right,g.aimAssist?-4.34:-7.36).addScaledVector(g.up,-3.32).lerp(socket,magnet)
    const spring=8.5+magnet*4
    this.velocity.addScaledVector(d.subVectors(goal,p),spring*spring*dt)
    this.velocity.lerp(d.copy(g.vel).multiplyScalar(1-magnet),ease(2*spring,dt))
    p.addScaledVector(this.velocity,dt)
    d.subVectors(p,g.pos)
    const r=d.length()
    if(r<10.3){
      if(r<.001)d.copy(g.forward)
      else d.divideScalar(r)
      p.copy(g.pos).addScaledVector(d,10.3)
      this.velocity.addScaledVector(d,Math.max(0,d.dot(g.vel)-d.dot(this.velocity)))
    }
    // The channels leave space for both weights to operate the lens at
    // once. A pilot inside the lens can use either face of the channel.
    const near=p.distanceTo(socket)<(crossing?5.31:12.8)
    const inside=crossing&&dist<18&&p.distanceTo(point)<12.8
    const at=(near||inside)&&dist<38&&g.age===k
    const seat=at&&!crossing
    if(seat)p.copy(point)
    track.record(g,p,at&&crossing,seat)
    if(!at)return
    if(crossing)this.phase++
    else{
      this.seated=true
      this.carrying=-1
      g.freezeCharge=1
    }
    g.cue(seat?'ward':'heal',point)
    g.ignite(point,INKS[k],4.2)
    g.kick=seat?.45:.19;g.power=.81
    this.impact[crossing?2:k]=g.now
  }
  private depart(g:Game){
    const first=this.phase===2
    this.seated=false
    this.phase=first?3:6
    this.tracks[first?0:1].at(1,this.echoes[first?0:1])
    // Shedding the loaded counterweight pushes the pilot off the plate.
    // The old body stays at the exact point where its recording ended.
    this.released=g.now
    this.recoil.copy(g.forward).multiplyScalar(-32).addScaledVector(g.right,14)
    this.recoil.addScaledVector(g.up,-2.4)
    g.cue('notify')
  }
  private replay(g:Game,w:number){
    if(this.phase<3)return
    if(this.phase<6){
      // The second clamp is mechanically coupled to the first weight,
      // so rewinding your own approach draws it out of the blue cradle.
      this.unwind=clamp(this.unwind-w,0,4.34)
      this.playback=1-smooth(0,3.28,this.unwind)*1.07
      this.tracks[0].at(this.playback,this.echoes[0])
      this.stone[0].copy(this.echoes[0].weight)
      const previous=this.shutter
      const separation=this.stone[0].distanceTo(SEAT[0])
      const pressure=smooth(18,106,separation)
      // A loaded ratchet gives the pilot a beat to transfer their thumb
      // from rewind to grip. Its release is also stopped by stasis.
      if(pressure>=.83)this.detent=1.32
      else this.detent=Math.max(0,this.detent-Math.abs(w))
      this.shutter=this.phase>3?1:Math.max(pressure,.84*smooth(0,.38,this.detent))
      if(previous<.83&&this.shutter>=.83&&g.now-this.latchCue>1.2){
        this.latchCue=g.now
        g.cue('ward',REST[1]);g.ignite(REST[1],ICE,3.6)
      }
      return
    }
    if(this.phase===6&&g.pos.distanceTo(LENS)<75&&g.age===2){
      this.phase=7;this.beat=0
      g.freezeCharge=1
      g.cue('notify')
    }
    if(this.phase===7){
      // The traces meet at offset zero. Slow both clocks at contact.
      this.beat+=w
      const seconds=((this.beat%16)+16)%16
      const t=seconds<=8?seconds-4:12-seconds
      this.playback=Math.sign(t)*smooth(.76,4,Math.abs(t))
    }else if(this.phase===8||this.phase===9||this.complete){
      this.playback=smooth(0,2.95,g.now-this.joined)
    }else{
      this.returnBeat=clamp(this.returnBeat+w,0,4.2)
      this.playback=1-2*smooth(0,4.2,this.returnBeat)
    }
    this.overlap=1
    for(let k=0;k<2;k++){
      this.tracks[k].at(this.playback,this.echoes[k])
      this.stone[k].copy(this.echoes[k].weight)
      this.overlap=Math.min(this.overlap,1-smooth(8,79,this.stone[k].distanceTo(LENS)))
    }
    const together=this.phase===7&&this.overlap>.91
    if(together&&!this.aligned&&g.now-this.alignedCue>2){
      g.cue('ward',LENS);this.alignedCue=g.now
      g.ignite(LENS,IVORY,2.8)
    }
    this.aligned=together
  }
  private touch(g:Game){
    if(this.phase===7){
      if(!this.aligned||g.age!==2||g.stopped<=0||g.pos.distanceTo(LENS)>69)return
      this.joined=g.now
      this.phase=8
      g.stopped=0
      g.siphonAt.copy(LENS)
      g.cue('break',LENS,undefined,1.96)
    }else if(this.phase===9&&g.pos.distanceTo(this.reflection)<44){
      this.touched=g.now
      this.complete=true
      this.phase=10
      wrist(g.siphonAt,-1,g.world,mirrorReach(g,this),0)
      g.siphonAt.add(aim.set(.26,.076,.82)).multiplyScalar(1.27)
        .applyQuaternion(mirrorAngle(g)).add(this.reflection)
      g.siphonAt.y+=2.35*smooth(118,29,g.pos.distanceTo(this.reflection))
    }else return
    g.cue('drain',g.siphonAt)
    g.lastDrain=g.now
    g.power=1;g.flash=.48;g.kick=.77
    g.freezeCharge=1
    g.ignite(g.siphonAt,IVORY,6.1)
  }
  private lance(g:Game){
    if(g.now<this.nextShot)return
    this.nextShot=g.now+.147
    g.fire=1
    g.kick=Math.max(.13,g.kick)
    aim.copy(g.pos).addScaledVector(g.forward,2.21).addScaledVector(g.right,.95).addScaledVector(g.up,-.58)
    let best=488,index=-1
    for(let i=0;i<3;i++){
      const p=i===2?LENS:this.stone[i],r=i===2?9:6.2
      d.subVectors(p,g.pos)
      const along=d.dot(g.forward),h=r*r-d.lengthSq()+along*along
      if(h<0||along<0)continue
      const q=along-Math.sqrt(h)
      if(q>0&&q<best){best=q;index=i}
    }
    contact.copy(g.pos).addScaledVector(g.forward,best)
    g.emitLance(aim,contact,true)
    if(index<0)return
    this.impact[index]=g.now
    g.cue('hit',contact)
    g.ignite(contact,index===2?IVORY:INKS[index],3.7)
    g.markAt=g.now
  }
  private collision(g:Game){
    const p=g.pos
    for(let i=0;i<2;i++){
      if(this.carrying!==i&&this.phase<7)g.solid(this.stone[i],6.14)
      if(p.z<-324&&Math.abs(p.x)>133){
        const shaft=shafts[i],h=clamp(d.subVectors(p,SEAT[i]).dot(shaft),12,202)
        const bearing=smooth(18,35,h)*smooth(109,93,h)
        g.solid(obstacle.copy(SEAT[i]).addScaledVector(shaft,h),9.53+bearing*3.22)
      }
      if(Math.abs(p.x)>150&&p.z<53&&p.z>-371){
        const rail=rails[i]
        for(let j=1;j<rail.length;j++){
          const a=rail[j-1],b=rail[j]
          if(p.z>a.z+6||p.z<b.z-6)continue
          d.subVectors(b,a)
          const t=clamp(obstacle.subVectors(p,a).dot(d)/d.lengthSq())
          obstacle.copy(a).addScaledVector(d,t)
          obstacle.y-=.58
          g.solid(obstacle,1.98)
          if(j%4===1){
            obstacle.copy(b)
            obstacle.y+=clamp(p.y-b.y,-3.61,3.61)
            g.solid(obstacle,1.52)
          }
        }
      }
      if(SEAT[i].distanceToSquared(p)<34*34){
        g.solid(obstacle.set(0,0,-9.3).applyQuaternion(normals[i]).add(SEAT[i]),13.8)
        for(let j=0;j<12;j++){
          const a=j*tau/12
          g.solid(obstacle.set(12.4*Math.cos(a),12.4*Math.sin(a),-1)
            .applyQuaternion(normals[i]).add(SEAT[i]),5.36)
        }
      }
      const moor=REST[i]
      if(Math.abs(p.x-moor.x)<32&&Math.abs(p.z-moor.z)<32){
        const y=Math.min(moor.y-17,p.y)
        g.solid(obstacle.set(moor.x,y,moor.z),11.1-6*smooth(36,133,moor.y-y))
        const open=i?this.shutter:g.age===0||this.phase>0?1:0
        const rest=1-smooth(15,42,this.stone[i].distanceTo(moor))
        for(let k=-1;k<2;k+=2){
          latchPose(k,open,rest,pivot,orientation)
          for(let j=-1;j<2;j++)for(let n=-1;n<2;n+=2){
            obstacle.set(k*(3.7+j*.6),j*5,n*3.6).applyQuaternion(orientation).add(pivot).add(moor)
            g.solid(obstacle,4.16)
          }
        }
      }
      if(LENS.distanceToSquared(p)<86*86||this.phase===8){
        lensPose(g,this,i,pivot,orientation)
        for(let j=0;j<8;j++){
          const a=(j-3.5)*.275+(i*2-1)*.131
          for(let n=0;n<3;n++){
            const r=18.4+5.1*n
            obstacle.set(-Math.sin(a)*r,Math.cos(a)*r,0).applyQuaternion(orientation).add(pivot)
            g.solid(obstacle,3.81)
          }
        }
      }
    }
    if(this.phase===7)g.solid(LENS,12.3)
    // The two leaves have a common opening. Inside the thickness of the
    // gate, slide along the reveal instead of ejecting the pilot sideways.
    const aperture=this.opening>.43
    const x=102*this.opening,y=138*this.opening
    if(aperture&&Math.abs(g.prev.z-GATE.z)<37){
      this.bound(g,0,-x,x);this.bound(g,1,-y,y)
    }
    const within=aperture&&Math.abs(p.x)<=x&&Math.abs(p.y)<=y
    if(this.phase===8&&p.z<=GATE.z&&within){
      this.phase=9
      g.cue('rush');g.kick=.32
    }
    const behind=g.prev.z<GATE.z
    this.bound(g,0,-266,266)
    this.bound(g,1,-191,198)
    this.bound(g,2,within||behind?MIRROR+9:GATE.z+37,behind&&!within?GATE.z-37:622)
    if(this.phase>=9){
      this.reflection.set(p.x,p.y,2*MIRROR-p.z)
      if(this.complete)this.reflection.lerp(p,.74*smooth(.81,2.88,g.now-this.touched))
    }
  }
  private bound(g:Game,k:number,min:number,max:number){
    const p=g.pos.getComponent(k)
    if(p>=min&&p<=max)return
    g.pos.setComponent(k,clamp(p,min,max))
    const v=g.vel.getComponent(k)
    if(v*(p<min?-1:1)>0)g.vel.setComponent(k,0)
    if(Math.abs(v)>14&&g.now-g.lastCollision>.65){
      g.lastCollision=g.now;g.kick=Math.min(.43,Math.abs(v)*.009)
      g.cue('impact',g.pos,undefined,Math.abs(v))
    }
  }
  private guide(g:Game){
    const phase=this.phase,k=phase<3?0:1
    this.progress=null
    this.task=tasks[phase]
    const obj=this.objective
    if(phase<6){
      if(phase===0||phase===3)obj.copy(REST[k])
      else if(phase===1||phase===4)obj.copy(LENS)
      else obj.copy(SEAT[k])
      this.targetRadius=this.carrying<0?25:19
    }else if(phase<8){
      obj.copy(LENS)
      if(phase===6)obj.lerp(cuePoint,smooth(77,199,g.pos.distanceTo(LENS)))
      this.targetRadius=g.aimAssist?54:36
    }else if(phase===8||phase===9&&g.pos.z>GATE.z+36){
      // In the mirror room, the other body always shares our lateral
      // coordinates. A pilot who backtracks needs the seam as a waypoint
      // again, otherwise follow can drive straight into a solid wing.
      this.task=tasks[8]
      obj.copy(GATE);obj.z-=72
      this.targetRadius=6
    }else{
      obj.copy(this.reflection)
      if(this.complete)obj.z=2*MIRROR-g.pos.z
      this.targetRadius=30
    }
    const dist=obj.distanceTo(g.pos)
    const age=this.requiredAge
    const fly=g.input.focus?'':'Hold [G] to fly'
    if(this.seated){
      this.task='Leave an echo in the '+AGES[k]
      this.hint='[Q]   ·   Shift to the '+AGES[k+1]
    }else if(age!==null&&g.age!==age)this.hint='['+(age+1)+']   ·   Shift to the '+AGES[age]
    else if(phase===0&&dist<=reach)this.hint='[Grip]   ·   Lift the weight'
    else if(phase===3&&dist<=reach){
      if(this.shutter>=.83)this.hint='[Grip]   ·   Catch the weight'
      else{
        if(g.stopped>0)this.hint='[F]   ·   Resume time'
        else if(g.input.rewind&&g.reverseSeconds<.06)this.hint='Release [R] to recover time'
        else if(!g.input.rewind&&g.reverseSeconds<2.44)this.hint='Rewind recharging'
        else this.hint='Hold [R] to rewind your echo'
        this.progress=this.shutter
      }
    }else if(phase===1||phase===4||phase===2||phase===5)this.hint=g.input.focus?'':'[G]   ·   Guide the weight'
    else if(phase===7&&dist<=69){
      this.progress=this.overlap
      if(g.stopped>0){
        if(this.aligned){this.task='Join the two flights';this.hint='[E]   ·   Absorb both weights'}
        else this.hint='[F]   ·   Resume until they meet'
      }else if(g.freezeCharge<.3)this.hint='Stasis recharging'
      else if(this.aligned&&g.input.rewind)this.hint='Release [R] and freeze [F]'
      else if(this.aligned&&g.input.fast)this.hint='Release [T] and freeze [F]'
      else if(this.aligned)this.hint='[F]   ·   Freeze them now'
      else this.hint='[F] when both weights meet'
    }else if(phase===9&&dist<44)this.hint='[E]   ·   Reach out'
    else this.hint=this.complete?'':fly
  }
  step(g:Game,dt:number,w:number){
    if(this.phase>=8)this.opening=smooth(.47,4.21,g.now-this.joined)
    const t=(g.now-this.released)/1.07
    if(t>=0&&t<1){
      const impulse=(g.input.focus?.24:1)*(g.motion*.67+.33)
      g.vel.addScaledVector(this.recoil,(7.8*dt/1.07)*6*t*(1-t)*impulse)
    }
    this.collision(g)
    if(this.seated&&g.age!==this.requiredAge)this.depart(g)
    this.replay(g,w)
    if(this.phase>=3&&this.phase<=8&&(w!==0||this.phase===8)&&g.now-this.wakeTime>.019){
      this.wakeTime=g.now
      this.wake.copyWithin(1,0,this.wake.length-1)
      this.wake[0]=this.playback
    }
    if(!this.complete){
      if(g.input.grab)this.lift(g)
      if(g.input.fire)this.lance(g)
      if(g.input.absorb)this.touch(g)
      if(this.carrying>=0)this.carry(g,dt)
    }
    const holding=this.carrying>=0||this.seated||this.phase===9&&g.input.grab
    g.grip+=((holding?1:0)-g.grip)*ease(8,dt)
    this.guide(g)
  }
}
export function createMission(){return new Palimpsest()}
