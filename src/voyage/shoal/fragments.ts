import * as T from 'three'
import type {Game} from '../../game'
import type {Effects} from '../../fx'
import type {Exodus} from './sim'
import {V,clamp,smooth,tau} from '../../math'
import {FOUNT,ICE,WARM,EMBER,scar} from './course'
import {COUNT,STRIDE} from './fleet'

const MAX=388
const p=V(),v=V(),q=V(),start=V(),end=V(),white=V(1.86,1.8,1.64)
const vertexShader=`
  attribute vec4 site,spin;
  varying vec3 flake,local;
  vec3 rotate(vec3 v,vec3 n,float s,float c){return v*c+cross(n,v)*s+n*dot(v,n)*(1.-c);}
  void main(){
    vec3 axis=normalize(vec3(cos(spin.x*9.),.26+sin(spin.x*3.),cos(spin.x*5.)));
    float s=sin(spin.y),c=cos(spin.y);
    vec3 scale=vec3(.47,.13+.26*spin.w,1.);
    vec3 n=rotate(normalize(normal/scale),axis,s,c);
    vec3 wall=site.xyz+rotate(position*scale,axis,s,c)*site.w;
    vec3 eye=normalize(cameraPosition-wall);
    vec3 sun=normalize(vec3(.43,.18,-.89));
    float key=max(0.,dot(sun,n)),glint=pow(max(0.,dot(reflect(-eye,n),sun)),29.);
    vec3 light=vec3(.19,.24,.3)+vec3(.87,.94,1.31)*(key+4.*glint);
    vec3 steel=mix(vec3(.28,.35,.47),vec3(.81,.39,.12),step(.61,fract(spin.x)));
    vec3 plate=mix(steel,vec3(.44,.79,.91),spin.w);
    vec3 ember=mix(vec3(2.61,.42,.06),vec3(.34,1.19,2.14),spin.w);
    flake=plate*light+ember*spin.z;
    local=position;
    gl_Position=projectionMatrix*viewMatrix*vec4(wall,1.);
  }`
const fragmentShader=`varying vec3 flake,local;
  void main(){
    float nick=smoothstep(.16,.26,abs(local.z));
    gl_FragColor=vec4(flake*(.42+.58*nick),1.);
  }`

// All impact debris shares one mesh. Ages are derived from the corresponding
// event, including the individual cut cells and each skiff's reversible hull.
export class Fragments{
  readonly mesh
  private readonly site=new T.InstancedBufferAttribute(new Float32Array(4*MAX),4)
  private readonly spin=new T.InstancedBufferAttribute(new Float32Array(4*MAX),4)
  private n=0
  constructor(){
    const plate=new T.OctahedronGeometry(1),geo=new T.InstancedBufferGeometry()
    geo.setAttribute('position',plate.getAttribute('position'))
    geo.setAttribute('normal',plate.getAttribute('normal'))
    geo.setAttribute('site',this.site.setUsage(T.DynamicDrawUsage))
    geo.setAttribute('spin',this.spin.setUsage(T.DynamicDrawUsage))
    this.mesh=new T.Mesh(geo,new T.ShaderMaterial({vertexShader,fragmentShader}))
    this.mesh.name='Pressure debris';this.mesh.frustumCulled=false
  }
  private chip(id:number,size:number,spin:number,heat:number,ice=0){
    if(this.n>=MAX||size<=.003)return
    this.site.setXYZW(this.n,p.x,p.y,p.z,size)
    this.spin.setXYZW(this.n++,id*.6171,spin,heat,ice)
  }

  private bolt(g:Game,m:Exodus,fx:Effects){
    const t=g.world-m.rupturedAt
    if(t<0||t>1.27)return
    const hot=1-smooth(.06,.84,t)
    start.copy(FOUNT);start.y+=319
    end.copy(m.ark);end.z+=14
    if(hot>0){
      // A whip of ionised gas branches off the rising current and meets
      // the transfer corridor. Secondary arcs terminate on the outer hull.
      for(let j=0;j<3;j++){
        q.copy(start)
        for(let i=1;i<=54;i++){
          const f=i/54,angle=f*13.5+t*15+j*3
          const jitter=Math.sin(f*Math.PI)*(1+2.27*j)
          p.lerpVectors(start,end,f)
          p.x+=jitter*(6*Math.cos(angle)+3.7*Math.sin(i*53+t*106))
          p.y+=jitter*(3*Math.sin(angle*2.6)+2.35*Math.cos(i*49+t*83))
          p.x+=j===0?0:f*(j===1?-12:12)
          const e=hot*(j===0?1.7:.51)
          fx.line(q,p,j===1?white:ICE,e)
          fx.point(p,ICE,10,e*.28)
          q.copy(p)
        }
      }
      fx.point(end,white,82,hot*1.88)
      fx.point(end,EMBER,126,hot*.63)
    }
    // A shock front spreads out from the actual strike.
    for(let i=0;i<=81;i++){
      const a=tau*i/81,r=6+153*t
      p.set(Math.cos(a)*r,Math.sin(a)*r*.48,Math.sin(a)*r*.7).add(end)
      if(i)fx.line(q,p,ICE,(1-t/1.27)**2*.93)
      q.copy(p)
    }
  }
  private wards(g:Game,m:Exodus,fx:Effects,coarse:boolean){
    if(m.phase!==3)return
    this.bolt(g,m,fx)
    const b=m.breach,t=g.world
    // Every plate returns to the cut as the pressure doors meet.
    for(let i=0;i<(coarse?54:133);i++){
      const a=i*2.39996+.29*Math.sin(t*.51+i)
      const r=b*(3.6+31*((i*.617)%1)**2)
      p.set(Math.cos(a)*r*.73,Math.sin(a)*r,21-i%39+4*b*Math.sin(i+t*.26)).add(m.ark)
      const heat=b*(.41+.36*Math.cos(t*2.7+i*8.7))
      this.chip(i,b*(.21+.77*((i*.8131)%1)**2),i+1.62*b*Math.cos(t+i),heat*.41)
      if(i%3===0){
        fx.point(p,EMBER,.98,heat)
        q.copy(p);q.y-=b*1.48*Math.sin(a);q.x-=b*.84*Math.cos(a)
        fx.line(p,q,WARM,.34*heat,0)
      }
    }
  }
  private shear(g:Game,m:Exodus,fx:Effects,coarse:boolean){
    if(m.phase<6||m.phase===7&&g.now-m.since>1.17)return
    for(let i=0;i<m.cutAt.length;i++){
      const t=g.now-m.cutAt[i]
      if(t<0||t>1.12)continue
      scar((i+.5)/m.cutAt.length,start)
      for(let j=0;j<(coarse?4:8);j++){
        const k=i*8+j,a=k*2.39996
        const heat=(1-t/1.12)**2
        v.set(Math.sin(a)*23,(j%2?1:-1)*(17+29*(k*.617%1)),9+29*Math.cos(a)**2)
        p.copy(start).addScaledVector(v,t)
        this.chip(k,.17+heat*.84,k+t*7,heat*.87,j%3===0?1:0)
        fx.line(p,q.copy(p).addScaledVector(v,-.096),j%3===0?ICE:EMBER,.79*heat,0)
        if(j%2===0)fx.point(p,WARM,2.48,heat)
      }
    }
  }
  private impact(g:Game,m:Exodus,fx:Effects,coarse:boolean){
    const age=g.now-m.scrapeAt
    if(age<0||age>.66)return
    const f=age/.66,ice=m.surface==='ice'
    for(let i=0;i<(coarse?31:74);i++){
      const a=i*2.39996,k=.54+.44*Math.sin(i*12.1)
      v.set(Math.cos(a),Math.sin(a),Math.cos(i*1.31)).addScaledVector(m.normal,1.13)
      v.normalize().multiplyScalar((6+18*k)*m.force)
      p.copy(m.scrape).addScaledVector(v,age+.049)
      const near=smooth(.44,1.31,p.distanceTo(g.pos)),light=near*(1-f)**2*m.force
      this.chip(i,near*(.047+k*.18)*(1-f),i+age*8.47,.64*light,ice?1:0)
      if(light>.01){
        const c=ice?ICE:EMBER
        fx.line(p,q.copy(p).addScaledVector(v,-.047),c,light,0)
        fx.point(p,c,.19,light*.48)
      }
    }
  }
  private spill(m:Exodus,fx:Effects,coarse:boolean){
    if(m.phase>2||m.afloat===COUNT)return
    const a=m.fleet.ships
    for(let i=0;i<COUNT&&this.n<MAX;i+=coarse?13:7){
      const k=i*STRIDE,t=-a[k+6]
      if(t<0||t>1.51)continue
      start.fromArray(a,k)
      const heat=(1-t/1.51)**2
      for(let j=0;j<3;j++){
        const key=i*3+j
        v.set(Math.sin(key*4.7),Math.cos(key*3.11),Math.sin(key*1.27))
        p.copy(start).addScaledVector(v,t*10.3)
        this.chip(key,.38*heat+.08,key+8.8*t,heat)
        fx.line(p,q.copy(p).addScaledVector(v,-1.44),EMBER,heat*.62,0)
      }
    }
  }
  private crest(g:Game,m:Exodus,fx:Effects,coarse:boolean){
    const cold=m.shielded,t=g.now-(cold?m.shatteredAt:m.repelledAt)
    if(t<0||t>1.18)return
    const heat=clamp(1-t/1.18)**2
    for(let i=0;i<(coarse?46:118);i++){
      const a=i*2.39996,r=(16+68*t)*(.44+.51*(i*.6137%1))
      p.set(r*Math.cos(a),r*Math.sin(a),(cold?-1:1)*(31+68*(i*.2141%1))*t).add(m.puncture)
      this.chip(i,.18+heat*1.14,i+11*t,heat*.24,cold?1:0)
      q.copy(p);q.z+=cold?3.1:-3.1
      fx.line(p,q,cold?ICE:EMBER,.47*heat,0)
    }
  }
  update(g:Game,m:Exodus,fx:Effects,coarse:boolean){
    this.n=0
    this.impact(g,m,fx,coarse)
    this.wards(g,m,fx,coarse)
    this.spill(m,fx,coarse)
    this.shear(g,m,fx,coarse)
    this.crest(g,m,fx,coarse)
    this.mesh.visible=this.n>0
    this.mesh.geometry.instanceCount=this.n
    if(this.n)for(const a of [this.site,this.spin]){
      a.clearUpdateRanges();a.addUpdateRange(0,this.n*4);a.needsUpdate=true
    }
  }
}
