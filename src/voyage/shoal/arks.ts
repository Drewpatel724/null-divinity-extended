import * as T from 'three'
import {V,tau,clamp,smooth} from '../../math'
import type {Game} from '../../game'
import type {Effects} from '../../fx'
import type {FrameContext} from '../types'
import {livery,Yard,Paint as M} from './yard'
import {ICE,WARM,EMBER} from './course'
import type {Exodus} from './sim'
import {deckPose} from './ward'

const p=V(),q=V(),a=V(),b=V(),v=V(),old=V(),fresh=V(),lamp=V()
const red=V(3,.042,.014),white=V(2.35,2.16,1.94)
const signs=[-1,1]
const here=(o:T.Object3D,v:T.Vector3)=>v.applyQuaternion(o.quaternion).add(o.position)

function nozzle(y:Yard,x:number,h:number,z:number,r:number,mark=M.Amber){
  const point=(d:number,az=0,l=0)=>V(x+Math.cos(az)*l*r,h+Math.sin(az)*l*r,z+d*r)
  const lip=(a:number,b:number,f:number,g:number,metal:M,e=1)=>{
    y.cylinder(point(a),point(b),r*f,r*g,16,metal,e)
  }
  lip(-3.1,-1.13,1.09,1.14,M.Rib)
  lip(-1.16,-.79,1.22,1.13,M.Gold)
  lip(-.8,-.41,1.09,1.04,M.Night)
  lip(-.46,-.18,.94,1.09,M.Nickel)
  lip(-.25,-.14,.97,.92,mark,1.15)
  lip(-.14,-.107,.81,.8,M.Night)
  lip(-.105,0,.62,.59,mark,1.43)
  lip(0,.011,.45,.47,M.White,1.26)
  for(let i=0;i<16;i++){
    const u=i*tau/16
    y.beam(point(-1.17,u,1.22),point(.07,u,1.01),.213*r,i%2?M.Rib:M.Nickel,.12*r)
    y.beam(point(-2.98,u,1.07),point(-1.48,u,1.18),.117*r,i%3?M.Night:M.Enamel,.13*r)
    if(i%2===0)y.beam(point(-.108,u,.814),point(-.045,u,.97),.082*r,M.Oxide)
  }
}

function annunciator(y:Yard,at:T.Vector3,width:number,id:M){
  y.box(at,width*1.09,width*.32,.20,M.Night)
  for(let i=0;i<7;i++){
    const x=(i-3)*.133*width
    y.box(V(x+at.x,at.y,at.z+.114),width*.091,width*.077,.074,i===2||i===5?M.White:id,.56)
  }
}

// A short-range flare ship. The umbilical outriggers curl back into the
// aft fairing. Below them each rail carries an inspection gantry and lamps.
function motherShip(y:Yard){
  y.skin([[-29,0,-.44,.42,.33],[-20,0,.1,2.71,1.81],[-7,0,.37,4.6,2.97],[7,0,.1,4.17,2.52],[15,0,.4,2.34,2.17]],M.Enamel,M.Cabin)
  y.skin([[-18,0,1.8,1.1,.44],[-8,0,3,2.61,1.48],[3,0,3.8,2.24,.97],[8,0,1.45,1.89,2.16]],M.Nickel,M.Cabin)
  y.skin([[-14,0,3.4,.68,.43],[-7,0,4.56,1.56,1.13],[1,0,4.63,1.49,.65]],M.Glass,M.Gold)
  y.skin([[-13,0,-1.1,2.24,1.13],[-6,0,-2.6,1.7,1.04],[11,0,-2.91,1.6,1.2],[16,0,-1.72,.94,.35]],M.Night,M.Nickel)
  y.box(V(0,-.11,15.26),4.62,3.83,.57,M.Night)
  y.box(V(0,.18,15.88),3.97,3.61,.78,M.Nickel)
  y.box(V(0,.19,16.32),3.44,3.13,.24,M.Glass)
  y.cylinder(V(0,.155,16.29),V(0,.155,16.5),1.36,1.33,24,M.Gold)
  y.cylinder(V(0,.155,16.5),V(0,.155,16.65),1.11,1.08,24,M.Night)
  y.cylinder(V(0,.155,16.67),V(0,.155,16.68),.76,.75,18,M.Amber,1.8)
  for(let j=0;j<6;j++){
    const angle=j*tau/6
    y.beam(V(.74*Math.sin(angle),.155+.74*Math.cos(angle),16.7),V(1.66*Math.sin(angle),.155+1.66*Math.cos(angle),16.71),.146,M.Gold)
  }
  for(let i=0;i<12;i++){
    const z=i*1.09-3
    y.box(V(0,-3.91,z),2.7,.29,.75,i===6?M.Vermilion:M.Nickel)
    y.box(V(0,-4.108,z),1.91,.11,.17,M.Gold)
    if(i%3===0)y.box(V(0,-4.179,z),1.31,.033,.09,M.Amber)
  }
  for(const k of signs){
    const at=(x:number,h:number,z:number)=>V(k*x,h,z)
    y.skin([[-18,k*4.67,-.26,.28,.21],[-13,k*5.27,-.24,1.4,1.22],[3,k*6.06,-.52,1.87,2.37],[12,k*6.51,-.74,2.12,2.56],[15,k*6.53,-.61,1.78,1.66]],M.Nickel,M.Cabin)
    y.beam(at(3.2,-1.34,-6),at(6.42,-.47,13),2.3,M.Rib,1.71)
    y.beam(at(5.89,1.24,-9),at(6.41,1.81,11),1.81,M.Enamel,.64)
    y.beam(at(6.41,2.14,1),at(6.57,2.31,11),.74,M.Vermilion,.12)
    y.beam(at(1.5,2.9,-12),at(5.19,2.38,7),.27,M.Gold)
    y.beam(at(2.35,-1.63,11),at(4.8,-3.49,15),.59,M.Nickel)
    nozzle(y,k*6.5,-.74,17.9,1.87)
    // Tiled leading edge. Satin ceramic above, ion-stained copper beneath.
    const point=(u:number,f:number,d=0)=>{
      const side=4.51+u*17.4
      const z=-10+u*21+f*16*(1-.71*u)
      const h=.1+u*.9+u*u*5.52+.72*Math.sin(f*Math.PI)
      return at(side,h+d,z)
    }
    for(let j=0;j<11;j++){
      const lo=j/11,hi=(j+1)/11
      for(let f=0;f<4;f++){
        const step=f*.25
        const id=f===2?M.Glass:f===3?M.Rib:M.Enamel
        y.quad(point(lo,step),point(hi,step),point(hi,step+.25),point(lo,step+.25),id)
        y.quad(point(lo,step,-.51),point(hi,step,-.51),point(hi,step+.25,-.51),point(lo,step+.25,-.51),f===1?M.Oxide:M.Nickel)
      }
      y.beam(point(lo,0),point(lo,1),.153,M.Gold,.74)
      y.beam(point(lo,0,-.23),point(hi,0,-.23),.74,M.Nickel,.84)
      y.beam(point(lo,1,-.19),point(hi,1,-.19),.44,j%3===0?M.Vermilion:M.Nickel,.73)
      const ledge=point(hi,1,-.23)
      ledge.z+=.22
      const start=point(lo,1,-.23)
      start.z+=.22
      y.beam(start,ledge,.067,j%3===0?M.White:M.Amber,.083,.81)
    }
    y.beam(point(1,0),point(1,1),.62,M.Gold,.82)
    y.beam(point(1,1),at(23.24,8.4,18.1),.36,M.Enamel)
    y.box(at(23.24,8.4,18.1),.34,.35,.54,M.White)
    y.beam(at(3.5,2.24,3.8),at(8.91,11.56,12.9),.62,M.Nickel,1.53)
    y.beam(at(5.48,2.37,9.12),at(8.91,11.56,12.9),.21,M.Gold)
    y.beam(at(3.5,2.24,3.8),at(7.59,10.3,10.8),.27,M.Amber)
    for(let j=0;j<9;j++){
      const z=-8+j*2.21
      y.box(at(6.74,-2.09,z),1.11,.66,1.77,M.Rib)
      y.box(at(6.09,-2.41,z),.33,.76,1.2,M.Enamel)
      y.box(at(6.13,-2.82,z),.28,.13,.29,j%2?M.Amber:M.Night)
      y.beam(at(1.18,-3.46,z),at(5.27,-1.72,z+1.06),.33,M.Nickel)
    }
    annunciator(y,at(2.28,1.97,15.13),1.8,M.Amber)
  }
}

// Port and starboard halves are independent sealed pressure hulls with
// exposed decks down the inner edge. Their runners mate along x=0.
function hospital(y:Yard){
  const r=y.r
  y.skin([[-34,3.58,.16,2.04,1.07],[-26,5.06,-.51,5.02,4.65],[-12,5.74,-.26,5.65,6.16],[10,5.6,.18,5.51,6.41],[21,4.88,.37,4.8,5.37],[24,3.4,.82,3.32,3.61]],M.Nickel,M.Cabin,.76)
  y.skin([[-24,4.64,3.44,2.17,1.28],[-11,5.21,6.79,3.64,1.58],[8,4.97,7.3,3.57,1.87],[16,4.46,5.27,3.16,1.26]],M.Enamel,M.Cabin)
  y.skin([[-21,14.2,-2.4,1.56,1.64],[-12,15.6,-1.3,3.08,3.68],[9,16.68,-.59,4.27,4.06],[18,16.1,-.69,3.11,2.73]],M.Enamel,M.Cabin)
  y.beam(V(8.91,-1.16,-12),V(13.88,.41,16),4.31,M.Rib,6.42)
  y.beam(V(10.03,2.86,-18),V(16.5,1.57,18),1.24,M.Gold,1.43)
  y.beam(V(9.07,-3.7,-13),V(15.96,-2.29,16),1.13,M.Enamel,.93)
  // A line of sealed wards and exposed transfer tubes. Lit at human scale.
  y.box(V(.42,.08,.2),.83,8.83,38.4,M.Cabin)
  for(let j=0;j<11;j++){
    const z=-18+j*3.33
    y.box(V(.108,.12,z),.34,9.14,.39,M.Enamel)
    y.box(V(.062,.12,z+.18),.29,8.28,.14,M.Oxide)
    const h=5.37+(j%4===0?.43:0)
    y.box(V(2.1,h,z),2.78,1.58,2.99,j%4?M.Nickel:M.Vermilion)
    y.box(V(1.34,h+.86,z),.49,.23,2.81,M.Gold)
    y.box(V(1.23,h+1.03,z),.24,.093,1.81,M.Ice,.72)
    for(let k=0;k<4;k++){
      const d=k*2.02-2.84
      y.box(V(.0,d,z+1.52),.21,.27,2.91,k===1?M.Night:M.Rib)
      y.box(V(-.13,d+.09,z+1.52),.036,.062,r(1.03,2.59),k%2?M.Red:M.Amber,.96)
    }
  }
  for(let j=0;j<9;j++){
    const z=j*4.08-15.4
    y.box(V(7.34,-5.78,z),6.21,1.42,3.59,j===6||j===7?M.Vermilion:M.Enamel)
    y.box(V(6.81,-6.51,z),4.21,.21,2.87,M.Rib)
    y.box(V(6.53,-6.66,z),3.24,.18,.38,M.Night)
    y.box(V(6.57,-6.763,z),1.96,.027,.15,M.Amber,.85)
    y.box(V(10.84,.52,z),.65,9.67,.57,j===3?M.Vermilion:M.Nickel)
    y.box(V(11.27,.41,z),.23,5.91,.13,M.Gold)
    y.box(V(15.26,-2.31,z),4.62,1.7,3.62,M.Night)
  }
  // The articulated radiator and the aft engine gimbal.
  const loop=(theta:number,radius:number,z:number)=>V(14.5+radius*Math.cos(theta),.43+radius*Math.sin(theta),z)
  for(let j=0;j<25;j++){
    const theta=-1.77+j*.142,theta2=theta+.142
    const r1=14.31+.51*Math.sin(theta*2.07)
    const edge=loop(theta,r1,14.71),next=loop(theta2,r1,14.71)
    y.beam(edge,next,1.2,j%6===0?M.Vermilion:M.Nickel,1.34)
    y.beam(loop(theta,r1-.21,15.4),loop(theta2-.025,r1-.21,15.4),.27,j%3===0?M.White:M.Amber,.15,.92)
    y.beam(loop(theta,r1,-4.21),loop(theta2,r1,-4.21),.84,M.Enamel,1.07)
    y.beam(loop(theta,r1,-4.21),edge,.34,M.Gold)
    y.quad(loop(theta,r1-.33,-4.18),loop(theta2,r1-.33,-4.18),
      loop(theta2,r1-.33,14.41),loop(theta,r1-.33,14.41),j%6===0?M.Vermilion:M.Radiator)
    if(j%3===1){
      y.beam(loop(theta,r1,14.71),loop(theta,6.18,12.6),.71,M.Rib)
      y.beam(loop(theta,6.18,12.6),loop(theta+.41,14.4,14.71),.27,M.Gold)
      y.beam(loop(theta,r1,-4.21),loop(theta,3.61,-7.2),.66,M.Nickel)
    }
  }
  y.beam(V(8.1,5,3.41),V(24.4,10.4,6.1),1.62,M.Nickel,3.17)
  y.beam(V(8.06,-5.19,6.93),V(24.21,-9.71,10.94),2.14,M.Rib)
  nozzle(y,16.51,-.71,21.84,3.17,M.Ice)
  nozzle(y,6.66,-2.45,24.71,1.58,M.Ice)
  y.box(V(3.63,1.94,24.01),5.53,5.44,2.34,M.Enamel)
  y.box(V(3.64,1.94,25.21),4.77,4.76,.19,M.Rib)
  y.box(V(3.64,1.94,25.42),4.42,4.45,.37,M.Telemetry)
  annunciator(y,V(3.74,4.87,25.04),4.91,M.Ice)
  // Maintenance rails and pressure interlocks around each flight display.
  for(const x of [1.24,6.04]){
    y.beam(V(x,-.31,25.44),V(x,4.26,25.44),.16,M.Nickel,.19)
    y.beam(V(x,-.14,25.59),V(x,4.09,25.59),.039,M.Gold,.059)
    for(const h of [-.29,.14,3.81,4.21]){
      y.box(V(x,h,25.57),.24,.21,.14,M.Rib)
      y.box(V(x,h,25.67),.087,.088,.092,M.Enamel)
    }
  }
  y.box(V(3.66,-.73,25.19),5.63,.49,.64,M.Night)
  for(let j=0;j<17;j++){
    const x=1.12+j*.313
    y.beam(V(x,-.91,25.52),V(x+.24,-.57,25.52),.16,j%6===0?M.Vermilion:M.Gold,.091)
  }
  for(let j=0;j<7;j++){
    const x=8.17+j*.414
    y.beam(V(x,1.57,22.33),V(x+.36,4.93,20.72),.24,M.Nickel,.46)
    y.box(V(x,-.31,21.96),.23,.39,.41,j%3?M.Amber:M.White,.82)
  }
  for(let j=0;j<4;j++){
    const h=-3.58+j*.54
    y.box(V(2.42,h,24.36),3.18,.38,.74,M.Night)
    y.box(V(2.52,h+.087,24.81),2.93,.18,.26,M.Nickel)
    y.box(V(1.22,h-.027,24.93),.34,.073,.19,j?M.Amber:M.Red)
  }
  y.beam(V(.42,1.47,24.55),V(.43,5.1,24.43),.29,M.Night,.51)
  for(let j=0;j<6;j++){
    const h=1.76+j*.54
    y.box(V(.43,h,24.89),.44,.29,.49,M.Gold)
    y.box(V(.43,h+.019,25.18),.19,.11,.12,M.Nickel)
  }
  // One half of a pulse trace. The two halves line up when the seal closes.
  const pulse=[[.02,.42],[.51,.42],[1.29,-.32],[2.23,2.75],[3.08,.13],[3.93,.77],[6.42,.77]]
  for(let j=1;j<pulse.length;j++){
    const p=pulse[j-1],q=pulse[j]
    y.beam(V(p[0],p[1]+.46,25.78),V(q[0],q[1]+.46,25.78),.19,M.Amber,.14)
  }
  for(let j=0;j<8;j++){
    const z=2.59*j-11
    y.box(V(5.2,8.81,z),7.12,1.03,2.34,j>5?M.Vermilion:M.Nickel)
    y.box(V(4.62,9.46,z),.76,.36,2.22,M.Enamel)
    y.box(V(16.51,3.11,z),4.69,1.03,1.41,M.Gold)
    y.box(V(16.51,3.6,z),3.67,.18,.23,j===4?M.Ice:M.Rib)
  }
}

export class Arks {
  root=new T.Group()
  lead:T.Mesh
  twins:T.Mesh[]=[]
  clinic:T.ShaderMaterial
  constructor(ctx:FrameContext){
    const mk=new Yard(4068)
    motherShip(mk)
    this.lead=mk.mesh('The first signal',livery(ctx))
    this.root.add(this.lead)
    this.clinic=livery(ctx)
    for(const side of signs){
      const part=new Yard(5527,side)
      hospital(part)
      const hull=part.mesh(side<0?'Aster • port':'Aster • starboard',this.clinic)
      this.root.add(hull);this.twins.push(hull)
    }
  }
  private plume(g:Game,fx:Effects,obj:T.Mesh,point:T.Vector3,size:number,hot:number,color:T.Vector3){
    if(hot<.01)return
    const origin=here(obj,point)
    if(origin.distanceTo(g.pos)<1.1)return
    fx.point(origin,color,6.73*size,hot*.62)
    fx.point(origin,white,2.47*size,hot*.46)
    const t=g.world
    for(let j=0;j<27;j++){
      const f=j/27,angle=j*2.4+t*1.2,k=size*(.53+Math.sin(t*6+j*.56)*.12)
      const dx=Math.cos(angle)*k,dy=Math.sin(angle)*k
      const len=size*(4+3.2*hot+Math.sin(26*f+t*8)*.88)
      a.set(dx,dy,0).applyQuaternion(obj.quaternion).add(origin)
      b.set(dx*.41,dy*.41,len*(.6+.39*f)).applyQuaternion(obj.quaternion).add(origin)
      fx.line(a,b,color,.25*hot,0)
    }
  }
  private deck(g:Game,m:Exodus,fx:Effects){
    const t=g.world,h=this.twins,breach=m.phase<3?0:m.breach
    const mend=smooth(0,1.55,g.now-m.mendedAt)
    const ride=m.lift
    const alarm=.55+.45*Math.sin(6*t)
    this.clinic.uniforms.uDamage.value=breach
    this.clinic.uniforms.uState.value=(1-breach*.88)*(.84+ride*.54+(1-mend))
    for(let j=0;j<2;j++){
      const o=h[j],side=signs[j]
      deckPose(m,t,side,o.position,o.quaternion)
      const glow=(1-breach)*(.28+m.tension*.7+ +m.launched*.7+ride*.8)
      this.plume(g,fx,o,p.set(side*16.51,-.71,21.94),3.02,glow,ICE)
      this.plume(g,fx,o,p.set(side*6.66,-2.45,24.8),1.54,glow,ICE)
      for(let k=0;k<9;k++){
        const u=-1.77+k*.43
        lamp.set(side*(14.5+14.58*Math.cos(u)),.43+14.61*Math.sin(u),15.71)
        fx.point(here(o,lamp),breach>.17?red:WARM,4.1,breach>.17?alarm*1.26:.44)
      }
    }
    if(breach>.02){
      for(let k=0;k<4;k++){
        const start=here(h[0],a.set(-1.1,Math.sin(3.2*k)*2.69,19-8.61*k))
        const end=here(h[1],b.set(.63,Math.sin(3.2*k)*2.05,18.64-8.61*k))
        old.copy(start)
        for(let j=1;j<=25;j++){
          const f=j/25,wave=Math.sin(f*Math.PI)*breach
          fresh.lerpVectors(start,end,f)
          fresh.y+=wave*(2.71*Math.cos(k+4*f+t)+.31*Math.cos(j*13+6*t))
          fresh.z+=wave*2.71*Math.sin(k+t*.83+f*8)
          fx.line(old,fresh,k%2?EMBER:ICE,(.19+.51*alarm)*breach)
          old.copy(fresh)
        }
      }
      for(let i=0;i<108;i++){
        const f=(t*.72+i*.7173)%1
        const id=i%2
        p.set(Math.sin(i*8.52)*f*8,Math.cos(i*1.58)*f*16,22-i%26+.32*f*i%8)
        here(h[id],p);p.x+=signs[1-id]*13*f
        const heat=breach*(1-f)**2
        fx.point(p,i%4?EMBER:WARM,1.2+.91*(i%3),heat*1.42)
        fx.line(p,q.lerpVectors(p,h[id].position,.094),EMBER,.65*heat,0)
      }
    }
  }
  update(g:Game,m:Exodus,fx:Effects){
    const t=g.world,o=this.lead
    const away=m.phase?Math.max(0,t-m.signaled):0
    o.visible=away<7.6&&g.pos.distanceTo(m.mother)<810
    if(o.visible){
      o.position.copy(m.mother).add(v.set(-away*48,away*62,-away*22))
      o.rotation.set(.125*Math.cos(t*.41)+smooth(0,2,away)*.47,.21*Math.cos(t*.24)+.39*clamp(away),.11*Math.sin(t*.42),'YXZ')
      for(const side of signs){
        this.plume(g,fx,o,p.set(side*6.5,-.74,18),1.74,1.06,WARM)
        fx.point(here(o,lamp.set(side*23.24,8.4,18.1)),white,1.03,1.48)
      }
      fx.point(here(o,lamp.set(0,.16,16.81)),WARM,6.04,.88+.28*Math.sin(4.67*t))
    }
    const active=g.pos.distanceTo(m.ark)<817
    for(const wing of this.twins)wing.visible=active
    if(active)this.deck(g,m,fx)
  }
}
