import * as T from 'three'
import {V,rng,tau} from '../../math'
import type {Game} from '../../game'
import type {Effects} from '../../fx'
import type {Finish} from './finish'
import {Grid} from './grid'
import {bore,shell,outer,ice,ember} from './frame'
import surface from './flake.frag'

const forward=V(0,0,1)
function tornSkin(){
  const grid=new Grid(),random=rng(38549)
  // Curl each torn plate from a different tangent along the rip. The
  // warmer exposed undersides should be visible against cold outer foil.
  for(let i=0;i<78;i++){
    const a=(i+random(.07,.93))*tau/78
    const r=bore(a)
    const root=shell(a,r+random(.004,.038),outer-11)
    const z=root.clone().normalize(),toward=V(Math.cos(a),Math.sin(a),0)
    const axis=V().crossVectors(z,toward).normalize()
    const width=random(6,27)
    const len=random(25,151)
    const curl=random(-.61,.93)
    const turn=random(-1.2,1.4)
    const heat=random(-.39,1)
    grid.patch(3,7,(u,v,p,_n,uv)=>{
      const h=(u-.5)*width*(1.23-.61*v)
      const twist=(turn*.47+v*turn)
      const edge=len*v*(.863+.11*Math.cos(i*4.+.76*u))
      const crown=Math.sin(v*Math.PI)
      const flex=v*v*len*curl+crown*width*heat
      p.copy(root)
        .addScaledVector(z,edge-h*Math.sin(twist))
        .addScaledVector(toward,flex+h*Math.sin(.61*twist)+4*Math.cos(v*13.+u))
        .addScaledVector(axis,h*Math.cos(twist)+crown*turn*width*.54)
      const d=p.x*toward.x+p.y*toward.y
      if(d<95)p.addScaledVector(toward,95-d)
      uv.x=.999*u
    })
  }
  return grid.geometry(true)
}

function wires(){
  const grid=new Grid(),random=rng(888)
  const cuts:{from:T.Vector3,to:T.Vector3,phase:number}[]=[]
  for(let i=0;i<37;i++){
    const a=random(0,tau),b=a+random(.036,.291)
    const h=random(1489,1697)
    const from=shell(a,bore(a)+.016,h)
    const to=shell(b,bore(b)+.013,h+random(-35,44))
    const bend=random(18,81)
    const mid=V().lerpVectors(from,to,.5)
    mid.x-=Math.cos(a)*bend
    mid.y-=Math.sin(a)*bend+21.
    mid.z+=random(-49,63)
    const split=i%3===0
    const radius=random(.43,1.54)
    const sample=(t:number,p=V())=>p.copy(from).multiplyScalar((1-t)**2)
      .addScaledVector(to,t*t).addScaledVector(mid,2*t*(1-t))
    const tangent=V(),x=V(),y=V()
    const tube=(lo:number,hi:number)=>{
      grid.patch(4,8,(u,v,p,_n,uv)=>{
        const s=lo+(hi-lo)*v
        sample(s,p)
        tangent.subVectors(mid,from).multiplyScalar(1-s).addScaledVector(to,s).addScaledVector(mid,-s).normalize()
        x.crossVectors(tangent,forward).normalize()
        y.crossVectors(tangent,x)
        p.addScaledVector(x,radius*Math.cos(tau*u)).addScaledVector(y,radius*Math.sin(tau*u))
        uv.x=1+.999*u
      })
    }
    if(split){
      tube(0,.39)
      tube(.54,1)
      cuts.push({from:sample(.39),to:sample(.54),phase:random(0,tau)})
    }else tube(0,1)
  }
  return {geometry:grid.geometry(true),cuts}
}
const a=V(),b=V()
export class Flakes{
  root=new T.Group()
  private wire
  private cuts
  constructor(finish:Finish){
    const mat=finish.material(surface,undefined,{side:T.DoubleSide})
    const plate=new T.Mesh(tornSkin(),mat)
    const {geometry,cuts}=wires()
    this.cuts=cuts
    this.wire=new T.Mesh(geometry,mat)
    plate.name='Saint • ruptured foil'
    this.wire.name='Saint • severed filaments'
    this.root.add(plate,this.wire)
  }
  update(g:Game,fx:Effects,coarse:boolean){
    this.root.visible=g.pos.z>539
    this.wire.visible=!coarse&&g.pos.z<2310
    if(!this.root.visible||!this.wire.visible)return
    for(const {from,to,phase} of this.cuts){
      const t=g.world
      const spark=Math.max(0,Math.cos(t*2.31+phase))**22
      if(spark<.017)continue
      const strength=spark*(.67+.29*Math.sin(t*41+phase))
      fx.point(from,ice,6.8,strength)
      fx.point(to,ember,4.6,strength)
      a.copy(from)
      for(let i=1;i<=9;i++){
        const u=i/9,k=1.27*Math.sin(Math.PI*u)
        b.lerpVectors(from,to,u)
        b.x+=k*Math.sin(u*17+t*54)
        b.y+=k*Math.cos(u*38+t*41)
        fx.line(a,b,ice,strength)
        a.copy(b)
      }
    }
  }
}
