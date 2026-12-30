import * as T from 'three'
import type {Effects} from '../../fx'
import type {Game} from '../../game'
import {V,rng,tau} from '../../math'
import type {Pellicle} from './sim'
import type {Finish} from './finish'
import {Grid} from './grid'
import {ice,gold} from './frame'
import {body,islands,unfold} from './canopy'
import shader from './garden.frag'

const sway=`
uniform float uTime,awake;
varying vec3 vWorld,vNormal;
varying vec2 vUv;
void main(){
  vec3 p=(modelMatrix*vec4(position,1.)).xyz;
  float type=floor(uv.x);
  float beat=sin(uTime*.614+p.x*.0034+p.y*.0081);
  if(type>2.5){
    p.y-=uv.y*uv.y*(49.+21.*awake);
    p.x+=uv.y*uv.y*beat*11.;
    p.z+=uv.y*(uv.y*7.-6.)*beat;
  }else if(type>1.5){
    p.x+=uv.y*(2.+1.71*awake)*beat;
    p.y+=uv.y*beat*3.;
  }
  vUv=uv;
  vNormal=mat3(modelMatrix)*normal;
  vWorld=p;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`
function leaves(grid:Grid,base:T.Vector3,side:number,height:number,random:ReturnType<typeof rng>){
  const bend=random(-.36,.36),lean=random(.15,.77)
  const at=(v:number,p=V())=>p.set(-height*v,height*side*v*(lean+.28*v),height*v*(bend+.31*v)).add(base)
  grid.patch(1,8,(u,v,p,_n,uv)=>{
    at(v,p).z+=(u-.5)*3.1
    uv.set(1+.99*u,v)
  })
  for(let j=0;j<6;j++)for(const sign of [-1,1]){
    const leaf=at(.14+j*.154)
    const size=height*random(.24,.48)*(1-.073*j)
    grid.patch(2,2,(u,v,p,_n,uv)=>{
      const s=(.017+.983*Math.sin(Math.PI*v))*size
      p.set(-v*size*.94+(u-.5)*s*.41,side*(v*size*.53+(u-.5)*.34*s),v*size*sign)
      p.x-=s*.18
      p.add(leaf)
      uv.set(2+u*.99,v)
    })
  }
  return at(1)
}

function orchard(seed:number,length:number,width:number,mat:T.ShaderMaterial){
  const random=rng(seed),core=new Grid(),boughs=new Grid()
  for(const side of [-1,1]){
    core.patch(9,21,(u,v,p,_n,uv)=>{
      body(v,2*u-1,length,width,p)
      const arc=Math.sin(Math.PI*u)
      p.x+=arc*(17*side+3.7*Math.cos(17*v))
      uv.set(.999*u,v)
    },side<0)
  }
  const buds:T.Vector3[]=[]
  for(const side of [-1,0,1]){
    const spine=side*.98
    core.patch(5,22,(u,v,p,_n,uv)=>{
      body(v,spine,length,width,p)
      const r=(side===0?9:5.9)*(1.15-.43*v)
      p.x+=r*Math.cos(u*tau)-(side?0:17.5)
      p.y+=r*Math.sin(u*tau)
      uv.set(1+.999*u,v)
    })
  }
  for(const side of [-1,1]){
    for(let j=0;j<8;j++){
      const v=random(.117,.184)+.093*j
      const base=body(v,side*random(.64,.99),length,width)
      base.x-=8
      const bud=leaves(boughs,base,side,random(38,77),random)
      buds.push(bud)
    }
    for(let j=0;j<9;j++){
      const v=.13+.091*j
      const base=body(v,side*random(.37,.91),length,width)
      const height=random(73,243)
      const twist=random(0,tau)
      boughs.patch(3,10,(u,t,p,_n,uv)=>{
        // The tip tapers into a drop. Leave a finite end ring so its
        // normals remain well defined, even at close range in stereo.
        const drop=Math.exp(-((t-.896)**2)*274)
        const r=.14+2.1*(1-t)+drop*3.78
        const curl=t*6.4+twist,wave=height*t*(1-.44*t)
        p.set(-height*(.81*t-.32*t*t),side*.59*wave,
          Math.sin(curl)*15.+t*height*.41)
        p.x+=r*Math.cos(u*tau)+13*Math.sin(t*4.61)-6*Math.cos(curl)
        p.y+=r*Math.sin(u*tau)*.57
        p.z+=r*Math.sin(u*tau)
        p.add(base)
        uv.set(3+u*.99,t)
      })
    }
  }
  const leavesMesh=new T.Mesh(boughs.geometry(true),mat)
  const bark=new T.Mesh(core.geometry(true),mat)
  const root=new T.Group()
  root.add(leavesMesh,bark)
  return {root,leavesMesh,buds}
}
const point=V(),tone=V()
export class Garden{
  root=new T.Group()
  private islands
  constructor(finish:Finish){
    const mat=finish.material(shader,sway,{side:T.DoubleSide})
    this.islands=islands.map(({length,width,origin},i)=>{
      const data=orchard(326+i,length,width,mat)
      data.root.name='Saint • suspended garden '+(i+1)
      data.root.position.copy(origin)
      this.root.add(data.root)
      return data
    })
  }
  update(g:Game,m:Pellicle,fx:Effects,coarse:boolean){
    this.root.visible=g.pos.z<1487&&g.pos.z>-1340
    if(!this.root.visible)return
    for(const [i,tree] of this.islands.entries()){
      const land=tree.root
      const wave=unfold(i,m.awake,land.quaternion)
      tree.leavesMesh.visible=!coarse||land.position.distanceToSquared(g.pos)<1520*1520
      if(!tree.leavesMesh.visible)continue
      tone.lerpVectors(ice,gold,wave)
      for(const [j,bud] of tree.buds.entries()){
        point.copy(bud).applyQuaternion(land.quaternion).add(land.position)
        const beat=.73+.27*Math.cos(g.world*1.72+i*13+j)
        fx.point(point,tone,9.71,beat*(.11+.59*wave))
      }
    }
  }
}
