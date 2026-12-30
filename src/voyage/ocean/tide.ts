import {clamp,mix,V} from '../../math'
import type {Vector3} from 'three'
import {BUDS,PORTS} from './course'

// A long wave moving on the underside of the sea. h increases downwards.
// Conserved variables (depth, x discharge, z discharge) live at cell centres.
// The airborne overturn, which has more than one height at the same x,z,
// is a separate ballistic sheet attached to this free surface.
export const NX=65,NZ=37,DX=23,STEP=1/30,FRAMES=180
export const CX=DX*(NX-1)*.5,CZ=DX*(NZ-1)*.5,Z0=-2360
const GRAVITY=8.24,REST=83,N=NX*NZ*3

export class Tide{
  readonly q=new Float32Array(N)
  private readonly flux=new Float32Array(N)
  private readonly history=new Float32Array(FRAMES*N)
  private head=0
  private count=0
  private remainder=0
  time=0
  revision=0
  // A moving gravity well and two sluices act as source terms for momentum.
  // The outer wall and the two drains retain all the water inside the globe.
  pull:Vector3|null=null
  lift=0
  split=0
  drained=0
  constructor(){
    for(let j=0,i=0;j<NZ;j++)for(let k=0;k<NX;k++,i+=3){
      const x=k*DX-CX,z=j*DX-CZ
      const arch=136*Math.exp(-((z+212+47*Math.cos(x*.008))**2)/10490)
      const ridge=Math.exp(-((x/605)**4))
      const h=REST+ridge*arch+5*Math.sin(x*.017)*Math.cos(z*.033)
      this.q[i]=h
      this.q[i+1]=-h*3*Math.sin(x*.017)*ridge
      this.q[i+2]=h*2*(Math.sqrt(GRAVITY*h)-Math.sqrt(GRAVITY*REST))
    }
  }
  get mass(){
    let m=0
    for(let i=0;i<N;i+=3)m+=this.q[i]
    return m*DX*DX
  }
  get available(){return this.count*STEP+this.remainder}
  get seconds(){return this.time+this.remainder}
  // Rusanov flux along one face. Transfer each parcel of mass once. The
  // maximum wave speed and the velocity cap keep both Courant numbers < .23.
  private face(a:number,b:number,x:boolean){
    const q=this.q,d=this.flux,i=x?1:2,j=3-i
    const h=q[a],H=q[b],u=q[a+i]/h,U=q[b+i]/H
    const c=Math.max(Math.abs(u)+Math.sqrt(GRAVITY*h),Math.abs(U)+Math.sqrt(GRAVITY*H))
    const scale=.5*STEP/DX
    const m=(q[a+i]+q[b+i]-c*(H-h))*scale
    const v=(u*q[a+i]+U*q[b+i]+GRAVITY*.5*(h*h+H*H)-c*(q[b+i]-q[a+i]))*scale
    const t=(u*q[a+j]+U*q[b+j]-c*(q[b+j]-q[a+j]))*scale
    d[a]-=m;d[b]+=m
    d[a+i]-=v;d[b+i]+=v
    d[a+j]-=t;d[b+j]+=t
  }
  private forward(){
    const q=this.q,d=this.flux
    this.history.set(q,this.head*N)
    this.head=(this.head+1)%FRAMES;this.count=Math.min(FRAMES,this.count+1)
    d.fill(0)
    const scale=.5*STEP/DX*GRAVITY
    for(let j=0,i=0;j<NZ;j++)for(let k=0;k<NX;k++,i+=3){
      if(k<NX-1)this.face(i,i+3,true)
      if(j<NZ-1)this.face(i,i+NX*3,false)
      const wall=scale*q[i]*q[i]
      if(k===0||k===NX-1)d[i+1]+=(k===0?wall:-wall)-q[i+1]*.18
      if(j===0||j===NZ-1)d[i+2]+=(j===0?wall:-wall)-q[i+2]*.18
    }
    for(let j=0,i=0;j<NZ;j++)for(let k=0;k<NX;k++,i+=3){
      const x=k*DX-CX,z=j*DX-CZ+Z0,h=Math.max(1e-8,q[i]+d[i])
      let u=(q[i+1]+d[i+1])/h*.998,v=(q[i+2]+d[i+2])/h*.998
      if(this.split){
        const side=x<0?0:1,port=PORTS[side],bud=BUDS[side]
        const open=this.drained>side
        const flow=open?port:bud
        const a=flow.x-x,b=flow.z-z
        const s=(open?2.9:1.6)*this.split*STEP/(106+(a*a+b*b)*.0012)
        u+=a*s;v+=b*s
      }
      if(this.pull){
        const a=this.pull.x-x,b=this.pull.z-z
        const s=this.lift*STEP*16.2/(122+(a*a+b*b)*.004)
        u+=a*s;v+=b*s
      }
      q[i]=h
      q[i+1]=clamp(u,-72,72)*h
      q[i+2]=clamp(v,-72,72)*h
    }
    this.time+=STEP;this.revision++
  }
  advance(seconds:number){
    this.remainder+=seconds
    while(this.remainder>=STEP-1e-10){this.forward();this.remainder-=STEP}
    while(this.remainder< -1e-10&&this.count){
      this.head=(this.head+FRAMES-1)%FRAMES
      this.q.set(this.history.subarray(this.head*N,(this.head+1)*N))
      this.time-=STEP;this.count--;this.remainder+=STEP;this.revision++
    }
    this.remainder=Math.max(0,this.remainder)
  }
  sample(x:number,z:number,p:Vector3){
    const u=clamp((x+CX)/DX,0,NX-1),v=clamp((z-Z0+CZ)/DX,0,NZ-1)
    const k=Math.min(NX-2,Math.floor(u)),j=Math.min(NZ-2,Math.floor(v))
    const i=(j*NX+k)*3,b=i+NX*3,q=this.q
    for(let h=0;h<3;h++)
      p.setComponent(h,mix(mix(q[i+h],q[i+h+3],u-k),mix(q[b+h],q[b+h+3],u-k),v-j))
    const depth=p.x
    return p.set(p.y/depth,depth-REST,p.z/depth)
  }
}

// Dragging the field bends the jet rather than teleporting it to the cursor.
// Store a short signed history for reverse, including velocity on the free leg.
export class Jet{
  readonly p=V()
  readonly v=V()
  private readonly history=new Float64Array(1024*6)
  private head=0
  private count=0
  private readonly timestamps=new Float64Array(1024)
  private clock=0
  reset(pos:Vector3){
    this.head=this.count=this.clock=0
    this.p.copy(pos);this.v.setScalar(0)
  }
  steer(dt:number,target:Vector3|null,current:Vector3){
    if(dt===0)return
    if(dt<0){
      this.clock=Math.max(0,this.clock+dt)
      while(this.count){
        const index=(this.head+1023)%1024
        if(this.timestamps[index]<this.clock-1e-9)break
        this.head=index;this.count--
        this.p.fromArray(this.history,index*6);this.v.fromArray(this.history,index*6+3)
      }
      return
    }
    this.timestamps[this.head]=this.clock
    this.p.toArray(this.history,this.head*6);this.v.toArray(this.history,this.head*6+3)
    this.head=(this.head+1)%1024;this.count=Math.min(this.count+1,1024)
    this.clock+=dt
    const v=this.v,p=this.p
    if(target){
      const k=12*dt
      v.x+=k*(target.x-p.x)+dt*current.x*.58
      v.y+=k*(target.y-p.y)
      v.z+=k*(target.z-p.z)+dt*current.z*.58
      v.multiplyScalar(Math.exp(-5.52*dt)).clampLength(0,113)
    }else v.y-=86*dt
    p.addScaledVector(v,dt)
  }
}
