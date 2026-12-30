precision highp float;
varying vec2 vUv;
varying float vType;
varying vec3 vNormal,vWorld,vCore,vPlate;
uniform vec3 uSun,uHole,uTint;
uniform sampler2D uNoise,uAlloy;
uniform float uCoarse;

float seam(float x,float width){
  float aa=clamp(fwidth(x)*.69,.0001,.16);
  return 1.-smoothstep(width-aa,width+aa,abs(x));
}
float ticks(float x,float width){
  float aa=clamp(fwidth(x)*.69,.0001,.48);
  return 1.-smoothstep(width-aa,width+aa,abs(fract(x+.5)-.5));
}
void main(){
  float kind=floor(vType+.5);
  vec3 eye=cameraPosition-vWorld;
  vec3 view=normalize(eye);
  vec3 n=normalize(vNormal);
  vec3 dx=dFdx(vWorld),dy=dFdy(vWorld);
  if(kind==1.)n=normalize(cross(dx,dy));
  if(dot(n,view)<0.)n=-n;
  vec3 key=normalize(uSun-vWorld);
  vec3 sky=normalize(uHole-vWorld);
  vec3 lamp=normalize(vCore);
  vec3 brass=vec3(.98,.531,.162),nickel=vec3(.39,.48,.61),paint=brass;
  vec3 light=vec3(0.);
  float u=vUv.x,v=vUv.y;
  vec2 st=(vPlate.xy+vPlate.z*vec2(.48,.66))*.55;
  vec2 tx=dFdx(st),ty=dFdy(st);
  vec2 grit=texture2D(uNoise,st*.62).rg;
  float polish=.69+.65*grit.r;
  float rough=.4;
  float finish=uCoarse>.5?0.:1.-smoothstep(9.,54.,length(eye));
  if(finish>.001){
    vec4 plate=textureGrad(uAlloy,st,tx,ty);
    vec3 t=cross(dy,n),b=cross(n,dx);
    vec3 tangent=t*tx.x+b*ty.x;
    vec3 binormal=t*tx.y+b*ty.y;
    float scale=inversesqrt(max(max(dot(tangent,tangent),dot(binormal,binormal)),1.e-16));
    vec2 d=plate.rg-vec2(.5);
    n=normalize(n+scale*(tangent*d.x+binormal*d.y)*finish*.93);
    polish*=mix(1.,.23+.89*plate.b,finish);
    rough=mix(.4,.14+plate.a*.61,finish);
  }
  float outline=seam(min(v,1.-v)-.075,.038);
  if(kind==1.){
    paint=nickel*.52;
    polish*=.7;
  }else if(kind==2.){
    // Six divisions per hour, with graduated half and quarter marks.
    paint=nickel*.29;
    float major=ticks(u*6.,.038);
    float minor=ticks(u*24.,.108);
    float marks=minor*smoothstep(.61,.72,v)+major*smoothstep(.15,.23,v);
    paint=mix(paint,brass,min(1.,marks+outline));
    light+=vec3(.98,.53,.153)*(.25*marks+.147*outline);
  }else if(kind==3.){
    float r=v;
    float dial=seam(r-.93,.032)+seam(r-.48,.029)+seam(r-.63,.014);
    float holes=ticks(6.*u,.069)*seam(r-.78,.056);
    paint=mix(nickel*.27,brass,clamp(dial+holes+.15,0.,1.));
    light+=vec3(.97,.55,.204)*(.147*dial+.58*holes);
    light+=uTint*1.46*(1.-smoothstep(.12,.35,r));
  }else if(kind==4.){
    float line=seam(u-.5,.071);
    paint=mix(nickel*.31,brass,seam(abs(u-.5)-.413,.075));
    light+=vec3(1.31,.68,.18)*line*.34;
  }else if(kind==5.||kind==6.){
    // Recessed enamel flutes run parallel to the long bevels.
    u/=.049+.951*v;
    float gold=seam(u-.08,.034)+seam(u-.88,.042);
    float louver=ticks(v*23.+u*.57,.133);
    float channel=seam(u-.35,.19);
    paint=mix(nickel*(.16+.43*louver*channel),brass,gold);
    light+=vec3(.95,.52,.151)*gold*.21;
    light+=uTint*(.047+.096*max(0.,dot(n,lamp)))*channel*louver;
    if(kind==6.)paint*=.78;
  }else if(kind==8.){
    // The annular rebate and the screw heads rotate with the cog. The
    // machined face is brighter than the rough, oil-dark tooth flanks.
    float r=length(vPlate.xy);
    vec2 inset=vec2((fract(12.*u+.5)-.5)*.59,r-1.176);
    float thread=length(inset);
    float bezel=seam(thread-.061,.007)+seam(r-1.287,.014)+seam(r-1.044,.011);
    float head=1.-smoothstep(.032,.057,thread);
    float slot=seam(inset.x+inset.y,.009)*head;
    float seat=1.-smoothstep(.143,.155,abs(r-1.169));
    paint=mix(brass*.46,nickel*.25,seat);
    paint=mix(paint,brass,clamp(bezel+head+outline,0.,1.))*(1.-.87*slot);
    light+=vec3(.974,.641,.284)*(.151*bezel+.088*outline);
    polish*=.74+.58*abs(cos(u*6.283-.97));
  }else{
    paint=mix(brass*.62,brass,outline);
    light+=vec3(1.,.554,.19)*outline*.143;
    if(kind==7.){
      float dots=ticks(13.*u,.085)*seam(v-.66,.094);
      light+=vec3(1.17,.87,.49)*dots*.69;
    }
  }
  vec3 ref=reflect(-view,n);
  float sun=max(0.,dot(ref,key)),star=max(0.,dot(ref,sky)),line=max(0.,dot(ref,lamp));
  float rim=pow(1.-clamp(dot(n,view),0.,1.),3.);
  vec3 warm=vec3(1.,.73,.42);
  vec3 bounce=vec3(.084,.125,.177)*(.77+.33*n.y);
  bounce+=warm*(.68*max(0.,dot(n,key))+.32*max(0.,dot(n,sky)));
  bounce+=mix(uTint,vec3(.89),.64)*max(0.,dot(n,lamp))*.36;
  vec3 shine=warm*(1.8*pow(sun,26.)+.81*pow(star,16.));
  shine+=mix(uTint,vec3(.81,.87,1.),.57)*(.76*pow(line,14.)+rim*.18);
  // A reflection of the long pipes on either side of the instrument.
  float pipe=abs(dot(ref,vec3(.87,0.,.492)));
  shine+=warm*.52*exp(-abs(pipe-.72)*19.)+vec3(.09,.18,.35)*exp(-abs(pipe-.55)*14.);
  shine+=vec3(.061,.141,.231)*exp(-abs(ref.y+.09)*6.);
  light+=paint*polish*(bounce*.67+shine*(1.28-rough));
  gl_FragColor=vec4(light,1.);
}
