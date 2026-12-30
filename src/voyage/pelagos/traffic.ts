import * as T from 'three'
import { Forge,Mat as M,q,Swarm } from '../../forge'
import { V,Y,smooth } from '../../math'
import type { Game } from '../../game'
import type { Effects } from '../../fx'
import { axis,frame,honey,light } from './frame'
import type { Finish } from './materials'

// Pressurised ferries, with a glass pressure blister and tilting outriggers.
// Their routes run on the station clock so they reverse with a loose mirror.
function shuttle(f:Forge){
  f.box(M.Porcelain,V(),V(3.68,10.41,2.64))
  f.box(M.Dark,V(0,-4.71,0),V(4.3,3.1,3.17))
  f.box(M.Brass,V(0,-5.81,0),V(4.48,1.21,3.29))
  f.box(M.Dark,V(0,4.1,.27),V(3.41,3.71,2.16),q(-.33))
  f.box(M.Glass,V(0,4.64,1.16),V(3.21,2.74,1.57),q(-.33))
  f.box(M.White,V(0,5.84,-.19),V(2.21,.33,.37))
  f.box(M.Dark,V(0,-.52,1.32),V(1.51,5.76,.46))
  f.box(M.Steel,V(0,-3.92,2.1),V(.53,3.81,2.81),q(-.49))
  for(const s of [-1,1]){
    f.box(M.Glass,V(s*1.87,0,.41),V(.24,5.71,.82))
    f.box(M.Window,V(s*2,0,.45),V(.14,5.27,.34))
    f.beam(V(s*1.16,2.1,0),V(s*5.44,-3,-.62),1.83,M.Porcelain,'block',.72)
    f.beam(V(s*1.16,-3,0),V(s*5.44,-3,-.62),1.13,M.Dark,'block',.91)
    f.box(M.Brass,V(s*4.81,-2.62,-.38),V(1.39,4.7,1.32))
    f.box(M.Dark,V(s*4.81,-4.32,-.38),V(1.57,2.89,1.54))
    f.box(M.Cyan,V(s*4.81,-5.81,-.38),V(1.21,.27,1.26))
    f.box(s===1?M.Amber:M.Fire,V(s*5.68,-1.7,-.37),V(.48,.71,.67))
  }
}

const routes=[
  // Centre, major and minor axes, angular velocity, phase and hull scale.
  [V(0,0,221),V(554,0,-31),V(0,569,41),.078,-1.43,1.27],
  [V(0,0,216),V(573,0,-34),V(0,561,38),.078,-1.511,.81],
  [V(0,0,245),V(461,0,21),V(0,481,13),-.097,1.2,.88],
  [V(0,0,171),V(206,0,43),V(0,187,59),-.278,.181,1.15],
  [V(0,0,165),V(212,0,43),V(0,194,58),-.278,.344,.89],
  [V(-197,-32,403),V(81,127,47),V(117,-54,211),.209,-12.24,1.16],
  [V(-197,-34,391),V(77,132,53),V(129,-51,214),.209,-12.39,.86],
  [V(0,0,681),V(238,0,41),V(0,248,69),.216,-.673,1.28]
] as const
const point=V(),tangent=V(),right=V(),up=V(),size=V(),tail=V(),burn=V()
const rot=new T.Quaternion(),bank=new T.Quaternion(),base=new T.Matrix4()
export class Traffic{
  root
  private vessel
  constructor(finish:Finish){
    const hull=new Forge(finish.steel)
    shuttle(hull)
    this.vessel=hull.list
    this.root=new Swarm('block',finish.steel,routes.length*hull.list.length)
    this.root.name='Pelagos • orbital rescue service'
  }
  update(g:Game,fx:Effects,coarse:boolean){
    const fleet=this.root
    fleet.reset()
    for(let i=0;i<routes.length;i++){
      const [centre,a,b,speed,offset,scale]=routes[i]
      const angle=g.world*speed+offset,ca=Math.cos(angle),sa=Math.sin(angle)
      point.copy(centre).addScaledVector(a,ca).addScaledVector(b,sa).applyQuaternion(frame)
      const range=g.pos.distanceTo(point)
      if(range>(coarse?633:1160)||range<4)continue
      tangent.copy(a).multiplyScalar(-sa).addScaledVector(b,ca).multiplyScalar(speed).normalize().applyQuaternion(frame)
      right.crossVectors(tangent,axis).normalize()
      up.crossVectors(right,tangent)
      rot.setFromRotationMatrix(base.makeBasis(right,tangent,up)).multiply(bank.setFromAxisAngle(Y,.21*Math.sin(angle)))
      base.compose(point,rot,size.setScalar(scale))
      for(const part of this.vessel)fleet.part(part,base)
      const glow=smooth(3,27,range)
      for(const s of [-1,1]){
        tail.set(4.81*s,-5.97,-.38).applyMatrix4(base)
        burn.copy(tail).addScaledVector(tangent,-scale*(4.3+.48*Math.sin(g.world*31+i)))
        fx.point(tail,light,3.71*scale,glow)
        fx.line(tail,burn,light,.98*glow,0)
      }
      fx.point(tail.set(0,5.94,0).applyMatrix4(base),honey,3.96*scale,.52*glow)
    }
    fleet.push()
  }
}
