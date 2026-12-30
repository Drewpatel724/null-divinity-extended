import * as T from 'three'
import { V,Y,Z,smooth,tau } from './math'
import { Forge,Mat as M,Swarm,q,spin } from './forge'
import type { Shared } from './sky'
import type { Game } from './game'
import type { Effects } from './fx'
import { sectors,rows,mantleRows,opening,witnesses,witnessLift } from './witness-contact'

// The skirt, two shoulder bands and eight weighted drops share a draw.
// Grid positions encode material and construction. UV.y measures distance
// down the cloth. Keep the diagonal in sync with Panel in witness-contact.
function textile(columns:number,height:number){
  const vertex:number[]=[],uv:number[]=[],index:number[]=[]
  function add(x:number,y:number,z:number,u:number,v:number){
    const i=vertex.length/3
    vertex.push(x,y,z);uv.push(u,v)
    return i
  }
  function panel(cols:number,rows:number,side:number){
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const c=add(0,0,side,i/cols,j/rows)
      if(!i||!j)continue
      const d=c-1,b=c-cols-1,a=b-1
      index.push(d,a,c,a,b,c)
    }
  }
  panel(columns,height,0)
  for(const k of [-1,1])panel(2,mantleRows,k)
  for(let i=0;i<8;i++){
    const u=i/8
    // Every anchor coincides with an actual vertex on either grid.
    const at=(x:number,y:number,z=0)=>add(x,y,3+z,u,1)
    const p=at(-.012,0),q=at(.012,0),r=at(.009,.45),s=at(-.009,.45)
    index.push(p,q,s,q,r,s)
    const neck=at(0,.34),tip=at(0,1)
    const belt=[at(.065,.576),at(0,.576,.065),at(-.065,.576),at(0,.576,-.065)]
    for(let j=0;j<4;j++){
      const a=belt[j],b=belt[(j+1)%4]
      index.push(neck,a,b,a,b,tip)
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertex,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geometry.setIndex(index)
  return geometry
}

const robeVS=`
uniform float uTime,uDawn;
varying vec3 vWorld,vNormal,vWarp,vTex;
varying float vFold;
const float pi=3.14159265;
void main(){
  float f=uv.y, f2=f*f;
  float t=uTime*.37+instanceColor.g*33.;
  float kind=abs(position.z);
  float band=kind>.5&&kind<1.5?1.:0.;
  float k=position.z, width=2.*uv.x-1.;
  float wave=0.,swing=0.;
  float a=uv.x*2.*pi;
  if(band==1.){
    wave=.61*cos(.89*t-1.5*f+k)+.39*sin(1.53*t-2.16*f+2.*k);
    swing=f2*(.085+.135*uDawn)*wave;
    a=1.495*k-.244*f+.64*swing;
  }
  float sway=(.14+uDawn*.47)*f2;
  float twist=cos(2.*a+t);
  float u=a+f*.43+.58*sway*twist;
  float su=sin(u),cu=cos(u),flow=sin(u*3.+t*.67);
  float fold=.17*cos(12.*u)+.073*sin(17.*a+f*3.8);
  float drape=sin(pi*f);
  float flare=1.78+uDawn*1.3;
  float r=1.44-.99*f+.58*(.44*drape+.21*sin(3.*pi*f))+f2*f*flare;
  float across=0.;
  float height=.71*cu+sway*flow;
  if(band==1.){
    float w=.072*(1.-f)+.234*sqrt(max(0.,drape));
    across=width*w;
    r+=.39+.218*drape+.17*swing+(1.-abs(width))*.12*w/.27;
    height+=-.47*f+.11*wave;
  }else{
    r+=fold;
    height+=.79*fold;
  }
  vec3 p=vec3(r*su+across*cu+sway*1.3*cos(t+4.*f),
    5.03-9.2*f+f2*height+across*.21*wave,
    r*.73*cu-across*su-f2*(.7+1.7*sway));
  vec3 n=vec3(su,0.,cu),warp=vec3(0,-1,0);
  if(kind<.5){
    // The analytic differential keeps the fine pleats smooth on the
    // small display grid as well as on the larger cinematic surface.
    float ds=2.*f*(.14+.47*uDawn);
    vec2 du=vec2(1.-1.16*sway*sin(2.*a+t),.43+.58*ds*twist);
    vec2 dfold=-2.04*sin(12.*u)*du+vec2(1.241,.2774)*cos(17.*a+3.8*f);
    vec2 dr=dfold+vec2(0.,-.99+.58*pi*(.44*cos(pi*f)+.63*cos(3.*pi*f))+3.*f2*flare);
    vec2 dx=su*dr+r*cu*du;
    dx.y+=1.3*(ds*cos(t+4.*f)-4.*sway*sin(t+4.*f));
    vec2 dy=f2*((-.71*su+3.*sway*cos(u*3.+t*.67))*du+.79*dfold);
    dy.y+=-9.2+2.*f*height+f2*ds*flow;
    vec2 dz=.73*(cu*dr-r*su*du);
    dz.y-=2.*f*(.7+1.7*sway)+1.7*f2*ds;
    warp=vec3(dx.y,dy.y,dz.y);
    n=cross(warp,vec3(dx.x,dy.x,dz.x));
  }else if(kind>1.5){
    // Small metal plummets trail the hem's motion. Their lengths and
    // periods alternate. Gravity keeps every drop below its anchor.
    float span=.52+.126*cos(4.*a);
    float lag=1.76*t+.61*cos(4.*a)+a;
    vec2 angle=(.079+.117*uDawn)*vec2(sin(lag),cos(.87*lag));
    float depth=position.z-3.;
    float h=span*position.y;
    p+=vec3(cu*position.x+su*depth+h*angle.x,-h*(1.-.5*dot(angle,angle)),
           -su*position.x+cu*depth+h*angle.y);
  }
  mat4 m=modelMatrix*instanceMatrix;
  vec4 world=m*vec4(p,1.);
  vTex=vec3(uv.x,kind>1.5?position.y:f,kind>1.5?2.:band);
  vFold=fold;
  vWorld=world.xyz;
  vNormal=normalize(mat3(m)*n);
  vWarp=normalize(mat3(m)*warp);
  gl_Position=projectionMatrix*viewMatrix*world;
}`

const robeFS=`
varying vec3 vWorld,vNormal,vWarp,vTex;
varying float vFold;
uniform float uDawn;
uniform vec3 uEye;
uniform sampler2D uNoise;
const float tau=6.2831853;
float line(float d,float w,float aa){
  return 1.-smoothstep(max(0.,w-aa),w+aa,abs(d));
}
float period(float x){return abs(fract(x+.5)-.5);}
void main(){
  vec3 view=uEye-vWorld;
  vec3 v=normalize(view);
  vec3 plane=normalize(cross(dFdx(vWorld),dFdy(vWorld)));
  vec3 n=normalize(vNormal);
  if(dot(n,v)<0.)n=-n;
  float f=vTex.y;
  float panel=vTex.x*12.;
  vec2 pixel=max(fwidth(vec2(panel,f)),vec2(.00001));
  float close=1.-smoothstep(.036,.129,pixel.x);
  float ax=min(.18,pixel.x*.55),ay=min(.036,pixel.y*.55);
  vec3 light=normalize(vec3(.34,.28,-1.));
  if(vTex.z>1.5){
    // Only the suspended thread and its small weight can drift through
    // the eye. Let those filaments dissolve as they touch the visor.
    float mist=smoothstep(.166,.43,length(view));
    if(mist<.999&&mist<fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))))discard;
    float glint=pow(max(0.,dot(reflect(-v,plane),light)),7.);
    vec3 brass=vec3(.71,.389,.102)*(.41+.66*abs(plane.y)+2.7*glint);
    brass+=vec3(1.17,.77,.31)*line(f-.577,.042,.024)*(.66+uDawn);
    gl_FragColor=vec4(brass,1.);
    return;
  }

  // One twelve-part dial runs around the garment. The sleeve band has
  // a single broad ridge. The inner silk has paired orphreys, an arched
  // border and a small engraved hour mark for each of the twelve folds.
  float band=vTex.z;
  float x=mix(period(panel),abs(2.*vTex.x-1.)*.5,band);
  float border=.89+.061*(1.-4.*x*x);
  float wavering=.065*sin(f*13.71)+.037*sin(f*28.41);
  float filigree=period(panel*4.+wavering);
  float thread=line(x,.016,ax)+.61*line(x-.049,.007,ax)*close;
  thread+=.21*line(filigree,.042,ax*3.)*close;
  float arc=line(f-border,.0045,ay+.072*ax);
  float hem=line(f-.968,.011,ay);
  float pin=line(f-.991,.0021,ay);
  float fill=smoothstep(border-.004,border+.004,f);
  float lace=period(panel*10.);
  float fringe=line(lace,.166,ax*8.)*line(f-.936,.012,ay)*fill*close;
  float emblem=abs(x-.252)+abs(f-.857)*2.94;
  float inlay=line(emblem-.143,.008,ax+2.*ay);
  float mark=line(emblem-.048,.019,ax+1.7*ay);
  float gild=max(max(arc,hem),max(.78*thread,max(pin*.93,fringe*.68)));
  gild=max(gild,(inlay*.83+mark*.76)*(.27+.73*close));
  vec2 stud=vec2(fract(panel+.5)-.5,(fract(f*36.+.5)-.5)*.55)/.046;
  float cap=length(stud);
  float bead=line(cap*.046,.046,ax+ay*13.)*close;
  gild=max(gild,bead);
  if(band>.5){
    n=plane;
    x=abs(vTex.x-.5);
    float key=period(9.*f);
    float notch=abs(x-.164)+key*.72;
    float crest=line(notch-.111,.023,ax*.32+ay*6.);
    gild=max(line(x-.42,.051,ax*.31),max(line(x,.061,ax*.32),crest*.85));
    gild=max(gild,.81*line(f-.882,.016,ay));
  }

  // Velvet shadows between the folds, glancing blue silk and a much
  // sharper reflected sky in the raised gold thread. Fade the weave at
  // its pixel footprint so that it never shimmers in the water mirror.
  vec2 fabric=vec2(panel,f*13.);
  vec3 fibres=texture2D(uNoise,fabric*vec2(.29,.047)).rgb-.5;
  float weft=cos(tau*(panel*27.+f*2.1+fibres.x*.027))*(1.-smoothstep(.01,.026,pixel.x));
  float warp=cos(tau*(f*218.+panel*.42))*(1.-smoothstep(.0014,.0034,pixel.y));
  float weave=weft*.45+warp*.19+weft*warp*.29;
  // At arm's length the over-under twill and two strands of each cord
  // resolve separately. Filter both at the footprint of their own yarn.
  float twill=1.-smoothstep(.183,.46,max(pixel.x*139.,pixel.y*1410.));
  float cord=1.-smoothstep(.0024,.0079,pixel.x);
  float braid=0.;
  if(twill>.001){
    vec2 yarn=vec2(panel*139.,f*1410.)+fibres.yz*.079;
    vec2 laid=cos(tau*yarn);
    float top=.5+.5*cos(.5*tau*(yarn.x+yarn.y));
    braid=mix(laid.x,laid.y,top)*twill;
    weave=weave*(1.-twill*.51)+braid*.74;
  }
  float rib=sin(tau*(panel*4.+wavering));
  float purl=sin(tau*(panel*11.-.31*f))*(1.-smoothstep(.024,.064,pixel.x));
  float tuck=exp2(-29.*x)+.74*exp2(-85.*abs(f-border));
  vec3 tangent=normalize(cross(vWarp,n));
  float relief=(.093*rib+.067*purl+.078*weave+.162*fibres.y)*close;
  relief+=.094*braid;
  n=normalize(n+tangent*relief);
  float facing=max(0.,dot(n,v)),rim=pow(1.-facing,2.7);
  float direct=max(0.,dot(n,light));
  vec3 r=reflect(-v,n);
  float strip=pow(1.-abs(r.y-.1)*.72,9.);
  float sheen=pow(max(0.,dot(r,light)),13.);
  float shadow=clamp(.77+1.42*vFold,.34,1.);
  vec3 silk=mix(vec3(.005,.014,.036),vec3(.033,.138,.205),shadow*shadow);
  silk*=.46+.62*direct+.22*strip+.39*fibres.x+.21*weave;
  silk*=1.-.24*tuck+.091*rib*close;
  silk+=vec3(.061,.17,.266)*(.72*rim+.3*sheen+.163*strip)*shadow;
  silk+=vec3(.023,.037,.061)*pow(max(0.,.5+.5*purl),5.)*close;
  silk+=vec3(.213,.143,.061)*sheen*shadow;
  silk*=1.-fill*.39;
  silk=mix(silk,vec3(.079,.036,.014)*(.53+.71*direct+.48*strip),band*.77);
  vec3 gold=mix(vec3(.42,.155,.031),vec3(.95,.59,.24),.49+.35*strip+.13*fibres.y);
  gold*=.21+.23*shadow+direct*.85+.48*rim+.23*uDawn+.23*weave+.39*strip;
  gold*=.83+.17*weft+.12*rib+.15*fibres.y;
  gold+=vec3(1.7,1.36,.76)*sheen;
  float flute=cos(tau*(panel*76.+.14*warp));
  float highlight=.89-.23*flute+.11*braid;
  if(band<.5&&cap<1.08){
    float roll=sqrt(max(0.,1.-cap*cap));
    highlight=.41+.7*roll-.28*stud.x+.29*stud.y-.41*line(cap-.71,.063,.037);
  }
  gold*=mix(1.,highlight,cord);
  vec3 c=mix(silk,gold,clamp(gild,0.,1.));
  c+=vec3(.87,.529,.178)*(.36+.82*uDawn)*max(hem*(1.-band),.17*mark*close);
  gl_FragColor=vec4(c,1.);
}`

function keeper(m:T.ShaderMaterial,witness=false){
  const f=new Forge(m)
  f.put('jewel',M.Black,V(0,3.25),V(2.89,5.9,2.46))
  f.put('shaft',M.Gold,V(0,5.13),V(.85,1.4,.85))
  f.put('nail',M.Black,V(0,6.2),V(1.56,2.31,1.56),q(0,0,Math.PI))
  f.put('jewel',M.White,V(0,6.09,.755),V(.078,1.36,.113))
  for(const k of [-1,1]){
    f.put('jewel',M.Porcelain,V(.38*k,6.22,.48),V(.69,2.19,.85),q(-.158,k*.39,k*-.157))
    f.put('jewel',M.Gold,V(.53*k,7.14,.33),V(.27,2.73,.34),q(-.11,0,k*-.17))
    // The two porcelain leaves cradle a narrow, unbroken line of light.
    f.beam(V(.044*k,6.568,.883),V(.619*k,7.241,.764),.096,M.Gold,'jewel')
    f.beam(V(.091*k,6.493,.859),V(.599*k,6.89,.837),.057,M.Brass,'jewel')
    f.beam(V(.204*k,5.351,.748),V(.522*k,6.451,.928),.066,M.Gold,'jewel')
    f.put('jewel',M.Gold,V(1.02*k,4.92,.37),V(2.38,1.65,1.9),q(-.091,.16*k,k*.37))
    f.put('jewel',M.Black,V(.55*k,3.54,1.14),V(1.16,4.04,1.07),q(-.07,.27*k,-k*.21))
    f.put('jewel',M.Amber,V(.49*k,3.79,1.64),V(.079,3.65,.16),q(-.086,.27*k,-k*.21))
    const shoulder=V(1.39*k,4.82,.46),elbow=V(2.16*k,2.31,.89)
    const wrist=witness?V(2.8*k,2.24,4.1):V(1.18*k,3.78,2.35)
    f.beam(shoulder,elbow,.95,M.Dark,'flute')
    f.beam(elbow,wrist,.58,M.Porcelain,'flute')
    f.put('gem',M.Gold,elbow,V().setScalar(.67))
    f.beam(elbow.clone().lerp(wrist,.088),elbow.clone().lerp(wrist,.208),.651,M.Brass,'flute')
    f.beam(elbow.clone().lerp(wrist,.771),elbow.clone().lerp(wrist,.874),.516,M.Steel,'flute')
    f.beam(V(k*.67,4.45,1.02),V(k*1.69,4.91,.85),.196,M.Steel,'jewel')
    f.put('nail',M.Gold,wrist,witness?V(.76,1.31,.34):V(.54,.78,.3),q(witness?1.28:.5,.29*k,.68*k))
    if(witness)for(let i=0;i<4;i++){
      const end=wrist.clone().add(V(k*(i-1.7)*.207,.39+.165*Math.sin(i),.75))
      f.beam(wrist,end,.13,M.Porcelain,'flute')
    }
  }
  f.put('jewel',M.Amber,V(0,4.33,1.64),V(.53,1.22,.46))
  f.put('wire',M.Amber,V(0,6.28,-.62),V().setScalar(4.6))
  if(witness){
    f.put('torus',M.Gold,V(0,6.28,-.81),V().setScalar(5.7))
    f.put('wire',M.White,V(0,6.28,-.84),V().setScalar(6.22))
    for(let j=0;j<41;j++){
      const b=tau*(j-20)/57
      f.put('jewel',j%2===0?M.Brass:M.Amber,V(-Math.sin(b)*3.49,6.28+Math.cos(b)*3.49,-.82),
        V(.072,j%5===0?2.94:.83,.19),spin(Z,b))
    }
  }
  return f
}

const focus=V(),glow=V(2.31,1.13,.24),axis=V(),center=V(),scale=V(),rotor=q(),orient=q()
const root=V(),joint=V(),end=V(),anchor=V(),bead=V(),weight=V()
const elbow=V(),wrist=V(),along=V(),cross=V(),out=V(),radial=V()
type Station=typeof witnesses[number]

// A second passes from bead to bead. The free hand anticipates each tug,
// the little weight follows, and only the host opens both palms. Narrow
// filaments taper out at the eye, independently of the solid gauntlets.
function countSeconds(mesh:Swarm,g:Game,w:Station,detail:number,dawn:number,lift:number){
  const t=g.world+w.seed*8
  const seconds=g.stage===9?g.harbourTime:0
  const initialBead=Math.floor(w.seed*12)
  const beat=seconds-Math.floor(seconds)
  const carry=Math.sin(Math.PI*beat)**4*smooth(0,.5,seconds)
  const phase=Math.floor(seconds)+smooth(.52,.88,beat)+initialBead
  const counter=12-Math.abs(12-phase%24)
  const sway=.037*Math.sin(t*1.29)+.076*carry
  const {s,p}=w
  rotor.setFromAxisAngle(Y,w.yaw)
  function link(a:T.Vector3,b:T.Vector3,width:number,mat:M,energy=1){
    center.lerpVectors(a,b,.5).multiplyScalar(s).applyQuaternion(rotor).add(p)
    center.y+=lift
    const distance=center.distanceTo(g.pos)
    const span=axis.subVectors(b,a).length()
    const thickness=s*width*detail*smooth(span*s*.42+.17,span*s*.45+.46,distance)
    if(thickness<.0006)return
    center.y-=lift
    scale.set(thickness,s*span*1.21,thickness)
    orient.setFromUnitVectors(Y,axis.normalize()).premultiply(rotor)
    mesh.draw(mat,center,scale,orient,.31,energy)
  }
  // The escapement sits just proud of the glowing chest aperture.
  // In the still Interval its needle rests halfway through a stroke.
  const pin=Math.sin(Math.PI*seconds)*.115
  root.set(0,4.729,1.861);joint.set(pin,4.096,1.943)
  link(root,joint,.059,M.Brass)
  end.copy(joint);end.y-=.136
  link(joint,end,.108,M.Black)
  for(let k=-1;k<=1;k+=2){
    root.set(.021*k,4.809,1.786);joint.set(.263*k,4.339,1.866)
    end.set(.014*k,3.827,1.813)
    link(root,joint,.057,M.Brass);link(joint,end,.057,M.Brass)
    // Six ridges above the slit in each side of the mask.
    for(let i=0;i<6;i++){
      const x=.091+.082*i,y=6.395+.053*i
      root.set(k*x,y,.869-.004*i)
      end.set(k*(x+.012),y-(i%3===0?.189:.114),.864-.005*i)
      link(root,end,i%3===0?.029:.018,i%3===0?M.Gold:M.Brass)
    }
    // Three nested edge plates below the gorget and a jaw hinge.
    for(let j=0;j<3;j++){
      root.set(k*(.931-.039*j),4.81-.138*j,1.272-.053*j)
      joint.set(k*(1.77-.07*j),5.11-.113*j,.823+.052*j)
      link(root,joint,.092,j===0?M.Gold:M.Brass)
    }
    root.set(.684*k,6.669,.456)
    joint.set(k*(.789+.041*Math.sin(t*1.11)),5.908,.487+sway*.31)
    end.set(k*(.801+.058*Math.sin(t*1.11-.153)),5.447,.473+sway*.52)
    link(root,joint,.043,M.Gold)
    link(joint,end,.098,M.Brass)
    // A shallow cage leaves the porcelain forearm visible between ribs.
    elbow.set(2.16*k,2.31,.89)
    if(w.central)wrist.set(2.8*k,2.24,4.1)
    else wrist.set(1.18*k,3.78,2.35)
    along.subVectors(wrist,elbow).normalize()
    out.set(k,0,0).addScaledVector(along,-k*along.x).normalize()
    cross.crossVectors(along,out)
    for(let i=0;i<4;i++){
      const angle=tau*i/4+.16*k
      radial.copy(out).multiplyScalar(Math.cos(angle)).addScaledVector(cross,Math.sin(angle))
      root.lerpVectors(elbow,wrist,.204).addScaledVector(radial,.281)
      joint.lerpVectors(elbow,wrist,.492).addScaledVector(radial,.302+.014*carry)
      end.lerpVectors(elbow,wrist,.792).addScaledVector(radial,.22)
      link(root,joint,.094,M.Dark)
      link(joint,end,.079,M.Brass)
    }
    if(w.central){
      for(let j=0;j<4;j++){
        root.set(k*(2.8+(j-1.7)*.207),2.63+.165*Math.sin(j),4.85)
        joint.copy(root)
        joint.x+=k*(j-1.7)*(.043+.07*dawn)
        joint.y+=.233+.117*Math.sin(j+.31*t)-dawn*.12
        joint.z+=.25+.119*dawn
        end.copy(joint);end.y+=.136+.057*Math.sin(t*.71+j);end.z+=.077+.09*dawn
        link(root,joint,.164,M.Porcelain)
        link(joint,end,.093,M.Gold)
      }
      root.set(2.58*k,2.294,4.198)
      joint.set(2.274*k,2.486,4.437)
      end.set(2.192*k,2.719,4.451+.12*dawn)
      link(root,joint,.23,M.Porcelain)
      link(joint,end,.165,M.Gold)
    }else{
      const curl=carry*(k*(counter-6)<0?.58:1)
      for(let j=0;j<4;j++){
        root.set((.90+j*.075)*k,4.056-j*.084,2.46)
        joint.set(k*(.675+.098*j),4.179-j*.065+.167*curl/(j+1),2.667+.063*Math.sin(j*.79))
        end.set(k*(.611+.106*j),4.032-j*.073+.217*curl/(j+1),2.779-.013*j)
        link(root,joint,.141,M.Porcelain)
        link(joint,end,.107,M.Gold)
        root.copy(joint);root.y-=.063;root.z-=.038
        link(root,joint,.102,M.Brass)
      }
      root.set(k*1.054,3.79,2.391)
      joint.set(k*.773,3.737,2.592)
      end.set(k*.738,3.88+sway*.44,2.721)
      link(root,joint,.177,M.Porcelain)
      link(joint,end,.136,M.Gold)
    }
  }
  if(w.central)return
  for(let i=0;i<=12;i++){
    const x=i/6-1,h=1-x*x
    const brightness=1-smooth(.063,1.07,Math.abs(counter-i))
    bead.set(.759*x,3.889+sway*.44-h*(.791+.064*Math.sin(t*1.6-.62*h)-brightness*.037),
      2.714+h*(.093+.083*Math.sin(t*1.451-h*.73)))
    if(i)link(anchor,bead,.042,M.Brass)
    anchor.copy(bead)
    const accent=i%3===0?.023:0
    root.copy(bead);root.y-=.064+accent
    end.copy(bead);end.y+=.064+accent
    link(root,end,.096+accent,brightness>.09?M.Amber:M.Gold,.28+brightness*(.82+.42*carry))
    if(i===6){
      weight.copy(root)
      weight.x+=.069*Math.sin(t*1.7-.63)
      weight.y-=.385+.027*Math.sin(t*1.66)
      weight.z+=.062*Math.cos(t*1.39)
      link(root,weight,.132,M.Gold)
    }
  }
}

// Keep only visible cloth instances, accounting for both the real eye
// and the reflected eye. The conservative cone includes asymmetric XR
// frusta. The reflection across the sea at -19.6 m reverses handedness.
function visibleCloth(u:Shared,lift:number){
  const eye=u.uEye.value,lens=u.uFocal.value,offset=u.uCenter.value
  if(lens.x<=0||lens.y<=0)return (1<<witnesses.length)-1
  const m=u.uLook.value.elements
  const fx=lens.x+Math.abs(offset.x),fy=lens.y+Math.abs(offset.y)
  const sx=Math.sqrt(1+fx*fx),sy=Math.sqrt(1+fy*fy)
  function sees(x:number,y:number,z:number,r:number){
    const d=-(x*m[6]+y*m[7]+z*m[8])
    return d>=-r&&Math.abs(x*m[0]+y*m[1]+z*m[2])<=d*fx+r*sx&&
      Math.abs(x*m[3]+y*m[4]+z*m[5])<=d*fy+r*sy
  }
  let bits=0
  for(let i=0;i<witnesses.length;i++){
    const {p,s}=witnesses[i],r=9*s+.42
    const x=p.x-eye.x,y=p.y+lift,z=p.z-eye.z
    if(sees(x,y-eye.y,z,r)||sees(x,-39.2-y-eye.y,z,r))bits|=1<<i
  }
  return bits
}

export class Witnesses{
  root=new T.Group()
  private readonly full=textile(sectors,rows)
  private compact?:T.BufferGeometry
  robes
  guests
  central
  readonly origins=witnesses
  private readonly hands:Swarm
  private readonly transforms=witnesses.map(({p,yaw,s})=>new T.Matrix4().compose(p,q(0,yaw),V().setScalar(s)))
  private shown=-1
  private nearMask=0
  private close?:T.InstancedMesh
  constructor(m:T.ShaderMaterial,u:Shared){
    const f=new Forge(m),b=keeper(m)
    const host=keeper(m,true).bake('Interval • keeper of the count')
    this.central=host
    for(const {p,yaw,s,central} of this.origins){
      if(central){
        host.position.copy(p);host.scale.setScalar(s)
      }else f.stamp(b,p,q(0,yaw),s)
    }
    this.guests=f.bake('Interval • council')
    const cloth=new T.ShaderMaterial({vertexShader:robeVS,fragmentShader:robeFS,uniforms:{...u},side:T.DoubleSide})
    this.robes=new T.InstancedMesh(this.full,cloth,this.origins.length)
    this.robes.frustumCulled=false
    this.robes.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.show((1<<witnesses.length)-1,0)
    this.hands=new Swarm('jewel',m,this.origins.length*104)
    this.hands.name='Interval • counting the seconds'
    this.root.add(host,this.guests,this.robes,this.hands)
  }
  private pack(mesh:T.InstancedMesh,mask:number){
    mesh.visible=!!mask
    if(!mask){mesh.count=0;return}
    const c=new T.Color()
    let draw=0
    for(let i=0;i<witnesses.length;i++)if(mask&(1<<i)){
      mesh.setMatrixAt(draw,this.transforms[i])
      mesh.setColorAt(draw++,c.setRGB(1,witnesses[i].seed,1))
    }
    mesh.count=draw
    mesh.instanceMatrix.needsUpdate=true
    mesh.instanceColor!.needsUpdate=true
  }
  private show(mask:number,near:number){
    if(this.shown===mask&&this.nearMask===near)return
    this.shown=mask
    this.nearMask=near
    this.pack(this.robes,mask&~near)
    if(near&&!this.close){
      this.close=new T.InstancedMesh(this.full,this.robes.material,witnesses.length)
      this.close.frustumCulled=false
      this.close.instanceMatrix.setUsage(T.DynamicDrawUsage)
      this.root.add(this.close)
    }
    if(this.close)this.pack(this.close,near)
  }
  update(g:Game,fx:Effects){
    const lift=witnessLift(g)
    const t=g.world,dawn=opening(g),coarse=fx.shared.uCoarse.value>.5
    // Compact cloth samples each of the 17 fine pleats twice around.
    // Keep the exact contact grid for any figure close enough to touch.
    this.robes.geometry=coarse?(this.compact??=textile(40,10)):this.full
    const visible=visibleCloth(fx.shared,lift)
    let near=0
    this.hands.reset()
    this.root.position.y=lift
    this.origins.forEach(({p,s},i)=>{
      focus.copy(p);focus.y+=s*9+lift
      fx.point(focus,glow,1.7*s,.68+.23*Math.cos(t*1.83+i*3.51))
      if(!(visible&(1<<i)))return
      const range=g.pos.distanceTo(p)/s
      if(coarse&&range<14.6)near|=1<<i
      const detail=coarse?smooth(24,14,range):smooth(35,21,range)
      if(detail>0)countSeconds(this.hands,g,this.origins[i],detail,dawn,lift)
    })
    this.show(visible,near)
    const links=this.hands
    links.visible=links.count>0
    if(links.visible){
      links.instanceMatrix.clearUpdateRanges()
      links.instanceMatrix.addUpdateRange(0,links.count*16)
      links.instanceColor!.clearUpdateRanges()
      links.instanceColor!.addUpdateRange(0,links.count*3)
      links.push()
    }
  }
}
