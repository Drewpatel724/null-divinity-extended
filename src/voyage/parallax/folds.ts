import * as T from 'three'
import type {Game} from '../../game'
import type {Effects} from '../../fx'
import {V,tau,clamp,smooth} from '../../math'
import {Carve,M} from './stonework'
import {Light} from './light'
import {GATE,ICE,GOLD,IVORY,Palimpsest,SEAT,cord} from './sim'
import vertexShader from './membrane.vert'
import common from './palace.glsl'
import sun from './sun.glsl'
import membrane from './membrane.frag'

function glass(light:Light){
  const material=new T.ShaderMaterial({
    uniforms:light.uniforms,vertexShader,fragmentShader:common+sun+membrane,
    transparent:true,depthWrite:false
  })
  light.materials.push(material)
  const f=new Carve(736),r=f.r
  for(let i=-12;i<=12;i++){
    const y=i*17.83,shim=r(-11,11)
    for(const k of [-1,1]){
      // The whole leaf, its hinge and its end cap share a row index.
      f.w=k*(13+i)
      const a=shim+k*1.32,b=197*k,z=r(-3.8,3.8)
      f.box(M.Glass,V((a+b)*.5,y,z),V(Math.abs(b-a),17.72,7.6))
      f.box(M.Slate,V(k*183,y,z),V(17,17.56,13.5))
      f.box(M.Brass,V(a+k*.47,y,z),V(1.53,17.24,8.37))
      f.fine=true
      f.box(M.Gold,V(k*185,y,z+7.1),V(2.19,16.19,3.1))
      f.box(M.Steel,V((a+b)*.5,y+8.57,z+3.41),V(Math.abs(b-a),.66,.98))
      f.box(M.Live,V(a+k*.41,y,z+4.33),V(.69,r(1.47,9.31),.37))
      f.fine=false
    }
  }
  const g=f.bake('Palimpsest / Sliding silvered leaves',material)
  g.position.copy(GATE)
  g.frustumCulled=false;g.renderOrder=1
  return g
}
const p=V(),prev=V(),a=V()
function suspend(light:Light){
  const f=new Carve()
  for(let k=0;k<2;k++){
    cord(prev,0,k)
    for(let j=1;j<=21;j++){
      cord(p,j/21,k)
      f.rail(prev,p,.91,M.Brass,1.18)
      f.rail(prev.clone().add(V(0,-1.67,0)),p.clone().add(V(0,-1.67,0)),.42,M.Steel)
      f.put('gem',M.Steel,p.clone(),V(2.6,4.7,2.6))
      if(j%4===1)f.put('prism',k===0?M.Blue:M.Gilt,p.clone(),V(1.74,9.47,1.74))
      prev.copy(p)
    }
  }
  return f.bake('Archive / Counterpoise rails',light.ivory)
}

export class Folds{
  root=new T.Group()
  leaves
  constructor(light:Light){
    this.leaves=glass(light)
    this.root.add(this.leaves,suspend(light))
  }
  update(g:Game,m:Palimpsest,fx:Effects){
    const t=g.world
    this.leaves.visible=m.opening<.99||g.pos.z>GATE.z
    for(let k=0;k<2;k++){
      const ink=k?GOLD:ICE
      const pressure=1-smooth(2,86,m.stone[1-k].distanceTo(SEAT[1-k]))
      const power=(.17+pressure*.84)*(1-m.opening)
      if(power<=.01)continue
      for(let i=0;i<107;i++){
        const u=((i*.005-t*.34)%1+1)%1,angle=i*.034+t
        cord(p,u,k)
        p.y+=Math.cos(angle)*1.04
        p.x+=Math.sin(angle)*1.04
        fx.point(p,i%7?ink:IVORY,1.06,power*.83)
        if(i&&Math.abs(p.z-prev.z)<6)fx.line(prev,p,ink,power*.64)
        prev.copy(p)
      }
    }
    if(m.phase<8)return
    const since=g.now-m.joined
    const pulse=smooth(.58,1.79,since)*smooth(6.51,3.59,since)
    if(pulse<=0)return
    // Chip the etched seams. Each face throws a fan of prismatic filings.
    for(let j=0;j<706;j++){
      const birth=1.13+2.41*(j*.842663%1)
      const dt=since-birth
      if(dt<0||dt>2.34)continue
      const angle=tau*(j*.368261%1)
      const r=dt*(16+54*(j*.728639%1))
      const x=(j%2?1:-1)*(m.opening*136+r*Math.sin(angle))
      const y=Math.sin(j*1.377)*173+r*Math.cos(angle)
      const z=GATE.z+dt*(21+(j*.72154%1)*81)
      const e=clamp(1-dt/2.34)*pulse
      const color=j%7?j%2?GOLD:ICE:IVORY
      p.set(x,y,z)
      fx.point(p,color,1.71,e*1.16)
      fx.line(p,a.set(x-4*Math.sin(angle),y-4*Math.cos(angle),z-7),color,.47*e,0)
    }
  }
}
