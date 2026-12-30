import * as T from 'three'
import {DecalGeometry} from 'three/examples/jsm/geometries/DecalGeometry.js'
import type {Game} from './game'
import type {Cue} from './flight'
import type {FrameQuery} from './contact'
import type {Effects} from './fx'
import {Mat} from './forge'
import {V,Z,tau,clamp,rng,basis,smooth} from './math'

// Each contact owns a local coordinate frame. Scars sit on the struck face,
// and their hot center cools and brightens with the reversible world clock.
const vertex=`
attribute vec4 incident;
varying vec2 q;varying vec4 uEvent;
void main(){
  q=uv*2.-1.;
  uEvent=incident;
  gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
}`
const fragment=`
varying vec2 q;varying vec4 uEvent;
uniform sampler2D uNoise;
void main(){
  float t=max(.0,uEvent.r),cold=step(1.5,uEvent.b),brittle=step(.5,uEvent.b);
  float seed=uEvent.g;
  float r=length(q);
  vec3 m=texture2D(uNoise,q*.38+seed).rgb;
  vec3 grains=texture2D(uNoise,q*1.6-seed*8.4).rgb;
  // The splash from a grazing strike is elongated in its incidence plane.
  // Directional striations, a torn rim and isolated droplets cool separately.
  vec3 lines=texture2D(uNoise,vec2(q.x*.57,q.y*.14)+seed*4.6).rgb;
  float a=atan(q.y,q.x+.00001);
  float grazing=clamp((1.-uEvent.a)*q.x*1.4,-.55,.55);
  float streak=pow(max(0.,.5+.5*sin(19.*a+6.7*m.r+13.*lines.r)),9.);
  float wobble=r+.28*(m.r-.47)+.08*(m.g-.67)+.11*(grains.r-.5)-streak*.13;
  float rim=abs(wobble-.397);
  float crater=1.-smoothstep(.23,.49,wobble);
  float oxide=exp(-8.*abs(wobble-.59));
  float blued=exp(-18.*abs(wobble-.54));
  float edge=exp(-22.*rim);
  float drop=smoothstep(.72,.89,lines.b)*(1.-smoothstep(.44,.78,r));
  vec3 molten=mix(vec3(2.38,.53,.093),vec3(.14,.86,2.17),cold)*(.41+1.46*m.g+drop+streak*.57);
  float cooling=exp(-t*(2.13+2.66*grains.r+1.7*cold));
  vec3 color=mix(vec3(.002,.003,.004),vec3(.008,.014,.021),m.r+grains.g*.21);
  color+=oxide*vec3(.08,.035,.011)*grains.g+blued*vec3(.027,.047,.089)*lines.g;
  // The wall breaks open from the point of contact, leaving the lip hotter
  // than the evacuated core. A pressure front races along the actual plate.
  float front=1.-exp(-14.*t);
  float wave=exp(-39.*abs(r-front+.067*(m.r-.5)-.071*grazing))*exp(-t*8.);
  float core=exp(-11.*t)+.08*grains.b;
  color+=molten*cooling*(edge*(1.43+m.r)+core*crater+.86*drop+wave*.84)*(1.+grazing);
  color+=vec3(.14,.098,.05)*edge*grains.g+mix(vec3(.72,.2,.013),vec3(.11,.46,.83),cold)*edge*exp(-t*.92);
  color+=vec3(.081,.101,.123)*streak*oxide*lines.g;
  float alpha=max(1.-smoothstep(.36,.77,wobble),streak*.57+drop);
  if(brittle>.5){
    // Forked fracture lines in porcelain and glass follow the strike plane.
    float lane=7.*a+.83*sin(3.*a+seed*9.)+.91*sin(5.*r+3.*a)+.35*m.b+.096*grains.r;
    float seam=min(abs(sin(lane)),abs(sin(lane+max(0.,r-.58)*6.)));
    float width=clamp(fwidth(lane)*.59,.049,.22);
    float crack=(1.-smoothstep(.02,.037+width,seam))*smoothstep(.21,.44,r);
    color+=mix(vec3(.47,.41,.34),vec3(.33,.64,.87),cold)*(.36+.47*grains.g)*(crack*1.28+edge);
    alpha=max(alpha,crack);
  }
  float open=1.-smoothstep(front+.041,front+.197,r);
  gl_FragColor=vec4(color,open*min(1.,alpha+wave*3.)*(1.-smoothstep(.77,.99,r)));
}`
type Mark={
  pos:T.Vector3,local:T.Vector3,drift:T.Vector3,pose?:FrameQuery,
  vertices:T.BufferAttribute,uv:T.BufferAttribute,world:number,seed:number,age:number,
  size:number,streaks:T.Vector3[],material:number,cos:number
}
const offset=V(),vel=V(),end=V(),tip=V(),scale=V(),impact=V(),center=V(),matrix=new T.Matrix4()
const amber=V(2.13,.57,.08),white=V(3.4,2.97,2.5),ice=V(.23,.75,1.64)
const face=new T.Mesh()
const cap=12288
const allocate=(width:number)=>new T.BufferAttribute(new Float32Array(width*cap),width).setUsage(T.DynamicDrawUsage)
export class Scars{
  root
  private count=0
  private positions=allocate(3)
  private events=allocate(4)
  private coords=allocate(2)
  private marks:Mark[]=[]
  private random=rng(80390)
  constructor(noise:T.Texture){
    const geometry=new T.BufferGeometry().setAttribute('position',this.positions)
      .setAttribute('incident',this.events).setAttribute('uv',this.coords)
    this.root=new T.Mesh(geometry,new T.ShaderMaterial({
      vertexShader:vertex,fragmentShader:fragment,transparent:true,depthTest:true,depthWrite:false,
      polygonOffset:true,polygonOffsetUnits:-2,polygonOffsetFactor:-2,
      uniforms:{uNoise:{value:noise}}}))
    this.root.name='Spalled plating'
    this.root.frustumCulled=false;geometry.setDrawRange(0,0)
    this.root.renderOrder=2
  }
  clear(){this.marks.length=0;this.root.geometry.setDrawRange(0,0);this.count=0}
  strike(c:Cue,g:Game){
    if(!c.at||!c.to||!c.footprint||g.away)return
    const random=this.random,n=c.to
    const spin=basis(n)
    const incoming=(c.incoming??g.forward).clone().normalize()
    const hit=incoming.clone().reflect(n)
    const cos=clamp(Math.abs(incoming.dot(n)))
    const angle=offset.subVectors(hit,n).applyQuaternion(spin.clone().invert())
    spin.multiply(new T.Quaternion().setFromAxisAngle(Z,Math.atan2(angle.y,angle.x)))
    const pos=c.at.clone().addScaledVector(n,.016)
    const local=pos.clone(),drift=V()
    if(c.anchor){
      local.applyMatrix4(c.anchor.inverse)
      // Sample a point on the rotating plate once at impact. Detached metal
      // inherits its launch speed but does not follow the next turn.
      const earlier=Object.create(g) as Game
      earlier.world=(c.world??g.world)-1/120
      earlier.now=(c.time??g.now)-1/120
      earlier.age=c.age??g.age
      if(c.anchor.pose(earlier,matrix)){
        offset.copy(local).applyMatrix4(matrix)
        drift.subVectors(pos,offset).multiplyScalar(120).clampLength(0,114)
      }
    }
    const streaks=[]
    const cold=c.value===Mat.Mirror||c.value===Mat.Glass||c.value===Mat.Ice||c.value===Mat.Window
    const material=cold?2:c.value===Mat.Porcelain||c.value===Mat.Basalt?1:0
    for(let i=0;i<(material?42:33);i++){
      const phase=tau*i*.61803,d=random(.26,.91)
      const spray=i%3===0
      const p=V(Math.sin(phase)*d,Math.cos(phase)*d,spray?random(.29,.88):random(.031,.14)).applyQuaternion(spin)
      p.lerp(hit,(spray?.36:.046)+.55*(1-cos)).normalize()
        .multiplyScalar(spray?random(16,43):random(3,18))
      streaks.push(p)
    }
    // The major axis depends on the incidence at impact. It never changes
    // when circling the scar, even if the plate slides or rotates.
    const seed=random(),size=random(1.37,2.14)
    // Clip the burn to the triangles it actually touched. A floating quad
    // over open sky would otherwise be visible at the edge of a slender fin.
    face.geometry=c.footprint.geometry
    face.matrixWorld.copy(c.footprint.frame)
    const projector=new T.Euler().setFromQuaternion(spin)
    const patch=new DecalGeometry(face,pos,projector,scale.set(size*(1.81-.81*cos),size,.21))
    if(c.anchor)patch.applyMatrix4(c.anchor.inverse)
    const vertices=patch.getAttribute('position') as T.BufferAttribute
    const uv=patch.getAttribute('uv') as T.BufferAttribute
    this.marks.push({pos,local,drift,vertices,uv,pose:c.anchor?.pose,world:c.world??g.world,seed,age:c.age??g.age,
      size,streaks,material,cos})
    patch.dispose()
    if(this.marks.length>42)this.marks.shift()
  }
  update(g:Game,fx:Pick<Effects,'point'|'line'>){
    const mesh=this.root
    this.count=0
    if(g.beyond||g.away){mesh.visible=false;return}
    for(let j=this.marks.length-1;j>=0;j--){
      const m=this.marks[j],t=Math.max(0,g.world-m.world)
      if(g.world<m.world-.01){this.marks.splice(j,1);continue}
      if(m.age!==g.age)continue
      const s=m.size
      center.copy(m.local)
      if(m.pose&&!m.pose(g,matrix))continue
      if(m.pose)center.applyMatrix4(matrix)
      const range=center.distanceTo(g.pos)
      if(range>490)continue
      for(let i=0;i<m.vertices.count&&this.count<cap;i++){
        impact.fromBufferAttribute(m.vertices,i)
        if(m.pose)impact.applyMatrix4(matrix)
        const j=this.count++
        this.positions.setXYZ(j,impact.x,impact.y,impact.z)
        this.coords.setXY(j,m.uv.getX(i),m.uv.getY(i))
        this.events.setXYZW(j,t,m.seed,m.material,m.cos)
      }
      if(t>.91)continue
      const tint=m.material===2?ice:amber
      const near=1-smooth(4,24,range)
      fx.point(center,tint,s*(3.2-2.25*near),Math.exp(-t*(5+6*near))*1.2)
      const travel=.53*(1-Math.exp(-t*1.84)),slow=Math.exp(-t*1.84)
      for(let i=0;i<m.streaks.length;i++){
        const life=clamp(1-t*(1.15+(.57*i%2.9)))
        if(life<=0)continue
        vel.copy(m.streaks[i])
        end.copy(m.pos).addScaledVector(vel,travel).addScaledVector(m.drift,t)
        const shutter=Math.min(t,.018)*life
        tip.copy(end).addScaledVector(vel,-slow*shutter).addScaledVector(m.drift,-shutter)
        fx.line(end,tip,tint,1.9*life,.11*life)
        fx.point(end,i%4?tint:white,(.14-.057*near)*life,.78*life)
      }
    }
    mesh.visible=this.count>0
    mesh.geometry.setDrawRange(0,this.count)
    if(mesh.visible)for(const attr of [this.positions,this.events,this.coords]){
      attr.clearUpdateRanges();attr.addUpdateRange(0,this.count*attr.itemSize)
      attr.needsUpdate=true
    }
  }
}
