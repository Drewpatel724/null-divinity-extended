import * as T from 'three'
import {V,tau} from '../../math'
import {Forge,Mat as M,q} from '../../forge'
import type {Finish} from './finish'
import type {Game} from '../../game'
import type {Pellicle} from './sim'
import {Grid} from './grid'
import {valve} from './valve'
import {eye,face,pupil,lumen,outlet,current} from './frame'
import eyeShader from './eye.frag'
import depths from './current.frag'

const folding=`
varying vec3 vWorld,vNormal;
varying vec2 vUv;
uniform float awake;
void main(){
  float a=3.14159265*(uv.x-.5);
  float x=sin(a)*591.;
  float side=normal.x;
  float lip=cos(a);
  float crease=sin(.017*x+1.7)*14.+.011*x;
  float upper=429.*lip;
  float y=mix(mix(crease*lip,side*upper*.87,awake),side*upper,uv.y);
  float folds=sin(uv.y*28.+sin(a*9.)+side)*1.71+sin(a*88.+side)*.93;
  float z=-943.-.00042*(x*x+y*y)-21.+lip*(13.*sin(uv.y*3.14159265)+folds*smoothstep(.0,.04,uv.y));
  vec3 p=vec3(x,83.+y,z);
  vWorld=p;
  float bump=mix(1.,.4,awake)*sin(uv.y*26.+sin(a*9.)+side);
  vNormal=normalize(vec3(x*.00081,.00081*y+bump*.081*side,1.));
  vUv=uv;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`

function eyeMesh(finish:Finish){
  const body=new Grid().patch(156,31,(u,v,p,n)=>{
    const a=u*tau
    const r=151+842*v**1.41
    const shell=Math.sin(r*.097)*3+Math.sin(a*48+.003*r)*1.8
    p.set(r*Math.cos(a),eye.y+r*Math.sin(a),face(r)-56+shell)
    n.set(p.x*.00124,(p.y-eye.y)*.00124,1).normalize()
  },true)
  const lids=new Grid()
  for(const side of [-1,1]){
    lids.patch(119,21,(u,v,p,n)=>{
      p.set((u-.5)*1150,eye.y+v*side*448,eye.z-111)
      n.set(side,0,0)
    })
  }
  const lens=new T.CircleGeometry(163,90)
  lens.translate(0,eye.y,eye.z-59)
  const group=new T.Group()
  const part=(data:T.BufferGeometry,index:number,vertex?:string)=>{
    const mat=finish.material(eyeShader,vertex,{side:T.DoubleSide,
      uniforms:{...finish.uniforms,lensPart:{value:index}}})
    const mesh=new T.Mesh(data,mat)
    mesh.name=['Saint • iris','Saint • unfolding lids','Saint • listening glass'][index]
    group.add(mesh)
  }
  part(body.geometry(),0)
  part(lids.geometry(),1,folding)
  part(lens,2)
  return group
}

// A memory of the real threshold, just beyond the playable chamber.
// Its twelve arms and fourteen vanes move against the star behind them.
function mirage(finish:Finish){
  const frame=new Forge(finish.metal,216)
  frame.band(V(),53,7.1,12,M.Black,q(),56,.994)
  frame.band(V(0,0,5),53,4.1,3,M.Steel,q(),56,.92)
  frame.band(V(0,0,4),57,1.1,2,M.Gold,q(),56,.95)
  frame.band(V(0,0,6.7),52.7,.52,.57,M.Cyan,q(),56,.81)
  frame.band(V(0,0,-1),62,.59,1.4,M.Violet,q(),48,.86)
  for(let i=0;i<12;i++){
    const a=i*tau/12,rot=q(0,0,a)
    const p=(r:number,z:number)=>V(-r*Math.sin(a),r*Math.cos(a),z)
    frame.put('nail',M.Dark,p(64,0),V(5,34,8),rot)
    frame.put('jewel',M.White,p(65,4.1),V(.87,19,1.21),rot)
    frame.put('wedge',M.Brass,p(56,5.1),V(4,11,4),rot)
  }
  for(let i=0;i<14;i++){
    const a=i*tau/14
    const p=(r:number,z:number)=>V(-r*Math.sin(a),r*Math.cos(a),z)
    const rot=q(0,0,a+Math.PI+.17)
    frame.put('wedge',M.Steel,p(42,-.5),V(21,17,7),rot)
    frame.put('spire',M.Black,p(41,1),V(14,21,7.8),rot)
    frame.put('jewel',M.Violet,p(41,4),V(1.28,14,2.6),rot)
  }
  const iris=frame.bake('Saint • the threshold, remembered')
  iris.position.copy(outlet)
  iris.position.z-=14
  return iris
}

function passage(finish:Finish){
  const barrel=new Grid().patch(93,95,(u,v,p,n,uv)=>{
    const t=.042+v*.987
    current(t,p)
    const a=tau*u
    const rib=Math.cos(a*18+5.6*t)*1.91+Math.sin(t*111)*1.4
    const shoulders=Math.sin(tau*t)**8
    const r=lumen(t)+rib+3+shoulders*16
    n.set(-Math.cos(a),-Math.sin(a),rib*.153).normalize()
    p.x+=r*Math.cos(a)
    p.y+=r*Math.sin(a)
    uv.y=t
  })
  const far=new T.CircleGeometry(pupil+23,92)
  far.translate(0,outlet.y,outlet.z-29)
  const group=new T.Group()
  for(const [i,data] of [barrel.geometry(),far].entries()){
    const mat=finish.material(depths,undefined,{side:T.DoubleSide,uniforms:{...finish.uniforms,farSide:{value:i}}})
    const mesh=new T.Mesh(data,mat)
    mesh.name=i?'Saint • remembered sky':'Saint • gaze'
    group.add(mesh)
  }
  group.add(valve(finish,0),valve(finish,1))
  return group
}

export class Eye{
  root=new T.Group()
  private current
  private mirage
  constructor(finish:Finish){
    this.current=passage(finish)
    this.mirage=mirage(finish)
    this.current.add(this.mirage)
    this.root.add(eyeMesh(finish),this.current)
  }
  update(g:Game,m:Pellicle){
    this.root.visible=m.inside||g.pos.z>711
    this.mirage.rotation.z=g.world*.027
    this.mirage.visible=m.passage>.2
    this.current.visible=m.phase===7||m.inside&&g.age===2&&m.awake>.08
  }
}
