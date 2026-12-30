import * as T from 'three'
import {V,Z,rng,tau} from '../../math'
import {Forge,Mat as M,q,Swarm} from '../../forge'
import type {Game} from '../../game'
import type {Pellicle} from './sim'
import type {Finish} from './finish'
import {Grid} from './grid'
import {outer,inner,shell,bore,pole} from './frame'
import surface from './shell.frag'

const contour=256
const east=V(pole.y,-pole.x,0).normalize()
const north=V().crossVectors(east,pole)
function atlas(x:number,y:number,r:number){
  return V().addScaledVector(east,r*Math.sin(x)*Math.cos(y))
    .addScaledVector(pole,r*Math.sin(y)).addScaledVector(north,r*Math.cos(x)*Math.cos(y))
}
function near(p:T.Vector3,margin:number){
  if(p.z<1174)return false
  return Math.atan2(Math.hypot(p.y,p.x),p.z)<bore(Math.atan2(p.y,p.x))+margin
}

function skin(finish:Finish,index:number){
  const external=index===0,scar=index===1
  const rows=scar?14:external?38:27
  const grid=new Grid().patch(contour,rows,(u,v,p,n,uv)=>{
    const a=tau*u,b=bore(a)
    if(scar){
      // Ruptured layers recede to slightly different depths. Preserve
      // the physical edge and leave the frame reaching over each gap.
      const seed=.0033*Math.sin(92*a+v*18)+.0038*Math.sin(81*a-v*21)
      const cut=.5*(bore(a-.036)+bore(a+.036))-b
      const step=.009*Math.sin(tau*5*v)+.008*Math.cos(37*a+v*17)
      const rip=b+Math.sin(Math.PI*v)*Math.max(-.006,step+.009+cut*.58+seed)
      shell(a,rip,inner+(outer-inner)*v,p)
    }else{
      const end=external?Math.PI:Math.PI-.372
      const f=v*rows
      const polar=f<7?b+(.448-b)*f/7:.448+(end-.448)*(f-7)/(rows-7)
      shell(a,polar,external?outer:inner,p)
      n.copy(p).normalize().multiplyScalar(external?1:-1)
      uv.y=polar-b
    }
  },external)
  const mat=finish.material(surface,undefined,{
    uniforms:{...finish.uniforms,shellKind:{value:index}},
    side:scar?T.DoubleSide:T.FrontSide
  })
  const geo=grid.geometry(scar)
  // A second index range keeps every vertex along both edges of the
  // wound, even on a phone, while halving the intervening shell strips.
  const full=geo.index!.count
  const data=new Uint16Array(full+6*contour*Math.ceil(rows/2))
  data.set(geo.index!.array)
  let j=full
  for(let k=0;k<rows;k+=2){
    const skip=(contour+1)*Math.min(2,rows-k)
    for(let f=0;f<contour;f++){
      const i=k*(contour+1)+f,l=i+1+skip
      data[j++]=i
      data[j++]=external?l:i+1
      data[j++]=external?i+1:l
      data[j++]=i
      data[j++]=external?l-1:l
      data[j++]=external?l:l-1
    }
  }
  geo.setIndex(new T.BufferAttribute(data,1))
  const mesh=new T.Mesh(geo,mat)
  geo.setDrawRange(0,full)
  mesh.userData.full=full
  mesh.name=['Saint • armoured shell','Saint • wound','Saint • inner vault'][index]
  return mesh
}

function vault(frame:Forge,detail:Forge){
  const random=rng(3114)
  for(const k of [-6,-4,-3,-2,-1,0,1,2,3,4,5,6]){
    const lat=k/5.63, count=72
    const broad=k%3===0
    const high=broad?37:14,wide=broad?59:29
    const step=tau/count
    const chord=2*(outer+high)*Math.cos(lat)*Math.tan(step*.5)
    for(let j=0;j<count;j++){
      const a=step*(j+.5)
      const z=atlas(a,lat,1)
      const y=atlas(a+Math.PI*.5,0,1)
      const x=V().crossVectors(y,z)
      const rot=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z))
      const at=(l:number,t:number,h:number)=>z.clone().multiplyScalar(outer+h)
        .addScaledVector(x,l).addScaledVector(y,t)
      if(near(at(0,0,0),.114))continue
      const missing=random()>.939
      frame.box(M.Dark,at(0,0,2),V(wide*1.31,chord*1.03,12),rot)
      frame.box(k%2===0?M.Steel:M.Black,at(0,0,high*.43),V(wide,chord*1.01,high),rot)
      if(missing)continue
      frame.box(k%4===0?M.Brass:M.Alloy,at(0,0,high),V(wide*.74,chord*.96,high*.32),rot)
      if(k%2===0&&j%2===0)detail.box(M.Porcelain,at(-wide*.33,0,high*1.16),V(2,chord*.79,1.32),rot)
      if(j%9===0){
        detail.box(M.Black,at(0,0,high*1.23),V(wide*.66,26,high*.43),rot)
        detail.box(M.Amber,at(0,0,high*1.45),V(wide*.26,4,1.1),rot,.68)
      }
      // The fingers of the cooling crown extend past the silhouette.
      if(!broad||j%2===0||Math.cos(a)<-.27)continue
      const side=j%3?1:-1
      const len=random(48,167),h=high*.7+len
      const foot=at(side*wide*.47,-18,high*.46)
      const crown=at(side*(wide*.71+len*.26),37,h)
      frame.beam(foot,crown,18,M.Dark,'block',28)
      frame.beam(at(-side*wide*.4,11,high),crown,13,M.Steel,'block',19)
      frame.beam(at(0,-41,high*.61),at(0,18,h*.71),10,M.Brass)
      detail.beam(crown,at(side*(wide*.71+len*.26),37,h+19),3,M.Black)
      detail.beam(at(side*wide*.4,-14,high),at(side*wide*.64,42,h*.91),3.2,M.Gold)
      if(j%3===1){
        detail.beam(at(0,-23,high*.84),at(0,-11,h*1.37),5,M.Black)
        detail.box(M.Fire,at(0,-11,h*1.37),V(4,4,4),rot,.81)
      }
    }
  }
}

// Broken ribs, peeling thermal tile, and long service umbilicals are
// modelled individually. All end outside the flight clearance.
function rupture(frame:Forge,detail:Forge){
  const random=rng(899)
  const edge=(a:number,h:number,over:number)=>shell(a,bore(a)+over/outer,h)
  for(let k=0;k<128;k++){
    const a=k*tau/128,b=(k+1)*tau/128
    const c=(a+b)*.5
    const r=outer+random(1,11)
    const foot=edge(a,r,random(4,23))
    const end=edge(c,r+random(6,96),random(-12,27))
    const size=random(2,14)
    frame.beam(foot,end,size,M.Dark,'block',random(3,15))
    const flank=edge(c,r+random(1,23),random(42,112))
    frame.beam(foot,flank,random(6,21),k%4?M.Steel:M.Porcelain,'block',random(3,12))
    detail.beam(flank,edge(c,outer+6,136),random(1.8,6.8),M.Brass)
    if(k%4===1)frame.beam(foot,end.clone().add(V(2,5,18)),.84,M.Amber,'block',.67,.73)
    if(k%7===4){
      const lip=edge(a,r+97,57)
      frame.beam(edge(a-.017,r+5,89),lip,9,M.Black,'block',19)
      frame.beam(edge(a-.014,r+9,87),lip,4,M.Steel)
      detail.beam(end,lip,1.1,M.Gold)
      detail.beam(edge(a+.012,r+91,48),edge(a+.012,r+103,43),2,M.Fire)
    }
    for(const layer of [2,5,8,11,14]){
      const height=inner+layer*(outer-inner)/14
      const start=edge(a,height,-5.6),finish=edge(b,height,-5.6)
      const wide=layer===8?6.5:2.7
      frame.beam(start,finish,wide,layer===5?M.Brass:M.Dark,'block',4)
      if(k%4===1||layer===8&&k%3!==0)
        detail.beam(edge(a,height,-8.2),edge(b,height,-8.2),1.04,layer<8?M.Cyan:M.Fire,'block',1,.51)
    }
    if(k%5===3){
      let p=edge(c,outer-11,-2)
      const tear=random(-13,13)
      for(let j=1;j<=11;j++){
        const s=j/11
        const v=edge(c+Math.sin(s*3.7)*.077,outer-11-s*random(151,161),-6+tear*Math.sin(s*3.63))
        detail.beam(p,v,1.48,M.Rib,'cable')
        p=v
      }
    }
  }
}

const loc=V(),size=V(),rotation=new T.Quaternion(),twist=new T.Quaternion()
export class Shell{
  root=new T.Group()
  outer=new T.Group()
  inner=new T.Group()
  private screens
  private rear:T.Group
  trim:T.Group
  breakage:T.Group
  fine:T.Group
  dust:Swarm
  flotsam
  constructor(finish:Finish){
    const frame=new Forge(finish.metal),trim=new Forge(finish.metal)
    const broken=new Forge(finish.metal),fine=new Forge(finish.metal)
    vault(frame,trim)
    rupture(broken,fine)
    this.trim=trim.bake('Saint • crown')
    this.breakage=broken.bake('Saint • fracture')
    this.fine=fine.bake('Saint • torn pipes')
    const rear=new Forge(finish.metal)
    frame.list=frame.list.filter(part=>{
      if(part.at.z>-538)return true
      rear.list.push(part)
      return false
    })
    this.rear=rear.bake('Saint • stern ribs')
    this.screens=[skin(finish,0),skin(finish,1),skin(finish,2)]
    this.outer.add(this.screens[0],frame.bake('Saint • ribs'),this.rear,this.trim)
    this.inner.add(this.screens[2])
    this.dust=new Swarm('wedge',finish.metal,219)
    const random=rng(1785)
    this.flotsam=Array.from({length:219},(_,i)=>{
      const a=random(0,tau),r=random(1372,i%4?1971:2466)
      const p=shell(a,bore(a)*random(.54,1.69),r)
      const scale=1+random()**3*13
      return {p,rot:q(random(0,6),random(-1,1),random(0,6)),s:V(scale*random(.36,1.11),scale*random(.8,2.23),scale*random(.12,.66)),
        rate:random(-.24,.24),mat:i%7===2?M.Ice:i%3?M.Dark:M.Steel}
    })
    this.root.add(this.outer,this.inner,this.screens[1],this.breakage,this.fine,this.dust)
  }
  update(g:Game,m:Pellicle,coarse:boolean,fracture:boolean){
    const r=g.pos.length()
    const passage=m.phase===7
    this.outer.visible=r>outer-.5&&!passage
    this.rear.visible=g.pos.z<r*.92
    this.inner.visible=m.inside||r<outer+24||g.pos.z>r*.48
    for(const [i,obj] of this.screens.entries()){
      const geo=obj.geometry,n=obj.userData.full
      const low=coarse||i===2&&g.pos.z>1750
      geo.setDrawRange(low?n:0,low?geo.index!.count-n:n)
    }
    this.trim.visible=!coarse
    this.screens[1].visible=fracture
    this.breakage.visible=fracture&&g.pos.z>-250
    this.fine.visible=fracture&&!coarse&&g.pos.z>519&&g.pos.z<2350
    this.dust.visible=g.pos.z>598
    if(!this.dust.visible)return
    const n=coarse?87:219
    this.dust.reset()
    for(let i=0;i<n;i++){
      const b=this.flotsam[i],a=b.rate*g.world
      loc.copy(b.p)
      loc.z+=22*Math.sin(a+i)
      loc.x+=6*Math.cos(a*.72)
      rotation.copy(b.rot).multiply(twist.setFromAxisAngle(Z,a))
      this.dust.draw(b.mat,loc,size.copy(b.s),rotation)
    }
    this.dust.push()
  }
}
