import * as T from 'three'
import {Form} from '../../harbour-form'
import {q} from '../../forge'
import {V,Y,tau,smooth,clamp} from '../../math'
import type {FrameContext} from '../types'
import {livery,Paint as M,Yard} from './yard'
import {opening,firstKnock,secondKnock} from './ward'

const sides=[-1,1]
const {x:width}=opening
const center=1.278
const paneW=.947,paneH=.398
export const honey=V(2.64,.89,.126),blue=V(.055,1.669,3.17),rose=V(3.01,.141,.028)

// A double skinned transfer lock on the port ward. The service mouth is
// recessed. The shutter tracks continue behind its two ceramic cheeks.
function housing(ctx:FrameContext){
  const f=new Yard(303)
  f.skin([[-4.03,0,.637,1.98,1.53],[-2.39,0,.531,2.098,1.536],
    [-1.08,0,.531,2.036,1.514],[-.871,0,.531,1.874,1.412]],M.Nickel,M.Rib,.86)
  f.box(V(0,0,-.822),2.15,1.21,.118,M.Night)
  f.box(V(0,center,-.727),2.02,.886,.245,M.Night)
  for(const sign of sides){
    const box=(x:number,y:number,z:number,w:number,h:number,d:number,id:M,brightness=1)=>
      f.box(V(x*sign,y,z),w,h,d,id,brightness)
    box(1.49,.025,-.446,.916,1.76,.826,M.Enamel)
    box(1.414,1.317,-.556,.936,1.132,.953,M.Nickel)
    box(1.884,.477,-.308,.199,2.983,.749,M.Rib)
    box(1.869,.453,.089,.071,2.973,.043,M.Gold)
    for(const y of [-.778,.73,1.825]){
      box(1.884,y,.087,.237,.16,.127,M.Nickel)
      box(1.884,y,.154,.077,.077,.024,M.Night)
      box(1.884,y,.171,.05,.052,.023,M.Gold)
    }
    box(1.392,1.321,-.071,.615,.989,.138,M.Enamel)
    box(1.376,1.624,.009,.39,.228,.079,M.Night)
    for(let j=0;j<3;j++)box(1.376,1.559+.064*j,.047,.319,.027,.029,j===1?M.Gold:M.Amber,.36)
    box(1.454,.026,-.028,.624,1.27,.122,M.Night)
    box(1.428,-.456,.044,.481,.215,.087,M.Rib)
    for(let j=0;j<5;j++)box(1.273+.08*j,-.479,.088,.05,.151,.027,j<3?M.Enamel:M.Nickel)
    box(1.436,.454,.044,.421,.11,.056,M.Rib)
    box(1.436,.454,.086,.361,.054,.035,M.White,.46)
    for(const [r,z,id] of [[.204,.093,M.Rib],[.154,.148,M.Gold],[.112,.17,M.Night],[.061,.201,M.Nickel]]){
      f.cylinder(V(1.375*sign,1.143,z-.105),V(1.375*sign,1.143,z),r,r*.937,8,id)
    }
    box(1.375,1.143,.225,.252,.025,.088,M.Enamel)
    // Pressure flanges, ceramic gaskets and the cavity's indicator combs.
    box(width+.058,0,-.254,.113,1.437,.676,M.Rib)
    box(width+.081,0,.103,.059,1.458,.037,M.Gold)
    box(.995,center,-.223,.098,.976,.574,M.Rib)
    box(.994,center,.084,.029,.895,.028,M.Gold)
    for(let j=0;j<5;j++){
      box(width,-.023,-.253-.119*j,.027,1.08,.049,M.Oxide)
      box(.994,center-.341+j*.171,.104,.059,.052,.023,M.Nickel)
    }
    for(const y of [-.807,.669,1.829]){
      for(let j=0;j<4;j++)box(.236+.391*j,y,.081,.037,.049,.038,M.Night)
    }
    for(let j=0;j<5;j++){
      const a=V((.749+j*.183)*sign,-.969,.074)
      f.beam(a,a.clone().add(V(.098*sign,.146,0)),.096,j%3?M.Gold:M.Rib,.026)
    }
  }
  for(const [y,h] of [[-.808,.476],[.725,.31],[1.869,.386]]){
    f.box(V(0,y,-.449),2.077,h,.89,M.Rib)
    f.box(V(0,y,.019),2.372,h*.714,.084,M.Enamel)
    f.box(V(0,y-h*.376,.049),2.288,.043,.047,M.Gold)
  }
  for(const y of [-.679,.622]){
    f.box(V(0,y,.063),2.261,.124,.113,M.Night)
  }
  f.box(V(0,1.87,.081),1.801,.17,.056,M.Nickel)
  for(let j=-3;j<=3;j++)f.box(V(j*.23,1.87,.117),.168,.046,.024,j?M.Gold:M.White,.39)
  f.box(V(0,-.888,.076),1.251,.128,.054,M.Rib)
  for(let i=0;i<9;i++)f.box(V((i-4)*.103,-.888,.111),.057,.026,.018,i===4?M.White:M.Gold,.62)
  return f.mesh('Aster • Transfer lock',livery(ctx))
}

enum Part {Frame,Seal,Led,Wall,Sleeve,Cuff,Gauntlet,Pad,Rubber,Steel,Brass}

// The convex inspection port magnifies the child's left glove. Follow
// Aster's pressure-glove pattern in its flattened pose. The five contacts
// under the frost are in lock coordinates, independent of the cuff axis.
function glove(f:Form){
  type Vec=T.Vector3
  const {Sleeve,Cuff,Gauntlet,Pad,Rubber,Steel,Brass}=Part
  function loft(kind:Part,tag:number,n:number,rows:number[],at:(a:number,j:number)=>Vec){
    const points:Vec[]=[],stride=n+1,x=V(),normal=V()
    for(let j=0;j<rows.length;j++)for(let i=0;i<=n;i++)points.push(at(tau*i/n,j))
    for(let j=0,h=0;j<rows.length;j++)for(let i=0;i<=n;i++,h++){
      x.subVectors(points[i<n?h+1:h+1-n],points[i?h-1:h+n-1])
      normal.subVectors(points[j<rows.length-1?h+stride:h],points[j?h-stride:h])
      normal.crossVectors(x,normal).normalize()
      const k=f.point(points[h],normal,i/n,rows[j],kind,tag)
      if(i&&j)f.face(k-1-stride,k-stride,k,k-1)
    }
  }

  // Blue-black sleeve, brass compression band and the steel bayonet at the wrist.
  const elbow=V(.036,-.392,-.173),wrist=V(0,-.046,-.016)
  const turn=q().setFromUnitVectors(Y,wrist.clone().sub(elbow).normalize())
  const at=(h:number,r=0,a=0)=>V(r*Math.sin(a),h,r*Math.cos(a)).applyQuaternion(turn).add(wrist)
  f.pipe(Sleeve,elbow,wrist,.064,.044,16,2)
  f.pipe(Rubber,at(-.113),at(-.107),.049,.056,16,2)
  f.pipe(Cuff,at(-.107),at(-.047),.056,.052,16,2)
  f.pipe(Rubber,at(-.051),at(.005),.053,.045,16,2)
  f.pipe(Steel,at(-.044),at(-.042),.051,.054,16,2)
  f.pipe(Steel,at(-.042),at(-.014),.054,.05,16,2)
  f.pipe(Brass,at(-.018),at(-.011),.052,.051,16,2)
  f.pipe(Brass,at(-.011),at(-.009),.051,.046,16,2)
  f.pipe(Rubber,at(.005),at(.011),.045,.032,16,2)
  f.pipe(Rubber,at(.011),at(.013),.032,.001,16,2)
  for(let i=0;i<4;i++){
    const a=i*tau/4+.143,orientation=turn.clone().multiply(q(0,a))
    f.box(Rubber,at(-.029,.053,a),V(.019,.029,.006),orientation,2)
    f.box(Steel,at(-.028,.057,a),V(.012,.022,.004),orientation,2)
    f.box(Brass,at(-.019,.06,a),V(.008,.006,.003),orientation,2)
  }

  const palm=[[-.059,.032,.019],[-.046,.038,.023],[-.027,.045,.026],[-.012,.054,.026],
    [.001,.056,.025],[.014,.056,.024],[.028,.055,.022],[.037,.052,.018],[.043,.047,.013],[.046,.037,.001]]
  loft(Gauntlet,2,16,palm.map((_,i)=>i/(palm.length-1)),(a,i)=>{
    const [y,w,d]=palm[i],x=w*Math.sin(a)
    const pad=Math.exp(-(((x+.024)/.021)**2+((y+.007)/.021)**2))
    return V(x,y-.007*(x/.054)**2,(d+.008*pad)*Math.cos(a)-.023)
  })

  // Fold the fabric at both knuckles and round the ends into rubber pads.
  const taper=[[-.123,.24],[-.058,.907],[0,1.072],[.15,1.044],[.307,.934],[.365,.98],[.39,.86],
    [.42,.976],[.572,.909],[.65,.896],[.675,.798],[.714,.88],[.805,.823],[.92,.771],[.982,.711],[1.053,.45],[1.074,.021]]
  function digit(base:Vec,tip:Vec,r:number,tag:number){
    const axis=tip.clone().sub(base),len=Math.hypot(axis.x,axis.y)
    loft(Pad,tag,10,taper.map(row=>row[0]),(a,j)=>{
      const [t,w]=taper[j],dx=r*w*Math.sin(a)
      return V().lerpVectors(base,tip,t).add(V(axis.y*dx/len,-axis.x*dx/len,
        r*w*Math.cos(a)+.0024*t*t-.0034*Math.sin(t*Math.PI)))
    })
  }
  digit(V(-.032,-.015,-.018),V(-.088,.039,-.012),.021,3)
  for(let i=0;i<4;i++){
    const k=i-1.5
    digit(V(.024*k,.024,-.016),V(.041*k,.123-.013*k*k-.006*k,-.007),.015,4+i)
  }
}

function mechanisms(){
  const f=new Form()
  const {Frame,Seal,Led,Wall}=Part
  for(const side of sides){
    const x=side*width*.5
    f.box(Frame,V(x,0,-.138),V(width,1.172,.113),undefined,side)
    f.box(Seal,V(.039*side,0,-.077),V(.078,1.133,.023),undefined,side)
    f.box(Seal,V(x,.403,-.072),V(.842,.029,.027),undefined,side)
    f.box(Seal,V(x,-.417,-.072),V(.842,.029,.027),undefined,side)
    f.box(Led,V(side*1.059,0,.122),V(.037,1.102,.053))
    f.box(Led,V(0,side>0?.622:-.679,.123),V(1.968,.041,.025))
    for(const k of sides){
      for(let j=0;j<2;j++){
        f.beam(Led,V(side*(1.259+j*.237),0,.097),V(side*(1.416+j*.237),k*.226,.097),.047,.031)
      }
    }
    for(let j=0;j<4;j++)f.box(Led,V(side*1.021,0,-.113-.143*j),V(.027,.718,.031))
  }
  f.box(Wall,V(0,center,-.579),V(1.939,.855,.035))
  glove(f)
  return f.geometry()
}

const vertexShader=`
attribute vec2 section;
uniform vec4 uTouch;
varying vec3 vLocal,vNormal,vFabric,vView;
varying float vPart;
varying vec2 vPattern;
void main(){
  float tag=section.y;
  vec3 p=position,n=normal;
  if(abs(tag)==1.)p.x+=tag*1.059*(1.-uTouch.x);
  if(tag>1.){
    float stroke=uTouch.y;
    float tip=smoothstep(.017,.126,p.y);
    float tap=uTouch.z;
    float curl=(1.-stroke)*(1.03+.047*tag)+tap*.21;
    float bend=(.012+curl*.09)*(1.-stroke)+.023*tap;
    p.z-=tip*bend;
    p.y-=tip*curl*.054+.022*tap;
    p.x+=.007*tap;
    float width=1.-.267*(1.-stroke);
    p.x*=width;
    // Transform the normals through the same curl and lens magnification.
    float u=clamp((position.y-.017)/.109,0.,1.);
    float slope=6.*u*(1.-u)/.109;
    float heel=clamp((position.y+.041)/.03,0.,1.);
    float press=.024*stroke;
    float tilt=6.*heel*(1.-heel)*press/.03;
    n.x/=width;
    n.y=(n.y+(slope*bend-tilt)*n.z)/max(.12,1.-slope*curl*.054);
    n.xy/=1.594;
    float a=-.51*(1.-stroke)+.092*uTouch.w;
    mat2 turn=mat2(cos(a),sin(a),-sin(a),cos(a));
    p.xy=turn*p.xy;
    n.xy=turn*n.xy;
    p.xy=p.xy*1.594+vec2(.093-.169*(1.-stroke),1.228-.496*(1.-stroke));
    p.z-=.044+.292*(1.-stroke)+.026*tap;
    // Compress the pads a millimetre behind the inner surface.
    p.z=min(-.015,p.z+press*heel*heel*(3.-2.*heel));
  }
  vView=(cameraPosition-(modelMatrix*vec4(p,1.)).xyz)*mat3(modelMatrix);
  vPart=section.x;
  vPattern=uv;
  vLocal=p;
  vFabric=position;
  vNormal=n;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`
const fragmentShader=`
uniform sampler2D uNoise,uAlloy;
uniform vec3 uSignal;
uniform vec4 uTouch;
varying vec3 vLocal,vNormal,vFabric,vView;
varying float vPart;
varying vec2 vPattern;
void main(){
  vec3 p=vLocal;
  vec3 n=normalize(vNormal);
  vec2 uv=p.xy;
  float emboss=texture2D(uAlloy,uv*.336).r;
  vec3 dust=texture2D(uNoise,vec2(8.9,2.51)*uv).rgb;
  float key=max(0.,dot(n,vec3(-.327,.779,.526)));
  vec3 c;
  if(vPart<1.5){
    float bolt=length(abs(vFabric.xy)-vec2(.88,.323));
    vec2 stamp=abs(vFabric.xy);
    float stripe=step(.203,stamp.x)*step(stamp.x,.798)*step(stamp.y,.218);
    vec3 enamel=vec3(.243,.243,.237);
    enamel=mix(enamel,vec3(.328,.131,.039),stripe*step(.64,fract(stamp.x*6.74+stamp.y*6.74)));
    if(vPart>.5||bolt<.034)enamel=vec3(.031,.043,.058);
    c=enamel*(.13+key)*(.48+.783*emboss+.43*dust.r);
    c+=uSignal*(.044+.022*key)*exp(-5.*abs(abs(uv.y)-.536));
  }else if(vPart<2.5){
    c=uSignal*(.766+.193*key+.28*emboss);
  }else if(vPart<3.5){
    // A second row of recessed medical panels beyond the frosted port.
    vec2 w=p.xy-vec2(0.,1.274);
    vec2 rear=w-vView.xy*(.259/max(.64,abs(vView.z)));
    float rib=abs(fract(2.51*rear.x+.467)-.5);
    float slat=abs(fract(17.1*rear.y+.33)-.5);
    float light=exp(-abs(rear.y-.231)*13.)*smoothstep(.052,.128,rib);
    float relay=smoothstep(.628,.659,abs(w.x))*smoothstep(.201,.213,abs(w.y))*
       step(.28,fract(w.x*19.))*step(.15,fract(w.y*28.));
    float glow=exp(-1.89*length(vec2(rear.x+.159,rear.y-.056)));
    float seal=smoothstep(.019,.096,rib);
    float louvre=smoothstep(.018,.12,slat);
    c=vec3(.009,.027,.048)*(.33+.53*emboss+.46*louvre);
    c+=vec3(.744,.269,.068)*glow*(.131+.137*uTouch.y)*(.63+.451*seal);
    c+=vec3(.388,.167,.065)*light*(.34+glow)*(.81+.33*louvre);
    c+=vec3(.063,.118,.142)*smoothstep(.337,.421,abs(w.y))*(.472+.351*dust.g);
    c+=uSignal*relay*.088;
  }else{
    // Carry the dispatch launch's palette and pattern through the
    // magnifier. The warm work light falls off under the seals.
    float x=sin(vPattern.x*6.283185),y=vPattern.y;
    float metal=0.;
    vec3 cloth=vec3(.052,.101,.146);
    vec2 weave=vFabric.xy*vec2(919.,783.);
    float strength=1.-smoothstep(.86,3.14,length(fwidth(weave)));
    float thread=sin(weave.x)*cos(weave.y)*strength;
    if(vPart<5.5){
      if(vPart>4.5){
        float d=abs(y-.5);
        float band=1.-smoothstep(.348,.369,d);
        float pin=1.-smoothstep(.016,.049,abs(d-.259));
        cloth=mix(cloth,vec3(.689,.391,.126),band);
        cloth=mix(cloth,vec3(.792,.828,.899),pin);
        cloth*=.897+.103*sin(y*39.)-.34*step(.466,d);
      }
      cloth*=1.-.31*smoothstep(.96,.997,abs(sin(vPattern.x*18.8496)));
    }else if(vPart<6.5){
      vec2 a=(vec2(x,y)-vec2(-.49,.352))/vec2(.44,.215);
      vec2 b=(vec2(x,y)-vec2(.573,.453))/vec2(.33,.234);
      float pad=exp(-dot(a,a))+exp(-dot(b,b));
      float grip=1.-smoothstep(.067,.127,abs(y-.622+.067*x*x));
      float seam=smoothstep(.897,.968,abs(x));
      cloth=mix(vec3(.581,.684,.73),vec3(.117,.163,.196),max(smoothstep(.27,.38,pad),.789*grip));
      float welt=1.-smoothstep(.013,.081,abs(pad-.324));
      metal=.444;cloth*=1.-.72*seam-.23*welt;
      cloth*=.73+.27*smoothstep(.053,.21,y);
      cloth*=.887-.095*strength*sin(172.*y+6.9*x*x);
    }else if(vPart<7.5){
      float seam=smoothstep(.876,.988,abs(x));
      float pleat=1.-smoothstep(.009,.036,min(abs(y-.391),abs(y-.675)));
      float grip=smoothstep(.721,.766,y);
      float tread=sin(141.*y+2.5*cos(vPattern.x*6.283185));
      cloth=mix(vec3(.539,.626,.713),vec3(.162,.193,.211),grip);
      float treadWidth=fwidth(y)*141.;
      tread*=1.-smoothstep(.86,3.14,treadWidth);
      metal=.376;cloth*=.94-.456*pleat-.314*seam+.079*tread*grip;
      cloth*=.67+.33*smoothstep(.06,.29,y);
    }else{
      metal=step(8.5,vPart);
      cloth=vPart<8.5?vec3(.019,.034,.052):vPart<9.5?vec3(.221,.278,.327):vec3(.973,.502,.139);
    }
    vec3 eye=normalize(vView);
    float rim=pow(1.-clamp(abs(dot(n,eye)),0.,1.),2.1);
    vec3 ray=reflect(-eye,n);
    vec3 spec=vec3(.331,.647,.816)*smoothstep(.21,.83,ray.y)
      +vec3(.842,.473,.212)*exp(-17.*abs(ray.x+.57));
    vec3 diffuse=vec3(.122,.151,.168)+vec3(.779,.649,.492)*key
      +vec3(.137,.23,.276)*max(0.,dot(n,vec3(.841,-.156,.518)));
    c=cloth*diffuse*(.899+.241*dust.r+.108*thread)*(1.-.32*metal);
    c+=spec*mix(vec3(.036),cloth,metal)*(.36+.86*metal);
    c+=vec3(.841,.394,.132)*.152*rim*uTouch.y;
    c*=.31+.692*uTouch.y;
  }
  gl_FragColor=vec4(c,1.);
}`
const glass=`
varying vec2 vUv;
varying vec3 vRay;
uniform sampler2D uNoise;
uniform vec2 uPrint;
void main(){
  vec2 p=vUv*2.-1.;
  vec2 w=p*vec2(.947,.398)+vec2(-.093,.05);
  vec3 eye=normalize(vRay);
  float fresnel=pow(1.-abs(eye.z),2.81);
  float reflection=exp(-abs(p.y-.147*p.x-.821+eye.y*.37)*19.);
  float wet=texture2D(uNoise,p*vec2(.68,.21)).g;
  float speck=texture2D(uNoise,p*vec2(4.91,2.89)).g;
  // Frost blooms in the heat of each contact, leaving a fading impression.
  float hand=length((w-vec2(0.,-.005))*vec2(1.1,1.))-.085;
  hand=min(hand,length(w-vec2(-.14,.062))-.023);
  for(int i=0;i<4;i++){
    float k=float(i)-1.5;
    vec2 point=vec2(.06535*k,.196-.0207*k*k-.00956*k);
    hand=min(hand,length(w-point)-.017);
  }
  float smear=.011*(speck+wet-1.);
  float fog=uPrint.x*exp(-abs(hand+smear)*132.)+.119*uPrint.x*exp(-abs(hand)*28.);
  float ring=0.;
  for(int i=0;i<2;i++){
    float t=uPrint.y-.112*float(i);
    ring+=step(0.,t)*(1.-smoothstep(.13,.72,t))*exp(-abs(length(w)-.114-.791*t)*83.);
  }
  float rim=smoothstep(.841,.998,max(abs(p.x),abs(p.y)));
  vec3 c=vec3(.209,.463,.641)*(.032+.038*wet+.157*rim+.265*fresnel+reflection*.33);
  c+=vec3(.766,.551,.304)*fog*(.203+.373*speck);
  c+=vec3(.269,.789,.921)*ring*.177;
  gl_FragColor=vec4(c,.085+.151*rim+.217*fresnel+.127*fog);
}`

export class ServiceLock extends T.Group {
  private readonly lamp=V()
  private readonly touch=new T.Vector4()
  private readonly print=new T.Vector2()
  private readonly window
  private readonly insert
  constructor(ctx:FrameContext){
    super()
    const details=new T.ShaderMaterial({
      vertexShader,fragmentShader,side:T.DoubleSide,
      uniforms:{uNoise:ctx.u.uNoise,uAlloy:ctx.steel.uniforms.uAlloy,
        uSignal:{value:this.lamp},uTouch:{value:this.touch}}
    })
    this.insert=new T.Mesh(mechanisms(),details)
    this.insert.name='Aster • Pressure doors and inner ward'
    this.window=new T.Mesh(new T.PlaneGeometry(paneW*2,paneH*2),new T.ShaderMaterial({
      vertexShader:`varying vec2 vUv;varying vec3 vRay;
        void main(){
          vUv=uv;
          vec4 wall=modelMatrix*vec4(position,1.);
          vRay=(cameraPosition-wall.xyz)*mat3(modelMatrix);
          gl_Position=projectionMatrix*viewMatrix*wall;
        }`,
      fragmentShader:glass,transparent:true,depthWrite:false,premultipliedAlpha:true,
      uniforms:{uNoise:ctx.u.uNoise,uPrint:{value:this.print}}
    }))
    this.window.position.set(0,center,-.014)
    this.window.name='Aster • Inspection glass'
    this.add(housing(ctx),this.insert,this.window)
  }
  animate(distance:number,shut:number,t:number,color:T.Vector3){
    this.window.visible=distance<29
    this.insert.visible=distance<121
    if(!this.insert.visible)return
    this.lamp.copy(color)
    const reach=smooth(.387,firstKnock,t)*(1-smooth(3.62,4.529,t))
    const tap=smooth(firstKnock,.936,t)*(1-smooth(.936,secondKnock,t))
    this.touch.set(shut,reach,tap,Math.sin(3.92*clamp(t,0,5)))
    this.print.set(smooth(.825,.924,t)*(1-smooth(5.1,9.2,t)),clamp(t-firstKnock,-1,2))
  }
}
