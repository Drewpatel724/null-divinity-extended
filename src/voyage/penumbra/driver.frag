varying vec2 vUv,vSection;
varying vec3 vWorld,vNormal;
varying float vAttenuation;
uniform sampler2D uNoise,uStars,uAlloy;
uniform vec3 uEye,uInjector,uBarrel,uLocalSun,uLocalKey,uLocalRim;
uniform float uTime,uAge,uCoarse;
uniform vec4 uPulseState;
// FINISHES

// Integrate the narrow dashes to their duty cycle at distance.
float grille(float x,float radius){
  float w=max(.00017,.64*fwidth(x)),d=abs(fract(x+.5)-.5);
  float line=1.-smoothstep(radius-w,radius+w,d);
  return mix(line,2.*radius,smoothstep(.19,.58,w));
}
float pulse(float x){
  return exp(-18.*abs(fract(x+.5)-.5));
}

void main(){
  float kind=floor(vSection.x+.5),tag=vSection.y;
  vec3 head=vWorld-uInjector;
  float z=dot(head,uBarrel);
  float lock=uPulseState.x,release=uPulseState.y,advance=uPulseState.z,gate=uPulseState.w;
  float discharge=release*exp(-.017*abs(z-advance));
  float present=1.-abs(uAge-1.);
  vec3 ice=uAge<.5?vec3(.235,1.37,1.74):uAge<1.5?vec3(.362,1.37,2.51):vec3(.707,.499,2.28);
  vec3 fire=uAge<1.5?vec3(2.81,1.348,.28):vec3(1.37,.738,2.061);
  vec3 arc=vec3(1.17,1.63,1.94);
#ifdef MAGNETIC
  float u=vUv.x,d=abs(vUv.y);
  float curve=sin(3.14159*u);
  float runner=pulse(u*2.-uTime*1.24+tag*.14);
  float aa=.57*fwidth(vUv.y);
  float line=max(.085,aa);
  float core=exp(-1.51*d*d/(line*line))*.085/line;
  float flare=exp(-5.91*d);
  vec3 c;
  if(kind==D_Guide){
    // A marching pair of induction maxima points into the tube.
    float chase=pulse(u*.373+tag*.373-uTime*.431);
    float trail=grille(u*38.,.274);
    c=ice*(.21+.26*trail+chase*2.55)*(.82*core+.19*flare)
      +arc*chase*core*.74;
    c*=(.23+.77*gate)*(.21+.79*lock);
  }else if(kind==D_Coil){
    c=(ice*(.31*core+.27*flare)+arc*.72*core)*(.51+.31*runner)*(.57+.49*gate);
  }else if(kind==D_Flux||kind==D_Fringe){
    float idle=.26+.27*lock+.34*present;
    float stage=exp(-.0041*abs(z));
    float rate=4.*u+.0071*z-.536*uTime;
    float beacon=pulse(rate);
    float wind=.68+.33*sin(rate*6.28318+tag*1.342);
    float power=(idle+.463*beacon+discharge*2.12)*(.82+.38*stage);
    vec3 mantle=mix(ice,fire,.5+.48*sin(.0311*z));
    if(kind==D_Flux){
      vec2 flow=vec2(u*2.6-uTime*.146,tag*.754+vUv.y*.123);
      vec2 fog=texture2D(uNoise,flow).rg;
      float envelope=(.21+.79*fog.x)*(.49+.51*fog.y);
      c=power*(arc*.619*core+mantle*(.429*core+.335*flare+.49*flare*envelope));
      c*=.446+.46*wind;
    }else{
      c=mix(mantle,ice,.37)*(.054*flare+.37*core)*power*wind;
      c*=.34+.66*curve;
    }
  }else if(kind==D_Recoil){
    c=(fire*.51*flare+arc*core)*discharge*1.67*curve;
  }else{
    vec2 flow=vec2(u*1.94-.61*uTime,tag*.317+vUv.y*.054);
    float grain=texture2D(uNoise,flow).r;
    float fast=.51+.49*grain;
    float front=pulse(u-.91*uTime+.069*tag);
    vec3 gold=mix(fire,vec3(2.44,1.842,.851),u);
    if(kind==D_Trap){
      c=gold*(.638*flare+.17*core)*fast+arc*(1.46*core+.25*flare);
      c*=1.+.43*runner;
    }else{
      vec3 strand=tag>0.?gold:ice;
      c=(strand*(.262*flare+.637*core)+arc*(1.07*front*core))*fast;
    }
    c*=lock*(.383+.617*present)*(1.+2.11*release)*(.73+.42*curve);
  }
  float vanish=smoothstep(2.,22.,length(uEye-vWorld));
  gl_FragColor=vec4(c*vanish*(1.-smoothstep(.71,1.,d))*vAttenuation,1.);
#else
  vec3 eye=normalize(uEye-vWorld),n=normalize(vNormal);
  if(dot(eye,n)<0.)n=-n;
  bool body=length(head)<254.;
  bool turned=tag< -99.;
  float perimeter=turned?max(.44,(-100.-tag)*6.283185):1.;
  float energy=body?.21+.652*lock+.34*present+2.08*discharge:.31+.71*gate;
  float sweep=.27+.73*pulse(vUv.x*.024-uTime*.39);
  float inner=clamp(1.-abs(2.*vUv.y-1.),0.,1.);
  float edge=smoothstep(0.,.078,inner);
  vec3 c;
  if(kind==D_Cloud||kind==D_Bus){
    float vent=grille(vUv.x*(turned?28.:body?.72:.287),.147);
    float gap=grille(vUv.x*(turned?7.:body?.117:.061),.109);
    float guide=grille((vUv.y-.5)*2.,.35);
    c=(kind==D_Bus?ice:arc)*(body?.57:.69)*energy;
    c*=(1.-.92*vent)*(1.-.94*gap)*(.39+.61*guide)*(.28+.72*edge);
    c+=ice*.126*sweep*energy;
  }else if(kind==D_Polar){
    float groove=grille(vUv.x*(turned?38.:.526),.144);
    c=(fire*.47+arc*.059)*energy*(1.-.9*groove)*(.49+.51*edge);
  }else if(kind==D_Lens){
    c=(ice*.47+arc*1.18)*(energy+.32)*(1.-.34*grille(vUv.x*17.,.13));
  }else{
    bool gilded=kind==D_Gold||kind==D_Copper;
    bool enamel=kind==D_Ceramic||kind==D_Casing;
    vec3 coat=kind==D_Gold?vec3(.964,.583,.209):
      kind==D_Copper?vec3(.628,.267,.071):
      kind==D_Ceramic?vec3(.393,.457,.509):
      kind==D_Casing?vec3(.067,.112,.148):
      kind==D_Alloy?vec3(.231,.329,.401):
      kind==D_Steel?vec3(.136,.181,.218):
      kind==D_Carbon?vec3(.021,.031,.046):vec3(.044,.056,.071);
    float rough=enamel?.384:gilded?.224:.301;
    float ao=.42+.53*smoothstep(.017,.316,inner);
    if(kind==D_Fins||kind==D_Throat){
      float vent=grille(vUv.x*(turned?min(77.,floor(perimeter*1.8)):1.16),.292);
      coat=mix(vec3(.174,.221,.249),vec3(.012,.026,.047),vent);
      ao*=.83-.541*vent;
    }
    if(kind==D_Caution){
      float diagonal=grille(vUv.x*.631+.58*vUv.y,.267);
      coat=mix(vec3(.799,.566,.178),vec3(.052,.057,.061),diagonal);
    }
    if(enamel||kind==D_Steel||kind==D_Niobium){
      float pitch=vUv.x*(turned?16.:.36);
      float seam=grille(pitch,.011);
      float rivet=grille(pitch+.073,.017)*grille((vUv.y-.104)*2.53,.068);
      float welt=grille(vUv.y-.5,.454);
      coat*=.61+.39*welt-.47*seam-.44*rivet;
      ao*=1.-.27*seam;
      float plate=grille(pitch*2.+.214,.372)*grille(vUv.y*4.,.192);
      if(kind==D_Niobium)coat*=1.-.62*plate;
    }
    // Lay a full-size milled surface over the windings. Projecting a
    // second sample along the grain prevents repetition in the close pass.
    vec2 p=vec2(vUv.x*perimeter*.0671+tag*.163,vUv.y*.179+tag*.31);
    vec3 grain=texture2D(uNoise,vWorld.xz*.0117+vWorld.y*.00677).rgb;
    vec2 tx=dFdx(p),ty=dFdy(p);
    vec3 dx=dFdx(vWorld),dy=dFdy(vWorld);
    if(uCoarse<.5){
      vec4 marks=textureGrad(uAlloy,p,tx,ty);
      vec2 repeat=vec2(1.79,3.31);
      vec4 scratch=textureGrad(uAlloy,p.yx*repeat,tx.yx*repeat,ty.yx*repeat);
      vec2 slope=.77*(marks.rg-.5)+.39*(scratch.rg-.5);
      vec3 x=cross(dy,n),y=cross(n,dx);
      vec3 u=x*tx.x+y*ty.x,v=x*tx.y+y*ty.y;
      float scale=inversesqrt(max(.0000000000001,max(dot(u,u),dot(v,v))));
      n=normalize(n+.691*scale*(u*slope.x+v*slope.y));
      rough=clamp(rough+.17*(marks.a-.44)+.104*(grain.b-.5),.121,.71);
      ao*=clamp(.91+.91*(marks.b-.702)+.28*(scratch.b-.67),.21,1.);
    }
    coat*=.687+.31*grain.r+.173*grain.g;
    vec3 ray=reflect(-eye,n),sun=uLocalSun;
    vec3 center=normalize(-vWorld);
    vec3 cold=normalize(vec3(-.253,.646,.581));
    vec3 rim=normalize(vec3(.183,-.311,.638));
    vec3 key=uLocalKey,fill=uLocalRim;
    vec3 light=vec3(.164,.178,.219)*(.93+.46*n.y);
    light+=key*(.11+.931*max(dot(n,sun),0.));
    light+=fill*(.061+.437*max(dot(n,cold),0.));
    // The reflected equatorial disk and its bent upper image cross
    // brushed faces, collapsing to a rim on the edge of a bearing.
    float disk=exp(-abs(ray.y)*mix(43.,7.,rough));
    float angle=abs(length(ray-center)-.54);
    float ring=exp(-angle*mix(39.,4.,rough));
    float focus=pow(max(0.,dot(ray,sun)),17.);
    vec3 env=mix(vec3(.031,.069,.114),vec3(.22,.271,.368),.47+.46*ray.y);
    env+=key*(.68*ring+.47*disk+1.52*focus);
    env+=fill*(1.72*pow(max(dot(ray,rim),0.),36.)+.44*pow(max(dot(ray,cold),0.),24.));
    if(uCoarse<.5){
      vec2 sky=vec2(.5+atan(ray.x,-ray.z)*.159155,.5+asin(clamp(ray.y,-1.,1.))*.31831);
      vec3 stars=textureLod(uStars,sky,1.52+5.13*rough).rgb;
      env+=stars*stars;
      env=orbitalLight(ray,rough,env);
    }
    float ndv=clamp(dot(n,eye),0.,1.);
    float nh=max(dot(n,normalize(eye+sun)),0.);
    float gg=rough*rough*rough*rough,b=nh*nh*(gg-1.)+1.;
    float lobe=min(3.8,.046*gg/max(.000001,b*b))*max(0.,dot(n,sun));
    float metallic=enamel?.32:gilded?.93:.741;
    vec3 fresnel=mix(mix(vec3(.049),coat,metallic),vec3(1.),pow(1.-ndv,4.));
    c=(coat*light*(.78-.53*metallic)+fresnel*(env*(.724-.23*rough)+lobe*key))*ao;
    // Far hoops keep a narrow, broken bevel glint as the individual
    // rolled lips become smaller than one pixel.
    if(!body){
      float glint=pow(max(0.,dot(n,sun)),2.);
      float broken=.25+.75*smoothstep(.22,.78,cos(vUv.x*(turned?25.1327:.145)+tag));
      c+=key*(.10+glint)*broken*(.075+.54*pow(1.-ndv,3.))*ao;
    }
    if(body){
      vec3 radial=normalize(head-uBarrel*z);
      float pole=exp(-abs(z)*.105);
      float spill=max(0.,-dot(n,radial));
      c+=ao*(fire*.058*pole+ice*.039)*spill*energy;
      c+=discharge*fire*(.036+.113*spill);
    }else{
      c+=ao*(ice*.037)*energy*max(0.,n.y);
    }
  }
  gl_FragColor=vec4(c,1.);
#endif
}
