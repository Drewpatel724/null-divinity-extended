import {Vector3 as Vec,Quaternion,Euler} from 'three'
import {V} from './math'
const q=(x:number,y:number,z:number,order:'YXZ'|'XYZ'='XYZ')=>new Quaternion().setFromEuler(new Euler(x,y,z,order))
export const hulls:[Vec,number,Quaternion][]=[
  [V(-183,-79,-153),183,q(.53,-1.12,1.5,"YXZ")],
  [V(243,-78,-133),162,q(.33,.71,-.78,"YXZ")],
  [V(-39,-121,-155),130,q(.45,-.74,.77)],
  [V(-308,-46,-347),87,q(-.22,1.29,.61,"YXZ")],
  [V(309,-39,-370),185,q(.09,2.32,.67)],
  [V(31,-177,-475),188,q(.42,-.96,2.48,"YXZ")],
  [V(-444,53,-186),161,q(.45,1.63,.86)],
  [V(101,-40,235),143,q(.27,.61,-.75)],
  [V(-102,27,296),124,q(.6,-.98,-.2)],
]
