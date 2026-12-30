import * as T from 'three'
import {V,tau} from '../../math'
import {Forge,Mat,Swarm} from '../../forge'
import type {FrameContext} from '../types'
import type {Effects} from '../../fx'
import type {Vespers} from './sim'
import {AMBER,IONE,SEA,place} from './course'

const links=[
  [116,124,237,-341,57],
  [284,-86,302,228,-46],
  [391,-252,417,75,39],
  [479,-95,579,169,37],
  [684,-205,727,51,-27],
  [727,51,802,261,-31],
  [860,-71,1074,13,43],
  [1074,13,1022,287,61],
  [944,-402,1074,13,-73],
  [1074,13,1315,-133,16]
]

const direction=V(),across=V(),up=V(),a=V(),b=V(),p=V(),q=V(),scale=V()
const rotation=new T.Quaternion(),basis=new T.Matrix4()
const signal=V(2.11,.079,.014)
const frac=(t:number)=>t-Math.floor(t)

function road(r:number[],f:number,h:number,out:T.Vector3){
  const [s,x,t,y,bend]=r
  const arc=bend*Math.sin(Math.PI*f)
  return place(s+(t-s)*f+arc,x+(y-x)*f-.21*arc,h,out)
}

// The low arcs across the sea and the trains on them share the same
// centreline. Each track uses the local vertical of the curved world.
function track(link:number[],f:number){
  road(link,f,6,p)
  road(link,f+.0005,6,q)
  direction.subVectors(q,p).normalize()
  up.subVectors(p,IONE).normalize()
  across.crossVectors(up,direction).normalize()
  rotation.setFromRotationMatrix(basis.makeBasis(across,up,direction))
}

export class Bridges {
  root=new T.Group()
  trains
  constructor(ctx:FrameContext){
    const deck=new Forge(ctx.steel,6139)
    this.trains=new Swarm('block',ctx.steel,600)
    this.trains.name='Transit • the estuary'
    for(const link of links){
      const count=24
      for(let j=0;j<count;j++){
        const f=(j+.5)/count
        track(link,f)
        const length=road(link,(j+1)/count,6,a).distanceTo(road(link,j/count,6,b))*1.026
        deck.box(Mat.Rib,p.clone(),V(3.31,.82,length),rotation.clone())
        deck.box(Mat.City,p.clone().addScaledVector(up,-.734),V(2.4,1.33,length),rotation.clone())
        for(const side of [-1,1]){
          const edge=p.clone().addScaledVector(across,side*1.47)
          deck.box(Mat.Porcelain,edge,V(.24,1.38,length),rotation.clone())
          deck.box(side===1?Mat.Amber:Mat.White,edge.clone().addScaledVector(up,.78),
            V(.13,.13,length*.91),rotation.clone(),.71)
        }
        if(j%3===1){
          const pier=p.clone().addScaledVector(up,-3.44)
          deck.box(Mat.Glass,pier,V(2.84,7.71,2.31),rotation.clone())
        }
        if(j===6||j===17){
          const peak=p.clone().addScaledVector(up,18)
          for(const side of [-1,1]){
            const arch=p.clone().addScaledVector(across,2*side)
            deck.beam(arch,peak,.73,Mat.Porcelain)
            deck.beam(peak,road(link,f+side*.19,7,V()),.27,Mat.Brass)
            deck.beam(peak.clone().addScaledVector(up,-1.83),road(link,f+side*.11,7,V()),.17,Mat.Window)
          }
          deck.box(Mat.Amber,peak,V(.71,.73,.71),rotation.clone())
        }
      }
    }
    this.root.add(deck.bake('Transit • tidal spans'),this.trains)
  }
  update(t:number,m:Vespers,fx:Effects,coarse:boolean){
    const train=this.trains
    train.reset()
    const length=coarse?2:4
    for(let j=0;j<links.length;j++){
      const link=links[j]
      for(const side of [-1,1]){
        const f=frac((.031+.017*Math.cos(j*11))*side*t+j*.468+side*.22)
        for(let k=0;k<length;k++){
          const u=frac(f-.0093*k*side)
          track(link,u)
          p.addScaledVector(up,1.31).addScaledVector(across,.687*side)
          train.draw(k%2?Mat.Steel:Mat.Porcelain,p,scale.set(1.16,1.21,2.06),rotation)
          train.draw(Mat.Window,a.copy(p).addScaledVector(up,.26),scale.set(1.23,.24,1.84),rotation)
          if(k===0||k===length-1){
            const lamp=k===0?side>0?SEA:AMBER:signal
            a.copy(p).addScaledVector(direction,(k===0?1:-1)*1.17*side).applyQuaternion(m.frame)
            fx.point(a,lamp,2.41,.74+.21*Math.sin(t*tau+j))
          }
        }
      }
    }
    train.push()
  }
}
