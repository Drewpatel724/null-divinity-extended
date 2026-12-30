import * as T from 'three'
import {V,clamp,smooth} from '../../math'
import type {Game} from '../../game'
import type {Effects} from '../../fx'
import type {Penumbra} from './sim'
import type {Orbit} from './orbit'
import {photonPoint} from './photon'
import type {PhotonPath} from './photon'

// Every trail follows past points of its own time-like or null worldline.
// Space-time events are resampled in the same clock as the pilot, so a
// stasis, replay or missed attempt has no hidden particle history to clear.
const lineVS=`
attribute vec3 bearing;
attribute vec4 chroma;
varying vec3 power;
varying vec2 strip;
void main(){
  vec3 eye=cameraPosition-position;
  vec3 right=cross(eye,bearing);
  float dist=length(eye);
  float size=max(abs(uv.y),dist*.00124);
  if(uv.x>1.5)size=min(size,max(.0001,dist*.013));
  vec3 p=position+right*inversesqrt(max(.00001,dot(right,right)))*size*sign(uv.y);
  power=chroma.rgb*chroma.w*min(1.,2.*abs(uv.y)/size)*smoothstep(1.,19.,dist);
  strip=vec2(uv.x,sign(uv.y));
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`
const lineFS=`
varying vec3 power;
varying vec2 strip;
void main(){
  float d=strip.y*strip.y;
  vec3 color=power*(exp(-144.*d)*1.32+exp(-31.*d)*.69+exp(-4.*d)*.21);
  gl_FragColor=vec4(color,1.);
}`
const body=V(),before=V(),after=V(),wind=V(),spoke=V()
const ice=V(.19,1.25,3.1),fire=V(3.1,.64,.12),flare=V(2.91,1.491,.22),violet=V(1.49,.34,3.36)
const sections=3392
const redLine=V(3.41,.41,.08),blueLine=V(.42,.34,3.86)
const tracer=photonPoint(),spectrum=V()
function plasma(shift:number){
  const v=Math.log2(clamp(shift,.015,100))
  return spectrum.copy(ice).lerp(v<0?redLine:blueLine,smooth(.012,.915,Math.abs(v)))
}
export class Filaments{
  private readonly p=new Float32Array(sections*6)
  private readonly params=new Float32Array(sections*8)
  private readonly uv=new Float32Array(sections*4)
  private readonly tangent=new Float32Array(sections*6)
  private readonly index=new Uint16Array(sections*6)
  private readonly geometry=new T.BufferGeometry()
  private readonly material=new T.ShaderMaterial({vertexShader:lineVS,fragmentShader:lineFS,
    depthWrite:false,transparent:true,side:T.DoubleSide,blending:T.AdditiveBlending})
  readonly root=new T.Mesh(this.geometry,this.material)
  private n=0
  private strips=0
  constructor(){
    const g=this.geometry
    const bind=(name:string,array:Float32Array,size:number)=>g.setAttribute(name,
      new T.BufferAttribute(array,size).setUsage(T.DynamicDrawUsage))
    bind('position',this.p,3);bind('bearing',this.tangent,3)
    bind('chroma',this.params,4);bind('uv',this.uv,2)
    g.setIndex(new T.BufferAttribute(this.index,1).setUsage(T.DynamicDrawUsage))
    this.root.frustumCulled=false;this.root.renderOrder=158
    this.root.name='Worldlines'
    this.material.forceSinglePass=true
  }
  private ribbon(arc:Orbit|PhotonPath,now:number,span:number,steps:number,col:T.Vector3,width:number,opacity:number,twist=0,lead=false,packet=false,blade=0){
    if(now<=0||arc.duration<=0||opacity<.001||this.n+steps+1>=sections)return
    const tail=lead?now:Math.max(0,now-span)
    const head=Math.min(arc.duration,lead?now+span:now)
    if(head-tail<.003)return
    const sample=(head-tail)/steps
    const time=now
    const position=(i:number,out:T.Vector3)=>{
      const t=tail+sample*i
      arc.at(t,out)
      if(twist){
        const angle=(time-t)*5.2+twist*1.571
        const d=clamp((time-t)*.71)*Math.sign(twist)
        wind.set(out.x,0,out.z).normalize()
        out.addScaledVector(wind,Math.sin(angle)*8.9*d)
        out.y+=Math.cos(angle)*9.4*d
      }
    }
    position(0,before);position(0,body)
    for(let i=0;i<=steps;i++){
      const u=i/steps
      position(Math.min(steps,i+1),after)
      spoke.subVectors(after,before).normalize()
      const start=2*this.n
      const t=sample*i+tail
      const battery=lead?(1.-u)*(.15+Math.pow(.5+.5*Math.cos((t-now)*7.9),8)):
        Math.pow(u,1.52)*smooth(0,.04,u)
      let bright=battery*opacity
      if(packet&&'read' in arc){
        arc.read(t,tracer);col=plasma(tracer.shift)
        if(blade)col.lerp(blade>0?ice:flare,.921)
        const beam=.55+.62*smooth(.904,1,u)
        const knob=Math.pow(.5+.5*Math.cos(14.3*(time-t)),8)
        bright=opacity*(.34+.66*u)*beam*(.83+.31*knob)*smooth(0,.12,u)
      }
      for(let side=0;side<2;side++){
        const j=(start+side)
        body.toArray(this.p,j*3)
        spoke.toArray(this.tangent,j*3)
        col.toArray(this.params,j*4)
        this.params[j*4+3]=bright
        this.uv[2*j]=u+(packet?2:0);this.uv[2*j+1]=width*(side?1:-1)*(.34+.66*u)
      }
      if(i){
        const j=this.strips*6
        this.index[j]=start-2;this.index[j+1]=start-1;this.index[j+2]=start
        this.index[j+3]=start-1;this.index[j+4]=start+1;this.index[j+5]=start
        this.strips++
      }
      before.copy(body);body.copy(after)
      this.n++
    }
  }
  update(g:Game,m:Penumbra,coarse:boolean,fx:Effects){
    this.n=0;this.strips=0
    const k=coarse?1:2,trail=m.divided?m.after:0
    if(m.phase>=2){
      const wake=smooth(5.5,0,trail)
      const parent=m.ready?flare:ice
      this.ribbon(m.approach,m.plunge,6.7,k*62,parent,4.18,.405*wake)
      if(!coarse)this.ribbon(m.approach,m.plunge,3.6,78,violet,1.81,.47*wake,1)
      if(!m.divided&&m.plunge<m.approach.duration){
        this.ribbon(m.approach,m.plunge,4.1,k*49,parent,3.78,.38,0,true)
      }
    }
    if(m.divided){
      const lightFade=smooth(m.escape.duration+1.15,m.escape.duration,trail)
      this.ribbon(m.escape,trail,8.1,86*k,flare,5.5,.69*lightFade)
      this.ribbon(m.capture,trail,6.9,89*k,fire,5.7,.74*smooth(12,4,trail))
      if(!coarse)this.ribbon(m.escape,trail,3.4,91,ice,1.58,.63*lightFade,-1)
      if(!m.fault){
        const path=(arc:Orbit,t:number,c:T.Vector3)=>{
          const a=smooth(1.22,0,t-arc.duration)
          this.ribbon(arc,t,11.4,129*k,c,5.91,.88*a)
          if(t>0&&t<arc.duration)for(let j=1;j<=18;j++){
            const dt=t-.052*j
            if(dt>0)fx.point(arc.at(dt,spoke),c,5.72,.6*(1-j/19))
          }
        }
        path(m.signal,trail,ice)
        if(m.paired)path(m.replyRay,trail-m.beat,flare)
      }
    }
    const trip=m.last
    if(trip.paths&&trip.time>0){
      for(let i=0;i<2;i++){
        const ray=trip.paths[i],play=trip.time
        const fade=smooth(ray.duration+3.32,ray.duration,play)
        const tint=i?flare:ice
        this.ribbon(ray,play,8.5,131*k,tint,6.27,fade)
        if(!coarse)this.ribbon(ray,play,3.11,86,tint,1.07,.68*fade,1)
        if(play<ray.duration){
          for(let j=0;j<16;j++){
            const t=play-j*.138
            if(t>0)fx.point(ray.at(t,spoke),tint,12*(1.-.041*j),(.96-j*.045)*fade)
          }
        }
      }
    }
    // A suit trace is drawn in map space at the current signed time.
    // The colours are a bounded mapping of the ZAMO frequency ratio.
    // The disk beneath the trace shades each intersection independently.
    const probes=m.traces.bank
    for(let i=0;i<probes.length;i++){
      const b=probes[i],ray=b.path,t=b.time
      if(!b.active||t<0||t>ray.duration+1.8)continue
      const endFade=smooth(ray.duration+1.8,ray.duration,t)
      const latest=b===m.traces.latest||b===m.sextant.pair
      const exposure=smooth(.005,.19,t)*endFade*(latest?.93:.59)
      const span=b.pair?24:ray.outcome==='escaped'?17:11.7
      this.ribbon(ray,t,span,Math.max(11,Math.min(88*k,Math.ceil(Math.min(t,span)*6*k))),ice,
        latest?16.22:10.23,exposure*(b.pair?1.59:1.24),0,false,true,b.pair)
      if(t<=ray.duration){
        const c=plasma(b.head.shift),d=g.pos.distanceTo(b.head.p)
        if(b.pair)c.lerp(b.pair>0?ice:flare,.93)
        const power=exposure*smooth(.6,15,d)
        fx.point(b.head.p,c,Math.min(129,Math.max(1.2,.019*d)),power*1.05)
        fx.point(b.head.p,c,Math.min(48,Math.max(.47,.0071*d)),power*2.83)
        for(let j=1;j<=12;j++){
          const t2=t-.027*j
          if(t2>0)fx.point(ray.at(t2,spoke),c,Math.min(13,.3+.0033*d),power*(1.-j/13)*.51)
        }
      }
    }
    const g0=this.geometry
    this.root.visible=!!this.strips
    g0.setDrawRange(0,this.strips*6)
    if(this.strips){
      for(const attr of Object.values(g0.attributes)){
        if(attr instanceof T.BufferAttribute){
          attr.clearUpdateRanges();attr.addUpdateRange(0,attr.itemSize*this.n*2);attr.needsUpdate=true
        }
      }
      const idx=g0.getIndex()!
      idx.clearUpdateRanges();idx.addUpdateRange(0,this.strips*6);idx.needsUpdate=true
    }
  }
  dispose(){this.geometry.dispose();this.material.dispose()}
}
