import * as T from 'three'
import {Shared} from './sky'
import {Effects} from './fx'
import {Game} from './game'
import {V,rng} from './math'
import {q} from './forge'
import fragmentShader from './shaders/vapor.frag'

const vertexShader=`
uniform vec3 uEye;
varying vec3 vLocal,vOrigin,vHue,vStorm;
uniform vec3 uStorm;
void main(){
  mat4 m=modelMatrix*instanceMatrix;
  vec3 c=m[3].xyz;
  vec3 w=vec3(dot(m[0].xyz,m[0].xyz),dot(m[1].xyz,m[1].xyz),dot(m[2].xyz,m[2].xyz));
  vOrigin=(uEye-c)*mat3(m)/w;
  vStorm=(uStorm-c)*mat3(m)/w;
  vLocal=position;
  vHue=instanceColor;
  gl_Position=projectionMatrix*viewMatrix*m*vec4(position,1.);
}`

const banks=[
  // center, semi axes, roll, color
  [-266,110,-380,163,58,108,.15,.071,.25,.49],
  [301,118,-344,196,61,108,-.21,.109,.205,.38],
  [-268,-135,-164,212,56,102,.34,.48,.148,.069],
  [145,-146,-253,313,85,161,-.26,.061,.175,.57],
  [413,-43,-621,169,41,169,.14,.316,.089,.15],
  [-100,298,217,361,69,134,.043,.027,.131,.29],
  [-263,-104,259,264,72,148,.274,.188,.09,.24],
  [-577,252,-899,416,77,115,.16,.158,.297,.51],
  [674,-119,44,197,103,355,.23,.37,.12,.061],
  [83,90,-1037,169,45,90,.28,.46,.24,.088]
]
const paths=[
  [V(-267,191,-491),V(-114,103,-341)],
  [V(357,206,-356),V(468,57,-442)],
  [V(93,-156,-202),V(253,-105,-117)],
  [V(-394,277,431),V(-250,176,352)]
]
const icy=V(.39,1.23,3.54),bright=V(1.47,2.05,3.21)
const current=V(),prev=V(),last=V()
export class Weather {
  clouds
  constructor(public u:Shared){
    const m=new T.ShaderMaterial({
      uniforms:{...u},vertexShader,fragmentShader,depthWrite:false,transparent:true,
      blending:T.AdditiveBlending,side:T.BackSide
    })
    const clouds=this.clouds=new T.InstancedMesh(new T.SphereGeometry(1.066,14,10),m,banks.length)
    clouds.renderOrder=1
    const matrix=new T.Matrix4()
    for(const [i,[x,y,z,w,h,d,a,r,g,b]] of banks.entries()){
      clouds.setMatrixAt(i,matrix.compose(V(x,y,z),q(.02,0,a),V(w,h,d)))
      clouds.setColorAt(i,new T.Color(r,g,b))
    }
    clouds.computeBoundingSphere()
  }
  update(g:Game,fx:Effects,coarse:boolean){
    this.clouds.visible=!g.beyond&&!coarse
    this.u.uThunder.value=0
    if(g.beyond||g.age!==1)return
    const t=g.world+2.36
    const id=Math.floor(t/5.42),at=t-id*5.42
    const flash=(s:number,w:number)=>Math.exp(-Math.abs(at-s)*w)
    const k=(flash(4.14,17)+flash(4.42,38)*.53+flash(4.6,10)*.73)*(.29+.71*g.motion)
    if(k<.014)return
    const [a,b]=paths[(id%4+4)%4]
    this.u.uStorm.value.copy(a).lerp(b,.58)
    this.u.uThunder.value=k
    const rand=rng(396+id*132+Math.floor(at*14))
    for(let j=0;j<3;j++){
      prev.copy(a)
      for(let i=1;i<=59;i++){
        const f=i/59,r=Math.sin(f*Math.PI)
        current.lerpVectors(a,b,f)
        current.x+=r*(11*Math.sin(f*14)+rand(-4.1,4.4))
        current.y+=r*(16*Math.sin(f*9.41)+rand(-3.4,3.4))
        current.z+=r*(14*Math.cos(f*7)+rand(-1,4))
        fx.line(prev,current,icy,k*1.3)
        fx.point(current,bright,9,k*.41)
        if(j===0&&i%8===0){
          last.copy(current).add(V(rand(-14,13),rand(-37,6),rand(-16,13)))
          fx.line(current,last,icy,k*.8,0)
        }
        prev.copy(current)
      }
    }
    fx.point(this.u.uStorm.value,icy,109,.84*k)
  }
}
