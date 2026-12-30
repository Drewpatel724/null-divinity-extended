import type {Vector3} from 'three'
import type {Game} from '../../game'
import {V,clamp,mix,rng,smooth,tau} from '../../math'
import {JET,CLEFT,NEEDLE,SCAR,axis,altitude,bed,jetRadius,ventRadius,leader,escape,floe,floes,moorings} from './course'
import type {Exodus} from './sim'

export const COUNT=2048, STRIDE=8
const STEP=1/30, HISTORY=180, PILOTS=256, PITCH=COUNT/PILOTS
const SPACING=6, POINTS=192, MAX_LAG=SPACING*(POINTS-1)-130
const left=1,right=2,through=4
const head=V(),wake=V(),hazard=V()
const guidanceTick=(time:number)=>Math.floor((time+1e-7)/STEP)

// Each craft has a permanent identity, seat in the flock, pilot reaction,
// independent inertia, hull temperature and a record of which side it took.
// Fixed-rate guidance keeps large, slow frames from skipping the radiation.
// The last entry stores the field strength, each record has a branch timestamp.
export class Fleet {
  readonly ships=new Float32Array(COUNT*STRIDE+1)
  private rows:Float32Array[]=[]
  private stamps=new Float64Array(HISTORY)
  private readonly wakeAt=new Float64Array(HISTORY)
  private clock=0
  private slots=new Float32Array(COUNT*4)
  private centers=new Float32Array(PILOTS*3)
  private cells=new Int16Array(8192)
  private next=new Int16Array(COUNT)
  private blocks=new Float32Array((floes.length+6)*4)
  private readonly track=Array.from({length:POINTS},()=>V())
  private readonly pilot=V()
  private pathIndex=0
  private pathCount=0
  private travelled=0
  private residual=0
  private lag=0
  live=COUNT
  port=0
  starboard=0
  merged=0
  get field(){return this.ships[COUNT*STRIDE]}
  constructor(){
    const r=rng(3729)
    for(let i=0;i<COUNT;i++){
      const a=r(0,tau),dist=2.4+Math.sqrt(r())*18,j=i*4
      this.slots[j]=Math.cos(a)*dist
      this.slots[j+1]=Math.sin(a)*dist*.61
      this.slots[j+2]=r(-14,14)
      this.slots[j+3]=r(.74,1.19)
    }
  }

  // The pilot keeps moving while the convoy is frozen or going backwards.
  // Record that whole route at six metre intervals in the pilot's own time.
  private remember(p:Vector3,w:number,storm:boolean){
    const travel=this.pilot.distanceTo(p),total=travel+this.residual
    const count=Math.floor(total/SPACING),n=this.track.length
    for(let i=Math.max(1,count-n+1);i<=count;i++){
      this.pathIndex=(this.pathIndex+1)%n
      this.pathCount=Math.min(this.pathCount+1,n)
      this.track[this.pathIndex].lerpVectors(this.pilot,p,(i*SPACING-this.residual)/travel)
    }
    this.residual=total-count*SPACING
    this.pilot.copy(p)
    // Leave room for the last 130 m of the flock and let the wake travel
    // just below the skiffs' top speed as the rear wing catches up.
    this.travelled+=travel
    if(storm)this.lag=clamp(this.lag+travel-Math.max(0,w)*158,0,MAX_LAG)
  }
  private trail(distance:number){
    const n=this.track.length
    if(distance<this.residual)return wake.lerpVectors(this.pilot,this.track[this.pathIndex],distance/this.residual)
    const u=clamp((distance-this.residual)/SPACING,0,this.pathCount-1)
    const j=(this.pathIndex+n-Math.floor(u))%n
    return wake.lerpVectors(this.track[j],this.track[(j+n-1)%n],u%1)
  }
  private store(){
    const j=this.clock%HISTORY
    this.stamps[j]=this.clock
    this.wakeAt[j]=this.travelled-this.lag
    if(!this.rows[j])this.rows[j]=new Float32Array(this.ships.length)
    this.rows[j].set(this.ships)
  }
  reset(g:Game,m:Exodus){
    this.live=COUNT
    this.port=this.starboard=this.merged=0
    this.ships.fill(0)
    this.clock=guidanceTick(g.world)
    this.stamps.fill(-Infinity)
    this.pathIndex=this.residual=this.lag=this.travelled=0
    this.pathCount=1
    this.track[0].copy(g.pos)
    this.pilot.copy(g.pos)
    this.form(g,m,g.world)
    for(let i=0;i<COUNT;i++){
      const k=i*STRIDE,j=i*4,c=Math.floor(i/PITCH)*3
      for(let h=0;h<3;h++)this.ships[k+h]=this.centers[c+h]+this.slots[j+h]
      this.ships[k+5]=-12
      this.ships[k+6]=1
      if(m.phase===2)this.ships[k+7]=i%2?left:right
    }
    this.store()
  }
  update(g:Game,m:Exodus,w:number){
    this.remember(g.pos,w,m.phase>=7)
    if(!w)return
    const dest=guidanceTick(g.world)
    if(dest===this.clock)return
    if(w<0){
      this.clock=dest
      const row=dest%HISTORY
      if(this.stamps[row]===dest){
        this.ships.set(this.rows[row])
        // The formation rewinds to its old point on the route. The route
        // itself includes every turn made by the pilot since then.
        if(m.phase>=7)this.lag=clamp(this.travelled-this.wakeAt[row],0,MAX_LAG)
        this.count()
      }else{
        // The storm can reverse past a recall. Keep the restored formation
        // there and record it as a valid starting point for the next split.
        this.store()
      }
      return
    }
    while(this.clock<dest){
      this.clock++
      this.integrate(g,m,this.clock*STEP)
      this.store()
    }
  }

  // Coarse pressure field. The two sides share a rhythm but follow different
  // curves. Near the jet an unpowered flock draws in towards the magnetic pole.
  // A hand stretched out to either bank pulls out the opposite wing, too.
  private form(g:Game,m:Exodus,t:number){
    const p=g.pos,s0=-p.z,ph=m.phase,field=this.field
    if(!ph)leader(t,head)
    const gripWidth=clamp(Math.abs(p.x-NEEDLE.x)*.48+51,66,129)
    const wide=Math.min(1,m.ark.distanceTo(g.pos)/350)
    const narrow=smooth(1000,1110,s0)*(1-smooth(1220,1300,s0))
    const elapsed=g.now-m.completedAt
    const release=m.complete?smooth(0,1.39,elapsed):0
    for(let j=0;j<PILOTS;j++){
      const side=j%2?1:-1
      const f=(j>>1)/(PILOTS*.5-1),u=2*f-1
      const wave=f*6.71-t*.81+side*.53
      const ripple=Math.sin(wave*2.4+side)
      let x:number,y:number,s:number
      if(!ph){
        // A close shoal curves away towards the leader and another folds back
        // along the terminator. The depth of its first arc crosses the pilot.
        s=-head.z+70-437*Math.pow(f,1.14)+24*Math.cos(wave*.7)
        x=head.x*(1-f)+side*(21+74*Math.sin(Math.PI*f))+41*Math.sin(wave*.91+side)*(.34+f)
        y=head.y+side*25*Math.cos(wave*.83)+24*ripple*(.43+f)-f*41
      }else if(ph<=2){
        s=s0+36+u*95+10*ripple-clamp(g.vel.z*.21,-25,25)
        if(m.regroup)s=m.regroup+u*85
        const magnet=smooth(525,720,s)*(1-smooth(920,1065,s))
        const throat=smooth(964,1132,s)*(1-smooth(1245,1354,s))
        const size=1-.67*throat-.51*magnet
        const path=m.regroup?axis(s):mix(p.x,axis(s),throat)
        const far=m.regroup?altitude(s):mix(p.y,altitude(s),throat*.6)
        x=mix(path,NEEDLE.x,magnet)
        x+=side*(12+(18+12*Math.sin(wave))*size+field*(gripWidth-15))
        x+=Math.cos(wave*1.46)*size*15
        y=far+(19+15*Math.sin(wave)+7*ripple)*side+13*Math.cos(f*5.36+t*.47)
        y+=13*narrow
      }else if(ph<7){
        const orbit=wave*.7+t*.27+side*.72
        const a=ph===6?m.cover:m.ark
        const follow=ph===6?.05:ph===5?.48:.34+wide*.22
        const r=45+27*Math.cos(orbit*.63)+26*f
        x=mix(a.x,p.x,follow)+side*(r*1.14+32*Math.cos(orbit))+28*ripple
        y=mix(a.y,p.y,follow)+r*.73*Math.sin(orbit*1.64+side)+14*ripple
        s=-mix(a.z,p.z,follow)+158*u+28*Math.cos(orbit)
        if(ph===6){
          x+=side*68
          s=Math.min(s,SCAR-59)
        }
      }else{
        const offset=this.lag*(1-release)*(1-smooth(.36,.96,f))
        const lead=169*u+39+release*404-offset
        if(lead<0)head.copy(this.trail(-lead))
        else{
          escape(s0+lead,head)
          const look=smooth(2,153,lead)
          head.x=mix(p.x,head.x,look)
          head.y=mix(p.y,head.y,look)
        }
        s=-head.z+12*ripple
        x=head.x+side*(31+16*Math.cos(wave*1.5))+26*Math.sin(wave)
        y=head.y+side*(24+18*Math.sin(wave))+17*Math.cos(wave*2.3)
        if(!m.shielded){
          const crest=-m.shock.z-51+14*Math.sin(wave*2.1)
          const bank=smooth(crest-84,crest+11,s)
          s=Math.min(s,crest)
          x+=bank*side*(34+31*Math.sin(wave))
          y+=bank*27*Math.cos(wave*1.14)
        }
        if(release){
          // The families peel out along two long wings in the ring plane.
          // Leaders have room to pitch up first. The lagging tip traces the
          // last part of the actual climb before swinging free.
          const spread=smooth(0,1.17,elapsed-.38*(1-f))
          const arc=f*Math.PI*1.38-.24+.26*elapsed
          x+=spread*side*(76+222*f+78*Math.sin(arc*1.69))
          y+=spread*(128*Math.sin(arc)+41*Math.sin(arc*2.14)+side*(41-169*f))
          s+=spread*(130*Math.cos(arc*1.67)+136*f)
        }
      }
      const h=j*3
      this.centers[h]=x
      this.centers[h+1]=s>3560?y:Math.max(bed(s)+23,y)
      this.centers[h+2]=-s
    }
  }
  private count(){
    let live=0,L=0,R=0,merged=0
    const a=this.ships
    for(let k=0;k<COUNT*STRIDE;k+=STRIDE){
      if(a[k+6]<=0)continue
      live++
      const stamp=a[k+7]
      if(stamp&left)L++
      if(stamp&right)R++
      if(stamp&through)merged++
    }
    this.live=live;this.port=L;this.starboard=R;this.merged=merged
  }
  // The formation target can cross a moving hull or floe. Build the
  // short list of pressure obstacles once per guidance tick, then let each
  // craft steer locally. Never depend on which objects the camera sees.
  private contactList(m:Exodus,t:number,minZ:number,maxZ:number){
    const b=this.blocks
    let end=0
    const add=(p:Vector3,r:number)=>{
      b[end++]=p.x;b[end++]=p.y;b[end++]=p.z;b[end++]=r
    }
    if(m.phase===0){
      add(leader(t,hazard),18)
      for(const {base,hand} of moorings){
        hazard.copy(base);hazard.y+=76
        add(hazard,23)
        hazard.x+=24*hand;hazard.y-=16
        add(hazard,18)
      }
    }else if(m.phase>=3&&m.phase<7){
      add(m.ark,32+18*m.breach)
    }else if(m.phase>=7){
      for(let i=0;i<floes.length;i++){
        const f=floes[i],reach=f.radius*.94+17+Math.abs(f.drift.z)
        if(f.base.z+reach<minZ||f.base.z-reach>maxZ)continue
        add(floe(i,t,hazard),f.radius*.94)
      }
    }
    return end
  }
  private integrate(g:Game,m:Exodus,t:number){
    const a=this.ships,slot=this.slots,C=this.centers,n=this.next
    const phase=m.phase,jet=phase===1&&!m.regroup,vent=phase===2&&!m.regroup
    const width=jetRadius(t,g.age),gap=ventRadius(t)
    const aim=(jet||vent)&&g.input.grab?1:0
    a[COUNT*STRIDE]+=(aim-this.field)*(aim?.118:.154)
    this.form(g,m,t)

    // Local Reynolds-style alignment and separation. Offset a sparse grid
    // every tick so pairs either side of a cell face are not permanently blind.
    // Check true squared distance to reject collisions in the hash table.
    const cells=this.cells
    cells.fill(-1)
    // A long rewind can leave the tail an entire bend behind the wearer.
    // Cull ice against the extent of the living flock, including both wings.
    let minZ=Infinity,maxZ=-Infinity
    const dx=this.clock*.391%1,dy=this.clock*.727%1,dz=this.clock*.237%1
    for(let k=0,i=0;k<COUNT*STRIDE;k+=STRIDE,i++){
      if(a[k+6]<=0)continue
      if(phase>=7){
        minZ=Math.min(minZ,a[k+2]);maxZ=Math.max(maxZ,a[k+2])
      }
      const x=Math.floor(a[k]*.117+dx),y=Math.floor(a[k+1]*.117+dy),z=Math.floor(a[k+2]*.117+dz)
      const h=(Math.imul(x,5011)^Math.imul(y,1711)^Math.imul(z,7013))&8191
      n[i]=cells[h];cells[h]=i
    }
    for(let i=0;i<COUNT;i++){
      const k=i*STRIDE
      if(a[k+6]<=0)continue
      const x=a[k],y=a[k+1],z=a[k+2]
      for(let j=n[i];j>=0;j=n[j]){
        const h=j*STRIDE,ex=x-a[h],ey=y-a[h+1],ez=z-a[h+2]
        const r=ex*ex+ey*ey+ez*ez
        if(r>81)continue
        const push=r<19?(19-r)*.19/Math.sqrt(.02+r):0
        const kx=ex*push+(a[h+3]-a[k+3])*.046
        const ky=ey*push+(a[h+4]-a[k+4])*.046
        const kz=ez*push+(a[h+5]-a[k+5])*.046
        a[k+3]+=kx;a[k+4]+=ky;a[k+5]+=kz
        a[h+3]-=kx;a[h+4]-=ky;a[h+5]-=kz
      }
    }
    const eye=g.pos,blocks=this.blocks,obstacles=this.contactList(m,t,minZ,maxZ)
    let live=0,L=0,R=0,merged=0
    for(let i=0;i<COUNT;i++){
      const k=i*STRIDE,j=i*4,h=(i>>3)*3
      let heat=a[k+6]
      if(heat<=0){
        if(heat> -5){
          a[k+6]-=STEP
          a[k]+=a[k+3]*STEP;a[k+1]+=a[k+4]*STEP;a[k+2]+=a[k+5]*STEP
        }
        continue
      }
      const stiffness=(phase===0?3.4:phase>=7?6.2:5.27)*slot[j+3]
      const pull=stiffness*stiffness*STEP,damping=1-1.68*stiffness*STEP
      let vx=a[k+3]*damping+pull*(C[h]+slot[j]-a[k])
      let vy=a[k+4]*damping+pull*(C[h+1]+slot[j+1]-a[k+1])
      let vz=a[k+5]*damping+pull*(C[h+2]+slot[j+2]-a[k+2])
      const ex=a[k]-eye.x,ey=a[k+1]-eye.y,ez=a[k+2]-eye.z
      const r=ex*ex+ey*ey+ez*ez
      if(r<182){
        // The pressure bow is strongest in a dive. Skiffs give way at the
        // wrists and slip back into the wake beyond them.
        const strength=(1-r/182)*(7+g.surge*11)/Math.sqrt(.3+r)
        vx+=ex*strength;vy+=ey*strength;vz+=ez*strength*.27
      }
      for(let u=0;u<obstacles;u+=4){
        const radius=blocks[u+3],safe=radius+17
        const dz=a[k+2]-blocks[u+2]
        if(Math.abs(dz)>safe)continue
        const dx=a[k]-blocks[u],dy=a[k+1]-blocks[u+1]
        const rr=dx*dx+dy*dy+dz*dz
        if(rr>=safe*safe)continue
        const d=Math.sqrt(rr+.0001)
        const push=(1-d/safe)*49/d
        vx+=push*dx;vy+=push*dy;vz+=push*dz
        if(d<radius){
          const extra=(radius-d)/d
          a[k]+=dx*extra;a[k+1]+=dy*extra;a[k+2]+=dz*extra
          const inward=Math.min(0,dx*vx+dy*vy+dz*vz)/(rr+.0001)
          vx-=inward*dx;vy-=inward*dy;vz-=inward*dz
        }
      }
      const d=vx*vx+vy*vy+vz*vz,max=m.complete?429:phase===0?71:168
      if(d>max*max){
        const scale=max/Math.sqrt(d)
        vx*=scale;vy*=scale;vz*=scale
      }
      const last=-a[k+2]
      const x=a[k]+=vx*STEP,s=-(a[k+2]+=vz*STEP)
      a[k+1]+=vy*STEP
      let stamp=a[k+7]
      if(jet){
        const rx=x-NEEDLE.x,rz=s-JET
        if(rx*rx+rz*rz<width*width)heat-=STEP*4.72
        if(s>=JET&&last<JET)stamp=rx<0?left:right
      }else if(vent){
        const offset=Math.abs(x-30)
        if(Math.abs(s-CLEFT)<41&&offset>gap)heat-=STEP*3.4
        if(s>=CLEFT&&last<CLEFT&&offset<=gap+2)stamp|=through
      }
      if(phase>1&&s>=JET&&!(stamp&3))stamp|=x<NEEDLE.x?left:right
      if(phase>2&&s>=CLEFT&&last<CLEFT&&Math.abs(x-30)<gap+2)stamp|=through
      if(heat<=0){
        vx*=.29;vy*=.29;vz*=.29
        heat=-.001
      }else{
        live++
        if(stamp&left)L++
        if(stamp&right)R++
        if(stamp&through)merged++
      }
      a[k+3]=vx;a[k+4]=vy;a[k+5]=vz
      a[k+6]=heat;a[k+7]=stamp
    }
    this.live=live;this.port=L;this.starboard=R;this.merged=merged
  }
}
