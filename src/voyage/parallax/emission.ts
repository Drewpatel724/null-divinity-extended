import * as T from 'three'
import type {Game} from '../../game'
import type {Effects} from '../../fx'
import {V,mix,rng,smooth,tau} from '../../math'
import {GOLD,ICE,IVORY,Palimpsest,handPoint} from './sim'

const a=V(),b=V(),c=V(),surface=V(),out=V(),from=V(),left=V(),right=V()
type Grain={
  at:T.Vector3,n:T.Vector3,size:number,velocity:number,phase:number,heat:number
}

// Uniform samples over the actual suit surface. Sampling a triangle by
// area keeps the broad mantle as present as the tiny parts of the visor.
function grains(geometry:T.BufferGeometry,n:number){
  const v=geometry.attributes.position,index=geometry.getIndex()!
  const read=(i:number)=>{
    a.fromBufferAttribute(v,index.getX(i))
    b.fromBufferAttribute(v,index.getX(i+1)).sub(a)
    c.fromBufferAttribute(v,index.getX(i+2)).sub(a)
    out.crossVectors(b,c)
  }
  const area=new Float32Array(index.count/3)
  let total=0
  for(let i=0;i<index.count;i+=3){
    read(i)
    total+=out.length()
    area[i/3]=total
  }
  const r=rng(4331),data:Grain[]=[]
  for(let i=0;i<n;i++){
    const p=r(0,total)
    let lo=0,hi=area.length-1
    while(lo<hi){
      const mid=(lo+hi)>>1
      if(area[mid]<p)lo=mid+1
      else hi=mid
    }
    read(lo*3)
    const u=Math.sqrt(r()),w=r()
    const at=a.clone().addScaledVector(b,u*w).addScaledVector(c,u*(1-w))
    data.push({at,n:out.clone().normalize(),size:r(.106,.39),velocity:r(.86,1.36),phase:r(0,tau),heat:r(.31,1.1)})
  }
  return data
}

export class Emission{
  private surface
  constructor(geo:T.BufferGeometry){this.surface=grains(geo,2717)}
  update(g:Game,m:Palimpsest,fx:Effects,body:T.Group,coarse:boolean){
    const dt=g.now-m.touched-.39
    if(dt<=0||dt>3.1)return
    const time=dt/1.62
    const count=coarse?912:this.surface.length
    const width=g.aimAssist?.19:.68
    handPoint(left,g,'grip',1.39,-width,-.47)
    handPoint(right,g,'fire',1.39,width,-.47)
    for(let j=0;j<count;j++){
      const q=this.surface[j]
      surface.copy(q.at).multiplyScalar(body.scale.x).applyQuaternion(body.quaternion)
      surface.y+=body.position.y-m.reflection.y
      // Same oblique erosion front as the suit fragment shader.
      const h=(.16*surface.x+surface.y-.17*surface.z)/38+.649
      const u=(time-h)*1.62*q.velocity
      if(u<-.074||u>1)continue
      const k=surface.x>0?1:-1
      from.copy(m.reflection).add(surface)
      const to=k>0?right:left
      out.copy(q.n).applyQuaternion(body.quaternion)
      const place=(p:T.Vector3,u:number)=>{
        const turn=q.phase+u*(4.3+q.heat*1.45)*k
        const radius=Math.sin(Math.PI*smooth(0,1,u))
        const r=radius*(1.81+q.heat*2.67)*(.49+.51*g.motion)
        p.lerpVectors(from,to,smooth(-.13,1,u))
        p.addScaledVector(out,radius*(1.65+q.velocity))
        p.addScaledVector(g.right,r*Math.cos(turn))
        p.addScaledVector(g.up,r*Math.sin(turn)+radius*1.77)
      }
      place(a,u);place(b,u-.011)
      const fade=smooth(-.074,.03,u)*smooth(1,.91,u)
      const col=j%4?(k>0?GOLD:ICE):IVORY
      const size=q.size*mix(1,g.spatial?.024:.061,smooth(0,1,u))
      const light=q.heat*fade
      fx.point(a,col,size,light*(.61+.32*g.motion))
      fx.line(a,b,col,.17*light,0)
    }
  }
}
