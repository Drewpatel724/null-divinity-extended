import * as T from 'three'
import {V,mix,smooth,tau} from '../../math'
import type {Game} from '../../game'
import type {Effects} from '../../fx'
import type {Shared} from '../../sky'
import type {Exodus} from './sim'
import {NEEDLE,SCAR,FOUNT,ICE,EMBER,WARM,axis,altitude,jetRadius,scar} from './course'
import {COUNT,STRIDE} from './fleet'
import column from './column.frag'
import gale from './gale.frag'
import pressure from './pressure.frag'

const vertexShader=`
varying vec3 wall;
varying vec2 local;
void main(){
  vec4 p=modelMatrix*vec4(position,1.);
  wall=p.xyz;
  local=uv*2.-1.;
  gl_Position=projectionMatrix*viewMatrix*p;
}`
const white=V(1.74,1.59,1.46)
const a=V(),p=V(),q=V(),arm=V(),wrists=[V(),V()],dst=V(),spark=V(),c=V()
const side=[-1,1]
const current=V(),coil=V(),coilX=V(),coilY=V(),strand=V(),fluor=V()
const frac=(n:number)=>n-Math.floor(n)

function volume(u:Shared,at:T.Vector3,w:number,h:number,fragmentShader:string,thermal=false){
  const mat=new T.ShaderMaterial({
    vertexShader,fragmentShader,defines:thermal?{THERMAL:1}:{},
    uniforms:{...u,uRadius:{value:55},uSource:{value:at},uGlow:{value:1},uCharge:{value:0},
      uCut:{value:0},uOpen:{value:0},uSear:{value:new T.Vector3()}},
    transparent:true,depthWrite:false,premultipliedAlpha:true,side:T.DoubleSide,forceSinglePass:true
  })
  const shell=new T.Mesh(new T.PlaneGeometry(w,h),mat)
  shell.position.copy(at)
  return shell
}

function standingWave(u:Shared){
  const geometry=new T.PlaneGeometry(1692,1294,36,26)
  const attr=geometry.getAttribute('position')
  for(let j=0;j<attr.count;j++){
    const x=attr.getX(j),y=attr.getY(j)
    attr.setZ(j,-.00034*(x*x+y*y))
  }
  const mat=new T.ShaderMaterial({
    vertexShader:`varying vec2 xy;void main(){
      xy=position.xy;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:pressure,
    uniforms:{...u,uGlow:{value:1},uCold:{value:0},uSpent:{value:0},uRecoil:{value:0},uImpact:{value:new T.Vector2()}},
    transparent:true,depthWrite:false,premultipliedAlpha:true,side:T.DoubleSide,forceSinglePass:true
  })
  const mesh=new T.Mesh(geometry,mat)
  mesh.name='Standing wave'
  mesh.renderOrder=-4
  return mesh
}

// Two filaments run from the hand to each endpoint. Their travelling packets
// make release direction and the load in the tow visible without a gauge.
function braid(g:Game,fx:Effects,x:T.Vector3,y:T.Vector3,color:T.Vector3,
  strength:number,radius:number,sign:number,twist:number){
  for(let k=0;k<2;k++){
    const phase=k*Math.PI+g.now*4.67
    let previous=0
    a.copy(x)
    for(let i=1;i<=31;i++){
      const f=(i/31)**1.92,swirl=Math.sin(f*Math.PI)*radius,t=phase+Math.sqrt(f)*twist
      p.lerpVectors(x,y,f)
      p.addScaledVector(g.right,sign*swirl*(Math.cos(t)*.73+.46))
      p.addScaledVector(g.up,swirl*(Math.sin(t)*.72+.67))
      const pulse=frac(f*1.67-1.21*g.now+.37*k)
      const hot=(.51+1.13*Math.exp(-Math.abs(pulse-.5)*19.))*strength
      fx.line(a,p,color,previous,hot)
      if(i%3===1)fx.point(p,color,(g.spatial?.04:.11)+.42*f,hot*.71)
      a.copy(p);previous=hot
    }
  }
  fx.point(x,color,g.spatial?.052:.18,strength*.42)
  fx.point(y,color,2.26,strength*.83)
}
// The helix winds around the actual force vector. Only the length of
// the live arc grows as ships clear the pole or tension enters the tow.
function wind(g:Game,fx:Effects,from:T.Vector3,to:T.Vector3,color:T.Vector3,load:number,sign:number){
  current.subVectors(to,from).normalize()
  coilX.crossVectors(current,g.up)
  if(coilX.lengthSq()<.01)coilX.crossVectors(current,g.right)
  coilX.normalize();coilY.crossVectors(coilX,current)
  const radius=g.spatial?.034:.093
  for(let i=0;i<=24;i++){
    const f=i/24,theta=sign*(f*tau*(.36+.64*load)+g.now*(2.21+load))
    coil.copy(from).addScaledVector(current,radius*(1.91+.91*f))
      .addScaledVector(coilX,radius*Math.cos(theta)).addScaledVector(coilY,radius*Math.sin(theta))
    if(i&&i%6)fx.line(strand,coil,color,(.28+.62*load)*f)
    if(i===24)fx.point(coil,color,radius*.78,.84)
    strand.copy(coil)
  }
}
function locateWrists(g:Game,camera:T.PerspectiveCamera){
  if(g.spatial){
    // Both eyes see one physical attachment per hand, even with different frusta.
    wrists[0].copy(g.pos).add(g.spatial.grip)
    wrists[1].copy(g.pos).add(g.spatial.fire)
    return
  }
  const plane=camera.projectionMatrix.elements,d=1.47
  const scale=Math.min(1,camera.aspect*.843)
  for(let j=0;j<2;j++){
    const reach=(j?.13:1)*g.grip
    const x=side[j]*(.714-.107*reach-.06*g.power)
    const y=-.883+scale*(.164+.09*reach+.08*g.power)
    wrists[j].set(d*x/plane[0],d*y/plane[5],-d).applyMatrix4(camera.matrixWorld)
  }
}

export class Phenomena {
  readonly gripOrigin=wrists[0]
  readonly root=new T.Group()
  private readonly column
  private readonly thermal
  private readonly wall
  private readonly breaker
  constructor(u:Shared){
    this.column=volume(u,NEEDLE,481,1460,column)
    this.thermal=volume(u,FOUNT,728,1290,column,true)
    this.wall=volume(u,V(axis(SCAR),altitude(SCAR),-SCAR),2020,1560,gale)
    this.column.name='Ion column'
    this.thermal.name='Updraft'
    this.wall.name='The front'
    this.breaker=standingWave(u)
    this.root.add(this.wall,this.thermal,this.column,this.breaker)
  }

  private jets(g:Game,m:Exodus,fx:Effects,coarse:boolean){
    const t=g.world,jet=this.column,up=this.thermal,eye=g.pos
    const radius=jetRadius(t,g.age)
    jet.visible=-eye.z<2070
    up.visible=-eye.z>484&&-eye.z<3072
    if(jet.visible){
      jet.rotation.y=Math.atan2(eye.x-NEEDLE.x,eye.z-NEEDLE.z)
      jet.material.uniforms.uRadius.value=radius
      jet.renderOrder=eye.z> -1320?-1:-2
    }
    if(up.visible){
      up.rotation.y=Math.atan2(eye.x-FOUNT.x,eye.z-FOUNT.z)
      up.material.uniforms.uGlow.value=smooth(484,1204,-eye.z)*(.78+.48*Math.sin(m.lift*Math.PI))
      up.renderOrder=eye.z> -1320?-2:-1
    }
    if(jet.visible&&eye.distanceTo(NEEDLE)<858){
      // Incandescent fragments shed by the hot sheath.
      const count=coarse?109:371
      for(let j=0;j<count;j++){
        const u=frac(.0727*j+t*(.21+.022*Math.cos(j*8.17)))
        const az=j*5.173+u*3.84,w=Math.sin(u*Math.PI)
        const r=radius*(1.06+sq(Math.cos(j*2.17))*.69*w)
        p.set(r*Math.cos(az),u*501-217,r*Math.sin(az)).add(NEEDLE)
        q.copy(p);q.y-=4.1+2.13*Math.cos(j)
        q.x+=r*.017*Math.sin(az);q.z-=r*.017*Math.cos(az)
        fx.line(p,q,j%6?EMBER:WARM,w*.56,0)
        fx.point(p,WARM,1.41+.73*Math.cos(j*14.67),w*.76)
      }
    }
    if(up.visible&&eye.distanceTo(FOUNT)<762){
      const count=coarse?153:421
      // A chain of luminous streamers feeds the updraft. The clinic enters
      // tangentially and the field lifts it out on the opposite side.
      for(let j=0;j<count;j++){
        const f=frac(j*.3637+t*(.18+.017*Math.sin(j*.51)))
        const az=j*7.173+f*8.51,w=Math.sin(f*Math.PI)
        const r=14.7+48*sq(Math.cos(j*4.1337))
        const h=f*429-124
        p.set(r*Math.cos(az)-.38*Math.max(0,h),h,r*Math.sin(az)).add(FOUNT)
        q.copy(p);q.y-=5.1+2*Math.sin(j)
        q.x+=r*.087*Math.sin(az);q.z-=r*.087*Math.cos(az)
        fx.line(p,q,j%4?ICE:WARM,w*.57,0)
        fx.point(p,j%3?ICE:white,1.27+.61*Math.cos(j*3.71),w*.78)
      }
      if(m.phase===5)fx.point(FOUNT,ICE,34,.48+.19*Math.sin(t*5.34))
    }
  }
  private storm(g:Game,m:Exodus,fx:Effects){
    const wall=this.wall,s=-g.pos.z
    wall.visible=s>712
    if(!wall.visible)return
    wall.renderOrder=s<2080?-3:0
    const u=wall.material.uniforms
    u.uGlow.value=smooth(712,2078,s)
    u.uCut.value=m.cut
    u.uOpen.value=m.phase===7?smooth(0,1.32,g.now-m.since):+(m.phase>7)
    u.uCharge.value=m.inRange?1:.37
    const hit=m.inRange&&g.input.fire&&Math.abs(m.strike.z+SCAR)<3
    u.uSear.value.set(m.strike.x-wall.position.x,m.strike.y-wall.position.y,hit?1:0)
    if(m.phase!==6||!m.inRange)return
    scar(m.cut,dst)
    dst.z+=3
    fx.point(dst,WARM,10,.64)
    const hot=g.input.fire&&g.now-g.lastLance<.16
    if(hot){
      fx.point(m.strike,white,13,.96)
      // Fire teams in different squadrons relay the gesture. Lost and
      // damaged skiffs never contribute a lance.
      const ships=m.fleet.ships
      for(let i=0;i<COUNT;i+=54){
        const k=i*STRIDE
        if(ships[k+6]<.64)continue
        p.fromArray(ships,k)
        if(q.subVectors(p,g.pos).dot(g.forward)<7||q.lengthSq()<1369)continue
        const beat=frac(g.now*3.05+i*.11949)
        const energy=Math.sin(beat*Math.PI)**3
        const laser=i%4?ICE:EMBER
        fx.line(p,m.strike,laser,energy*.21,energy*.56)
        fx.point(p,laser,3.71,energy)
        fx.point(q.lerpVectors(p,m.strike,beat),laser,2.11,energy)
      }
    }
  }
  private bow(g:Game,m:Exodus,fx:Effects,coarse:boolean){
    const t=g.world,crest=this.breaker,d=g.pos.z-m.shock.z,spent=g.now-m.shatteredAt
    crest.visible=m.phase>=6&&d<1193&&(!m.shielded||spent<1.46)
    if(!crest.visible)return
    crest.position.copy(m.shock)
    const u=crest.material.uniforms
    u.uGlow.value=(1-smooth(673,1193,d))*(m.shielded?1-smooth(.63,1.46,spent):1)
    u.uCold.value=+(g.mode===1||g.mode===-1&&g.reverseSeconds>0)
    u.uRecoil.value=1-smooth(0,.52,g.now-m.repelledAt)
    u.uSpent.value=m.shielded?smooth(0,1.12,spent):0
    u.uImpact.value.set(m.puncture.x-m.shock.x,m.puncture.y-m.shock.y)
    if(d>765)return
    const count=coarse?154:499
    const wave=m.shielded?spent:0
    const light=(1-smooth(586,765,d))*(1-smooth(.51,1.42,wave))
    for(let j=0;j<count;j++){
      const u=frac(j*.061+t*.25)
      const angle=j*8.731+u*.38
      const radius=37+246*sq(Math.cos(j*3.67))+u*26+wave*69
      const x=Math.cos(angle)*radius,y=Math.sin(angle)*radius*.63
      p.set(x,y,-.00034*(x*x+y*y)+u*51-13).add(m.shock)
      q.copy(p);q.x-=7*Math.sin(angle);q.y+=4.41*Math.cos(angle);q.z-=2.14
      const energy=Math.sin(u*Math.PI)*(.76+.21*Math.cos(j))*light
      fx.point(p,j%4?white:ICE,1.71+.49*Math.sin(j),energy*.97)
      fx.line(p,q,j%3?ICE:white,.48*energy,0)
    }
  }
  private signal(g:Game,m:Exodus,fx:Effects){
    const t=g.world,e=g.pos.distanceTo(m.objective)
    if(e>663)return
    const bright=1-smooth(549,663,e)
    // The signal circulates beneath the leader. Its current position is
    // also the recovery point when the formation is recalled.
    a.copy(m.objective)
    fx.point(a,WARM,14,bright*.63)
    for(let j=0;j<143;j++){
      const f=frac(j*.51731+t*.41)
      const ripple=Math.sin(f*Math.PI)
      const theta=tau*j*.143+7.14*f
      const r=1.2+f*(6.71+2.27*Math.cos(j))+9*(+!!m.regroup)*f
      p.set(r*Math.cos(theta),r*Math.sin(theta),37*f-17)
      if(!m.regroup)p.y+=sq(1-f)*12
      p.add(a)
      q.copy(p);q.z-=1.43
      q.y-=.19*Math.cos(theta)*r;q.x+=.19*Math.sin(theta)*r
      fx.point(p,j%6?WARM:white,1.01+.44*Math.sin(j),bright*ripple*.81)
      fx.line(p,q,WARM,bright*ripple*.69,0)
    }
  }
  private shepherd(g:Game,m:Exodus,fx:Effects){
    const f=m.fleet,fan=f.field
    if(fan<.04)return
    const ships=f.ships
    for(let j=0;j<2;j++){
      const sign=side[j],color=j?ICE:WARM
      // Keep each line attached to its pilot, with a nearby relay in the
      // same squadron if the line would have to cross behind the shoulder.
      let assigned=-1,best=Infinity
      for(let i=8*j;i<COUNT;i+=16){
        const k=i*STRIDE
        if(ships[k+6]<=0)continue
        p.fromArray(ships,k).sub(g.pos)
        const forward=p.dot(g.forward),offset=sign*p.dot(g.right)
        if(forward<27||offset<6)continue
        const score=sq(forward-72)+sq(offset-42)+sq(p.dot(g.up)+8)+i*.31
        if(score<best){assigned=i;best=score}
      }
      if(assigned<0){
        dst.copy(g.pos).addScaledVector(g.forward,43).addScaledVector(g.right,sign*37)
      }else dst.fromArray(ships,assigned*STRIDE)
      braid(g,fx,wrists[j],dst,color,fan*.77,2.14,sign,14.6)
      if(fan>.42)wind(g,fx,wrists[j],dst,color,Math.min(1,2*(j?f.starboard:f.port)/COUNT),sign)
    }
  }
  private tow(g:Game,m:Exodus,fx:Effects,twins:T.Mesh[]){
    c.copy(ICE).lerp(WARM,smooth(.39,.61,m.tension))
    for(let j=0;j<2;j++){
      const o=twins[j],sign=side[j]
      dst.set(sign*26.13,8.13,15.8).applyQuaternion(o.quaternion).add(o.position)
      braid(g,fx,arm.copy(wrists[j]),dst,c,.73+.53*m.tension,mix(1.45,.74,m.tension),sign,14.1)
      wind(g,fx,wrists[j],dst,c,Math.min(1,m.tension/.56),sign)
      for(let i=0;i<44;i++){
        const f=frac(i*.618-g.now*.72)**1.48,r=(g.spatial?.044:.16)+Math.sin(Math.PI*f)*1.04
        const k=i*8.17+f*11.21
        spark.lerpVectors(arm,dst,f).addScaledVector(g.right,sign*r*Math.cos(k)).addScaledVector(g.up,r*Math.sin(k))
        fx.point(spark,c,.136+f*.31,Math.sin(f*Math.PI)*.77)
      }
    }
    if(m.tension>=.56){
      const d=m.ark.distanceTo(FOUNT)
      for(let i=0;i<127;i++){
        const f=frac(.1751*i-g.now*.69)
        const theta=i*3.41+f*6.18
        const r=34+8*Math.sin(theta+f*13.14)
        p.lerpVectors(m.ark,FOUNT,f).addScaledVector(g.right,r*Math.cos(theta)).addScaledVector(g.up,r*.63*Math.sin(theta))
        q.lerpVectors(p,FOUNT,Math.min(.08,5/d))
        fx.line(p,q,WARM,.27,0)
      }
    }
  }
  private wake(g:Game,m:Exodus,fx:Effects){
    const heat=m.draft
    if(heat<.05)return
    fluor.copy(ICE).lerp(WARM,smooth(.56,.74,heat))
    current.copy(g.vel).normalize()
    if(current.dot(g.forward)<.24)return
    for(let j=0;j<2;j++){
      const k=side[j],hand=wrists[j]
      dst.copy(g.pos).addScaledVector(current,25).addScaledVector(g.right,k*16)
      wind(g,fx,hand,dst,fluor,heat,k)
      // Frost follows the vector of travel, opening into a cone behind
      // the wrists. Its colour changes at the actual lift threshold.
      for(let i=0;i<14;i++){
        const f=frac(i*.7497-g.now*.93),a=i*3.66+g.world*.81
        const u=1+56*f,swirl=.82+.18*Math.cos(a)
        const w=heat*(.25+.75*m.throttle)*Math.sin(Math.PI*f)*(.24+.76*g.motion)
        p.copy(hand).addScaledVector(current,u).addScaledVector(g.right,k*u*swirl)
          .addScaledVector(g.up,u*(.38*Math.sin(a)-.11))
        q.copy(p).addScaledVector(current,-.29*u)
        fx.line(p,q,fluor,w*.39,0)
        fx.point(p,fluor,.033*u,w*.41)
      }
    }
  }
  update(g:Game,m:Exodus,fx:Effects,coarse:boolean,twins:T.Mesh[],camera:T.PerspectiveCamera){
    locateWrists(g,camera)
    this.jets(g,m,fx,coarse)
    this.storm(g,m,fx)
    this.bow(g,m,fx,coarse)
    if(!m.phase||m.regroup)this.signal(g,m,fx)
    else if(m.phase<=2)this.shepherd(g,m,fx)
    if(m.attached)this.tow(g,m,fx,twins)
    if(m.phase===3&&g.mode===-1&&g.reverseSeconds>0&&g.pos.distanceTo(m.ark)<212){
      for(let j=0;j<2;j++){
        const o=twins[j]
        dst.set(side[j]*1.4,0,17).applyQuaternion(o.quaternion).add(o.position)
        braid(g,fx,wrists[j],dst,ICE,.41,.89,side[j],13.6)
      }
    }
    if(m.phase===7)this.wake(g,m,fx)
  }
}
function sq(v:number){return v*v}
