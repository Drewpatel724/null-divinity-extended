import * as T from 'three'
import {V,tau} from '../../math'
import {Fabric,cord,amber,lymph,bone,knot} from './fabric'
import {heart,bypass,root,artery,egg} from './anatomy'

export function stone(kind:number,detail=3,distortion=0){
  const g=new T.IcosahedronGeometry(1,detail)
  const p=g.getAttribute('position')
  const tissue:number[]=[]
  for(let j=0;j<p.count;j++){
    tissue.push(kind,0)
    if(!distortion)continue
    const x=p.getX(j),y=p.getY(j),z=p.getZ(j)
    const r=1+distortion*(.44*Math.sin(x*6+y*9)+.31*Math.sin(y*11-z*5.2)+.25*Math.cos(z*21+x*13))
    p.setXYZ(j,x*r,y*r,z*r)
  }
  if(distortion)g.computeVertexNormals()
  g.setAttribute('tissue',new T.Float32BufferAttribute(tissue,2))
  return g
}
export function vitals(){
  const f=new Fabric(),q=V()
  for(let j=0;j<7;j++){
    const a=tau*j/7
    f.tube(76,7,(v,p)=>{
      const b=a+v*7.1,r=6+2*Math.sin(v*32)
      return artery(v,p).add(q.set(r*Math.cos(b),r*Math.sin(b),0))
    },v=>2+.33*Math.cos(v*23),j%3?cord:bone)
  }
  // Capillaries converge from the floor and branch out into the surrounding ribs.
  for(const origin of [egg,heart,bypass]){
    for(let j=0;j<13;j++){
      const a=tau*j/13+1.09*Math.sin(origin.z*j)*.14
      const r=274+79*Math.cos(a*7.1)
      const arch=origin===bypass?34:-49
      f.tube(27,6,(v,p)=>{
        const t=a+Math.sin(v*5.4+a)*.36
        return p.set(Math.cos(t)*r*v,Math.sin(t)*r*v,95*v*Math.sin(a*3.4)+Math.sin(Math.PI*v)*arch).add(origin)
      },v=>(j%3?1.84:3.63)*(1.14-.79*v),j%4?bone:j%3?lymph:cord,.44)
    }
  }
  return f.geometry()
}
export function gossamer(){
  const f=new Fabric(),p0=V(),p1=V()
  for(let j=0;j<8;j++){
    const a=tau*j/8
    const r=24+8*Math.sin(3.1*a)
    f.tube(42,5,(v,p)=>{
      p0.copy(bypass);p1.copy(root)
      const b=a+v*3
      return p.set(r*Math.cos(b),r*Math.sin(b)-78,0).multiplyScalar(Math.sin(Math.PI*v)).add(p0.lerp(p1,v))
    },v=>.94+.31*Math.sin(32*v),j%3?bone:amber,.31)
  }
  return f.geometry()
}

export type Species='well'|'brood'|'heart'|'valve'|'root'
const traits:Record<Species,number>={well:1,brood:2,heart:3,valve:4,root:5}

// Each organ grows its vessels directly on its parametric envelope.
// A single material code follows that envelope through the heartbeat,
// so the cage, sac, veins and breathing motion never drift apart.
export function organ(species:Species){
  const f=new Fabric()
  const pi=Math.PI
  const polyp=(u:number,v:number,p:T.Vector3,offset=0)=>{
    const a=u*tau,t=v*pi
    const w=Math.sin(t),h=Math.cos(t)
    const lobe=Math.cos(3*a+.88*t),flute=Math.sin(7*a-1.17*t)
    let r=1+offset,x=1,y=h,z=1,curve=0
    if(species==='well'){
      r*=.84+.026*flute
      y*=.88
      curve=.086*h
    }else if(species==='heart'){
      r*=.96+.118*lobe+.058*flute+.17*h
      y*=1.12
      x=.94;z=.83
      curve=.22*h-.09*Math.sin(6*t)
    }else if(species==='brood'){
      r*=.74+.061*Math.cos(6*a)
      y*=1.06
      z=.76
    }else if(species==='valve'){
      r*=.59+.19*lobe
      y*=.61
      z=.82
    }else{
      r*=.63+.17*Math.cos(5*a+.64*t)
      y*=.74
    }
    return p.set(x*w*r*Math.cos(a)+curve,y,z*w*r*Math.sin(a))
  }
  f.sheet(52,36,polyp,knot)
  if(species==='heart'||species==='brood'){
    // A clutch is suspended in individual umbilicals. The adjacent
    // muscular chamber is wrapped in an asymmetric coronary braid.
    const number=species==='heart'?11:8
    for(let j=0;j<number;j++){
      const u=(j+.34)/number
      const cable=(t:number,p:T.Vector3)=>{
        const v=.024+t*.953
        return polyp(u+.093*Math.sin(v*5+j*.31)+v*.11,v,p,species==='heart'?.044:.27)
      }
      f.tube(34,6,cable,t=>(.026+.026*Math.sin(t*pi))*(j%3?.78:1),j%3?bone:cord)
      for(let k=0;k<3;k++){
        const direction=k%2?1:-1
        f.tube(12,4,(t,p)=>{
          const v=.17+.21*k+.18*t
          return polyp(u+.093*Math.sin(v*5+j*.31)+v*.11+direction*t*.084,v,p,species==='heart'?.041:.186)
        },t=>.023-.014*t,j%3?cord:lymph)
      }
    }
    if(species==='brood'){
      for(let j=0;j<14;j++){
        const a=(j%7+.06)*tau/7+.31*(j%2)
        const r=.748
        const y=j<7?.24:-.26
        f.sheet(10,11,(u,v,p)=>{
          const s=.231*Math.sin(v*pi)
          return p.set(Math.cos(a)*r+s*Math.cos(tau*u),y+.31*Math.cos(v*pi),Math.sin(a)*r+s*Math.sin(tau*u))
        },j%3?lymph:amber)
      }
    }else{
      for(let j=0;j<3;j++){
        const a=(j+1)*pi*.26
        f.tube(26,7,(t,p)=>{
          const s=Math.sin(pi*t)
          return p.set(-.33+.84*t,1.03+.34*s-.52*t,Math.cos(a)*.81+.29*s)
        },t=>.11-.049*t,j===1?lymph:cord)
      }
    }
  }else if(species==='well'){
    // Tilted ventral flanges continue the plane of the trapped grains.
    for(let j=0;j<5;j++){
      f.tube(62,5,(t,p)=>{
        const a=tau*t,r=.95+.051*Math.sin(5*a+j)
        return p.set(r*Math.cos(a),.16*(j-2)+Math.sin(a)*.39,r*Math.sin(a))
      },t=>.031+.018*Math.cos(t*7*tau+j),j===2?lymph:bone)
    }
  }else{
    // A calcified iris in the future vs. a root of interlocking hooks in
    // the present. The silhouette changes with the travelling pressure.
    const count=species==='valve'?13:9
    for(let j=0;j<count;j++){
      const angle=(j+.04)*tau/count
      const barb=(u:number,v:number,p:T.Vector3)=>{
        const curve=Math.sin(pi*v)
        const r=.281+.84*v+.047*Math.cos(angle*6)
        const a=angle+v*(species==='valve'?1.24:-.87)+(u-.5)*curve*.41
        const z=.62-.92*v+.31*curve+.097*Math.sin(pi*u)*curve
        return p.set(r*Math.cos(a),r*Math.sin(a),z)
      }
      f.sheet(5,17,barb,bone)
      for(const side of [0,1]){
        f.tube(18,5,(v,p)=>barb(side,v,p),t=>.021+.027*Math.sin(pi*t),side?amber:cord)
      }
    }
  }
  for(let i=1;i<f.traits.length;i+=2)f.traits[i]=traits[species]
  return f.geometry()
}
