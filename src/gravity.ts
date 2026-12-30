import {Vector3} from 'three'
import {Flight,stopTime,caps} from './flight'
import {V,clamp,ease,HOLE,HORIZON,SEED} from './math'
import {wreckage,Body,FRAGMENTS,SPALL} from './matter'
import {cutWreck,limit,type Chip} from './salvage'
import {DriftSolver,mass,moment} from './kinetics'
import type {Strike} from './contact'
import {History,Bullet,HistoryActor,RETURN_LIFE} from './history'
import {capsuleTime} from './swept'
import {strikePoint,leadTime,sweepHit} from './trajectory'

export interface Target{p:Vector3,r:number,id:number,v?:Vector3,precision?:boolean}
export interface StoredShot{origin:Vector3,direction:Vector3,age:number,strong:boolean,contact:Vector3,at:number}
const off=V(),temp=V(),delta=V(),last=V(),aim=V(),goal=V(),contact=V()
const trace=V(),otherStart=V(),otherEnd=V()
const CYAN=V(.04,1,1.9),GOLD=V(2.1,.68,.036)

export function segmentHit(a:Vector3,b:Vector3,c:Vector3,r:number){
  const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z
  const t=clamp(((c.x-a.x)*dx+(c.y-a.y)*dy+(c.z-a.z)*dz)/Math.max(.00001,dx*dx+dy*dy+dz*dz))
  const x=a.x+t*dx-c.x,y=a.y+t*dy-c.y,z=a.z+t*dz-c.z
  return x*x+y*y+z*z<=r*r
}
export class Powers extends Flight{
  bodies=wreckage()
  private driftSolver=new DriftSolver()
  volleyBank:StoredShot[]=[]
  private nextStored=0
  private lastGraze=-20
  recoil=0
  barrelVelocity=0
  gunHeat=0
  launchCount=0
  private cycle=0
  history=new History()
  actors:HistoryActor[]=[]
  shots:Bullet[]=Array.from({length:64},()=>({p:V(),v:V(),life:0,age:1,returned:false,delay:0,echo:false}))
  held=-1
  wave=-1
  fade=0
  openingDust=0
  rupture=Infinity
  start(){
    if(this.status===0)this.rupture=this.world+3.325
    super.start()
  }
  lastLance=-20
  lastGrip=-20
  gripping=false
  unlocked=false
  fractureTime=-20
  markAt=-20
  lastDrain=-20
  siphonAt=V()
  aimAssist=false
  protected idleStep(dt:number){
    this.openingDust+=dt*.26
    for(const b of this.bodies)if(b.type<7)b.rot+=dt*b.spin*.4
  }
  protected canReverse(){return this.history.count>0&&!this.beyond}
  get reversed(){return this.mode===-1}
  get harvesting(){return clamp(1-(this.now-this.lastDrain)/1.02)}
  get hostiles():Target[]{return []}
  protected strike(_t:Target,_amount:number,_thrown:boolean,_direction=this.forward,_stored=false){return false}
  protected traceShot(_origin:Vector3){}
  protected evolve(_dt:number,_w:number){}
  protected drain(){
    if(this.stage===0)this.consume(SEED)
  }
  protected consume(p:Vector3){
    if(p.distanceTo(this.pos)>27){this.note('Move closer',1.24);return false}
    this.lastDrain=this.now
    this.siphonAt.copy(p)
    this.ignite(p,CYAN,5)
    this.power=1;this.freezeCharge=1;this.flash=.32;this.kick=.47
    this.unlocked=true;this.stage++
    this.cue('drain',p)
    return true
  }
  ignite(p:Vector3,c:Vector3,strength:number){
    this.pulseAt.copy(p);this.pulseColor.copy(c);this.pulse=strength
  }
  press(key:string){
    if(!this.active)return
    super.press(key)
    if(key==='KeyE')this.drain()
    if((key==='KeyX'||key==='Mouse2')&&!this.gripping)this.grab()
    if(key==='KeyZ'||key==='Mouse0')this.lance()
  }
  private closest(){
    let result=-1,best=1e4
    for(let j=0;j<this.bodies.length;j++){
      const b=this.bodies[j]
      if(!b.life||j===this.held||b.thrown>.26)continue
      off.subVectors(b.p,this.pos)
      const d=off.length()
      if(d>97||d<=.01)continue
      const cos=off.dot(this.forward)/d
      if(cos<.77-.12*clamp(b.radius/d))continue
      const rank=(1-cos)*135+d*.28-1.3*clamp(b.mass,0,4)
      if(rank>=best)continue
      if(this.field?.intercept(this,this.pos,off.normalize(),d))continue
      best=rank;result=j
    }
    return result
  }
  private parry(){
    let shot:Bullet|undefined,best=39
    for(const s of this.shots){
      if(s.life<=0||s.delay>0||s.age!==this.age||s.returned)continue
      off.subVectors(s.p,this.pos)
      const d=off.length()
      if(d>best||off.dot(this.forward)<d*.69||s.v.dot(off)>=0)continue
      if(this.field?.intercept(this,this.pos,off.normalize(),d))continue
      shot=s;best=d
    }
    if(!shot)return false
    const t=this.acquire(280,.29)
    const aim=t?t.p.clone():this.pos.clone().addScaledVector(this.forward,300)
    if(t?.v)aim.addScaledVector(t.v,Math.min(.53,leadTime(shot.p,t.p,t.v,213)))
    shot.v.subVectors(aim,shot.p).normalize().multiplyScalar(213)
    shot.life=RETURN_LIFE
    shot.returned=true
    this.cue('throw',shot.p,aim,1)
    this.ignite(shot.p,CYAN,2.34)
    this.note('Volley reflected',1.1)
    this.power=1;this.kick=.33
    return true
  }
  private grab(){
    this.gripping=true
    if(this.now-this.lastGrip<.14||this.beyond)return
    this.lastGrip=this.now
    if(this.parry())return
    const i=this.closest()
    this.held=i
    if(i<0){
      this.scatter(this.pos,52,34)
      this.cue('throw',this.pos,this.pos.clone().addScaledVector(this.forward,13),0)
      this.note('Gravity pulse',.84)
      this.power=.63;this.kick=.21
      return
    }
    const b=this.bodies[i]
    b.thrown=0;b.flash=1;b.v.multiplyScalar(.25)
    this.cue('grip',b.p);this.ignite(b.p,CYAN,2.3)
  }
  private impulse(recoil:number){
    this.barrelVelocity=Math.min(28,this.barrelVelocity+recoil*23)
    this.gunHeat=clamp(this.gunHeat+.12*recoil)
    this.launchCount++
  }
  private release(){
    this.gripping=false
    if(this.held===-1)return
    const b=this.bodies[this.held]
    if(!this.connectedGrip(b))return
    const t=this.acquire(312,.15)
    let destination=this.pos.clone().addScaledVector(this.forward,200)
    // Solve the launch in the moving suit frame. Inherited momentum
    // survives release and heavy plates have a lower ejection speed.
    const strength=(this.stage>=6?246:201)/Math.sqrt(.99+.045*mass(b))
    if(t){
      destination.copy(t.p)
      const v=delta.copy(this.vel).multiplyScalar(-.22)
      if(t.v)v.add(t.v)
      destination.addScaledVector(v,Math.min(.88,leadTime(b.p,t.p,v,strength)))
    }
    aim.subVectors(destination,b.p).normalize()
    b.v.copy(aim).multiplyScalar(strength).addScaledVector(this.vel,.22)
    this.vel.addScaledVector(aim,-Math.min(6.2,strength*mass(b)*.0036))
    this.impulse(.85)
    b.spin=clamp(b.spin*5+.47,-12,12);b.thrown=2.56;b.flash=1
    this.kick=.58;this.power=.9
    this.cue('throw',b.p,destination,1)
    this.ignite(b.p,CYAN,5.2)
    this.held=-1
  }
  private nextShard=0
  private nextChip=0
  // A reserved fragment may itself be the pilot's current weapon. Scan at
  // most one lap per burst, preserving held and in-flight pieces on wrap.
  private reusable(index:number){
    const b=this.bodies[index]
    return index!==this.held&&(!b.life||b.thrown<=0)
  }
  // Impulse projected along a fragment's actual hinge, rather than a
  // random spin. A severed bay comes loose as a few independent pieces.
  protected chip(hit:Chip,ray:Vector3,strong:boolean){
    const {index,bay,point,normal}=hit
    const b=this.bodies[index]
    const tolerance=limit(b)
    if(!tolerance){
      this.destroy(b,index)
      return
    }
    const ratio=Math.abs(ray.dot(normal)),force=(strong?8.2:5.1)*(.33+.67*ratio)
    const scale=force/mass(b)
    const inPlane=delta.copy(ray).reflect(normal)
    const impetus=goal.copy(ray).addScaledVector(inPlane,-.41)
    const spin=off.subVectors(point,b.p).cross(impetus).dot(b.axis)
    b.v.addScaledVector(impetus,scale)
    b.spin=clamp(b.spin+spin*force/moment(b),-12,12)
    b.torn|=bay
    b.damage+=(strong?1.38:1)*(bay?1:1.22)
    b.flash=1
    this.cue('burst',point,normal,bay?.44:.29)
    this.ignite(point,hit.material===11?CYAN:GOLD,2.87)
    if(b.damage>=tolerance){this.destroy(b,index,true);return}
    const first=this.bodies.length-SPALL,count=bay?3:1
    for(let i=0,attempt=0;i<count&&attempt<SPALL;attempt++){
      const id=first+(this.nextChip++%SPALL)
      if(!this.reusable(id))continue
      const piece=this.bodies[id]
      piece.life=1;piece.torn=piece.damage=piece.thrown=0;piece.flash=1
      piece.rot=b.rot+.27*i;piece.spin=7.17*Math.cos(13.4*id)
      const exit=temp.copy(inPlane).addScaledVector(piece.axis,.54).addScaledVector(normal,.68).normalize()
      piece.p.copy(point).addScaledVector(exit,.22+i*.12)
      piece.v.copy(b.v).addScaledVector(exit,force*(1.17+1.25*i))
      i++
    }
  }
  protected ruptureArmor(center:Vector3,span:number,count:number){
    this.scatter(center,span*4.2,span*2.94)
    const first=this.bodies.length-SPALL-FRAGMENTS
    for(let n=0,attempt=0;n<count&&attempt<FRAGMENTS;attempt++){
      const index=first+(this.nextShard++%FRAGMENTS)
      if(!this.reusable(index))continue
      const b=this.bodies[index]
      const a=n*2.39996323,bend=Math.acos(1-2*(n+.5)/count)
      const v=off.set(Math.sin(bend)*Math.cos(a),Math.sin(bend)*Math.sin(a),Math.cos(bend))
      b.p.copy(center).addScaledVector(v,span*(.37+.32*Math.sin(n*583.28)**2))
      // A second throw can be resolved in this very substep. It must see
      // a shard at its birth, never a sweep from the slot's previous life.
      b.p.toArray(this.prior,index*3)
      b.v.copy(v).multiplyScalar((1.4+Math.cos(n*12.15)**2)*span+8)
      b.life=1;b.torn=b.damage=0;b.flash=1;b.spin=1.17+Math.sin(n*15.27)*3.24;b.thrown=0
      n++
    }
  }
  private scatter(point:Vector3,reach:number,force:number,source=-1){
    for(let j=0;j<this.bodies.length;j++){
      if(j===source||j===this.held)continue
      const b=this.bodies[j]
      if(!b.life||b.thrown>0)continue
      delta.subVectors(b.p,point)
      const d=delta.length()
      if(d<reach){
        const pull=1-d/reach
        b.v.addScaledVector(delta.normalize(),force*pull/(1+b.mass*.13))
        b.spin+=pull*1.14;b.flash=Math.max(b.flash,pull)
      }
    }
  }
  private destroy(b:Body,i:number,high=false){
    b.life=b.thrown=0
    this.scatter(b.p,high?52:26,high?49:24,i)
    this.cue('burst',b.p,undefined,high?1.45:.7)
    this.ignite(b.p,high?CYAN:GOLD,high?7:4)
    this.kick=Math.max(this.kick,high?.39:.16)
  }
  private acquire(range:number,assist:number,from=this.pos,dir=this.forward){
    let best=99999,result:Target|undefined
    for(const t of this.hostiles){
      off.subVectors(t.p,from)
      const z=off.dot(dir)
      if(z<0||z>range)continue
      const error=Math.sqrt(Math.max(0,off.lengthSq()-z*z))
      if(error>t.r+(t.precision?Math.min(z*.016,.84):assist*z))continue
      const score=error/Math.max(z,1)+z*.00063
      if(score<best){best=score;result=t}
    }
    return result
  }
  // A wrist or a waiting stasis packet may be several metres in front
  // of the eye. Prevent that offset from crossing a surface, especially
  // when charging a packet while pressed up against a wall.
  private clearEmitter(origin:Vector3,banked:boolean){
    const range=this.pos.distanceTo(origin)
    if(range<.001)return
    const dir=aim.subVectors(origin,this.pos).multiplyScalar(1/range)
    let reach=this.field?.intercept(this,this.pos,dir,range)?.d??Infinity
    const chip=cutWreck(this.bodies,this.pos,dir,Math.min(reach,range),this.pos,this.held,this.stage>=2)
    if(chip)reach=Math.min(reach,chip.t)
    for(const t of this.hostiles)reach=Math.min(reach,sweepHit(this.pos,origin,t.p,t.p,t.r)*range)
    if(reach<=range)origin.copy(this.pos).addScaledVector(dir,Math.max(0,reach-(banked?.53:.086)))
  }
  private lance(){
    if(this.beyond||this.now-this.lastLance<(this.stage>=6?.133:.177))return
    const strong=this.stage>=6
    this.lastLance=this.now
    const bank=this.stopped>0&&!this.earlyStasis
    if(bank&&this.volleyBank.length>=9){this.note(this.readyShots?'Release stasis to fire':'Shift back to release volley',.64);return}
    this.impulse(strong?1.21:1)
    this.fire=1;this.kick=Math.max(this.kick,bank?.067:strong?.192:.102)
    const angle=this.volleyBank.length*2.39996323
    const r=bank?1.19+.16*this.volleyBank.length:.82
    const origin=this.pos.clone().addScaledVector(this.forward,bank?3.03:1.76)
        .addScaledVector(this.right,bank?Math.cos(angle)*r:.77)
        .addScaledVector(this.up,bank?Math.sin(angle)*r:-.49)
    if(this.spatial&&!bank)origin.copy(this.pos).add(this.spatial.fire)
    this.clearEmitter(origin,bank)
    const direction=this.forward.clone()
    if(bank){
      const target=this.acquire(282,.069)
      const at=target?target.p.clone():this.pos.clone().addScaledVector(direction,285)
      this.volleyBank.push({origin,direction,age:this.age,strong,contact:at,at:this.now})
      this.ignite(origin,CYAN,.36)
      if(this.volleyBank.length===1)this.cue('spool',origin)
      this.cue('notify',origin)
      return
    }
    this.cast(origin,this.pos,direction,strong)
  }
  get readyShots(){
    let n=0
    for(const shot of this.volleyBank)if(shot.age===this.age)n++
    return n
  }
  private discharge(){
    if(!this.volleyBank.length||this.stopped>0||this.mode===-1||this.now<this.nextStored)return
    // Each packet is left in the age where it formed. Fold out of danger,
    // then re-enter that age and the packet flies from the original point.
    const index=this.volleyBank.findIndex(shot=>shot.age===this.age)
    if(index<0)return
    const [shot]=this.volleyBank.splice(index,1)
    this.nextStored=this.now+.046
    shot.direction.subVectors(shot.contact,shot.origin).normalize()
    this.cast(shot.origin,shot.origin,shot.direction,shot.strong,true)
    this.kick=Math.max(this.kick,.17)
  }
  protected melt(hit:Strike,direction:Vector3){
    this.ignite(hit.p,GOLD,3)
    this.cue('plate',hit.p,hit.n,hit.material,direction,hit.anchor,hit.footprint)
  }
  private cast(origin:Vector3,from:Vector3,dir:Vector3,strong:boolean,stored=false){
    this.traceShot(origin)
    const t=this.acquire(282,this.aimAssist?.086:.045,from,dir)
    if(t)strikePoint(from,dir,t.p,t.r,contact)
    else contact.copy(from).addScaledVector(dir,340)
    // First acquire what the sight actually sees, including a nearby wall.
    // The aperture must still have a free path to that point. A wrist can't
    // shoot through the rail beside it even when the reticle clears it.
    const sight=aim.subVectors(contact,from).normalize()
    const seen=this.field?.intercept(this,from,sight,from.distanceTo(contact))
    if(seen)contact.copy(seen.p)
    const picked=cutWreck(this.bodies,from,sight,from.distanceTo(contact),this.pos,this.held,this.stage>=2)
    if(picked)contact.copy(picked.point)
    const behind=(seen||picked||t)&&off.subVectors(contact,origin).dot(dir)<.0001
    const crowded=!!t&&off.subVectors(contact,origin).dot(dir)<.91
    const muzzle=behind||crowded?from:origin
    const ray=aim.subVectors(contact,muzzle).normalize()
    if(ray.lengthSq()<1e-10)ray.copy(dir)
    let range=Math.max(.002,muzzle.distanceTo(contact))+.001
    const wall=(muzzle===from?seen:this.field?.intercept(this,muzzle,ray,range))??seen
    if(wall)range=Math.min(range,wall.p.distanceTo(muzzle))
    const chip=cutWreck(this.bodies,muzzle,ray,range,this.pos,this.held,this.stage>=2)??picked
    // Aim assist picks a sight point. Damage belongs to the first surface
    // crossed between that point and the wrist, including a nearer Warden.
    const stop=wall?wall.p.distanceTo(muzzle):Infinity
    const cut=chip?chip.point.distanceTo(muzzle):Infinity
    const span=muzzle.distanceTo(contact)
    let first=Math.min(stop,cut)
    let struck:Target|undefined
    for(const candidate of this.hostiles){
      const u=sweepHit(muzzle,contact,candidate.p,candidate.p,candidate.r)
      const distance=u*span
      if(distance<first){
        struck=candidate
        first=distance
      }
    }
    // The intended sight point is exactly on a sphere. Guard against the
    // one-ulp outside-surface case at the far endpoint.
    if(!struck&&t&&span<first&&contact.distanceToSquared(t.p)<=(t.r+.00001)**2){
      struck=t
      first=span
    }
    if(struck){
      contact.copy(muzzle).addScaledVector(ray,first)
      const hit=this.strike(struck,strong?22:16,false,ray,stored)
      if(hit){
        this.markAt=this.now
        this.ignite(contact,CYAN,3.1)
        this.cue('hit',contact)
      }
    }else if(chip&&cut<=stop+.0001){
      contact.copy(chip.point)
      this.chip(chip,ray,strong)
      this.markAt=this.now
    }else if(wall){
      contact.copy(wall.p)
      this.melt(wall,ray)
    }
    this.emitLance(muzzle,contact,strong,stored)
  }
  emitLance(origin:Vector3,target:Vector3,strong=false,stored=false){
    // The spring moves when a packet is charged. Releasing the bank
    // should leave the hand quiet even if nine packets let go at once.
    if(this.away)this.impulse(strong?1.19:.92)
    this.cue('fire',origin,target,strong?2:1)
    if(stored)this.cues[this.cues.length-1].banked=true
  }
  private connectedGrip(b:Body){
    if(!this.field)return true
    const span=off.subVectors(b.p,this.pos).length()
    if(span<.001||!this.field.intercept(this,this.pos,off.normalize(),span))return true
    // Crossing a bulkhead, or materializing one in a fracture, cuts the
    // tether. Keep the object where it was instead of dragging it through.
    this.held=-1
    b.v.multiplyScalar(.22)
    this.cue('graze',b.p,undefined,.44)
    this.note('Grip obstructed',.83)
    return false
  }
  private moveHeld(dt:number){
    if(this.held<0)return
    const b=this.bodies[this.held]
    const distance=6.6+1.5*b.mass
    goal.copy(this.pos).addScaledVector(this.forward,distance).addScaledVector(this.right,-distance*.305)
      .addScaledVector(this.up,-distance*.06+Math.sin(this.now*4)*.22)
    const spring=13
    b.v.addScaledVector(delta.subVectors(goal,b.p),spring*spring*dt)
    b.v.lerp(this.vel,ease(2*spring,dt))
    const target=temp.copy(b.p).addScaledVector(b.v,dt)
    const surface=this.field?.castBall(this,b.p,target,b.radius)
    if(surface){
      const closing=-b.v.dot(surface.n)
      if(surface.d>0||closing>=0){
        b.p.copy(surface.p).addScaledVector(surface.n,b.radius+.008)
        if(closing>0)b.v.addScaledVector(surface.n,closing*1.03)
        if(closing>6&&this.now-this.lastGraze>.23){
          this.lastGraze=this.now
          this.cue('graze',surface.p,undefined,clamp(closing/62,.27,1))
          this.kick=Math.max(this.kick,clamp(closing*.002,0,.12))
        }
      }else b.p.copy(target)
    }else b.p.copy(target)
    b.rot+=dt*1.26
    if(this.connectedGrip(b))this.ignite(b.p,CYAN,1.53)
  }
  // Time of impact for a gravity throw. Bound the irregular fragment with
  // its own radius. Every body shares the same pre-damping time slice. A
  // tie with solid cover favours the cover.
  private prior=new Float64Array(3*this.bodies.length)
  private throwStep(i:number,b:Body,w:number,targets:Target[]){
    const duration=Math.min(w,b.thrown)
    b.p.copy(last).addScaledVector(b.v,duration)
    const length=trace.subVectors(b.p,last).length()
    if(length>0)trace.divideScalar(length)
    let wall=this.field?.castBall(this,last,b.p,b.radius)
    let first=wall?(length>1e-10?wall.d/length:0):Infinity
    let terrain=sweepHit(last,b.p,HOLE,HOLE,HORIZON+b.radius)
    // With the triangle field present the actual deck has priority over
    // the coarse analytic hull, including the cavity in an engine bell.
    if(!this.field)for(const h of caps){
      otherEnd.copy(h.a).addScaledVector(h.axis,h.len)
      terrain=Math.min(terrain,capsuleTime(last,b.p,h.a,otherEnd,h.radius+b.radius))
    }
    if(terrain<first){first=terrain;wall=null}
    let struck=-1,enemy:Target|undefined
    for(let j=0;j<this.bodies.length;j++){
      if(i===j||j===this.held)continue
      const other=this.bodies[j]
      if(!other.life)continue
      otherStart.fromArray(this.prior,j*3)
      otherEnd.lerpVectors(otherStart,other.p,duration/w)
      const t=sweepHit(last,b.p,otherStart,otherEnd,b.radius+other.radius)
      if(t<first){first=t;struck=j;wall=null}
    }
    for(const t of targets){
      otherEnd.copy(t.p)
      if(t.v)otherEnd.addScaledVector(t.v,duration)
      const hit=sweepHit(last,b.p,t.p,otherEnd,b.radius+t.r)
      if(hit<first){first=hit;struck=-1;enemy=t;wall=null}
    }
    if(first>1){
      b.thrown-=duration
      if(b.thrown<=0)this.destroy(b,i,true)
      return
    }
    b.p.lerpVectors(last,b.p,first)
    // Keep the projectile reserved through the strike, including a hit
    // on the final fraction of its flight. The strike can spawn shards.
    if(enemy&&this.strike(enemy,110,true,trace))this.markAt=this.now
    if(struck>=0){
      const other=this.bodies[struck]
      other.p.lerpVectors(otherStart.fromArray(this.prior,struck*3),other.p,duration*first/w)
      this.destroy(other,struck)
    }
    this.destroy(b,i,true)
    if(wall)this.melt(wall,trace)
  }
  private debrisStep(w:number,targets:Target[]){
    let casts=0
    for(let i=0;i<this.bodies.length;i++){
      const b=this.bodies[i]
      if(b.life<=0||this.held===i)continue
      b.p.toArray(this.prior,i*3)
      if(b.thrown>0)casts++
      if(b.type>=7&&b.type<=10&&this.world>=this.rupture&&this.world-w<this.rupture&&!b.thrown){
        const i=b.type-7
        b.v.add(V((i-1.5)*2.3,[3.9,-5.8,5.2,-1.35][i],[2.9,-6.1,1.4,4.9][i]))
        b.spin=[.63,-1.48,1.21,-.74][i]
        b.flash=1
        if(i===2){
          this.cue('burst',b.p,undefined,1.08)
          this.ignite(b.p,GOLD,1.76)
          this.kick=Math.max(this.kick,.26)
        }
      }
      if(!b.thrown)this.driftSolver.gravity(b,w)
      b.p.addScaledVector(b.v,w)
      b.rot+=b.spin*w
      b.flash=Math.max(0,b.flash-w*.77)
    }
    if(casts)for(let i=0;i<this.bodies.length;i++){
      const b=this.bodies[i]
      if(b.life<=0||this.held===i||b.thrown<=0)continue
      last.fromArray(this.prior,i*3)
      this.throwStep(i,b,w,targets)
    }
    for(let i=0;i<this.bodies.length;i++){
      const b=this.bodies[i]
      if(b.life>0&&this.held!==i&&b.thrown<=0){
        if(b.v.lengthSq()>2&&!(b.type>=7&&b.type<=10&&this.world<this.rupture+.64))b.v.multiplyScalar(Math.exp(-w*1.23))
        if(b.p.distanceToSquared(this.pos)<(b.radius+.76)**2){
          off.subVectors(b.p,this.pos).normalize()
          b.p.copy(this.pos).addScaledVector(off,b.radius+.76)
          const approach=Math.max(0,delta.subVectors(this.vel,b.v).dot(off))
          const weight=mass(b)
          const p=(1.18*approach+1.12)/(1/weight+1/56)
          b.v.addScaledVector(off,p/weight)
          this.vel.addScaledVector(off,-p/56)
          b.spin+=clamp(approach*.022,0,2.28)
          if(approach>6&&this.now-this.lastGraze>.25){
            this.cue('graze',b.p,undefined,Math.min(.97,p*.012))
            this.kick=Math.max(this.kick,clamp(p/450,0,.21));this.lastGraze=this.now
          }
          b.flash=1
        }
      }
    }
  }
  protected suitStep(dt:number){
    // Semi-implicit spring with critical damping. The barrel has a mechanical
    // return stroke independent of the outside clock and of render cadence.
    this.barrelVelocity+=(-this.recoil*912-this.barrelVelocity*43)*dt
    this.recoil+=this.barrelVelocity*dt
    this.gunHeat*=Math.exp(-dt*.71)
  }
  protected onStep(dt:number,w:number){
    this.discharge()
    if(!this.beyond){
      if(this.input.grab&&!this.gripping)this.grab()
      if(!this.input.grab&&this.gripping)this.release()
      if(this.input.fire)this.lance()
    }
    this.grip+=((this.held>=0?1:0)-this.grip)*ease(8,dt)
    this.wave=this.now-this.fractureTime<.64?(this.now-this.fractureTime)/.64:-1
    if(w<0){
      const prev=this.world-w
      this.world=this.history.restore(this.world,this.bodies,this.held,this.actors,this.shots)
      w=this.world-prev
    }
    this.openingDust+=w*(this.elapsed<stopTime?1:.18)
    if(!this.beyond){
      this.moveHeld(dt)
      if(w>0){
        this.debrisStep(w,this.hostiles)
        this.cycle+=w
        if(this.cycle>.016){this.driftSolver.solve(this,this.bodies,this.held);this.cycle=0}
      }
    }
    this.evolve(dt,w)
    if(w>0&&!this.beyond)this.history.record(this.world,this.bodies,this.actors,this.shots)
  }
}
