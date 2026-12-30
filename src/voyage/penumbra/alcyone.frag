uniform sampler2D uNoise,uAlloy;
uniform vec3 uEye,uStation,uFront,uLocalSun,uLocalRim,uLocalKey;
uniform vec4 uSeal,uCall;
uniform float uTime,uAge,uCoarse;
varying vec2 vUv,vSection;
varying vec3 vNormal,vWorld,vPart;
// PARTS

const float pi=3.14159265;
const vec3 cerulean=vec3(.18,1.47,2.03);
const vec3 honey=vec3(2.63,1.065,.222);
const vec3 mercury=vec3(1.35,2.05,2.16);
float sat(float x){return clamp(x,0.,1.);}
float tick(float s,float width){
  float w=max(.0001,.638*fwidth(s));
  float x=abs(fract(s+.5)-.5);
  float a=1.-smoothstep(width-w,width+w,x);
  return mix(a,2.*width,smoothstep(.21,.557,w));
}
float line(float d,float width){
  float w=max(.0001,.772*fwidth(d));
  return (1.-smoothstep(width-w,width+w,abs(d)))*min(1.,1.56*width/w);
}
float signal(float t){return exp(-19.*abs(fract(t+.5)-.5));}

// TRACE

// Broad disk, reflected cobalt rim and bright slivers of the sails.
// Rougher castings see a wider arc and a dimmer horizon.
vec3 bounce(vec3 ray,float rough){
  vec3 key=uLocalSun;
  float gas=exp(-abs(ray.y-.15*ray.x)*mix(22.,4.,rough));
  float disc=sat(dot(ray,key));
  float rim=sat(dot(ray,normalize(vec3(-key.x,.36,-key.z))));
  float bottom=exp(-abs(ray.y+.52)*mix(31.,6.,rough));
  float sun=pow(disc,mix(167.,13.,rough))*(5.-3.*rough);
  vec3 reflected=vec3(.021,.035,.068)*(.67+.33*ray.y);
  reflected+=uLocalRim*(.026+.312*pow(rim,7.)+.112*bottom);
  reflected+=uLocalKey*(gas*(.05+.9*disc*disc)+sun);
  reflected+=vec3(.54,.71,.846)*smoothstep(.39,.86,ray.y)*.14;
  return orbitalLight(ray,rough,reflected);
}

void main(){
  float kind=floor(vSection.x+.5);
  vec3 n=normalize(vNormal),eye=normalize(uEye-vWorld);
  if(dot(n,eye)<0.)n=-n;
  float sail=uSeal.y,charge=uSeal.z,burn=smoothstep(0.,.046,uSeal.w)*(1.-smoothstep(.49,.586,uSeal.w));
  float call=uCall.x,answer=uCall.y,response=uCall.z,risen=uCall.w;
  float flare=call+answer+.56*response;
  vec3 ice=mix(cerulean,vec3(1.37,.726,2.11),smoothstep(1.,2.,uAge));
  float r=length(vPart.xy);
  float edge=1.-sat(dot(eye,n));
#ifdef FLAME
  float z=sat((-17.-vPart.z)/45.);
  float bands=texture2D(uNoise,vec2(vUv.x*1.89,.48*z-uTime*.94)).g;
  float column=smoothstep(.013,.65,1.-edge);
  float nodes=pow(.5+.5*cos(49.*z+3.*bands),6.);
  vec3 exhaust=mix(mercury,ice,z)+honey*(nodes*.27+1.61*exp(-10.*z));
  gl_FragColor=vec4(exhaust,(.191+.886*bands)*burn*(1.-z)*(1.-z)*column);
#elif defined(GLAZING)
  vec2 uv=vPart.xy*.109;
  vec3 frost=texture2D(uNoise,uv).rgb;
  float mist=smoothstep(3.32,5.38,r+.46*frost.g)*(.91+.533*frost.r);
  float melt=1.-.81*risen;
  float fog=mist*(.143+.72*melt)+pow(frost.g,2.)*.296*melt;
  vec3 light=bounce(reflect(-eye,n),.14);
  vec3 c=light+vec3(.036,.17,.244)*(.24+mist)+mercury*.41*fog;
  float alpha=.033+fog+.78*edge*edge;
  gl_FragColor=vec4(c,min(.95,alpha));
#else
  vec3 seat=vWorld-uStation;
  float z=dot(seat,uFront),radius=length(seat-z*uFront);
  float azimuth=atan(dot(seat,cross(uFront,vec3(1.,0.,0.)))+.0001,seat.x+.0001)/(2.*pi);
  float count=azimuth*8.;
  float well=(1.-smoothstep(29.,35.,radius))*(1.-smoothstep(-18.,3.,z));
  vec3 c;
  if(kind==M_Pupil){
    float angle=azimuth*12.-.042*radius;
    float groove=tick(angle,.093);
    float band=tick(angle+.5,.23);
    c=ice*(.039+.035*band+.069*line(radius-27.,1.13)+.058*line(radius-7.1,1.18))*(1.-.61*groove);
  }else if(kind==M_Trace){
    c=monitor()*(.168+.832*risen+1.173*flare);
  }else if(kind==M_Hood){
    // The pressure lamp silhouettes the raised hand without burning out
    // the image during the two calls.
    vec3 frost=texture2D(uNoise,vPart.xy*.18).rgb;
    float falloff=1.-smoothstep(2.38,5.28,r+.38*(frost.g-.42));
    float breath=.5+.5*cos(uTime*3.712);
    vec3 lamp=mix(vec3(.049,.139,.168),vec3(1.92,.64,.124),risen);
    c=lamp*(.068+.91*falloff)*(.88+.29*frost.r+.12*breath*risen+.48*flare);
    c+=vec3(.67,.43,.174)*falloff*risen;
  }else if(kind==M_Hand||kind==M_Mitt){
    vec3 lamp=vec3(.47,.135,.031)*(.32+.68*risen+.51*flare);
    float rim=pow(edge,1.96);
    float key=sat(dot(n,normalize(vec3(.58,.65,-.383))));
    float grain=texture2D(uNoise,(vPart.xy+vPart.z*.29)*.74).g;
    float stitch=0.,pad=0.;
    if(kind==M_Mitt){
      float palm=length((vPart.xy-vec2(-.54,1.21))*vec2(1.2,.93));
      stitch=line(palm-.661,.023)*(1.-smoothstep(2.31,2.52,vPart.y));
      pad=1.-smoothstep(.61,.68,palm);
    }else{
      stitch=line(abs(vUv.x-.5)-.258,.014);
      pad=smoothstep(.71,.79,vUv.y);
    }
    c=(vec3(.014,.021,.032)+lamp*(.018+.64*rim+.22*key)+ice*rim*.03)
      *(.6+.61*grain)*(1.-vSection.y)*(1.-.37*stitch-.19*pad);
  }else if(kind==M_Life){
    float hot=r<6.4?3.04*call:3.04*answer;
    c=mix(vec3(.49,.181,.042),honey,.116+.61*charge+.31*risen)*(1.+hot+.75*response);
    c+=vec3(1.22,.69,.32)*flare;
  }else if(kind==M_Motor){
    c=ice*(.09+.28*charge+6.61*burn)+honey*burn;
  }else if(kind==M_Relay){
    float wave=signal(z*.021-uTime*.56+count);
    c=mix(ice,honey,charge)*(.155+.34*sail+.615*charge+(.085+.66*sail)*wave);
  }else if(kind==M_Cold||kind==M_Warm||kind==M_Hot){
    float lift=signal(count-uSeal.x*1.17);
    c=kind==M_Warm?honey*(.247+.67*charge):kind==M_Hot?
      mix(mercury,honey,charge)*(.605+.58*lift+.57*flare):ice*(.319+.41*sail+.69*lift);
  }else{
    float shade=1.-.91*vSection.y,rough=.48,metal=.78;
    vec3 coat=vec3(.091,.139,.17),light=vec3(0.);
    float theta=atan(vPart.y+.0001,vPart.x+.0001)/(2.*pi);
    bool gold=kind==M_Brass||kind==M_Bronze||kind==M_Rib;
    bool enamel=kind==M_Lacquer||kind==M_Enamel;
    float fine=1.-smoothstep(12.,29.,r);
    vec2 chart=vPart.xy+vec2(.336,.718)*vPart.z;
    chart*=mix(.128,.246,fine);
    vec3 grain=texture2D(uNoise,chart*.393).rgb;
    if(kind==M_Steel){
      coat=vec3(.326,.372,.406);rough=.356;
    }else if(gold){
      coat=kind==M_Bronze?vec3(.467,.206,.069):vec3(.871,.49,.181);
      rough=kind==M_Bronze?.366:.24;
      metal=.94;
    }else if(kind==M_Seal||kind==M_Well){
      coat=vec3(.024,.034,.044);rough=.72;metal=.14;
    }else if(enamel){
      rough=.206;coat=vec3(.019,.047,.068);metal=.51;
      if(kind==M_Lacquer){
        float seam=tick(vUv.x*4.-.112,.013);
        float rib=smoothstep(.235,.44,abs(vUv.y-.5));
        shade*=1.-.258*seam;
        light+=honey*pow(rib,2.)*(.042+.17*charge+.12*flare);
      }
    }else if(kind==M_Slat){
      float fin=tick(2.69*vPart.z,.195);
      float grille=fin*tick(vUv.x*19.,.39);
      coat=vec3(.207,.22,.23)*(.391+.632*grille);rough=.43;
    }else if(kind==M_Tick){
      coat=vec3(.447,.373,.248);light+=mercury*.141*(.4+charge);
    }else if(kind==M_Dial){
      float high=tick(theta*48.,.083);
      float low=tick(theta*288.,.121);
      float inner=tick(theta*144.,.282);
      float bar=max(high*smoothstep(.21,.27,vUv.y),low*smoothstep(.45,.53,vUv.y));
      float ring=line(r-44.11,.036)+line(r-44.42,.053);
      float mark=max(bar,inner*(1.-smoothstep(.18,.26,vUv.y)));
      coat=mix(vec3(.027,.043,.059),vec3(.83,.534,.232),max(mark,.6*ring));
      light+=vec3(.427,.227,.074)*mark*(.293+.62*charge);
    }else if(kind==M_Iris){
      float groove=max(line(r-6.74,.086),line(r-28.25,.141));
      float rail=max(line(r-7.61,.33),line(r-26.991,.42));
      float ticked=tick(theta*72.,.153)*smoothstep(7.96,8.33,r)*(1.-smoothstep(9.11,9.44,r));
      float marks=max(ticked,tick(theta*132.,.243)*smoothstep(25.06,25.24,r)*(1.-smoothstep(26.,26.19,r)));
      float centre=1.-smoothstep(1.,5.5,r);
      float inlay=line(vUv.y-.113,.004)+line(vUv.y-.148,.004);
      float patina=1.-smoothstep(.0,.77,vUv.y+.31*(grain.g-.5));
      float iceFront=smoothstep(.326,.71,.74*grain.r+.53*grain.g-.68*vUv.y);
      float edgeLight=exp(-vUv.y*12.);
      coat=mix(vec3(.024,.051,.071),vec3(.171,.269,.307),patina);
      coat+=vec3(.175,.272,.284)*iceFront;
      coat=mix(coat,vec3(.69,.409,.126),max(marks,.682*rail));
      shade*=(1.-.79*groove)*(1.-.762*smoothstep(.45,.886,vUv.y));
      light+=ice*(.18*marks+.055*rail+.27*centre+.015*patina+.019*inlay+.051*edgeLight);
      // Engrave the narrow seal into the blade itself. Closely spaced
      // metal and glass strips compete for depth on long approaches.
      float h=.74*vPart.x*(vPart.x/pivot-1.)-vPart.y-.914;
      float seam=line(h,.363);
      float stripe=line(h,.139);
      coat=mix(coat,vec3(.012,.026,.039),seam);
      light=light*(1.-.81*seam)+ice*stripe*(.12+.111*signal(r*.061-uSeal.x));
      rough=.39;
    }
    vec2 sx=dFdx(chart),sy=dFdy(chart);
    vec3 dx=dFdx(vWorld),dy=dFdy(vWorld);
    if(uCoarse<.5){
      vec4 data=textureGrad(uAlloy,chart,sx,sy);
      vec3 a=cross(dy,n),b=cross(n,dx);
      vec3 t=a*sx.x+b*sy.x,h=a*sx.y+b*sy.y;
      float norm=inversesqrt(max(1.e-12,max(dot(t,t),dot(h,h))));
      float weight=enamel?.117:gold?.198:.357;
      n=normalize(n+weight*norm*(t*(data.x-.5)+h*(data.y-.5)));
      rough=clamp(rough+.142*(data.a-.46)+.071*(grain.b-.5),.125,.82);
      shade*=.988+.121*(data.b-.768);
    }
    coat*=.552+.386*grain.r+.332*grain.g+.157*grain.b;
    vec3 sunAxis=normalize(vec3(1.,0.,0.)-uFront*.037);
    float gate=exp(-.00051*pow(abs(radius-47.),2.));
    float shadowEdge=smoothstep(-27.,46.,dot(seat,sunAxis));
    float falloff=1.-.62*gate*shadowEdge;
    float fresnel=pow(1.-sat(dot(eye,n)),4.);
    vec3 k=normalize(vec3(.42,.738,.611)),b=normalize(vec3(-.84,-.191,.37));
    float sun=max(0.,dot(uLocalSun,n));
    float key=sat(dot(k,n)+.07);
    float side=sat(dot(b,n));
    vec3 illumination=vec3(.084,.117,.167)*(.83+.44*n.y)
      +uLocalRim*(.321*key+.113*side)+uLocalKey*(.934*sun+.242*side);
    illumination*=(1.-.85*well)*falloff;
    float flooding=(.13+.41*charge+.79*burn)*well;
    illumination+=mix(ice,honey,charge)*flooding;
    vec3 ray=reflect(-eye,n);
    vec3 sky=bounce(ray,rough)*(1.-.68*well);
    float gloss=1.-rough;
    sky+=vec3(.86,1.,1.12)*pow(sat(dot(k,ray)),19.+67.*gloss);
    sky+=honey*.49*pow(sat(dot(b,ray)),12.+73.*gloss);
    vec3 spec=mix(vec3(.048),coat,metal);
    float ring=exp(-abs(radius-32.)*.34-abs(z+1.)*.381);
    light+=ice*.048*ring;
    c=coat*illumination*(1.-.459*metal)+sky*mix(spec,vec3(.864),fresnel)*gloss;
    c+=vec3(.051,.109,.131)*fresnel;
    float depth=smoothstep(0.,.88,shade);
    c=c*mix(shade*shade,shade,.57)+light*(.29+.71*depth);
  }
  gl_FragColor=vec4(c,1.);
#endif
}
