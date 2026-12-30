precision highp float;
uniform vec2 uFocal,uCenter;
uniform sampler2D uStars,uNoise;
uniform vec3 uEye,sun,moon;
uniform mat3 uLook;
uniform float uTime,uAge,eruption,releaseAt;
varying vec2 vUV;
uniform mat4 projectionMatrix;
const float TAU=6.28318531;
const float PI=3.14159265;
float sat(float v){return clamp(v,0.,1.);}
vec2 detail(vec2 p){return texture2D(uNoise,p).rg;}

// Weak-field screen deflection. Only the rays grazing the captured moon
// see the secondary arc. Normalise after the transverse displacement.
vec3 bend(vec3 ray,vec3 center){
  float along=dot(center,ray);
  vec3 impact=center-ray*along;
  float k=smoothstep(0.,60.,along)*2.65/(dot(impact,impact)+82.);
  return normalize(ray+impact*k);
}
vec3 sky(vec3 ray){
  vec2 st=vec2(atan(ray.x,-ray.z)/TAU+.5,asin(clamp(ray.y,-1.,1.))/PI+.5);
  float lod=max(0.,log2(917.*length(dFdy(ray)))-.36);
  vec3 atlas=textureLod(uStars,st+vec2(.43,0.),lod).rgb;
  vec3 area=textureLod(uStars,st+vec2(.21,0.),lod+3.6).rgb;
  vec3 pole=normalize(vec3(.18,.93,.29));
  vec2 gas=vec2(atan(ray.x,-ray.z)/TAU+.5,dot(ray,pole));
  vec2 a=detail(gas*vec2(4.,1.3)+vec2(.17,.03));
  vec2 b=detail(gas*vec2(11.,5.1)+a*.19);
  vec2 c=detail(gas*vec2(36.,8.1)+a*.34+b*.21);
  float h=gas.y+.13+.19*(a.y-.5)+.119*(b.x-.5)+.041*(c.y-.5);
  float mist=.6*a.x+.46*b.x+.27*c.r;
  float shelf=exp(-abs(h)*7.);
  vec3 ink=vec3(.0012,.0027,.0064);
  vec3 pigment=mix(vec3(.052,.13,.21),vec3(.151,.062,.021),sat(.28+.78*b.g));
  ink+=atlas*atlas*vec3(.39,.69,.86);
  ink+=area*area*vec3(.127,.111,.15);
  ink+=pigment*mist*mist*(shelf*.45+.031);
  ink+=vec3(.094,.048,.021)*mist*exp(-abs(h-.027)*44.);
  ink*=1.-.58*smoothstep(.48,.81,a.g*.6+b.g*.43)*exp(-abs(h+.081)*9.);
  return ink;
}

// Banks of dust and gas stripped from the outer system. A planet and
// its equatorial plane are intersected independently so the ring crosses
// behind one limb and in front of the other. Light is attenuated twice,
// by the ring on the day side and by the globe on the far arc.
float ring(float r){
  if(r<1.19||r>2.48)return 0.;
  float body=smoothstep(1.19,1.36,r)*(1.-smoothstep(2.,2.48,r));
  float gaps=1.-smoothstep(.038,.069,abs(r-1.89));
  vec2 fine=detail(vec2(.53,r*8.13));
  return body*(1.-.98*gaps)*(.29+.43*fine.x+.35*fine.g+.08*sin(r*244.));
}
vec3 captive(vec3 skyColor,vec3 rd,vec3 planet,float size,bool hot){
  vec3 origin=(uEye-planet)/size;
  float along=-dot(origin,rd);
  if(along<.1)return skyColor;
  vec3 offset=origin+rd*along;
  float r2=dot(offset,offset);
  if(r2>6.22)return skyColor;
  float r=sqrt(r2);
  vec3 north=normalize(vec3(-.27,.92,-.183));
  vec3 lamp=normalize(sun-planet);
  vec3 direction=normalize(mix(lamp,normalize(vec3(.84,-.23,-.65)),.56));
  float horizon=dot(rd,north);
  float gap=abs(horizon)>.001?-dot(origin,north)/horizon:-1.;
  float ds=along-sqrt(max(0.,1.-r2));
  vec3 coldAir=vec3(.068,.28,.47);
  vec3 hotAir=vec3(.88,.123,.015);
  vec3 atmosphere=hot?hotAir:coldAir;
  float height=abs(r-1.);
  vec3 color=skyColor+atmosphere*(.34*exp(-height*63.)+.044*exp(-height*9.));
  if(r2<=1.){
    vec3 n=normalize(origin+rd*ds);
    float y=dot(n,north);
    vec2 uv=vec2(atan(n.x,n.z)/TAU+.006*uTime,y);
    vec2 a=detail(uv*vec2(2.,1.51));
    vec2 b=detail(uv*vec2(7.,4.67)+a*.19);
    vec2 c=detail(uv*vec2(23.,14.31)+a*.51+b*.37);
    float cloud=a.x*.48+b.y*.36+c.x*.27;
    float band=.5+.5*sin(y*39.+b.x*.51+a.y*4.2);
    vec3 day=mix(vec3(.033,.074,.102),vec3(.49,.54,.51),smoothstep(.41,.79,cloud+.15*band));
    day=mix(day,vec3(.55,.29,.14),smoothstep(.51,.83,a.y+.11*band)*.51);
    float hv=clamp(dot(-rd,n),.0,1.);
    float nl=max(.0,dot(n,direction));
    float bright=.07+.93*nl;
    float t=-y/dot(north,direction);
    if(!hot&&t>0.)bright*=1.-.82*ring(length(n+t*direction));
    vec2 seams=detail(vec2(uv.x*5.,uv.y*.87)+.22*c+.19*b);
    float line=1.-smoothstep(.002,.084,abs(.59*cloud+.37*seams.x+.09*c.y-.53));
    float crust=exp(-abs(seams.g-.43)*19.);
    float burn=.042+.48*line+.53*line*crust;
    vec3 magma=mix(vec3(.019,.018,.023),hotAir*burn,smoothstep(.28,.78,b.x+.17*c.y));
    magma*=.34+.63*hv;
    magma+=vec3(.24,.12,.032)*nl*cloud;
    vec3 surface=hot?magma:day*bright;
    surface+=atmosphere*(.52+.61*nl)*pow(1.-hv,2.91);
    color=mix(surface,color,smoothstep(.975,1.,r));
  }
  if(!hot&&gap>0.&&(r>1.||gap<ds)){
    vec3 hit=origin+gap*rd;
    float rad=length(hit);
    float shadow=smoothstep(.97,1.04,length(hit+direction*max(.0,-dot(hit,direction))));
    float polar=atan(hit.x,hit.z);
    float torn=.76+.24*cos(3.*polar-uTime*.27);
    float strength=sat(ring(rad)*torn);
    vec3 sand=mix(vec3(.17,.134,.119),vec3(.58,.427,.264),torn)*(.07+.78*shadow);
    color=mix(color,sand,strength);
  }
  return color;
}

vec3 stellar(vec3 color,vec3 ray,vec3 lamp,float radius){
  vec3 axis=normalize(lamp);
  float d=dot(ray,axis);
  if(d<.01)return color;
  vec3 u=normalize(cross(axis,abs(axis.y)>.98?vec3(1.,0.,0.):vec3(0.,1.,0.)));
  vec3 v=cross(u,axis);
  float size=radius/length(lamp);
  vec2 uv=vec2(dot(ray,u),dot(ray,v))/size;
  float r=length(uv);
  float a=atan(uv.y,uv.x)/TAU;
  vec2 st=vec2(a,r);
  vec2 gust=detail(vec2(4.*a,.42*sqrt(r)-uTime*.014));
  vec2 wind=detail(vec2(24.*a,.71*sqrt(r)-uTime*.047)+gust*.11);
  vec2 filaments=detail(vec2(135.*a,.83*r-uTime*.071)+wind*.17);
  float column=pow(.49*gust.r+.47*wind.r+.52*filaments.g,4.);
  float ring=exp(-abs(r-1.-.047*(wind.x-.5))*17.);
  float plasma=exp(-max(0.,r-.95)*(3.6-1.7*gust.y));
  float blast=smoothstep(.0,.83,eruption)*(1.-smoothstep(2.,6.46,eruption));
  vec3 hot=vec3(2.81,.947,.233);
  vec3 white=vec3(2.21,1.71,1.2);
  vec3 rayLight=hot*(.12+column*.42)*plasma+white*(.034+.077*blast)*column/(.12+r*r);
  rayLight+=hot*ring*(.47+1.1*gust.g+.7*column);
  rayLight+=hot*(.071+blast*.16)*exp(-abs(uv.y+uv.x*.074)*23.)*exp(-abs(uv.x)*.19);
  float front=1.+eruption*(.734+.069*gust.x+.051*wind.x+.013*filaments.g);
  rayLight+=hot*blast*(.37+.53*column)*exp(-abs(r-front)*11.);
  rayLight*=smoothstep(.01,.33,d);
  if(r<1.009){
    float z=sqrt(max(0.,1.-r*r));
    vec3 q=normalize(ray*(d-size*z)-axis);
    vec2 flow=vec2(q.x+.61*q.z,q.y+.38*q.z);
    vec2 k=detail(flow*.71+uTime*.011);
    vec2 l=detail(flow*2.17+k*.137-uTime*.009);
    vec2 m=detail(flow*7.71+l*.12+uTime*.031);
    vec2 cell=detail(flow*17.8+m*.16);
    float cloud=.39*k.r+.41*l.g+.23*m.x+.17*cell.g;
    float spot=1.-smoothstep(.0,.104,abs(k.g*.5+l.g*.46-.31));
    float fuse=exp(-73.*abs(l.x*.7+m.y*.27-.511));
    vec3 star=mix(vec3(.39,.064,.003),vec3(2.8,1.21,.26),smoothstep(.29,.87,cloud));
    star+=white*(.052+.086*m.g+.14*cell.r+.29*fuse);
    star*=(.26+.74*sqrt(z))*(1.-spot*.91);
    rayLight=mix(star+blast*.46*white,rayLight+color,smoothstep(.992,1.008,r))-color;
  }
  return color+rayLight;
}
void main(){
  vec3 rd=normalize(uLook*vec3((vUV*2.-1.)*uFocal+uCenter,-1.));
  vec3 ray=bend(rd,moon-uEye);
  vec3 dust=sky(ray);
  #ifdef PHOTOSPHERE
    vec3 vector=sun-uEye;
    float distance=length(vector);
    float scale=99./distance;
    float along=dot(normalize(vector),ray);
    float relative=length(ray*along-normalize(vector))/scale;
    if(along<=.0||relative>3.84)discard;
    float depth=distance*along-99.*sqrt(max(0.,1.-relative*relative));
    vec4 clip=projectionMatrix*viewMatrix*vec4(uEye+depth*rd,1.);
    gl_FragDepth=.5+.5*clip.z/clip.w;
    vec3 light=stellar(vec3(0.),ray,vector,99.);
    float edge=1.-smoothstep(2.76,3.81,relative);
    gl_FragColor=vec4(light*edge,1.-smoothstep(.994,1.009,relative));
    return;
  #endif
  vec3 color=dust;
  if(uEye.z> -795.||rd.z>0.){
    color=captive(color,ray,vec3(-2500.,790.,-2780.),353.,false);
    color=captive(color,ray,vec3(3000.,700.,-1600.),171.,true);
  }
  if(uEye.z< -759.&&rd.z<0.){
    float dawn=smoothstep(.34,3.82,releaseAt);
    vec3 skyward=vec3(-15.,56.,-3416.)-uEye;
    color=stellar(dust*.57,ray,skyward,47.+49.*dawn);
    color=mix(vec3(.006,.016,.023),color,dawn);
  }
  gl_FragColor=vec4(max(color,vec3(.0)),1.);
}
