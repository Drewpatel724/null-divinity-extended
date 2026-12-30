import * as T from 'three'
import {V,rng,tau,smooth,clamp} from '../../math'
import type {Game} from '../../game'
import type {Effects} from '../../fx'
import type {Finish} from './finish'
import type {Pellicle} from './sim'
import {root,lid,source,tangent,nerve,gold,ice,heart,fibre} from './frame'
import {Grid} from './grid'
import vertex from './nerve.vert'
import fragment from './nerve.frag'
import front from './front.frag'

const point=V(),old=V(),newPoint=V(),a=V(),b=V(),c=V(),colour=V(),hand=V()
const pale=V(1.63,1.76,1.84)
function strands(){
  const grid=new Grid()
  for(let k=0;k<=4;k++){
    grid.patch(k?5:11,156,(_u,v,p,n)=>{
      p.lerpVectors(root,lid,v)
      n.set(k,0,0)
    })
  }
  return grid.geometry()
}
function tether(g:Game,fx:Effects,target:T.Vector3,color:T.Vector3,power=1){
  if(g.spatial)hand.copy(g.spatial.grip).add(g.pos)
  else hand.copy(g.pos).addScaledVector(g.forward,1.32)
    .addScaledVector(g.up,g.aimAssist?-1.04:-.662).addScaledVector(g.right,g.aimAssist?-.43:-.96)
  c.subVectors(target,hand).normalize()
  a.crossVectors(c,g.up).normalize()
  b.crossVectors(a,c).normalize()
  const t=g.world
  const scale=Math.min(1,hand.distanceTo(target)/37)
  for(let j=0;j<3;j++){
    old.copy(hand)
    for(let i=1;i<=39;i++){
      const u=i/39,h=j*tau/3+u*23-t*5.67
      const r=Math.sin(u*Math.PI)*scale*(.317+u*.63)
      point.lerpVectors(hand,target,u)
        .addScaledVector(a,Math.cos(h)*r).addScaledVector(b,Math.sin(h)*r)
      const s=power*(.68+.32*Math.sin(h*1.5))
      fx.line(old,point,color,s)
      if(i%7===0)fx.point(point,color,g.spatial?Math.min(.34,point.distanceTo(g.pos)*.031):.34,s)
      old.copy(point)
    }
  }
  fx.point(target,color,4,1.7*power)
  fx.point(hand,color,.094,.84*power)
}

export class Nerve{
  root=new T.Group()
  private travel={value:0}
  private offset={value:V()}
  private call
  private echo
  private spine
  private pearls
  constructor(private finish:Finish){
    const loops=new T.SphereGeometry(1,57,31)
    const wave=(title:string,index:number)=>{
      const mat=finish.material(front,undefined,{
        uniforms:{...finish.uniforms,returnWave:{value:index}},
        transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide
      })
      mat.forceSinglePass=true
      const sphere=new T.Mesh(loops,mat)
      sphere.name='Saint • '+title
      sphere.renderOrder=24
      return sphere
    }
    this.call=wave('call',0)
    this.echo=wave('echo',1)
    const mat=finish.material(fragment,vertex,{
      uniforms:{...finish.uniforms,startOfNerve:{value:root},endOfNerve:{value:lid},
        deflection:this.offset,travel:this.travel},side:T.DoubleSide
    })
    this.spine=new T.Mesh(strands(),mat)
    this.spine.frustumCulled=false
    this.spine.name='Saint • suspended nerve'
    this.root.add(this.spine,this.call,this.echo)
    const random=rng(257)
    this.pearls=Array.from({length:72},(_,i)=>({u:(i+random(.08,.87))/72,
      b:random(0,tau),size:random(3.1,8.4)}))
  }
  update(g:Game,m:Pellicle,fx:Effects,coarse:boolean){
    const s=this.finish.uniforms,t=g.world
    this.root.visible=g.pos.z<1570&&g.pos.z>-1079
    if(!this.root.visible)return
    this.offset.value.copy(m.displacement)
    this.travel.value=m.travel
    const x=s.signalFront.value.w,y=s.reply.value.w
    const on=m.phase===2||m.phase===3
    this.call.visible=on&&x>2&&x<3020
    this.echo.visible=on&&y>2&&y<3020
    this.call.position.copy(m.callFrom)
    this.echo.position.copy(source)
    this.call.scale.setScalar(Math.max(1,x))
    this.echo.scale.setScalar(Math.max(1,y))
    const echo=m.phase===2?smooth(-620,1,y):0
    if(m.phase<=2){
      colour.lerpVectors(ice,gold,echo)
      fx.point(source,colour,177,.067+echo*.49)
      fx.point(source,colour,42,.16+echo*.87)
      fx.point(source,pale,8,.41+echo*.81)
      if(g.input.grab&&m.phase===2&&m.echo>0&&m.offset>0&&m.offset<316){
        newPoint.subVectors(g.pos,source).setLength(m.echo).add(source)
        tether(g,fx,newPoint,gold,smooth(316,119,m.offset))
      }
    }
    if(m.phase>=3){
      const release=Math.max(0,t-m.caughtAt)
      if(release<2.11){
        const amount=1-smooth(.31,2.1,release)
        fx.point(m.caught,gold,38*amount,1.36*amount)
      }
      for(const {u,b:phi,size} of this.pearls){
        fibre(u,m.displacement,m.travel,point)
        const glow=.62+.38*Math.cos(phi+2*t-18*u)
        fx.point(point,gold,size,.61*glow)
      }
      if(m.phase===3||m.phase===4){
        const tone=m.tuned?gold:m.strained?heart:ice
        const target=m.phase===3?nerve:m.knot
        fx.point(target,m.phase===3?gold:tone,14,.3)
        if(m.phase===4)tether(g,fx,target,tone)
        // An open circle of satellites gives the target depth, even
        // when the HUD is hidden. They close around the taut centre.
        a.crossVectors(tangent,g.forward)
        if(a.lengthSq()<.01)a.crossVectors(tangent,g.up)
        a.normalize()
        b.crossVectors(a,tangent).normalize()
        const n=coarse?22:33
        const radius=12.9+(1-clamp(m.stretch/210))*5.21
        for(let i=0;i<n;i++){
          const angle=t*.37+tau*i/n
          point.copy(target).addScaledVector(a,radius*Math.cos(angle)).addScaledVector(b,radius*Math.sin(angle))
          fx.point(point,m.phase===3?gold:tone,i%4?.48:1.16,.56)
        }
      }
      if(m.phase===5){
        for(const side of [-1,1]){
          fibre(.5+side*m.travel,m.displacement,m.travel,point)
          fx.point(point,gold,59,1.13)
          fx.point(point,pale,8,1.97)
        }
      }
    }
    if(s.feed.value.w>.001){
      fx.point(m.flare,ice,28,s.feed.value.w*.47)
      fx.point(m.flare,pale,5,s.feed.value.w*1.47)
    }
  }
}
