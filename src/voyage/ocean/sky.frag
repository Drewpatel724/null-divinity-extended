varying vec2 vUV;
uniform vec2 uFocal,uCenter;
uniform mat3 uLook;
uniform sampler2D uStars;
uniform float uPlanet,uAltitude;
const vec3 LAMP=vec3(-.64431,.23043,-.72922);

vec2 cuts(vec3 a,vec3 d,float radius){
  float b=dot(a,d),s=b*b-dot(a,a)+radius*radius;
  if(s<0.)return vec2(-1.);
  return vec2(-b)-vec2(1.,-1.)*sqrt(s);
}
vec3 space(vec3 rd){
  vec2 st=sph(rd);
  float level=max(0.,log2(913.*length(dFdy(rd)))-.77);
  vec3 map=textureLod(uStars,st+vec2(.26,-.025),level).rgb;
  vec3 dust=textureLod(uStars,st*vec2(2.,.8)+vec2(.003,.113),level+1.).rgb;
  float luminance=dot(map*map,vec3(.31,.38,.31));
  vec3 sky=vec3(.0013,.0026,.0081)+map*map*vec3(.088,.122,.201);
  sky+=dust*dust*vec3(.134,.056,.021)*smoothstep(-.36,.34,rd.y);
  sky+=vec3(1.,.84,.69)*smoothstep(.187,.65,luminance)*1.7;
  float distance=length(rd-LAMP);
  sky+=GOLD*(.014/(.019+sq(distance)*4.)+1.2*exp(-distance*29.));
  sky+=vec3(1.9,1.85,1.64)*6.*(1.-smoothstep(.022,.024,distance));
  float y=rd.y-LAMP.y;
  sky+=GOLD*.076*exp(-360.*abs(y)-distance*3.);
  vec3 moonDirection=normalize(vec3(.64,.066,-.733));
  float t=dot(rd,moonDirection);
  vec3 r=rd*t-moonDirection;
  float size=.089,d=length(r)/size;
  if(t>0.&&d<1.){
    vec3 n=normalize(r/size-rd*sqrt(max(0.,1.-d*d)));
    vec2 b=sph(n);
    vec2 rag=cloud(b*2.),ridge=cloud(b*12.+.12*rag);
    float day=positive(dot(n,LAMP),.8);
    vec3 soil=mix(vec3(.13,.105,.123),vec3(.48,.413,.294),rag.r);
    sky=soil*(.26+.91*ridge.r+.33*rag.g)*day+vec3(.002,.005,.014);
    sky+=vec3(.048,.126,.24)*positive(d,12.)*max(.04,day);
  }
  if(t>0.)sky+=vec3(.162,.32,.43)*.03*exp(-abs(d-1.)*16.);
  return sky;
}

// Rotating moist air has cyclonic shear at the front. A second offset
// sample puts relief into the cloud tops and shadows onto the ocean.
// Use the same zonal flow for lighting and weather.
float cloudMass(vec2 uv,vec2 front){
  vec2 shear=vec2(front.x-.51,front.y-.66);
  vec2 zone=uv+vec2(.15*shear.y,-.13*shear.x);
  vec2 curl=cloud(zone*2.7);
  vec2 flow=zone+vec2(curl.y-.57,.5-curl.x)*.074;
  vec2 a=cloud(flow*9.6);
  vec2 b=cloud(flow*34.+.11*a);
  vec2 c=cloud(flow*92.+.16*b);
  float vapor=.33*front.x+.27*curl.x+.178*a.x+.153*b.x+.069*c.x;
  float jet=smoothstep(.645,.923,1.-abs(.87*front.y+.13*curl.y-.604)*2.81);
  return smoothstep(.598,.758,vapor+.168*jet);
}
vec3 globe(vec3 n,vec3 rd,float distance,vec3 waterline){
  float mu=sat(-dot(n,rd));
  vec2 uv=sph(n*vec3(1.,1.,-1.))*vec2(4.,2.);
  // Long, sheared currents and embedded gyres, each moving on the
  // sea's clock. Shift the longitude seam to the back of the planet.
  vec2 shift=vec2(sin(n.y*11.+n.x*3.1)*.069,sin(n.x*6.1-n.z)*.047);
  vec2 broad=cloud(uv+shift+vec2(.0013,.0005)*uTime);
  vec2 wind=cloud(uv*5.+.38*broad+uTime*vec2(.0014,-.002));
  vec2 fine=cloud(uv*19.+.17*wind);
  vec4 caustic=ripple(uv*11.);
  float nearWater=1.-smoothstep(12.,444.,distance);
  vec2 epipelagic=vec2(waterline.x,dot(waterline.yz,vec2(.806,-.591)))*.0039;
  vec4 local=ripple(epipelagic+.034*cloud(epipelagic*.42));
  caustic=mix(caustic,local,nearWater);
  vec3 rippleNormal=vec3(caustic.g-.5,caustic.b-.5,.0);
  vec3 normal=normalize(n+.14*rippleNormal+.047*vec3(wind-.5,fine.r-.5));
  float alt=dot(n,LAMP);
  float lit=smoothstep(-.28,.1,alt);
  float fresnel=positive(1.-mu,3.1);
  float stream=.51*broad.r+.29*wind.r+.20*fine.r;
  float shelf=smoothstep(.24,.92,stream);
  vec3 ocean=mix(vec3(.0027,.017,.072),vec3(.010,.191,.309),shelf);
  ocean+=vec3(.017,.224,.136)*smoothstep(.54,.89,stream+.15*wind.g);
  ocean*=.36+lit*(.43+.85*max(0.,alt));
  vec3 bent=refract(rd,normal,.75);
  vec2 projected=sph(normalize(n+bent*.073)*vec3(1.,1.,-1.));
  vec2 banks=cloud(projected*48.+.048*broad);
  vec2 district=cloud(projected*154.);
  float rings=abs(fract((.21*n.x-.17*n.z+.53*n.y+.027*wind.r)*41.)-.5);
  float windows=smoothstep(.48,.89,district.r)*smoothstep(.49,.93,banks.r);
  windows+=smoothstep(.66,.96,banks.r)*exp(-21.*rings);
  ocean+=GOLD*windows*(.19+.46*(1.-lit))*(1.-fresnel);
  vec3 refl=reflect(rd,normal);
  float glint=sat(dot(refl,LAMP));
  ocean+=GOLD*(.126*pow(glint,83.)+.76*pow(glint,437.))*(.11+wind.g+fine.r);
  float crest=.31*broad.r+.36*wind.r+.14*fine.r+.19*caustic.r;
  float foam=smoothstep(.653,.792,crest+.111*caustic.a);
  float whirl=1.-smoothstep(.003,.045,abs(stream-.538));
  ocean+=vec3(.69,.92,.98)*(foam+.123*whirl*caustic.a)*(.087+.97*max(0.,alt));
  ocean+=mix(vec3(.027,.32,.74),vec3(.076,.81,.92),lit)*fresnel*(.28+.56*lit);
  ocean+=vec3(.4,.86,1.)*positive(1.-mu,17.)*(.48+.9*lit);
  if(uCoarse<.5){
    vec2 weatherUV=uv+shift+vec2(.0013,.0005)*uTime;
    float vapor=cloudMass(weatherUV,broad);
    float below=cloudMass(weatherUV+vec2(.009,.004),broad);
    float relief=sat(.51+.72*(vapor-below)+.23*(wind.g-.5));
    float extinction=smoothstep(-.34,.18,alt);
    vec3 day=mix(vec3(.093,.174,.247),vec3(1.06,1.07,.973),relief)*(.19+.94*sat(alt));
    vec3 twilit=mix(vec3(.021,.034,.068),vec3(.165,.115,.071),smoothstep(-.37,.02,alt));
    vec3 cloudTop=mix(twilit,day,extinction)+vec3(.023,.178,.261)*fresnel*lit;
    float veil=(1.-smoothstep(.62,.942,fresnel))*smoothstep(90.,370.,distance);
    ocean*=1.-.61*below*veil*extinction;
    ocean=mix(ocean,cloudTop,.94*vapor*veil);
    ocean+=vec3(.16,.42,.75)*exp(-mu*9.)*(.28+.79*lit);
  }
  vec3 dusk=vec3(.012,.189,.248)*(.32+caustic.r+.38*fine.r);
  dusk+=vec3(.09,.23,.22)*smoothstep(.59,.92,local.a)*.46;
  dusk+=vec3(.27,.44,.41)*smoothstep(.57,.81,local.r+.16*local.a);
  ocean*=1.-nearWater*nearWater*.76;
  return mix(ocean,dusk,nearWater);
}
void main(){
  vec3 rd=normalize(uLook*vec3((vUV*2.-1.+uCenter)*uFocal,-1.));
  vec3 eye=uEye-uBasin;
  float r=length(eye);
  vec3 sky=uAltitude>0.?space(rd):vec3(.0);
  if(uAltitude>0.){
    // The outer ocean has its own physical radius. Solve in planet radii
    // and rationalise the near root. This retains small wave motion even
    // within the final metre of a five-thousand-kilometre descent.
    float h=uAltitude/uPlanet;
    vec3 radial=normalize(eye)*(1.+h);
    float b=dot(radial,rd);
    float c=h*(2.+h),disc=b*b-c;
    if(disc>0.&&b<0.){
      float t=c/(sqrt(disc)-b);
      float folded=t*(r-OUTER)/h;
      sky=globe(normalize(radial+rd*t),rd,folded,eye+rd*folded);
    }else if(b<0.){
      float gap=sqrt(max(.0,1.-disc))-1.;
      sky+=vec3(.033,.366,.61)*exp(-max(0.,gap)*23.8)*.31;
    }
  }
  if(r<OUTER+145.){
    vec2 cut=cuts(eye,rd,OUTER);
    float d=max(45.,cut.y);
    vec3 normal=normalize(eye+rd*d);
    float sun=positive(dot(rd,SUN),4.);
    vec3 clear=vec3(.022,.237,.282)*(.39+cloud(sph(normal)*11.).r);
    vec3 wet=clear*exp(-d*.0024)+volume(rd,d,.0032,uCoarse>.5?3:9);
    wet+=vec3(.11,.49,.53)*sun*(.26+.56*positive(rd.y,2.));
    float inner=1.-smoothstep(INNER-62.,INNER+75.,r);
    vec3 interior=mix(vec3(.004,.011,.025),vec3(.024,.095,.14),sat(rd.y+.49));
    wet=mix(wet,interior,inner);
    sky=mix(sky,wet,1.-smoothstep(OUTER,OUTER+109.,r));
  }
  #ifdef MENISCUS
    gl_FragColor=vec4(max(sky,vec3(.00001)),uOutside);
  #else
    gl_FragColor=vec4(max(sky,vec3(.00001)),1.);
  #endif
}
