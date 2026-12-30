import * as T from 'three'
import {V,Z,tau,clamp,rng} from './math'
import {Game} from './game'
import {Cue} from './flight'
import {Shared} from './sky'
import {glow} from './energy'
import {Lances,type Lance} from './lances'
import {Scars} from './scars'

const vs=`
attribute vec4 radiance;
varying vec4 color;
uniform float uScale;
void main(){
 color=radiance;
 vec4 p=modelViewMatrix*vec4(position,1.);
 gl_Position=projectionMatrix*p;
 gl_PointSize=clamp(radiance.a*uScale/max(.001,-p.z),1.,94.);
}`
const fs=`varying vec4 color;
void main(){
 vec2 p=gl_PointCoord*2.-1.;
 float d=dot(p,p);
 gl_FragColor=vec4(color.rgb*(exp(-d*9.)+.15*exp(-d*3.))*(1.-smoothstep(.58,1.,d)),1.);
}`
const lineVS=`attribute vec3 power;
varying vec3 light;
void main(){
 light=power;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`
const lineFS=`varying vec3 light;
void main(){gl_FragColor=vec4(clamp(light,vec3(0.),vec3(12.)),1.);}`
type Vec=T.Vector3
type Explosion={at:Vec,time:number,world:number,dir:Vec[],color:Vec,size:number,real:boolean}
type Wave={at:Vec,time:number,duration:number,color:Vec,size:number,rot:T.Quaternion}

const cyan=V(.084,1.48,2.6),gold=V(2.32,.61,.067),uv=V(.67,.13,1.6),white=V(3,3,3)
const temp=V(),previous=V(),p=V(),offset=V()
export class Effects{
  root=new T.Group()
  points;arcs;light;scars
  pbuf=new Float32Array(30000);cbuf=new Float32Array(40000)
  ends=new Float32Array(108000);colors=new Float32Array(108000)
  ri=0;li=0
  explosions:Explosion[]=[]
  waves:Wave[]=[]
  bolts:Lance[]=[]
  lances:Lances
  random=rng(6865)
  constructor(public shared:Shared){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.BufferAttribute(this.pbuf,3).setUsage(T.DynamicDrawUsage))
    g.setAttribute('radiance',new T.BufferAttribute(this.cbuf,4).setUsage(T.DynamicDrawUsage))
    const m=new T.ShaderMaterial({vertexShader:vs,fragmentShader:fs,
      transparent:true,blending:T.AdditiveBlending,depthWrite:false,uniforms:{uScale:{value:600}}})
    this.points=new T.Points(g,m)
    this.points.frustumCulled=false;this.points.renderOrder=5
    const lines=new T.BufferGeometry()
    lines.setAttribute('position',new T.BufferAttribute(this.ends,3).setUsage(T.DynamicDrawUsage))
    lines.setAttribute('power',new T.BufferAttribute(this.colors,3).setUsage(T.DynamicDrawUsage))
    this.arcs=new T.LineSegments(lines,new T.ShaderMaterial({vertexShader:lineVS,fragmentShader:lineFS,transparent:true,
      blending:T.AdditiveBlending,depthWrite:false}))
    this.arcs.frustumCulled=false;this.arcs.renderOrder=6
    this.light=glow(cyan.clone(),18,0)
    this.scars=new Scars(shared.uNoise.value)
    this.lances=new Lances(shared)
    this.root.add(this.arcs,this.points,this.light,this.scars.root,this.lances.mesh)
  }
  clear(keepPlating=false){
    if(!keepPlating)this.scars.clear()
    this.waves.length=this.bolts.length=this.explosions.length=0
  }
  point(pos:Vec,col:Vec,width:number,amount:number){
    if(this.ri>=10000)return
    const i=this.ri++,j=i*4
    pos.toArray(this.pbuf,i*3);this.cbuf[j]=col.x*amount;this.cbuf[j+1]=col.y*amount
    this.cbuf[j+2]=col.z*amount;this.cbuf[j+3]=width
  }
  line(a:Vec,b:Vec,col:Vec,energy:number,end=energy){
    if(this.li>=36000)return
    let k=this.li*3;this.li+=2
    a.toArray(this.ends,k);b.toArray(this.ends,k+3)
    const c=this.colors;c[k]=col.x*energy;c[k+1]=col.y*energy;c[k+2]=col.z*energy
    c[k+3]=col.x*end;c[k+4]=col.y*end;c[k+5]=col.z*end
  }
  flash(at:Vec,color:Vec,size:number,g:Game,real=false){
    const dirs=[],r=this.random
    for(let i=0;i<Math.min(480,size*168);i++)
      dirs.push(V(r(-1,1),r(-1,1),r(-1,1)).normalize().multiplyScalar((.24+r()**2)*size*23))
    this.explosions.push({at:at.clone(),time:g.now,world:g.world,dir:dirs,color,size,real})
    if(this.explosions.length>18)this.explosions.shift()
  }
  ring(at:Vec,color:Vec,size:number,g:Game,duration=.77){
    const rot=new T.Quaternion().setFromUnitVectors(Z,g.forward)
    this.waves.push({at:at.clone(),time:g.now,duration,color,size,rot})
    if(this.waves.length>18)this.waves.shift()
  }
  cue(c:Cue,g:Game){
    // Bursts belong to the substep that produced them, including the
    // exact signed time at which shrapnel was suspended.
    if(c.time!==undefined&&c.world!==undefined&&c.time!==g.now){
      const instant=Object.create(g) as Game
      instant.now=c.time;instant.world=c.world;g=instant
    }
    const p=c.at??g.pos,v=c.value??1
    if(c.kind==='loan'){
      this.ring(p,cyan,2.8,g,.48)
      this.ring(p,white,3.4,g,.63)
    }
    if(c.kind==='plate')this.scars.strike(c,g)
    if(c.kind==='fire'&&c.to){
      this.bolts.push({a:p,b:c.to,color:v>1?gold:cyan,time:g.now,double:v>1,stored:!!c.banked,age:c.age??g.age})
      if(this.bolts.length>6)this.bolts.shift()
    }
    if(c.kind==='burst'||c.kind==='break'){
      this.flash(p,gold,v,g)
      this.ring(p,gold,19*v,g)
      if(v>1.4)this.ring(p,cyan,29*v,g,1.18)
    }
    if(c.kind==='hit')this.flash(p,cyan,.32,g,true)
    if(c.kind==='blocked')this.ring(p,uv,10,g,.47)
    if(c.kind==='throw')this.ring(c.value?p:g.pos.clone().addScaledVector(g.forward,10),cyan,c.value?8:56,g)
    if(c.kind==='stasis'||c.kind==='shift'||c.kind==='reverse'||c.kind==='accelerate'){
      const color=c.kind==='shift'?[gold,cyan,uv][c.value??1]:c.kind==='reverse'?uv:c.kind==='accelerate'?gold:cyan
      const center=g.pos.clone().addScaledVector(g.forward,16)
      this.ring(center,color,34,g,.8)
      this.ring(center,color,36,g,.59)
      if(!(g.extended&&c.kind==='stasis'))this.flash(center,color,c.kind==='shift'?1.03:1.46,g,true)
    }
    if(c.kind==='drain'||c.kind==='ending'){
      this.ring(p,cyan,24,g)
      this.ring(p,white,41,g,1.1)
    }
  }
  private tether(a:Vec,b:Vec,g:Game,color:Vec,r:number,energy:number,count=3){
    const steps=27,time=g.now
    for(let k=0;k<count;k++){
      const phase=k*tau/count+time*7
      previous.copy(a)
      for(let i=1;i<=steps;i++){
        const t=i/steps,f=Math.sin(Math.PI*t),angle=t*8.4+phase+.25*Math.sin(i*.92+time*19)
        p.lerpVectors(a,b,t)
        p.addScaledVector(g.right,Math.cos(angle)*r*f).addScaledVector(g.up,Math.sin(angle)*r*f)
        this.line(previous,p,color,energy*(1-.45*f))
        if((i+k)%4===0)this.point(p,color,.23+f*.16,energy*.52)
        previous.copy(p)
      }
    }
  }
  // Project the animated left coil through the current eye before
  // attaching the two threads. A beat travels from lender to borrower.
  loan(g:Game,origin:Vec,target:Vec){
    const length=origin.distanceTo(target)
    if(length<.01)return
    const strands=2,steps=46,time=g.now
    const beat=(time*1.45)%1
    for(let k=0;k<strands;k++){
      previous.copy(origin)
      for(let i=1;i<=steps;i++){
        // Redistribute vertices towards the gauntlet to keep the twist
        // continuous at inspection distance, even for long loans.
        const t=i/steps,f=t*(.145+t*.855),angle=t*13.6+k*Math.PI-time*4.6
        const d=length*f
        const w=Math.sin(t*Math.PI)*Math.min(.29,(.37+d)*.026)
        p.lerpVectors(origin,target,f).addScaledVector(g.right,w*Math.cos(angle)).addScaledVector(g.up,w*Math.sin(angle))
        const pulse=Math.exp(-360*(beat-t)**2)
        const energy=.51+.16*Math.cos(time*9-k*Math.PI-t*9)
        this.line(previous,p,cyan,energy+.62*pulse)
        if(pulse>.005||i%3===0)this.point(p,pulse>.28?gold:cyan,Math.min(.55,(.4+d)*(.014+.021*pulse)),.25+.87*pulse)
        previous.copy(p)
      }
    }
  }
  begin(g:Game,height:number){
    this.ri=this.li=0
    this.scars.update(g,this)
    for(const v of g.volleyBank){
      if(v.age!==g.age)continue
      const col=v.strong?gold:cyan
      offset.subVectors(v.contact,v.origin).normalize()
      const k=clamp((g.now-v.at)*8)
      p.copy(v.origin).addScaledVector(offset,.31*k)
      this.point(p,col,.49,.87)
      this.point(p,white,.11,1.86)
      this.line(p,previous.copy(p).addScaledVector(offset,-.68*k),col,1.91,0)
      for(let i=0;i<13;i++){
        const theta=i*tau/12+v.at
        temp.copy(v.origin).addScaledVector(g.up,.086*Math.sin(theta)).addScaledVector(g.right,.086*Math.cos(theta))
        if(i)this.line(temp,previous,col,k*.43)
        previous.copy(temp)
      }
    }
    this.points.material.uniforms.uScale.value=height*.82
    this.light.visible=g.pulse>.15
    if(this.light.visible){
      this.light.position.copy(g.pulseAt)
      this.light.material.uniforms.uSize.value=Math.min(18,4+g.pulseAt.distanceTo(g.pos)*.43)
      this.light.material.uniforms.uIntensity.value=Math.min(1.36,g.pulse*.26)
      this.light.material.uniforms.uColor.value.copy(g.pulseColor)
    }
    const t=g.now
    const time=g.world
    for(let j=this.explosions.length-1;j>=0;j--){
      const f=this.explosions[j],a=f.real?t-f.time:time-f.world
      if(a>1.65||a<-.05||t-f.time>8.4){this.explosions.splice(j,1);continue}
      const s=.48*(1-Math.exp(-a*2.5))
      for(let i=0;i<f.dir.length;i++){
        const e=clamp(1-a/(.48+(i%17)*.069))
        if(e<=0)continue
        p.copy(f.at).addScaledVector(f.dir[i],s)
        const color=i%9?f.color:white
        this.point(p,color,f.size*e*(i%13===0?1.04:.28),e*1.28)
        this.line(p,previous.copy(p).addScaledVector(f.dir[i],-.046*e),color,e,0)
      }
    }
    for(let j=this.waves.length-1;j>=0;j--){
      const w=this.waves[j],f=(t-w.time)/w.duration
      if(f>1){this.waves.splice(j,1);continue}
      const r=(1-(1-f)**2)*w.size
      for(let k=0;k<3;k++)for(let i=0;i<=116;i++){
        const a=i*tau/116
        const noise=1+.012*k*Math.sin(a*11+3*k+t*16)
        p.set(Math.sin(a)*r*noise,Math.cos(a)*r*noise,.14*k*Math.cos(a*7+t*21)).applyQuaternion(w.rot).add(w.at)
        if(i>0)this.line(p,previous,w.color,(1-f)**2*1.39)
        previous.copy(p)
        if(!k&&i%3===0)this.point(p,w.color,w.size*.028,(1-f)*.91)
      }
    }
    if(g.held>=0){
      const b=g.bodies[g.held]
      const a=temp.copy(g.pos).addScaledVector(g.forward,1.2).addScaledVector(g.right,-.53).addScaledVector(g.up,-.31)
      if(g.spatial)a.copy(g.pos).add(g.spatial.grip)
      this.tether(a,b.p,g,cyan,.21,.86)
      this.point(b.p,cyan,b.mass*1.76,.21)
      for(let i=0;i<84;i++){
        const theta=i*7.838+t*3.5,h=Math.cos(i*8.17)
        p.set(Math.cos(theta),h,Math.sin(theta)).normalize().multiplyScalar(b.mass*.74).add(b.p)
        this.point(p,cyan,.097,1.12)
      }
    }
    if(!g.beyond&&!g.away)for(const b of g.bodies)if(b.life>0&&b.thrown>0){
      this.line(b.p,temp.copy(b.p).addScaledVector(b.v,-.12),cyan,2,0)
      for(let i=0;i<16;i++)this.point(p.copy(b.p).addScaledVector(b.v,-i*.006),cyan,b.radius*(3-i*.12),1-i/16)
    }
    if(g.harvesting>0){
      const a=temp.copy(g.pos).addScaledVector(g.forward,1.73).addScaledVector(g.right,-.73).addScaledVector(g.up,-.41)
      if(g.spatial)a.copy(g.pos).add(g.spatial.grip)
      const h=1-g.harvesting
      this.tether(a,g.siphonAt,g,cyan,.72*(1-h*.76),1-h,4)
      // Material spirals down tapering paths. Each spark fades before
      // reaching the gauntlet instead of bunching against its endpoint.
      const spin=t*6.9
      for(let i=0;i<183;i++){
        const f=clamp(h*1.89-i/205)
        if(f>=1||f<=0)continue
        const seed=i*2.39996,alpha=Math.sin(Math.PI*f)
        const r=(.47+Math.sin(i*7.03)*.26)*Math.pow(1-f,.72)
        const theta=seed+spin+f*10
        p.lerpVectors(g.siphonAt,a,f).addScaledVector(g.right,r*Math.sin(theta)).addScaledVector(g.up,r*Math.cos(theta))
        this.point(p,i%6?cyan:white,(.14+.07*Math.sin(i*9))*Math.pow(1-f,.64),alpha*.56)
        if(i%4===0){
          previous.lerpVectors(g.siphonAt,a,Math.max(0,f-.056))
            .addScaledVector(g.right,r*1.05*Math.sin(theta-.5)).addScaledVector(g.up,r*1.05*Math.cos(theta-.5))
          this.line(p,previous,i%8?cyan:white,alpha*.56,0)
        }
      }
      this.point(a,cyan,.36,Math.sin(h*Math.PI)*.84)
    }
    if(g.mode===-1||g.surge>.6||g.mode===2){
      // In the ergosphere the streaks would otherwise cover the sign
      // change on the payload. Never suggest motion in stopped matter.
      const throat=g.mission?.id==='penumbra'
      const medium=g.mission?.id==='ocean'
      const e=(g.mode?Number(g.mode!==1):(g.surge-.6)*2.5)*(throat?.163:medium?.48:.76)
      for(let i=0;i<(throat?53:117);i++){
        // Vary particle depth and exposure. Use deterministic tracks
        // instead of a single circular row of equal-length neon strokes.
        const mass=(i*.618034)%1,span=(i*.414214)%1
        const f=(i*.546+time*(.68+.39*span)+100)%1,a=tau*i*.3771
        const distance=1.68+f*9.83, radius=.61+1.23*span
        const fade=Math.sin(f*Math.PI)
        p.copy(g.pos).addScaledVector(g.forward,distance).addScaledVector(g.right,Math.cos(a)*7.2*radius).addScaledVector(g.up,Math.sin(a)*4.5*radius)
        const film=g.mode===-1?uv:g.mode===2?gold:i%5?white:cyan
        this.line(p,previous.copy(p).addScaledVector(g.forward,.21+mass*mass*1.21),film,e*(.073+.57*mass)*fade*g.motion,0)
      }
    }
  }
  end(){
    for(const [g,n] of [[this.points.geometry,this.ri],[this.arcs.geometry,this.li]] as const){
      g.setDrawRange(0,n)
      for(const a of Object.values(g.attributes)){
        if(!(a instanceof T.BufferAttribute)||!n)continue
        a.clearUpdateRanges();a.addUpdateRange(0,n*a.itemSize);a.needsUpdate=true
      }
    }
  }
}
