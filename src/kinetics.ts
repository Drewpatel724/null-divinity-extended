import {V,clamp,HOLE} from './math'
import type {Body} from './matter'
import type {Flight} from './flight'

const n=V(),dv=V(),tangent=V(),across=V(),impulse=V()
const armA=V(),armB=V(),pull=V(),slip=V()
// Frictional impulses between salvage. Mass scales as thin shell area with a
// floor for the smallest fragments. Mechanical strength scales with thickness.
export function mass(b:Body){return .18+b.mass*b.mass*.4}
// Scalar inertia about the one free hinge used by the wreck model.
export function moment(b:Body){return .59*mass(b)*b.radius*b.radius}
function spinBudget(spin:number,change:number){
  if(change===0)return 1
  // Leave a few ulps for the final addition at the speed limit.
  return clamp((Math.sign(change)*(12-1e-13)-spin)/change)
}

// Find the maximum-dissipation impulse within the friction cone, then apply
// the spin limit. Impulse J on B changes each spin by -dot(arm,J)/I.
// The contact velocity changes by K J for K = (1/ma + 1/mb) Id + Σ arm armᵀ/I.
function friction(a:Body,b:Body,share:number,inverseMass:number,cap:number){
  // Penetrating spheres must still share one contact point. Split the
  // current separation in proportion to the two uncompressed radii.
  armA.crossVectors(a.axis,n).multiplyScalar(share*a.radius)
  armB.crossVectors(b.axis,n).multiplyScalar(share*b.radius)
  tangent.copy(dv).addScaledVector(armA,-a.spin).addScaledVector(armB,-b.spin)
  tangent.addScaledVector(n,-tangent.dot(n))
  const speed=tangent.length()
  if(speed<1e-12||cap<1e-12)return
  tangent.multiplyScalar(1/speed)
  across.crossVectors(n,tangent)
  const ia=a.radius>0?1/moment(a):0,ib=b.radius>0?1/moment(b):0
  const ax=armA.dot(tangent),ay=armA.dot(across)
  const bx=armB.dot(tangent),by=armB.dot(across)
  const xx=inverseMass+ax*ax*ia+bx*bx*ib
  const yy=inverseMass+ay*ay*ia+by*by*ib
  const xy=ax*ay*ia+bx*by*ib
  // In the slip basis the incoming velocity is (speed, 0). The sticking
  // solution cancels both components even with two tilted hinge axes.
  const f=speed/(xx*yy-xy*xy)
  let x=-yy*f,y=xy*f
  if(x*x+y*y>cap*cap){
    // Sliding contacts instead satisfy (K + λ Id) J = -v, |J| = μ Jn.
    // Newton's method starts at a lower bound on the positive multiplier.
    const q=speed/cap
    let lambda=Math.max(0,q-xx)
    if(xy!==0)for(let i=0;i<4;i++){
      const den=yy+lambda,s=xy/den,l=Math.sqrt(1+s*s)
      lambda+=(q*l+xy*s-xx-lambda)/(1+s*s+q*s*s/(den*l))
    }
    const slope=xy/(yy+lambda)
    x=-cap/Math.sqrt(1+slope*slope)
    y=-x*slope
  }
  // Limit the shared impulse *before* applying it. Clipping either spin
  // independently afterwards would silently discard angular momentum.
  const da=-(ax*x+ay*y)*ia,db=-(bx*x+by*y)*ib
  const k=Math.min(spinBudget(a.spin,da),spinBudget(b.spin,db))
  a.spin+=k*da;b.spin+=k*db
  impulse.addScaledVector(tangent,k*x).addScaledVector(across,k*y)
}

export function collide(a:Body,b:Body){
  const length=a.radius+b.radius
  n.subVectors(b.p,a.p)
  const d=n.lengthSq()
  if(d>length*length||length<=0)return 0
  dv.subVectors(b.v,a.v)
  const r=Math.sqrt(d)
  if(r>0)n.multiplyScalar(1/r)
  else if(dv.lengthSq()>0)n.copy(dv).normalize().negate()
  else n.set(0,1,0)
  const ia=1/mass(a),ib=1/mass(b)
  const closing=-dv.dot(n)
  if(closing>0){
    const elasticity=.32+.16/(1+closing*.16)
    const normalImpulse=(1+elasticity)*closing/(ia+ib)
    impulse.copy(n).multiplyScalar(normalImpulse)
    friction(a,b,r/length,ia+ib,.27*normalImpulse)
    a.v.addScaledVector(impulse,-ia);b.v.addScaledVector(impulse,ib)
  }
  const overlap=length-r-.0006
  if(overlap>0){
    // Project the requested correction onto the outgoing relative path.
    // This leaves both the mass centre and orbital angular momentum fixed.
    dv.subVectors(b.v,a.v)
    const squared=dv.lengthSq()
    if(squared>0)dv.multiplyScalar(Math.max(0,dv.dot(n))/squared)
    else dv.copy(n)
    const sep=overlap*.68/(ia+ib)
    a.p.addScaledVector(dv,-sep*ia);b.p.addScaledVector(dv,sep*ib)
  }
  return Math.max(0,closing)
}
const cell=8,width=1024
// The 27 offsets are unique because 349 > 2(37 + 1), 37 > 2 and the
// total span is 774 < 1024. Distant cells may share a bucket, but no bucket
// can appear twice in the same neighbourhood, including across zero.
const index=(x:number,y:number,z:number)=>349*x+37*y+z
const neighbours=new Int32Array(27)
for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++){
  neighbours[9*x+3*y+z+13]=index(x,y,z)
}
export class DriftSolver{
  private first=new Int32Array(width)
  private next=new Int32Array(512)
  private lastSound=-5
  // An extended tidal field acts on the local wrecks. The distant visual
  // armada follows a separate prescribed orbit at astronomical scale.
  gravity(b:Body,dt:number){
    const dist=pull.subVectors(HOLE,b.p).length()
    const strength=clamp((633-dist)/391)
    if(strength<=0)return
    pull.multiplyScalar(1/Math.max(.1,dist))
    const lateral=slip.set(pull.z,0,-pull.x)
    b.v.addScaledVector(pull,dt*strength*strength*2.43)
    b.v.addScaledVector(lateral,dt*strength*.31)
  }
  solve(g:Flight,bodies:Body[],held:number){
    if(this.next.length<bodies.length)this.next=new Int32Array(bodies.length)
    this.first.fill(-1)
    for(let i=0;i<bodies.length;i++){
      const b=bodies[i]
      if(!b.life||b.thrown>0||held===i||b.p.distanceToSquared(g.pos)>214*214)continue
      if(b.type>=7&&b.type<=10&&b.spin===0)continue
      const x=Math.floor(b.p.x/cell),y=Math.floor(b.p.y/cell),z=Math.floor(b.p.z/cell)
      const home=index(x,y,z)&(width-1)
      for(let j=0;j<neighbours.length;j++){
        const hash=(home+neighbours[j])&(width-1)
        for(let h=this.first[hash];h!==-1;h=this.next[h]){
          const body=bodies[h]
          if(Math.abs(b.p.x-body.p.x)>b.radius+body.radius)continue
          const relative=collide(body,b)
          if(relative>4){
            b.flash=body.flash=Math.min(1,relative*.05)
            if(g.now-this.lastSound>.17&&b.p.distanceToSquared(g.pos)<43*43){
              g.cue('graze',b.p,undefined,Math.min(relative*.045,.85));this.lastSound=g.now
            }
          }
        }
      }
      this.next[i]=this.first[home]
      this.first[home]=i
    }
  }
}
