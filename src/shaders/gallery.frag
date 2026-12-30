precision highp float;
varying vec3 vWorld,vLocal;
varying vec2 vUv,vId;
uniform vec3 uSun,uTint;
uniform sampler2D uNoise,uAlloy,uStars;
uniform float uAge,uCoarse,uTime;

float edge(float d,float h){
  float aa=clamp(fwidth(d)*.69,.0002,.08);
  return 1.-smoothstep(h-aa,h+aa,abs(d));
}
void main(){
  float kind=floor(vId.x+.5);
  vec3 normal=normalize(cross(dFdx(vWorld),dFdy(vWorld)));
  vec3 view=normalize(cameraPosition-vWorld);
  vec3 ref=reflect(-view,normal);
  float fresnel=pow(1.-clamp(dot(view,normal),0.,1.),3.);
  float daylight=uAge>1.5?.19:1.;
  vec3 lamp=mix(uTint,vec3(1.48,.573,.133),daylight);
  float alpha=1.;
  vec3 light;
  if(kind==4.){
    // Brushed split doors recessed in the wall behind each light.
    float x=abs(vUv.x-.5),h=vUv.y;
    float arch=length(vec2(x,max(0.,h-.536)*1.14));
    float doors=1.-smoothstep(.286,.309,arch);
    float spill=.69+.31*cos(13.*x);
    float rib=edge(arch-.294,.024)+edge(x,.006);
    float gasket=1.-.88*edge(arch-.319,.009);
    float pool=exp(-3.*length((vUv-vec2(.5,.73))*vec2(1.,.6)));
    vec4 panel=texture2D(uAlloy,vUv*.85+vId.y);
    float finish=(.56+.5*panel.b)*(.89+.29*texture2D(uNoise,vUv*1.6+vId.y).r);
    float shade=.54+.46*smoothstep(.02,.26,1.-h);
    float port=1.-smoothstep(.066,.079,abs(x-.154));
    port*=1.-smoothstep(.188,.199,abs(h-.44));
    float lampwell=.021+.078*spill+.159*doors+.17*pool;
    float panels=lampwell*(1.-.48*port)+.36*port*edge(x-.154,.044);
    light=vec3(.03,.035,.059)+lamp*daylight*panels*(1.-.76*rib)*finish*gasket;
    light*=shade*(.44+.56*smoothstep(.01,.21,h))*(1.-.33*edge(h-.165,.01));
    float tube=edge(arch-.342,.013)*smoothstep(.09,.32,h);
    float vents=edge(x-.421,.035)*edge(h-.274,.11)*(.5+.5*cos(h*178.));
    float beacon=.62+.39*cos(vId.y*12.+uTime*1.18+vLocal.z);
    light+=lamp*daylight*(tube*.77+.31*edge(arch-.251,.006)*doors);
    light+=uTint*(.56*edge(h-.738,.011)*edge(x,.064)*beacon+vents*.191);
    light+=lamp*daylight*.21*edge(x-.421,.043)*edge(h-.637,.062);
  }else if(kind==5.){
    float x=abs(vUv.x*2.-1.),h=vUv.y;
    float lancet=h+.316*pow(x,2.2);
    float arch=smoothstep(.913,.941,lancet);
    float trim=max(edge(x-.945,.047),edge(h-.034,.035));
    float border=edge(lancet-.922,.009)+edge(lancet-.978,.007);
    float panes=edge(h-.77,.012);
    alpha=.117+.38*fresnel+.71*arch+.81*trim+.48*panes;
    light=vec3(.023,.058,.111)*(.81-.61*trim);
    light+=vec3(.09,.28,.53)*exp(-abs(ref.y-.31)*28.);
    light+=vec3(.74,.424,.129)*(border+panes*.22);
    if(uCoarse<.5){
      vec2 st=vec2(.5+atan(ref.x,-ref.z)*.15915494,.5+asin(clamp(ref.y,-1.,1.))*.31831);
      vec3 sky=textureLod(uStars,st,2.2).rgb;
      light+=sky*sky*1.37;
    }
  }else if(kind==3.||kind==7.){
    light=lamp*daylight*(kind==3.?.69:1.43);
  }else if(kind==6.){
    float k=vUv.y,x=abs(vUv.x);
    float coat=.58+.42*smoothstep(.22,.74,k);
    float collar=edge(k-.819,.012)+.46*edge(k-.278,.007)+.52*edge(k-.689,.011);
    float facing=clamp(normal.y+.42,0.,1.);
    float helmet=smoothstep(.837,.856,k)*edge(x,.136);
    float visor=edge(k-.917,.025)*helmet;
    light=vec3(.007,.018,.037)*coat*(.31+.73*facing);
    light+=vec3(.117,.074,.029)*(fresnel+.52*collar);
    light+=vec3(.116,.107,.089)*helmet*facing;
    light=mix(light,vec3(.017,.021,.039),visor);
    light+=lamp*.117*edge(k-.927,.006)*helmet;
    light+=vec3(.134,.112,.086)*edge(x-.149,.011)*edge(k-.61,.147);
    light+=uTint*.291*edge(vUv.x-.074,.017)*edge(k-.713,.01);
  }else if(kind==8.){
    float pin=smoothstep(.61,.97,cos(9.*vLocal.z));
    light=mix(vec3(.019,.024,.041),uTint,pin*.59);
  }else{
    vec2 st=vec2(vLocal.z+vLocal.x*.84,vLocal.y+vLocal.x*.355);
    vec4 metal=texture2D(uAlloy,st*.39);
    vec3 sun=normalize(uSun-vWorld);
    vec3 base=kind==0.?vec3(.072,.117,.19):vec3(.784,.38,.112);
    if(kind==2.)base*=.41;
    vec3 bounce=vec3(.094,.154,.237)*(.52+.43*normal.y);
    bounce+=vec3(1.,.74,.44)*(.354*max(0.,dot(sun,normal))+1.23*pow(max(0.,dot(sun,ref)),22.));
    bounce+=uTint*(.051+.144*fresnel);
    bounce+=lamp*daylight*.072*max(0.,dot(normal,view));
    float streak=exp(-abs(ref.y+.168)*12.);
    light=base*(bounce+vec3(.117,.19,.37)*streak)*(.18+.81*metal.b);
  }
  gl_FragColor=vec4(light,clamp(alpha,0.,1.));
}
