import type {Vector3} from 'three'
import {V,tau,rng,clamp} from '../../math'
import {Fabric,shell,bone,cord,lymph,amber,tissue,film} from './fabric'
import {axis,plane,lips,roof,radius,end,root} from './anatomy'

type Point=Vector3
const pi=Math.PI
const radial=(p:Point,a:number,r:number,z=0)=>p.set(Math.cos(a)*r,Math.sin(a)*r,z)
const scratch=V(),rim=V()

export function tongue(){
  const f=new Fabric(true),random=rng(30127)
  f.sheet(84,89,(u,v,p)=>{
    const x=(u-.5)*1900,z=plane+2140*v
    return p.set(x,roof(x,z)-7+5*Math.cos(x*.067+v*14)*Math.cos(v*33),z)
  },shell)
  // Raised strokes branch into finer calligraphy, like growth lines on
  // the interior of an oyster shell.
  for(let j=-21;j<=21;j++){
    const curve=(v:number,p:Point)=>{
      const z=plane+2134*v
      const x=j*34+47*Math.sin(j*.15+v*5.3)+12*Math.cos(v*21+j)
      return p.set(x,roof(x,z)-6,z)
    }
    const r=random(4,12)
    f.tube(68,6,curve,v=>r*(.73+.24*Math.cos(v*39+j)),j%3?shell:bone,0,.66)
    f.tube(66,4,(v,p)=>{curve(v,p);p.y+=r*.68;return p},()=>.94,j%4?cord:lymph)
    for(let n=0;n<11;n++){
      const offset=random(0,.959)
      f.tube(6,3,(v,p)=>{
        curve(offset+v*.037,p);p.x+=v*26;p.y+=2+1.1*Math.sin(v*pi)
        return p
      },v=>1.51-v*1.41,n%3?bone:cord)
    }
  }
  return f.geometry()
}

export function mantle(){
  const bonework=new Fabric(true),web=new Fabric(true),random=rng(70125)
  // Fluted eyelid. It recedes behind the mouth, with a hard lip at the
  // aperture so the same silhouette is seen from both sides.
  bonework.sheet(153,29,(u,v,p)=>{
    const a=u*tau
    const r=145+v*(1121+217*Math.sin(9*a)+320*Math.cos(3*a))
    const bulge=Math.sin(v*pi)
    return radial(p,a,r,-v*590+bulge*(41*Math.cos(38*a+v*2.1)+142*Math.cos(9*a))).add(lips)
  },shell)
  for(let i=0;i<8;i++){
    const r=151+i*13
    bonework.tube(114,7,(v,p)=>radial(p,tau*v,r+3*Math.cos(tau*v*14+i),-i*1.8).add(lips),
      v=>6+1.6*Math.cos(v*tau*26),i%3?bone:cord)
  }
  // Each articulated branch carries two thinner conductive vessels and
  // a patch of sail. The shared deformation field keeps seams together.
  for(let j=0;j<31;j++){
    const base=(j+.44)*tau/31
    const major=j%3===0
    const height=random(634,1300)*(major?1.8:1)
    const twist=random(.17,.51)
    const reach=random(430,1240)*(major?1.43:1)
    const angle=(v:number)=>base+twist*v+.102*Math.sin(v*4.57)
    const line=(v:number,p:Point)=>{
      const r=196+height*(1.02*v-.32*Math.pow(v,4))
      const z=45*Math.sin(3*pi*v)+reach*(1.48*v*v*v-.91*v)
      return radial(p,angle(v),r,z).add(lips)
    }
    const size=random(14,32)*(major?1.46:1)
    const w=(v:number)=>size*(1.2-v)*(1+.14*Math.cos(89*v))
    bonework.tube(78,9,line,v=>w(v),major?bone:shell,1,.69,1.32)
    bonework.tube(56,4,(v,p)=>{line(v,p);p.z+=w(v)*.87;return p},
      v=>w(v)*.166,major?amber:cord,1)
    bonework.tube(56,4,(v,p)=>{
      line(v,p)
      return p.add(radial(scratch,angle(v)+pi*.5,w(v)*.78,2))
    },v=>w(v)*.147,major?lymph:bone,1)
    for(let k=1;k<=17;k++){
      const root=k/18.4,dir=k%2===0?1:-1
      const length=random(38,198)*(1.13-root*.45)
      const at=line(root,V())
      const a=angle(root)
      bonework.tube(9,4,(v,p)=>{
        radial(p,a+dir*(1.06-.54*v),length*v,Math.sin(v*1.61)*length*.74)
        return p.add(at)
      },v=>(1-v*.98)*size*.37,k%4?bone:cord,1)
    }
    web.sheet(5,50,(u,v,p)=>{
      line(v,p)
      const taper=Math.sin(v*pi)
      const border=(major?363:175)*taper*u
      return p.add(radial(scratch,angle(v)+pi*.5,border,43*taper*Math.sin(pi*u)+border*.41))
    },film,1)
  }
  return [bonework.geometry(),web.geometry()]
}

export function valve(){
  const f=new Fabric()
  // Petals curl back into the rim along their outer fold. 'tissue.y'
  // encodes distance from the hinged end for the vertex shader.
  for(let i=0;i<23;i++){
    f.sheet(7,20,(u,v,p)=>{
      const a=(i+u*1.047+v*2.2)*tau/23
      return radial(p,a,151*(1.00001-v),6*Math.sin(pi*u)*Math.sin(pi*v))
    },tissue,1)
  }
  return f.geometry()
}

export function vascular(){
  const wall=new Fabric(true),garden=new Fabric(true),random=rng(31327)
  const surface=(u:number,v:number,p:Point,depth=0)=>{
    const a=tau*u,z=plane+(end-plane)*v
    const r=radius(z)*(1+.035*Math.sin(13*a+v*27)+.022*Math.cos(21*a-15*v))-depth
    return radial(p,a,r).add(axis(z,scratch))
  }
  wall.sheet(100,112,surface,shell)
  for(let j=1;j<38;j++){
    const t=j/38,offset=random(0,tau)
    wall.tube(88,8,(v,p)=>surface(v,t+.008*Math.sin(v*tau*2+offset),p,6),
      v=>5+2*Math.cos(v*tau*14+offset),j%3?bone:shell)
    const thickness=j%4===1?2.5:1.31
    wall.tube(88,4,(v,p)=>surface(v,t+.008*Math.sin(v*tau*2+offset),p,15),
      ()=>thickness,j%6===0?lymph:cord)
  }
  for(let j=0;j<20;j++){
    const vein=(v:number,p:Point)=>surface(j/20+v*.3+.027*Math.cos(v*17+j),v,p,10)
    wall.tube(94,7,vein,v=>7.4+2.1*Math.cos(v*42+j),j%5?bone:shell)
    wall.tube(94,5,(v,p)=>{
      vein(v,p);return p.lerp(axis(p.z,scratch),.059)
    },()=>1.7,j%5?cord:amber)
    for(let k=0;k<10;k++){
      const v=random(.05,.94),u=(j+random(.1,.9))/20
      surface(u,v,rim,9)
      const origin=rim.clone()
      const a=u*tau,extent=random(26,75),lean=random(-21,31)
      const stem=(t:number,p:Point)=>radial(p,a+.14*Math.sin(pi*t),-extent*t,lean*t).add(origin)
      const hue=k%5?lymph:amber
      garden.tube(6,4,stem,t=>6.3*(1-t*.95),k%3?shell:bone,.46)
      for(let s=0;s<6;s++){
        const direction=s%2===0?1:-1
        const at=stem(.25+s*.117,V()),b=a+direction*(1+random(-.36,.36))
        garden.tube(5,3,(t,p)=>radial(p,b-.68*direction*t,-t*extent*.35,t*12).add(at),
          t=>.44+2.42*Math.sin(t*pi),s%3?shell:hue,.51,.33,1.51)
      }
    }
  }
  return [wall.geometry(),garden.geometry()]
}

export function threads(){
  const f=new Fabric()
  for(let i=0;i<33;i++){
    const a=tau*i/33
    const z=end+74+61*Math.sin(i*.93)
    const origin=radial(V(),a,radius(z)*.97).add(axis(z,scratch))
    f.tube(34,7,(v,p)=>{
      const t=clamp(v)
      radial(p,a+t*1.43,(1-t)*115*Math.sin(pi*t),0)
      return p.add(rim.lerpVectors(origin,root,t))
    },v=>1.86+4.1*(1-v),i%2?bone:cord,.53)
    // All vertices in one bundle retreat in the same azimuth.
    const last=f.directions.length
    for(let j=last-35*8*2+1;j<last;j+=2)f.directions[j]=a
  }
  return f.geometry()
}
