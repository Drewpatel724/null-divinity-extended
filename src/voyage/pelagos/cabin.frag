precision highp float;
varying vec3 vPoint,vPiece,vNormal,vColor;
varying float occlusion;
flat varying vec2 material;
uniform vec3 observer,bulb,lens,core;
uniform float reply,visitor,built,uAge,uTime,uCoarse;
uniform sampler2D uNoise,uAlloy;
const vec3 honey=vec3(1.,.451,.153);
const vec3 sea=vec3(.094,.48,.78);
float sat(float t){return clamp(t,0.,1.);}
float sq(float x){return x*x;}
float soft(vec2 p){return exp(-dot(p,p));}
vec3 unit(vec3 v){return v*inversesqrt(max(1.e-12,dot(v,v)));}
float cone(vec3 v,vec3 n,vec3 l,float r){
  return pow(sat(dot(n,unit(v+l))),r);
}
float soften(float x,float f){return max(0.,(x+f)/(1.+f));}

// The thin, translucent materials pick up some of the light on their back.
// The facial features cast small, stable shadows in the frame of the head.
vec3 complexion(vec3 base,vec3 p,float speck){
  float x=abs(p.x);
  float cheek=soft((vec2(x,p.y)-vec2(.049,-.027))*vec2(46.,52.));
  float brow=soft((vec2(x,p.y)-vec2(.03,.004))*vec2(44.,74.));
  float eye=soft((vec2(x,p.y)-vec2(.027,-.011))*vec2(62.,124.));
  float tip=soft((vec2(x,p.y)-vec2(0.,-.035))*vec2(79.,103.));
  float nose=soft((vec2(x,p.y)-vec2(.003,-.047))*vec2(77.,231.));
  float jaw=smoothstep(.093,.128,abs(p.y));
  base*=1.+.31*speck;
  base*=1.-.43*brow-.33*nose-.54*jaw;
  base*=1.-.72*smoothstep(.026,.075,p.y);
  base*=1.-.37*smoothstep(.058,.085,x);
  base*=vec3(1.+cheek*.043,.98-.23*cheek,.99-.15*cheek);
  return base*vec3(1.,1.-.22*tip-.24*eye,1.-.16*tip-.18*eye);
}
float contact(vec3 p){
  float s=1.-.53*sat((abs(p.x)-1.61)*2.4);
  s*=1.-.59*smoothstep(.79,1.03,abs(p.y));
  s*=.37+.63*smoothstep(-.47,-.289,p.y);
  s*=.52+.48*smoothstep(-2.47,-1.13,p.z);
  if(p.y>=-.307&&p.y<-.185){
    float edge=exp(-24.*max(0.,p.y+.297));
    float spindle=.97*soft((p.xz-vec2(.79,-.717))*vec2(5.64,5.66));
    float box=.95*soft((p.xz-vec2(-.91,-.462))*vec2(4.68,7.18));
    float tape=.88*soft((p.xz-vec2(.846,-.29))*vec2(10.38,11.38));
    float fore=.77*soft((p.xz-vec2(.235,-.49))*vec2(4.13,6.19));
    s*=1.-edge*max(max(box,tape),max(spindle,fore));
  }
  return s;
}
vec3 scope(vec3 p){
  float sweep=fract((p.y+.29)*2.3-uTime*.154);
  float t=p.x*12.3+uTime*.27;
  float y=p.y-.029*sin(t)*sin(t*2.31)-.014*cos(t*.41);
  vec2 grid=abs(fract(p.xy*17.)-.5);
  float bars=.061*smoothstep(.461,.495,max(grid.x,grid.y));
  float line=exp(-146.*abs(y));
  return sea*(.033+bars+line*.25+.101*exp(-31.*sweep));
}
// Small keepsakes clipped above the tools. On the left the young wheel is
// still half scaffold. On the right two figures look up from a beach.
vec3 printPhoto(vec3 p,float damage){
  bool port=p.x<0.;
  vec2 q=p.xy-vec2(port?-.759:.759,port?.378:.417);
  float a=port?-.153:.153;
  q=mat2(cos(a),-sin(a),sin(a),cos(a))*q*9.43;
  float rise=exp(-5.*sq(q.y+.44));
  vec3 image;
  if(port){
    image=mix(vec3(.021,.061,.098),vec3(.089,.32,.43),rise);
    vec2 orbit=q-vec2(-.082,.129);
    orbit.y*=1.53;
    float r=length(orbit),ring=abs(r-.646);
    float rib=abs(sin(atan(orbit.y,orbit.x)*3.));
    float truss=(1.-smoothstep(.031,.077,ring))*(.67+.29*cos(rib*8.));
    truss+=.38*(1.-smoothstep(.049,.13,rib))*step(r,.672);
    image+=vec3(.97,.704,.387)*truss;
    image+=vec3(1.,.756,.51)*exp(-r*8.7);
    image*=.18+.82*smoothstep(-.671,-.613,q.y+q.x*.13);
  }else{
    image=mix(vec3(.16,.29,.37),vec3(1.,.59,.21),rise);
    image+=vec3(1.,.827,.569)*(1.-smoothstep(.201,.236,length(q-vec2(.424,.03))));
    image*=.36+.64*smoothstep(-.493,-.386,q.y-.09*q.x);
    image*=.37+.63*smoothstep(-.767,-.712,q.y+.079*q.x);
    vec2 r=q+vec2(.361,.096),s=q+vec2(.08,.324);
    float shape=min(length(r)-.111,length(s)-.086);
    shape=min(shape,length(vec2(r.x,r.y+.403)*vec2(2.37,.841))-.345);
    shape=min(shape,length(vec2(s.x,s.y+.308)*vec2(2.36,1.))-.23);
    image*=.14+.86*smoothstep(-.014,.031,shape);
  }
  return image*(.304+.189*damage);
}
float insulation(vec3 p){
  vec2 q=abs(p.x)>1.902?p.yz:p.xz;
  vec2 cell=abs(fract(q*3.83)-.5);
  float seam=min(min(cell.x,cell.y),.61*abs(cell.x-cell.y));
  float stitch=.38+.62*smoothstep(.008,.074,seam);
  return stitch*(.94+.19*max(cell.x,cell.y));
}
float markedPanel(vec3 p){
  vec2 q=vec2(abs(p.x)>1.8?-p.z:abs(p.x),p.y);
  vec2 a=abs(fract(q*vec2(5.,7.))-.5);
  float joint=smoothstep(.449,.489,max(a.x,a.y));
  float dash=step(.54,fract(q.x*41.));
  return (1.-.57*joint)*(.83+.21*dash);
}

void main(){
  vec3 p=vPoint,n=unit(vNormal),v=unit(observer-p);
  vec3 base=vColor;
  float joint=material.x,id=material.y;
  bool skin=id==float(FINISH_Skin),eye=id==float(FINISH_Eye),metal=id==float(FINISH_Alloy),fabric=id==float(FINISH_Fabric),paper=id==float(FINISH_Paper);
  bool future=uAge>1.5,earlier=uAge<.5;
  float awake=future?built:0.;
  // A practical emitter already has its final luminance.
  if(id==float(FINISH_Light)){gl_FragColor=vec4(base*(.51+.25*awake),1.);return;}
  if(id==float(FINISH_Bulb)){gl_FragColor=vec4(honey*(.136+reply*(4.42+1.9*sat(dot(v,lens)))),1.);return;}
  if(id==float(FINISH_Sun)){gl_FragColor=vec4(honey*(.081+1.82*awake)+base*.052,1.);return;}
  if(id==float(FINISH_Screen)){gl_FragColor=vec4(scope(p),1.);return;}
  float near=1.-smoothstep(6.,14.,length(observer-p));
  vec2 grain=vPiece.xy*vec2(1.,1.297)+vPiece.z*vec2(.415,.771);
  vec3 fleck=texture2D(uNoise,grain*(skin?6.4:2.67)).rgb;
  float weave=fleck.b-.5;
  if(id==float(FINISH_Photo)){gl_FragColor=vec4(printPhoto(p,fleck.r),1.);return;}
  vec4 wear=uCoarse>.5?vec4(fleck,1.):texture2D(uAlloy,grain*.527);
  if(id==float(FINISH_Hair)&&future)base=mix(base,vec3(.36,.329,.274),smoothstep(.43,.8,fleck.g));
  if(skin){
    base*=.92+fleck.r*.13;
    if(joint==float(JOINT_Head))base=complexion(base,vPiece,weave);
    n=unit(n+near*vec3(fleck.gb-.5,0.)*.16);
  }else if(metal){
    base*=.77+.35*wear.b;
    n=unit(n+near*vec3(wear.rg-.5,0.)*.31);
  }else if(paper){
    base*=.76+.34*weave+.17*fleck.g;
  }else if(fabric||id==float(FINISH_Leather)){
    float thread=cos(vPiece.y*873.+fleck.r)*cos(vPiece.x*637.);
    base*=.91+.41*weave+.073*thread*(1.-smoothstep(.002,.007,length(fwidth(grain))));
    n=unit(n+near*vec3(fleck.gb-.5,0.)*.24);
  }else if(eye){
    vec2 iris=vPiece.xy-vec2(sign(vPiece.x)*.0305,.00314);
    iris-=clamp(v.xy*.0022,vec2(-.0017),vec2(.0017));
    float dist=length(iris);
    vec3 tone=mix(vec3(.048,.021,.009),vec3(.166,.069,.018),smoothstep(-.001,.004,-iris.y));
    tone*=1.-.67*smoothstep(.0043,.0052,dist);
    tone=mix(vec3(.002,.001,.002),tone,smoothstep(.0024,.00297,dist));
    base=mix(tone,base*.45,smoothstep(.00523,.00582,dist));
  }else{
    base*=.79+.19*wear.b+.19*weave;
  }

  if(id==float(FINISH_Quilt))base*=insulation(p);
  if(id==float(FINISH_CuttingMat)){
    vec2 mat=abs(fract(p.xz*23.)-.5);
    base*=1.+.56*smoothstep(.446,.496,max(mat.x,mat.y));
  }
  if(id==float(FINISH_Panel))base*=markedPanel(p);
  // A warm asymmetric desk light and a cold practical over the rear rack.
  // The field of the portable lamp follows its articulated lens.
  vec3 key=vec3(.315,.874,-.157)-p,led=vec3(-1.1,.711,-1.61)-p;
  vec3 d=bulb-p,c=core-p;
  float beam=sat(dot(-unit(d),lens));
  float work=(.004+reply*(.011+.087*beam))/(.023+dot(d,d));
  float model=awake*.052/(.029+dot(c,c));
  float softness=skin?.28:paper?.23:.061;
  float sun=soften(dot(n,unit(key)),softness)*occlusion;
  float back=soften(dot(n,unit(led)),softness);
  float up=sat(.5+.5*n.y);
  float glass=soften(n.z,.17)*(.191-.076*n.y)*smoothstep(-1.9,-.34,p.z);
  vec3 top=mix(vec3(.918,.582,.326),vec3(.93,.733,.426),earlier?.62:awake*.74);
  vec3 cool=vec3(.219,.67,.97);
  float keyPower=1.04/(.294+dot(key,key));
  float bluePower=.89/(.18+dot(led,led));
  vec3 illum=vec3(.038,.041,.048)*(.36+.64*up);
  illum+=top*sun*keyPower;
  illum+=cool*back*bluePower;
  illum+=vec3(.214,.508,.961)*glass;
  illum+=honey*(work*soften(dot(n,unit(d)),.27)+model*soften(dot(n,unit(c)),softness));
  float bounce=soft((p.xy-vec2(-.34,.088))*vec2(1.1,1.67));
  illum+=sea*visitor*(.19+sat(dot(v,n)))*bounce*.67;
  if(skin)illum+=vec3(.092,.071,.064)*(.45+.65*(1.-up));
  if(paper){
    illum+=vec3(.37,.379,.43)*(.316+.317*awake);
    illum+=honey*(.056+.183*awake);
  }
  if(joint==float(JOINT_Room)){
    vec3 rail=vec3(.11,-.179,-.038)-p;
    rail.x*=.26;
    illum+=sea*soften(dot(n,unit(rail)),.17)*.037/(.039+dot(rail,rail));
    if(abs(p.x)>1.68||p.y>.858){
      float edge=exp(-3.7*abs(abs(p.x)-1.817)-3.9*abs(p.y-.71));
      illum+=(p.x>0.?honey:sea)*edge*.73;
    }
  }
  if(joint==float(JOINT_Room)&&p.z<-.91){
    vec3 a=vec3(1.26,.825,-1.834)-p;
    illum+=honey*soften(dot(n,unit(a)),.084)*.26/(.11+dot(a,a));
  }
  float nr=sat(dot(v,n)),rim=sq(1.-nr);
  vec3 outColor=base*illum;
  float gloss=eye?128.:metal?61.:id==float(FINISH_Leather)?31.:skin?29.:14.;
  float reflectance=eye?.103:metal?.27:skin?.021:fabric?.008:.013;
  vec3 spec=top*cone(v,n,unit(key),gloss)*keyPower*occlusion+cool*.73*cone(v,n,unit(led),gloss)*bluePower;
  spec+=honey*work*cone(v,n,unit(d),gloss);
  outColor+=spec*reflectance;
  outColor+=rim*(skin?vec3(.085,.038,.021):vec3(.011,.037,.071))*(.43+.57*up);
  if(fabric)outColor+=rim*(base*.147+.069*cool*sat(-n.x));
  if(metal)outColor+=sea*rim*.079;
  if(joint>=float(JOINT_Palm)&&joint<=float(JOINT_Thumb))outColor+=base*vec3(.17,.16,.15)*sat(n.z);
  outColor*=contact(p);
  if(paper)outColor*=.71;

  if(eye){
    vec2 iris=vPiece.xy-vec2(sign(vPiece.x)*.0305,.00314);
    outColor+=vec3(.77,.59,.38)*soft((iris-vec2(.0021,.0012))*1202.);
    outColor+=sea*.41*soft((iris-vec2(-.00279,-.00157))*1466.);
  }
  gl_FragColor=vec4(outColor,1.);
}
