precision highp float;
uniform sampler2D uNoise,uStars;
uniform vec3 uEye,flare,sun,throat,uPulseCenter,uPulseColor;
uniform float uCoarse,uAge,uTime,uPulse,opening,eruption,releaseAt,heartLift,heartTime,clutchTime,nursery,flashHeat;
varying vec3 vP,vN;
varying vec2 vUv,vCell;
varying float vBeat;
const float TAU=6.2831853;
const float PI=3.14159265;
float sat(float x){return clamp(x,0.,1.);}
float sqr(float x){return x*x;}
vec3 safeUnit(vec3 v){return v*inversesqrt(max(dot(v,v),.000000001));}
vec2 noise2(vec2 p){return texture2D(uNoise,p).xy;}
vec3 pearl=vec3(.72,.63,.47);
vec3 gold=vec3(2.61,.73,.116);
vec3 capillary=vec3(.037,.64,.74);
vec3 aorta=vec3(.29,.033,.011);

void main(){
  vec3 n=safeUnit(vN);
  vec3 delta=uEye-vP;
  float dist=length(delta);
  #ifdef RING
    if(dist<1.28)discard;
  #endif
  vec3 eye=delta/max(.001,dist);
  if(dot(eye,n)<0.)n=-n;
  float kind=vCell.x;
  vec3 v=vec3(vP.xy,vP.z+760.);
  float t=uTime;
  #ifdef ORGAN
    float type=vCell.y;
    bool hive=type>1.5&&type<2.5;
    bool chamber=type>2.5&&type<3.5;
    if(hive)t=clutchTime;
    if(chamber)t=heartTime;
  #endif
  vec3 st=safeUnit(sun-vP);
  float life=step(.5,uAge)*(1.-step(1.5,uAge));
  float young=1.-step(.5,uAge);
  float old=step(1.5,uAge);
  float blood=.5+.5*sin(v.z*.016+2.72*t);
  float beat=pow(sat(blood),9.);
  vec3 vein=mix(aorta,vec3(.26,.114,.018),young);
  vein=mix(vein,vec3(.18,.051,.37),old);
  vec3 live=mix(capillary,vec3(.17,.84,.47),young);
  live=mix(live,vec3(.17,.48,.97),old);
  #ifdef FOLLICLES
    // On subpixel strands an MSAA pixel centre can be outside the
    // triangle. Bound interpolants before powers and HDR accumulation.
    float along=sat(vUv.y);
    float bristle=1.-abs(dot(n,eye));
    vec3 chitin=mix(vec3(.009,.018,.027),live*.16,along);
    chitin+=pow(along,8.)*mix(gold*.18,live,.5+.5*vBeat)*(.4+.6*beat);
    chitin+=vec3(.1,.112,.094)*bristle*bristle*max(0.,dot(n,st));
    gl_FragColor=vec4(clamp(chitin,vec3(0.),vec3(3.)),1.);
    return;
  #endif

  // Texture space follows local growth direction on each plate. World
  // strata carry through the vein crossings at a larger scale.
  vec2 uv=vUv;
  vec2 uv3=v.xy*.001+v.z*vec2(.00032,.00073);
  vec2 coarse=noise2(uv3*1.2+uv*.09);
  vec2 cells=noise2(uv3*6.1+coarse*.169);
  vec2 grain=noise2(vec2(uv.x*5.32,uv.y*1.38)+uv3*3.+cells*.032);
  vec2 detail=noise2(uv3*24.+.047*grain);
  float region=smoothstep(.28,.75,.43*coarse.x+.47*cells.y+.19*grain.x);
  float seam=abs(cells.g-.51+.23*(grain.x-.5));
  float crack=exp(-seam*81.);
  float stria=sin(uv.x*151.+3.1*sin(uv.y*7.)+grain.y*10.);
  float etch=(.27*stria+.73*grain.g);
  float pore=1.-smoothstep(.027,.18,abs(detail.g-.41));
  vec3 dpdx=dFdx(vP),dpdy=dFdy(vP);
  float h=(grain.x+detail.g*.38+.19*pore+.19*crack);
  vec3 tangent=cross(dpdy,n),bitangent=cross(n,dpdx);
  float handed=dot(dpdx,tangent);
  vec3 tilt=(dFdx(h)*tangent+dFdy(h)*bitangent)*(sign(handed)/max(.0001,abs(handed)));
  n=safeUnit(n-.94*tilt);
  float test=sat(dot(n,eye));
  float edge=sqr(1.-test);
  float rim=edge*edge;
  vec3 biolume=vec3(0.);
  vec3 base=mix(vec3(.009,.018,.032),vec3(.108,.147,.149),region);
  base*=.67+.23*etch+.14*pore+.27*grain.y;
  float rough=.36+.21*grain.x;
  if(kind<.5){
    base=mix(base,vec3(.147,.066,.048),.31*coarse.g);
    biolume+=vein*crack*(.081+.18*beat);
    base*=1.-crack*.34;
  }else if(kind<1.5){
    base=mix(vec3(.04,.065,.081),pearl*vec3(.55,.77,.94),region)*(.73+.21*etch+.078*pore);
    rough-=.16;
  }else if(kind<4.5){
    vec3 emission=kind<2.5?vein:kind<3.5?live:gold;
    base*=.5;
    float rapid=fract(uv.y*.39-t*.43+grain.y*.064);
    biolume=emission*(.049+pow(rapid,7.)*.37+.57*beat)*(.27+.98*grain.r);
    rough-=.09;
  }else if(kind<5.5){
    base=mix(vec3(.41,.13,.049),pearl,grain.r);
    biolume=live*(.33+.84*beat)*grain.g;
  }else if(kind<6.5){
    float fold=pow(sat(1.-abs(uv.x*2.-1.)),.43);
    vec3 tissue=mix(vec3(.1,.017,.011),vec3(.45,.174,.082),grain.g);
    base=mix(base,tissue,fold);
    biolume=vein*(.18+.61*beat)*(1.-fold);
    biolume+=gold*.11*exp(-abs(uv.x-.12)*102.);
  }else{
    float rock=.71*coarse.y+.42*grain.x+.41*detail.x;
    base=mix(vec3(.021,.028,.037),vec3(.29,.21,.18),rock);
    base*=.58+.62*detail.y;
    biolume=gold*crack*(.041+.54*flashHeat);
    rough=.71;
  }
  #ifdef ORGAN
    vec2 thread=noise2(uv*vec2(2.7,.71)+grain*.083);
    float energy=smoothstep(.19,.68,thread.r);
    float branches=exp(-47.*abs(thread.g-.44));
    vec3 aura=live;
    if(chamber)aura=mix(gold,live,heartLift);
    if(type>4.5)aura=mix(vein,gold,flashHeat);
    if(hive)aura=mix(live,gold,nursery);
    if(type>3.5&&type<4.5)aura=mix(vein,vec3(.39,.54,1.03),old);
    float glow=.72+.39*sin(t*2.72+uv.y*5.1);
    if(kind>4.5){
      base*=.33;
      biolume=aura*(.12*energy+.38*branches+.21*edge)*glow;
      biolume+=aura*edge*.18;
    }else if(kind>1.5){
      vec3 filament=kind<2.5?vein:mix(gold,aura,.54);
      biolume=filament*(.16+branches*.66+edge*.51)*glow;
    }else{
      base*=.84;
      biolume=aura*(.014+glow*.11*edge);
    }
  #endif
  #ifdef SAIL
    float margin=pow(sat(1.-abs(uv.x*2.-1.)),.31);
    float veins=exp(-93.*abs(grain.g-.44));
    base=mix(vec3(.21,.064,.014),vein,.64);
    biolume=vein*(.11+.29*beat)*(1.-margin+veins);
    rough=.33;
  #endif

  // The interior is lit by parallel veins and a narrow rim at the gill.
  vec3 toLip=safeUnit(throat-vP+vec3(.001));
  float inside=smoothstep(0.,173.,-v.z);
  vec3 source=safeUnit(mix(st,toLip,.94*inside));
  vec3 halfEye=safeUnit(eye+source);
  float cosine=sat(dot(n,source));
  float transmission=sat(dot(-n,source));
  float orbit=length(vP-sun);
  vec3 lamp=mix(vec3(1.74,1.07,.63)*min(2.2,173000./max(44000.,orbit*orbit)),vec3(.47,.68,.86),inside);
  vec3 fill=mix(vec3(.049,.065,.093),vec3(.059,.039,.044),inside);
  vec3 secondary=safeUnit(vec3(.17,.76,-.61));
  float opposite=max(.0,dot(secondary,n));
  float reflection=pow(sat(dot(n,halfEye)),mix(122.,14.,rough));
  vec3 iridescence=.65+.35*cos(vec3(.43,2.72,5.53)+7.*test+3.7*grain.x);
  vec3 surface=base*(fill+lamp*(.03+.77*cosine+.091*transmission)+opposite*vec3(.096,.16,.26));
  surface+=lamp*reflection*(.11+.26*rim);
  surface+=iridescence*(.098*edge+.114*rim)*(.27+.73*cosine);
  float rimlight=pow(sat(dot(reflect(-eye,n),secondary)),21.);
  surface+=vec3(.084,.19,.24)*rimlight;
  vec3 color=surface+biolume;
  float front=smoothstep(.0,1.1,eruption)*(1.-smoothstep(3.3,7.2,eruption));
  color+=gold*front*min(1.,13842./(51.+dot(flare-vP,flare-vP)))*(.046+.5*base);
  color+=uPulseColor*uPulse*min(1.,1411./(31.+dot(uPulseCenter-vP,uPulseCenter-vP)))*(.017+.13*base);
  float escape=smoothstep(.17,2.7,releaseAt);
  float shade=exp(-dist*(.00017+inside*.00185));
  vec3 fog=mix(vec3(.018,.023,.034),vec3(.006,.012,.018)+vein*.024,inside);
  color=mix(fog,color,shade);
  color+=escape*inside*vec3(.19,.073,.013)*sat(1.-dot(n,eye)*.86);
  #ifdef SAIL
    float alpha=clamp(.22+.24*grain.r+.18*edge+.18*veins,.09,.81);
    gl_FragColor=vec4(color+lamp*.076*(transmission+cosine),alpha);
  #else
    gl_FragColor=vec4(clamp(color,vec3(0.),vec3(9.)),1.);
  #endif
}
