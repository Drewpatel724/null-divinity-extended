import * as T from 'three'
import {q,spin} from '../../forge'
import {V,Z,mix,smooth} from '../../math'
import type {Game} from '../../game'
import {GATE,Palimpsest} from './sim'
import {Carve,M} from './stonework'
import {Light} from './light'

// A folio is an entire building cut into glass, with machinery in the
// spine and a row of inhabited combs in its margin.
function folio(f:Carve,width:number,height:number,depth:number,position:T.Vector3,turn:T.Quaternion,seed:number){
  const r=f.r
  const at=(x:number,y:number,z:number)=>V(x*width,y*height,z*depth).applyQuaternion(turn).add(position)
  const slab=(mat:M,x:number,y:number,z:number,w:number,h:number,d:number,hue=1)=>
    f.box(mat,at(x,y,z),V(w*width,h*height,d*depth),turn,hue)
  f.put('plate',M.Glass,at(0,0,0),V(width,height,depth),turn,.23)
  slab(seed%3===0?M.Brass:M.City,-.47,.04,.031,.116,.93,1.13)
  slab(seed%3===0?M.Steel:M.Quartz,-.515,.05,.051,.076,.921,.64,.38)
  slab(M.Gold,-.556,.074,.218,.012,.76,.22,.37)
  slab(M.Gilt,-.563,.11,.176,.008,.47,.058,.37)
  slab(M.Slate,.106,.039,.504,.74,.838,.025,.26)
  slab(M.City,-.321,.076,.52,.095,.762,.024)
  slab(M.Gold,-.379,-.12,.527,.009,.59,.053,.27)
  slab(M.Steel,.217,.144,.535,.117,.66,.11,.44)
  slab(M.Quartz,.105,.035,-.531,.644,.847,.081,.34)
  f.fine=true
  for(let j=0;j<11;j++){
    const x=r(-.462,.434),y=r(-.47,.4),l=r(.11,.35)
    slab(j%4===0?M.Gold:M.Slate,x,y,.547,r(.005,.024),l,.064,.49)
    if(j%3===0)slab(M.Gilt,x,y-l*.47,.58,.006,l*.148,.037,.32)
  }
  for(let j=0;j<9;j++){
    const y=(j-4)*.067
    slab(j%4?M.City:M.Brass,-.565,y,.03,r(.023,.064),.053,.76)
    slab(M.Pitch,-.585,y+.024,.03,.038,.006,.86)
    if(!(j%3))slab(M.Gilt,-.609,y,.014,.001,.002,.73,.47)
  }
  f.fine=false
}
function banks(m:T.ShaderMaterial){
  const f=new Carve(376),r=f.r
  for(const k of [-1,1])for(let i=0;i<17;i++){
    const z=809-i*139
    if((i+4+k)%5===0||(i+6+k)%7===0)continue
    const x=526+159*Math.sin(i*.72+k)
    const y=281*Math.cos(i*1.13)
    const h=r(467,966)
    const rot=q(-.17+.28*Math.sin(i*.247+k),k*(.236-.024*i),.159*k*Math.sin(i+k))
    rot.multiply(q(0,k<0?Math.PI:0))
    folio(f,r(74,131),h,r(26,77),V(x*k,y,z),rot,i)
    if(i%3===1)continue
    const far=V((x+223)*k,-y,z-82)
    f.box(M.City,far,V(224,h*2,91),rot)
    f.box(i%5?M.Quartz:M.Steel,V((x+103)*k,-y,z-77),V(18,h*2.14,73),rot,.25)
    f.box(M.Gilt,V((x+92)*k,-y,z-77),V(2,h*.86,4),rot,.29)
  }
  return f.bake('The Palimpsest / Standing volumes',m)
}

// The upper and lower terraces run in opposed directions. Some are
// edge-on, some present their whole gold front to the eclipsed sun.
function shelves(m:T.ShaderMaterial,k:number){
  const f=new Carve(643+k),r=f.r
  for(let i=0;i<19;i++){
    const z=710-i*117,y=512+119*Math.cos(i*.59+k*.9)
    const dx=206*Math.sin(i*.61+k)
    const rot=q(.13*k+.11*Math.cos(i*.71),-.26*k+.21*Math.sin(i*.33),k*.163)
    const at=(x:number,t:number,d:number)=>V(x,t*k,d).applyQuaternion(rot).add(V(dx,y*k,z))
    const len=r(385,776)
    f.put('plate',i%4?M.Slate:M.Quartz,at(0,7,0),V(len,62,76),rot,.23)
    f.box(M.City,at(0,-23,8),V(len*.82,32,76),rot)
    f.box(M.Brass,at(0,-29,45),V(len*.86,12,7),rot,.37)
    f.box(M.Gilt,at(0,-34,49),V(len*.73,.87,1),rot,.24)
    f.box(M.Steel,at(0,27,42),V(len*.96,4,9),rot,.23)
    f.box(M.City,at(-71,219,-21),V(len,294,125),rot)
    for(let j=0;j<7;j++){
      const x=r(-len*.36,len*.36),w=r(9,47),h=r(8,34)
      const p=at(x,-32,0)
      if(Math.abs(p.y)<260&&Math.abs(p.x)<258)continue
      f.box(j%3?M.City:M.Glass,at(x,-28-h*.5,2),V(w,h,39),rot)
      f.fine=true
      f.box(M.Steel,at(x,-29-h,-1),V(w*.91,6,27),rot,.61)
      f.box(j%3?M.Gilt:M.Blue,at(x,-32-h,2),V(w*.76,.75,.92),rot,.51)
      f.fine=false
    }
  }
  return f.bake('The Palimpsest / Fractured carrels',m)
}

// A succession of nested cells. Opposite copies differ only in the fourth
// coordinate. Rotating in the XW, YW and ZW planes lets them braid through
// each other without changing any local dimensions.
function fourthAxis(m:T.ShaderMaterial,seed:number){
  const f=new Carve(seed),r=f.r
  for(let j=0;j<12;j++){
    const z=-(j*174),a=j*.137+.14
    for(let i=0;i<4;i++){
      const rot=spin(Z,i*Math.PI/2+a)
      const at=(x:number,y:number,h:number)=>V(x,y,z+h).applyQuaternion(rot)
      const w=(i%2===0?1:-1)*(330+j*99)
      const gap=(seed===5112?863+j*131:521+j*28)+r(-87,114)
      f.w=w
      const span=gap+344+j*29
      f.box(j%2?M.City:M.Quartz,at(-139,gap+195,0),V(span*2,369,112),rot,.37)
      f.box(M.Gold,at(-202,gap+19,63),V(span*2.1,36,24),rot,.24)
      f.box(M.Gilt,at(-149,gap+6,79),V(span*1.47,4,9),rot,.38)
      f.box(M.Slate,at(87,gap+99,72),V(span*1.33,132,51),rot,.26)
      f.box(M.City,at(-81,gap+112,104),V(span*1.61,87,33),rot)
      f.fine=true
      for(let l=0;l<7;l++){
        const h=r(-span*.82,span*.82),width=r(41,166)
        f.box(l%4?M.Steel:M.Brass,at(h,gap+r(51,178),144),V(width,r(101,226),r(22,85)),rot,.186)
      }
      f.fine=false
    }
  }
  const mesh=f.bake('The Palimpsest / Rotating four dimensional stacks',m)
  mesh.frustumCulled=false
  return mesh
}

function reliquary(m:T.ShaderMaterial,k:number){
  const f=new Carve(972+k),r=f.r
  const at=(x:number,y:number,z:number)=>V(x*k,y,z)
  // A pair of carved covers. The countersunk inner rims separate first.
  f.put('plate',M.Glass,at(131,0,-7),V(192,634,47),q(),.216)
  f.put('plate',M.City,at(199,0,11),V(105,766,27))
  f.put('slab',M.Steel,at(92,0,11),V(107,531,29),q(),.194)
  for(let j=0;j<12;j++){
    const x=38+j*12.1
    const len=386+r(0,197)
    const level=r(-31,31)
    const z=11+r(-6,5)
    f.box(j%4?M.Slate:M.Brass,at(x,level,z),V(11.4,len,39),q(),.38)
    f.box(j%5?M.Quartz:M.City,at(x,level,z+20),V(8.6,len*.75,7),q(),.24)
    f.box(M.Gold,at(x-4.1,level,z+24),V(.68,len*.76,1.4),q(),.28)
    if(j%3===0)f.box(M.Gilt,at(x-4.56,level+18,z+25),V(.46,len*.51,1),q(),.41)
    f.fine=true
    for(let i=0;i<11;i++){
      const y=level+r(-len*.37,len*.37)
      f.box(i%2?M.City:M.Steel,at(x,y,z+24),V(r(4,8),r(1,12),3.8),q(),.53)
    }
    f.fine=false
  }
  for(const s of [-1,1])for(let j=0;j<6;j++){
    const x=19+j*27,w=j===0?36:31
    const turn=q(0,0,Math.PI*(s<0?1:0)+s*k*(.126+j*.018))
    const h=242+31*j
    const p=at(x,s*(146+j*23),23-j*.6)
    f.put('scale',j%2?M.Brass:M.Steel,p,V(w,h,25),turn,.3)
    f.put('scale',M.Quartz,p.clone().add(V(0,0,7)),V(w*.82,h*.9,25),turn,.287)
    f.put('prism',M.Gold,p.clone().add(V(0,0,19)),V(w*.17,h*.82,5),turn,.294)
  }
  for(let j=0;j<3;j++){
    const x=4+j*9.7
    const len=230+82*j
    f.put('scale',j?M.Steel:M.Pitch,at(x,0,7),V(17,len,48),q(),.32)
    f.put('scale',M.Gold,at(x,0,22),V(6,len*.91,31),q(),.22)
    f.put('scale',M.Glass,at(x,0,24),V(4,len*.86,31),q(),.26)
    f.put('prism',M.Gilt,at(x-2.6,0,36),V(.76,len*.74,4),q(),.52)
  }
  return f.bake('The Palimpsest / Split spine',m)
}

export class Archive{
  portal:T.Mesh[]=[]
  galleries:T.Mesh[]=[]
  floor:T.Mesh[]=[]
  root=new T.Group()
  constructor(light:Light){
    const {ivory,projected}=light
    const side=banks(ivory)
    light.cast.add(side)
    for(const s of [-1,1]){
      const shelf=shelves(ivory,s)
      this.floor.push(shelf)
      light.cast.add(shelf)
      const wing=reliquary(ivory,s)
      this.portal.push(wing)
      light.cast.add(wing)
      const archive=fourthAxis(projected,5113+s)
      this.galleries.push(archive)
      this.root.add(archive)
      archive.position.z=s<0?-1326:1090
      archive.rotation.y=s<0?0:Math.PI
    }
  }
  update(g:Game,m:Palimpsest){
    const open=m.opening,age=g.age-1
    for(let i=0;i<2;i++){
      const k=i*2-1
      const a=this.portal[i]
      a.position.copy(GATE)
      a.scale.set(.69,.76,1)
      a.position.x=k*(mix(138,495,open)+age*23)
      a.position.z-=14+125*open
      a.rotation.set(0,k*(.18+open*.83),k*(-.137+open*.49),'YXZ')
      this.floor[i].position.y=k*(13+Math.abs(age)*46+213*open)
      this.floor[i].position.x=k*age*173
      this.floor[i].rotation.z=.18+k*.21+age*.142
      this.galleries[i].rotation.z=k*(.09*age+.72*open+smooth(.1,3,g.now-m.touched)*.61)
    }
  }
}
