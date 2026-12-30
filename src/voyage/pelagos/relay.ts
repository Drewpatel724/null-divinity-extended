import * as T from 'three'
import { Forge,Mat as M,q,Swarm } from '../../forge'
import { V,X,Z,clamp,smooth,tau } from '../../math'
import type { Game } from '../../game'
import type { Effects } from '../../fx'
import { axis,frame,honey,orbit,polar,relay,spindle } from './frame'
import type { Finish } from './materials'
import type { Pelagos } from './sim'
import glass from './fresnel.frag'
import scattering from './beam.frag'

const amber=V(2.63,1.49,.517),ice=V(.727,1.46,2.17),white=V(2.61,2.34,1.97)
const p=V(),tail=V(),size=V(),radial=V(),cross=V(),tip=V(),end=V()
const azimuth=new T.Quaternion(),tilt=new T.Quaternion()
const tangential=(a:number)=>q(0,0,a+Math.PI*.5)
const height=relay.length(),focalPlane=spindle.length()+2
const within=(angle:number,r:number,z:number,v=p)=>orbit(angle,r,height+z,v)

function grating(finish:Finish){
  const material=new T.ShaderMaterial({
    uniforms:finish.uniforms,fragmentShader:glass,
    transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`
      varying vec3 vWorld,vNormal,vRadial;
      varying vec2 disc;
      void main(){
        vec4 w=modelMatrix*vec4(position,1.);
        vWorld=w.xyz;
        vNormal=mat3(modelMatrix)*normal;
        vRadial=mat3(modelMatrix)*position;
        disc=position.xy/66.;
        gl_Position=projectionMatrix*viewMatrix*w;
      }
    `
  })
  material.forceSinglePass=true
  const lens=new T.Mesh(new T.RingGeometry(7.23,66,96),material)
  lens.position.z=34
  lens.name='Relay • etched transmission grating'
  return lens
}

// Dust illuminated inside the optical path. Its transverse profile is
// evaluated once along the line between the actual two optical surfaces.
class Beam extends T.Mesh<T.PlaneGeometry,T.ShaderMaterial>{
  constructor(finish:Finish,a:number,b:number){
    const mat=new T.ShaderMaterial({
      uniforms:{...finish.uniforms,source:{value:V()},target:{value:V()},tint:{value:amber},
        flux:{value:0},widths:{value:new T.Vector2(a,b)}},
      vertexShader:`
        varying vec2 st;
        varying vec3 world;
        uniform vec3 source,target,uEye;
        uniform vec2 widths;
        void main(){
          st=vec2(2.*uv.x-1.,uv.y);
          vec3 n=normalize(cross(target-source,uEye-source)+vec3(.0001));
          world=mix(source,target,st.y)+n*st.x*mix(widths.x,widths.y,st.y);
          gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
        }
      `,fragmentShader:scattering,
      side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending
    })
    mat.forceSinglePass=true
    super(new T.PlaneGeometry(1,1),mat)
    this.name='Relay • illuminated dust'
    this.frustumCulled=false
    this.renderOrder=2
  }
  set(from:T.Vector3,to:T.Vector3,power:number){
    const u=this.material.uniforms
    u.source.value.copy(from);u.target.value.copy(to)
    u.flux.value=power
    this.visible=power>.001
  }
}

function receiver(f:Forge,detail:Forge){
  const band=(m:M,r:number,w:number,z:number,d:number,fill=1.02,n=48)=>
    f.band(V(0,0,z),r,w,d,m,q(),n,fill)
  band(M.Black,71.8,12.7,34,13.3)
  band(M.Porcelain,70.4,8.8,25.1,5.2,.963)
  band(M.Gold,65.4,2.3,31.1,7.8)
  band(M.Violet,64.4,.98,26.1,1.8,.89)
  band(M.Dark,73.7,6.82,41,6.91)
  band(M.Dark,8.67,3.1,34,7,1.012,32)
  band(M.Gold,7.97,1.51,29.81,2.16,1.02,32)
  band(M.White,9.14,.61,29.17,1.82,.831,32)
  for(let j=0;j<12;j++){
    const a=j*tau/12,q=tangential(a)
    f.beam(polar(a,8.81,31.8),polar(a,68,31.8),.89,M.Dark,'block',2.18)
    f.beam(polar(a,8.81,29.94),polar(a,68,29.94),.36,M.Gold)
    f.box(M.Dark,polar(a,71,27.8),V(6,14.12,16),q)
    f.box(M.Brass,polar(a,72,19.4),V(5.62,13.31,2.43),q)
    f.box(j%3?M.Violet:M.White,polar(a,68,17.92),V(4.74,1.32,1.31),q)
    for(let k=1;k<5;k++){
      const b=a+tau/12*k/5
      detail.box(M.Black,polar(b,70,22.41),V(1.61,k===3?5:2.6,1.48),tangential(b))
      detail.box(M.White,polar(b,67.71,22.4),V(.71,.93,1.07),tangential(b),.72)
    }
  }
}

function masts(f:Forge,detail:Forge){
  const center=V(0,0,-178)
  for(let j=0;j<3;j++){
    const a=j*tau/3
    const arc=(m:M,r:number,w:number,d:number,z:number,fill=1.02)=>{
      const b=a-Math.PI*.5
      f.band(V(0,0,z),r,w,d,m,q(),13,fill,b-.522,b+.522)
    }
    arc(M.Dark,181,11,9,center.z)
    arc(M.Violet,175.4,1.91,1.69,center.z+4,.93)
    arc(M.Porcelain,180.7,7,3.84,center.z-6.2,.97)
    arc(M.Gold,181,5.53,4.91,center.z+5.8,.828)
    const angle=q(0,0,a)
    const at=(r:number,x:number,z:number)=>V(r,x,z).applyQuaternion(angle)
    f.box(M.Dark,at(169,0,-157),V(28,21,61),angle)
    f.box(M.Basalt,at(172,0,-173),V(25,25,43),angle)
    f.box(M.Brass,at(168,0,-187),V(28,26,11),angle)
    f.box(M.Porcelain,at(169,0,-194),V(29,22,7),angle)
    f.box(M.Glass,at(167,0,-198),V(19,18,3),angle)
    f.box(M.Dark,at(159,0,-146),V(21,31,21),angle)
    f.box(M.Steel,at(151,0,-156),V(22,29,17),angle)
    f.box(M.Alloy,at(162,0,-134),V(25,14,5),tangential(a),j+1)
    f.box(M.Violet,at(140,0,-156),V(2,27,2),angle)
    f.box(M.White,at(139,0,-161),V(2,14,1.19),angle)
    for(const side of [-1,1]){
      const foot=at(78,side*14,33),crown=at(168,side*8,-129)
      const body=at(155,side*8,-88)
      f.beam(foot,crown,5.91,M.Dark,'block',3.32)
      f.beam(at(77,side*14,31),body,2.63,M.Steel)
      f.beam(body,crown,2.63,M.Steel)
      f.beam(at(77,side*19,32),at(168,side*13,-137),1.3,M.Brass)
      f.beam(crown,polar(a+side*.42,181,-177),2.9,M.Steel)
      f.beam(body,polar(a+side*.29,181,-177),1.39,M.Gold)
      f.beam(at(92,side*13,2),at(157,-side*8,-113),1.51,M.Black)
      for(let k=0;k<4;k++){
        const b=a+side*(.187+k*.103)
        f.box(M.Dark,polar(b,180,-177),V(9,18,17),tangential(b))
        f.box(M.Mirror,polar(b,179,-168),V(7,15,4),tangential(b))
        f.box(M.White,polar(b,174,-186),V(3,7,2),tangential(b))
        const end=polar(b,176,-152)
        detail.beam(polar(b,176,-177),end,1.47,M.Steel)
        detail.box(M.Amber,end,V(1.61,1.61,2.19),tangential(b))
      }
      for(let k=0;k<8;k++){
        const t=(k+.5)/8
        const here=foot.clone().lerp(crown,t)
        detail.box(k%4===2?M.Brass:M.Steel,here,V(9.81,7,4.48),angle)
        const top=foot.clone().lerp(body,Math.min(1,t*1.47))
        detail.beam(here,top,1.38,M.Steel)
        detail.box(k%4?M.Violet:M.White,top,V(4.14,1.19,1.48),angle)
      }
    }
  }
}

// Lapped petals fit into separate pockets on the upper bearing. Each
// actuator has its own hinge, lag and hard stop in the turning frame.
function track(g:Game,m:Pelagos,petals:Swarm,fx:Effects,coarse:boolean){
  const d=g.pos.distanceTo(relay)
  const open=smooth(730,130,d),final=smooth(0,1.35,g.now-m.dawnAt)
  const spin=-g.world*.131
  petals.reset()
  for(let j=0;j<16;j++){
    const a=spin+j*tau/16
    const angle=1.01+.465*open+.037*Math.cos(g.world*.73+j*1.78)-.38*final
    const sa=Math.sin(angle),ca=Math.cos(angle)
    azimuth.setFromAxisAngle(Z,a+Math.PI*.5).multiply(tilt.setFromAxisAngle(X,Math.PI*.5+angle))
    const place=(u:number,v:number)=>polar(a,81+sa*u+ca*v,43+ca*u-sa*v,p)
    petals.draw(M.Dark,place(29,0),size.set(7.1,69,4.13),azimuth)
    petals.draw(M.Brass,place(2,.94),size.set(19.4,8,6.86),azimuth)
    petals.draw(M.Violet,place(1,4.52),size.set(17.4,2.4,1.25),azimuth)
    for(let k=0;k<4;k++){
      const y=12+14.87*k,w=25+.341*y*sa
      petals.draw(M.Steel,place(y,2.18),size.set(w,14.8,1.51),azimuth)
      petals.draw(M.Mirror,place(y,3.13),size.set(w-1.31,13.96,.85),azimuth,k*.211)
      if(!coarse)petals.draw(M.Gold,place(y,3.64),size.set(1.63,13.77,.211),azimuth)
    }
    petals.draw(j%4?M.Violet:M.Amber,place(64,3.14),size.set(16.2,.627,.717),azimuth,.63,.679)
    if(j%4===0){
      within(a,81+sa*64+ca*3.71,43+ca*64-sa*3.71)
      fx.point(p,honey,8,.84)
    }
  }
  petals.push()
}

function irradiate(g:Game,m:Pelagos,fx:Effects,coarse:boolean){
  const count=coarse?136:388
  const t=g.world
  const v=m.mirror.p
  const eye=g.pos.distanceTo(relay)
  const speed=clamp(.167+.033*m.spin)
  radial.subVectors(v,relay).normalize()
  cross.crossVectors(radial,axis).normalize()
  radial.crossVectors(radial,cross)
  for(let j=0;j<count;j++){
    const a=j*2.39996+t*.32
    const u=((j*.568713+t*speed*(1+.11*Math.sin(j*3.17)))%1+1)%1
    const r=(4.9+19*(1.-u))*(.63+.346*Math.sin(j*67.13))
    p.lerpVectors(v,relay,u)
    p.addScaledVector(radial,r*Math.sin(a)).addScaledVector(cross,r*Math.cos(a))
    tail.lerpVectors(v,relay,u-.005)
    tail.addScaledVector(radial,r*Math.sin(a)).addScaledVector(cross,r*Math.cos(a))
    const f=smooth(.007,.124,u)*smooth(1,.85,u)*smooth(6,71,p.distanceTo(g.pos))
    fx.point(p,j%3?honey:white,j%7?.947:1.72,f*.497)
    if(j%5===0)fx.line(p,tail,amber,.32*f,0)
  }
  // The projected image of the star sits at the focal point. Fade before
  // the eye crosses it to prevent a full-screen flash at high speed.
  const visible=smooth(9,71,eye)
  fx.point(relay,honey,86,visible*.69)
  fx.point(relay,white,21,visible*2.67)
  for(let j=0;j<12;j++){
    const a=j*tau/12+t*.271
    within(a,17,23)
    within(a,9.74,28,tail)
    fx.line(p,relay,amber,.041,.53*visible)
    fx.point(tail,ice,2.87,.44)
  }
}

function align(g:Game,m:Pelagos,fx:Effects){
  if(!m.focusing||m.focusError>652)return
  const radius=m.aligned?54:61
  const col=m.aligned?amber:ice
  const dim=smooth(632,318,m.focusError)
  fx.point(m.focusSpot,honey,41,dim*.38)
  for(let i=0;i<48;i++){
    const a=tau*i/48+g.world*.093
    if(i%12>7)continue
    orbit(a,radius,focalPlane,p)
    orbit(a+tau/48,radius,focalPlane,tail)
    fx.line(p,tail,col,dim*.57)
  }
  if(m.focusError>62)fx.line(m.focusSpot,spindle,honey,.31*dim,.034)
}

function sunrise(g:Game,m:Pelagos,fx:Effects){
  const age=g.now-m.dawnAt
  const pulse=smooth(0,.23,age)*(1.-smooth(.39,1.96,age))
  const progress=smooth(0,.21,age)
  tip.lerpVectors(relay,spindle,progress)
  fx.point(tip,white,43+49*pulse,1.8)
  fx.point(tip,honey,112+94*pulse,.69)
  if(pulse<.001)return
  for(const s of [-1,1]){
    if(g.spatial)end.copy(g.pos).add(s<0?g.spatial.grip:g.spatial.fire)
    else end.copy(g.pos).addScaledVector(g.forward,1.43).addScaledVector(g.up,-.44).addScaledVector(g.right,.81*s)
    tail.copy(end)
    for(let i=1;i<=49;i++){
      const u=i/49
      const a=g.now*13.746+u*8.2
      p.lerpVectors(end,tip,u)
      p.addScaledVector(g.right,s*Math.sin(a)*u*(1.-u)*16.4)
      p.addScaledVector(g.up,s*Math.cos(a)*u*(1.-u)*16.4)
      fx.line(p,tail,white,pulse*(.42+.94*u))
      const size=.19+11*u
      fx.point(p,honey,g.spatial?Math.min(size,.046*p.distanceTo(g.pos)):size,pulse*.376)
      tail.copy(p)
    }
  }
}

export class Relay{
  root=new T.Group()
  private optics=new T.Group()
  private receiver
  private sleeve
  private mechanics
  private markings
  private petals
  private incoming
  private outgoing
  constructor(finish:Finish){
    const body=new Forge(finish.steel),supports=new Forge(finish.steel),detail=new Forge(finish.steel)
    const plate=new Forge(finish.steel)
    receiver(body,plate);masts(supports,detail)
    this.receiver=body.bake('Relay • rotating field stop')
    this.markings=plate.bake('Relay • calibrated scale')
    this.receiver.add(grating(finish),this.markings)
    this.sleeve=supports.bake('Relay • centring truss')
    this.mechanics=detail.bake('Relay • gimbal braces')
    this.sleeve.add(this.mechanics)
    this.petals=new Swarm('block',finish.steel,260)
    this.petals.name='Relay • sixteen articulated leaves'
    this.optics.add(this.receiver,this.sleeve,this.petals)
    this.optics.position.copy(relay)
    this.optics.quaternion.copy(frame)
    this.incoming=new Beam(finish,27,8)
    this.outgoing=new Beam(finish,9,29)
    this.root.add(this.optics,this.incoming,this.outgoing)
  }
  update(g:Game,m:Pelagos,fx:Effects,coarse:boolean){
    this.root.visible=g.age===2
    if(!this.root.visible)return
    this.receiver.rotation.z=g.world*.071
    this.sleeve.rotation.z=g.world*.039
    this.mechanics.visible=this.markings.visible=!coarse
    track(g,m,this.petals,fx,coarse)
    const power=smooth(.63,2.26,g.world-m.dockedAt)
    this.incoming.set(m.mirror.p,relay,power*.786)
    if(power>.04)irradiate(g,m,fx,coarse)
    const age=g.now-m.dawnAt
    const strength=smooth(.015,.23,age)*(1.-smooth(.61,2.17,age)*.63)
    this.outgoing.set(relay,spindle,strength)
    if(m.complete)sunrise(g,m,fx)
    else align(g,m,fx)
  }
}
