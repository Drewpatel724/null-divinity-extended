import * as T from 'three'
import {V} from '../../math'

type Point=T.Vector3

// Cut from a metallic thermal blanket. The separate layers of the reverse
// folds catch the light as the head, two wings and tail turn past the eye.
export function pattern(){
  const positions:number[]=[],corners:number[]=[],foil:number[]=[]
  const tri=(a:Point,b:Point,c:Point,shade:number,wing=0)=>{
    for(const p of [a,b,c]){
      positions.push(p.x,p.y,p.z)
      foil.push(shade,wing)
    }
    corners.push(1,0,0, 0,1,0, 0,0,1)
  }
  const breast=V(-.077,.015,0),rump=V(.078,.009,0)
  const crown=V(-.009,.055,0),keel=V(-.004,-.044,0)
  const head=V(-.133,.146,0),bill=V(-.186,.087,.003)
  const tail=V(.195,.099,0)
  for(const side of [-1,1]){
    const p=(x:number,y:number,z:number)=>V(x,y,z*side)
    const hinge=p(.004,.007,.046)
    tri(breast,crown,hinge,.79)
    tri(crown,rump,hinge,.68)
    tri(keel,hinge,breast,.59)
    tri(keel,rump,hinge,.42)
    const nape=p(-.104,.118,.009),gullet=p(-.14,.118,.007)
    tri(head,nape,breast,1.14)
    tri(head,breast,gullet,.91)
    tri(nape,breast,p(-.009,-.037,.006),.66)
    tri(nape,p(-.009,-.037,.006),p(-.063,.052,.009),.94)
    tri(head,bill,gullet,1.03)
    tri(gullet,bill,p(-.126,.111,.008),.45)
    const vent=p(.044,-.017,.016)
    tri(rump,vent,tail,.96)
    tri(tail,vent,p(.052,.022,.012),.67)
    tri(keel,vent,rump,.37)
    // Two long pleats and a doubled-under hem. At the root the paper
    // pinches shut around the keel, leaving the outer edges free to flex.
    const tip=p(.011,.137,.192),fold=p(-.005,.064,.083)
    const edge=p(.068,.026,.055)
    tri(breast,tip,fold,1.09,side)
    tri(breast,fold,keel,.87,side)
    tri(fold,tip,edge,.91,side)
    tri(fold,edge,keel,.74,side)
    tri(keel,edge,rump,.48,side)
    tri(rump,edge,tip,.64,side)
    tri(keel,p(-.056,.034,.053),tip,.73,side)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('corner',new T.Float32BufferAttribute(corners,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(foil,2))
  return geo
}

const vertexShader=`
attribute vec3 corner;
uniform float uFold;
varying vec3 vWall,vPaper,vCorner,vEye;
varying vec2 vFoil;
void main(){
  vec3 p=position;
  float f=uFold*uv.y*smoothstep(0.,.16,abs(p.z));
  p.yz=mat2(cos(f),sin(f),-sin(f),cos(f))*p.yz;
  vPaper=position;
  vFoil=uv;
  vCorner=corner;
  vWall=mat3(modelMatrix)*p;
  vEye=cameraPosition-modelMatrix[3].xyz-vWall;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`
const fragmentShader=`
varying vec3 vWall,vPaper,vCorner,vEye;
varying vec2 vFoil;
float mark(vec2 p){
  vec2 w=abs(p);
  return min(w.x*2.5+w.y,w.y*3.5+w.x*1.25);
}
void main(){
  vec3 eye=normalize(vEye);
  vec3 n=normalize(cross(dFdx(vWall),dFdy(vWall)));
  if(dot(n,eye)<0.)n=-n;
  vec2 uv=vec2(vPaper.x+vPaper.y*.29,vPaper.z+vPaper.y*.71);
  // Shallow wrinkles in the foil break up broad highlights.
  vec2 a=uv*vec2(302.,459.);
  float close=1.-smoothstep(2.,6.,length(fwidth(a)));
  float wrinkle=.57*sin(a.x+1.87*sin(a.y*.4))+.43*sin(a.y-2.7*a.x);
  n=normalize(n+.036*wrinkle*close*vec3(.67,.83,-.53));
  vec3 r=reflect(-eye,n);
  float strip=abs(dot(r,vec3(.162,.89,.423))+.17);
  float bounce=max(0.,dot(r,vec3(-.81,.41,.416)));
  float sky=pow(.5+.5*r.y,2.);
  vec3 radiance=vec3(.731,.645,.421)*(.084+.197*max(0.,n.y));
  radiance+=vec3(1.12,1.18,1.39)*(.469*sky+.447*exp(-strip*5.));
  radiance+=vec3(2.73,3.1,3.74)*exp(-64.*strip);
  radiance+=vec3(3.15,2.34,1.46)*pow(bounce,17.);
  vec3 gold=vec3(1.07,.442,.063);
  vec3 color=gold*(radiance+.102)*vFoil.x;
  color*=.916+.084*wrinkle*close;
  // Three little blue stars drawn in marker on one wing.
  vec2 z=vec2(vPaper.x+.003,abs(vPaper.z)-.106)*73.;
  float ink=min(mark(z),min(mark((z-vec2(-1.54,1.78))*1.41),mark((z-vec2(.84,2.62))*1.84)));
  float aa=max(.016,.52*length(fwidth(z)));
  float pigment=(1.-smoothstep(.95-aa,.95+aa,ink))*(1.-smoothstep(1.,2.,aa));
  color=mix(color,vec3(.012,.037,.086),pigment*.976*step(.5,abs(vFoil.y)));
  vec3 d=vCorner/max(fwidth(vCorner),vec3(.0001));
  float edge=min(d.x,min(d.y,d.z));
  float line=1.-smoothstep(.04,.883,edge);
  color*=1.-.214*close*exp(-abs(edge-1.17)*4.);
  color=mix(color,vec3(1.54,.849,.291),line*(.22+.291*close));
  gl_FragColor=vec4(color,1.);
}`

export class Origami extends T.Mesh<T.BufferGeometry,T.ShaderMaterial> {
  constructor(){
    super(pattern(),new T.ShaderMaterial({
      vertexShader,fragmentShader,side:T.DoubleSide,uniforms:{uFold:{value:0}}
    }))
    this.name='Aster • The paper bird'
  }
  fold(amount:number){this.material.uniforms.uFold.value=amount}
}
