import * as T from 'three'
import {q,spin} from '../../forge'
import {V,Y,Z,tau} from '../../math'
import {Carve,M,polar} from '../parallax/stonework'
import {SHELTERS,ECHO} from './fold'

/** Each returning impulse runs from one register on the instrument to
 * the corresponding shelter. The two shutter banks slide away from an
 * amber-lit interior, on the same value that powers the district. */
export function lanterns(mat:T.ShaderMaterial){
  const f=new Carve(3751)
  for(const [j,p] of SHELTERS.entries()){
    const address=j+1
    const pt=(x:number,y:number,z:number)=>V(x,y,z).add(p)
    const h=64+11*(j%3)
    f.w=0
    f.put('taper',M.Slate,pt(0,h*.57,-21),V(43,h,38))
    f.put('claw',M.Steel,pt(0,61,-14),V(19,88,20))
    f.put('hex',M.Brass,pt(0,24,-14),V(53,4.61,46))
    f.put('hex',M.Pitch,pt(0,18,-14),V(48,19,38))
    f.put('taper',M.Slate,pt(0,-29,-13),V(32,49,26),spin(Z,tau*.5))
    f.put('slab',M.Brass,pt(0,0,-11),V(39,41,15))
    f.put('slab',M.Pitch,pt(0,0,-6),V(35,36,13))
    for(const k of [-1,1]){
      f.put('hex',M.Steel,pt(k*20,12,-8),V(10,61,19))
      f.put('claw',M.Gold,pt(k*20,-13,-8),V(10,26,19),spin(Z,tau*.5))
      f.put('plate',M.Brass,pt(k*19.2,0,1),V(3.1,45,3.6))
      f.rail(pt(k*19.2,-14,2.9),pt(k*19.2,12,2.9),1.04,M.Steel)
      f.box(M.Gold,pt(0,k*16.9,2.3),V(38,2.3,4))
      f.w=address+(k<0?20:30)
      f.put('plate',M.Slate,pt(k*7.9,0,3.61),V(15.51,31.26,1.72))
      f.box(M.Brass,pt(k*1.23,0,4.53),V(1.4,29.41,.51))
      for(let i=0;i<5;i++)f.box(M.Pitch,pt(k*8.52,(i-2)*5.71,4.47),V(10.88,.64,.63))
      f.w=0
    }
    f.w=address+10
    for(let row=-2;row<=2;row++){
      f.box(M.City,pt(0,row*5.7,1.14),V(32,4.6,1.06))
      for(let i=-3;i<=3;i++){
        if((i+row+j)%5)f.box(M.Gilt,pt(i*4.42,row*5.7,2.05),V(2.77,3.81,.57),q(),f.r(.47,1.59))
      }
    }
    f.box(M.Gilt,pt(0,-34,1.33),V(1.21,19.6,1.24),q(),1.33)
    for(let k=0;k<4;k++){
      const y=33+7*k
      f.put('hex',k===2?M.Gilt:M.Brass,pt(0,y,-17),V(43-k*4,1.53,39-k*4))
    }
  }
  return f.bake('Five shelters / folded shutters and occupied windows',mat)
}

export class Signal{
  readonly root=new T.Group()
  readonly cage
  readonly reed
  constructor(mat:T.ShaderMaterial){
    const body=new Carve(7428),wire=new Carve(5672)
    body.rim(1.83,.19,.31,0,M.Gold,40)
    body.rim(1.67,.12,.22,0,M.Pearl,40,.88)
    body.rim(1.49,.037,.09,0,M.Live,40,.86,0,tau,.94)
    for(let i=0;i<12;i++){
      const a=i*tau/12
      body.put('prism',M.Gold,polar(a,1.79,.19),V(.23,.74,.41),spin(Z,a))
    }
    wire.put('gem',M.Live,V(),V(.76,1.24,.76),q(),1.28)
    for(let k=0;k<3;k++){
      const a=k*tau/3
      wire.rail(polar(a,.46),polar(a,1.41),.091,M.Gold)
      wire.put('plate',M.Pearl,polar(a,1.06),V(.14,.66,.16),spin(Z,a))
      wire.put('gem',M.Blue,polar(a,1.33),V(.21,.21,.26),q(),.8)
    }
    this.cage=body.bake('Aster / acoustic lens',mat)
    this.reed=wire.bake('Aster / suspended resonator',mat)
    this.root.add(this.cage,this.reed)
    this.root.position.copy(ECHO)
    this.root.quaternion.copy(spin(Y,.27))
  }
  update(time:number,carry:number,heard:boolean){
    this.cage.rotation.z= -time*.31
    this.cage.rotation.x=.32*Math.sin(1.7*time)
    this.reed.rotation.z=time*(1.02)+carry*2.7
    this.reed.scale.setScalar(.86+.12*Math.sin(3*time))
    this.root.scale.setScalar(heard?.56:1+carry*.31)
  }
}
