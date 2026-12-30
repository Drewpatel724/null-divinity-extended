import * as T from 'three'
import type {Game} from '../../game'
import type {Effects} from '../../fx'
import {V,clamp,rng,smooth} from '../../math'
import type {FrameContext} from '../types'
import {COUNT,STRIDE} from './fleet'
import {capacities,SkiffVisibility} from './visibility'
import {livery,Yard,Paint as M} from './yard'
import type {Exodus} from './sim'

const p=V(),v=V(),tail=V(),tip=V(),r=V(),c=V()
const cream=V(2.18,1.08,.38),frost=V(.19,.83,1.81),flame=V(2.1,.19,.026)
const white=V(1.53,1.48,1.28)

// Folded ceramic re-entry sails around a pressurised cabin. Every level of
// detail shares the same outline, engine, nav lamps and capsule proportions.
function skiff(level:number){
  const y=new Yard(716)
  const nose=V(0,-.044,-1.43),top=V(0,.264,-.21),belly=V(0,-.234,-.12),rear=V(0,.006,.89)
  if(level>=2){
    y.skin([[-1.43,0,-.044,.047,.032],[-.4,0,.021,.31,.208],[.44,0,-.021,.295,.189],[.91,0,-.026,.19,.188]],M.Enamel,M.Cabin)
    y.skin([[-.94,0,.055,.089,.046],[-.34,0,.181,.221,.173],[.082,0,.18,.216,.13]],M.Glass,M.Gold)
    y.box(V(0,.268,.12),.43,.11,.21,M.Nickel)
    y.box(V(0,-.249,.23),.21,.105,1.6,M.Night)
    for(let i=0;i<3;i++)y.box(V(0,.182,.34+i*.136),.51,.083,.08,M.Gold)
  }
  for(const side of [-1,1]){
    const a=(x:number,h:number,z:number)=>V(side*x,h,z)
    const flank=a(.337,.0,.32)
    if(level<2){
      y.tri(nose,top,flank,M.Enamel)
      y.tri(nose,belly,flank,M.Night)
      y.tri(rear,top,flank,M.Gold);y.tri(rear,belly,flank,M.Nickel)
    }
    const A=a(.17,.019,-.72),B=a(1.29,.278,.82),C=a(.64,.092,.5),D=a(.18,.016,.73)
    y.quad(A,B,C,D,M.Nickel)
    if(level>0){
      y.tri(A,B,a(1.02,.274,.18),M.Enamel)
      y.tri(A,B,a(.49,.26,-.23),M.Gold)
      y.tri(C,B,a(.744,.03,.83),M.Gold)
      y.quad(C,a(.74,.09,.72),a(.59,.327,1.04),a(.48,.49,.61),M.Enamel)
      y.tri(a(.26,.03,-.011),a(.51,-.18,.82),a(.49,.17,.965),M.Night)
      y.tri(a(.26,.03,-.011),a(.49,.17,.965),a(.31,.2,.66),M.Enamel)
      if(level<2)y.quad(a(.175,.12,.79),a(.48,.114,.902),a(.471,-.071,.87),a(.209,-.071,.78),M.Flame)
    }
    if(level>=2){
      y.beam(a(.14,.014,-.72),a(1.02,.275,.18),.055,M.Gold,.061)
      y.beam(a(.31,.005,-.061),a(.47,.04,.81),.224,M.Rib,.172)
      y.cylinder(a(.43,.023,.81),a(.44,.021,.974),.148,.107,6,M.Gold)
      y.cylinder(a(.44,.021,.96),a(.44,.021,1.01),.09,.081,6,M.Flame,1.31)
      y.beam(a(.79,.234,.081),a(1.19,.279,.566),.032,M.Flame)
      y.box(a(.216,.207,-.294),.052,.046,.391,M.Amber)
    }
    if(level===3){
      // Within arm's reach the two side motors resolve into shuttered
      // gimbals. A short copper rail follows the canopy to the wing root.
      y.beam(a(.242,.099,-.82),a(.266,.24,-.16),.044,M.Nickel,.064)
      y.beam(a(.241,.237,-.2),a(.204,.199,.31),.041,M.Gold,.063)
      y.beam(a(.23,.208,.31),a(.51,.013,.72),.075,M.Enamel,.062)
      y.beam(a(.645,.085,.51),a(1.23,.236,.773),.052,M.Night,.068)
      y.beam(a(.715,.131,.59),a(1.19,.27,.761),.022,M.Amber,.026,.88)
      y.beam(a(.517,.424,.66),a(.59,.344,.994),.042,M.Vermilion,.052)
      y.beam(a(.274,.035,-.34),a(.44,.006,.82),.148,M.Nickel,.227)
      y.cylinder(a(.393,.014,.52),a(.43,.011,.82),.12,.152,7,M.Rib)
      y.cylinder(a(.439,.019,.927),a(.442,.024,.982),.134,.12,8,M.Night)
      for(let j=0;j<6;j++){
        const phi=j*Math.PI/3,x=Math.cos(phi),h=Math.sin(phi)
        y.beam(a(.43+x*.147,.021+h*.147,.82),a(.441+x*.118,.021+h*.119,.997),
          .041,j%2?M.Gold:M.Nickel,.039)
      }
      for(let j=0;j<4;j++){
        const z=-.35+j*.172
        y.box(a(.298,-.052,z),.041,.099,.13,M.Glass)
        y.box(a(.321,-.027,z),.006,.029,.078,j===2?M.Ice:M.Amber,.64)
      }
    }
  }
  if(level>1){
    y.cylinder(V(0,-.02,.824),V(0,-.02,.946),.186,.152,7,M.Rib)
    y.cylinder(V(0,-.02,.947),V(0,-.02,.958),.119,.113,7,M.Flame,1.04)
    if(level===3){
      y.cylinder(V(0,-.02,.958),V(0,-.02,.973),.059,.064,9,M.White,1.37)
      y.box(V(0,.158,.785),.167,.051,.061,M.Vermilion)
      y.box(V(0,.314,-.17),.077,.066,.38,M.Gold)
      y.box(V(0,.341,-.163),.024,.011,.214,M.Ice,.93)
    }
  }else y.quad(V(-.155,.093,.938),V(.155,.093,.938),V(.155,-.087,.938),V(-.155,-.087,.938),M.Flame,1.35)
  return y.geometry(true) as T.InstancedBufferGeometry
}
class Wing {
  readonly geo
  readonly mesh
  private readonly data:T.InstancedBufferAttribute[]
  constructor(level:number,max:number,material:T.ShaderMaterial){
    this.geo=skiff(level)
    const attr=(name:string,count:number)=>{
      const a=new T.InstancedBufferAttribute(new Float32Array(max*count),count)
      a.setUsage(T.DynamicDrawUsage);this.geo.setAttribute(name,a)
      return a
    }
    this.data=[attr('origin',4),attr('course',4),attr('lights',4)]
    this.mesh=new T.Mesh(this.geo,material)
    this.mesh.name='Life skiffs • '+level
    this.mesh.frustumCulled=false
  }
  put(scale:number,roll:number,engines:number,pattern:number,side:number,serial:number){
    const j=this.geo.instanceCount++
    this.data[0].setXYZW(j,p.x,p.y,p.z,scale)
    this.data[1].setXYZW(j,v.x,v.y,v.z,roll)
    this.data[2].setXYZW(j,engines,pattern,side,serial)
  }
  commit(){
    for(const a of this.data){
      if(!this.geo.instanceCount)continue
      a.clearUpdateRanges();a.addUpdateRange(0,a.itemSize*this.geo.instanceCount)
      a.needsUpdate=true
    }
  }
}

export class Skiffs {
  readonly root=new T.Group()
  readonly groups:Wing[]
  readonly material:T.ShaderMaterial
  private size=new Float32Array(COUNT)
  private roll=new Float32Array(COUNT)
  private spark=new Float32Array(COUNT)
  private readonly selection=new SkiffVisibility()
  constructor(ctx:FrameContext){
    this.material=livery(ctx,true)
    const f=rng(11047)
    for(let i=0;i<COUNT;i++){
      this.size[i]=f(.63,1.05)+(i%53===0?.57:0)
      this.roll[i]=f(-.63,.63)
      this.spark[i]=f()
    }
    this.groups=capacities.map((limit,i)=>new Wing(i,limit,this.material))
    this.root.add(...this.groups.map(g=>g.mesh))
  }
  update(g:Game,m:Exodus,fx:Effects,coarse:boolean,camera:T.PerspectiveCamera){
    const a=m.fleet.ships,fan=m.fleet.field,selection=this.selection
    this.material.uniforms.uFan.value=fan
    for(const wing of this.groups)wing.geo.instanceCount=0
    const t=g.world,half=t-Math.floor(t*30+.0000001)/30
    const count=selection.select(a,this.size,g.pos,camera,half,coarse)
    for(let j=0;j<count;j++){
      const i=selection.visible[j],grade=selection.grade[i]
      const k=i*STRIDE,life=a[k+6]
      v.fromArray(a,k+3)
      p.fromArray(a,k).addScaledVector(v,half)
      const d=selection.distance[i],scale=selection.scale[i]
      const side=(i>>3)%2,lick=this.spark[i],speed=v.length()
      v.z-=m.phase===0?21:2.8
      if(v.lengthSq()<.002)v.z=-1
      v.normalize()
      const flash=.51+.49*Math.sin(lick*84+t*(1.31+lick*.3))
      const roll=life<=0?-life*(i%5+1):this.roll[i]+v.x*.73+flash*.31
      const radiance=life<=0?clamp(life,-1,0):life*(.83+flash*.21+g.surge*.34+fan*.23)
      this.groups[grade].put(scale,roll,radiance,lick,side,i+1)
      if(life<=0){
        const heat=smooth(-2.55,0,life)
        if(heat>0)fx.point(p,flame,2.6*scale,heat*.88)
        continue
      }
      c.copy(cream).lerp(frost,side*fan)
      if(life<.72)c.lerp(flame,.73)
      const kappa=(.51+.46*flash)*radiance
      const length=scale*clamp(.17*speed,.33,m.complete?35:13)
      tip.copy(p).addScaledVector(v,-.99*scale)
      const width=Math.max(.68*scale,d*.0078)
      fx.point(tip,c,width,kappa*.91)
      if(d>14&&d<610&&length>1.3){
        tail.copy(tip).addScaledVector(v,-length)
        fx.line(tip,tail,c,kappa*(.18+.11*fan+g.surge*.045),0)
      }
      if(grade>=2){
        r.set(-v.z,0,v.x).normalize()
        for(const sign of [-1,1]){
          tip.copy(p).addScaledVector(v,-1.02*scale).addScaledVector(r,sign*.43*scale)
          fx.point(tip,white,.32*scale,kappa*.64)
          fx.line(tip,tail.copy(tip).addScaledVector(v,-length*.48),c,kappa*.39,0)
        }
      }
    }
    for(const wing of this.groups)wing.commit()
  }
}
