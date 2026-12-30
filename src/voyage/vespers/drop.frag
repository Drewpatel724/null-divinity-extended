precision highp float;
varying vec3 vPosition,vNormal,vLocal;
uniform sampler2D uNoise,uStars,uEstuary;
uniform vec3 vNorth,vAcross,vAlong;
uniform vec3 uEye,vDirection,vDrop;
uniform float uTime,uNow,vImmersed;
const float TAU=6.28318531;

float sq(float x){return x*x;}
float sat(float x){return clamp(x,0.,1.);}
vec2 field(vec2 uv){return texture2D(uNoise,uv).xy;}
vec2 sphereMap(vec3 ray){
  return vec2(atan(ray.x,-ray.z)/TAU+.5,asin(clamp(ray.y,-1.,1.))*.31830989+.5);
}
vec3 vault(vec3 d){
  vec2 uv=sphereMap(d);
  float t=uTime*.002;
  vec2 a=field(vec2(5.*uv.x,.47*uv.y+t));
  vec2 b=field(vec2(17.*uv.x+.14*a.x,.93*uv.y+t*.7));
  float beam=.84*a.x+.35*b.y+.47*b.x;
  float sun=max(0.,dot(d,vDirection));
  float halo=pow(sun,8.)*.63+2.1*pow(sun,61.)+9.*pow(sun,816.);
  float shaft=abs(fract(uv.x*24.+.16*d.y)-.5);
  float shine=pow(beam,4.)*(.22+.68*smoothstep(.09,.42,shaft));
  float circle=exp(-abs(d.y-.25)*33.)+exp(-abs(d.y+.37)*31.);
  float rib=exp(-35.*abs(shaft-.32));
  vec3 glint=vec3(1.3,.92,.59)*(shine+circle*.41+halo+rib*.31);
  vec3 stone=mix(vec3(.022,.083,.18),vec3(.015,.032,.031),a.x);
  return stone+glint*mix(vec3(.13,.59,.81),vec3(1.12,.87,.61),smoothstep(-.47,.12,d.y));
}
vec3 speck(vec3 p,vec3 through,vec3 fieldColor){
  // Within the meniscus the focal plane descends from an image of
  // the whole system to the approaching horizon of the tidal sea.
  float fall=sq(1.-smoothstep(.61,.937,length(p)));
  vec3 center=mix(vec3(.020,.009,-.03),p-.76*vNorth,fall);
  float radius=mix(.103,.713,fall);
  vec3 offset=center-p;
  float f=dot(through,offset);
  vec3 r=through*f-offset;
  float d=length(r)/radius;
  if(d>7.)return fieldColor;
  float halo=exp(-abs(d-1.)*3.4);
  halo=mix(halo,exp(-39.*abs(d-1.)),fall);
  vec3 c=fieldColor+vec3(.09,.66,.64)*(halo*.86+.104/(1.+sq(d)));
  vec3 axis=normalize(vec3(.257,.837,.562));
  float t=dot(offset,axis)/max(.01,abs(dot(axis,through)))*sign(dot(axis,through));
  vec3 local=through*t-offset;
  float belt=length(local)/.103;
  float ring=exp(-abs(belt-1.92)*44.)+.51*exp(-abs(belt-2.17)*41.);
  if(t>0.&&(t<f||d>1.))c+=vec3(2.1,1.01,.12)*ring*(1.-smoothstep(.0,.12,fall));
  if(d<1.){
    vec3 n=normalize(r/radius-through*sqrt(max(.0,1.-sq(d))));
    vec2 uv=sphereMap(n);
    vec2 a=field(uv*.72+vec2(.14,.29));
    vec2 b=field(uv*2.41+.12*a);
    float land=smoothstep(.48,.58,.52*a.x+.51*b.y);
    float lights=smoothstep(.41,.76,field(uv*18.12).x)*land;
    vec3 surface=mix(vec3(.017,.103,.221),vec3(.086,.226,.144),land);
    float diffuse=max(0.,dot(n,vDirection));
    c=surface*(.32+diffuse*1.91)+vec3(2.14,1.22,.47)*lights;
    c+=vec3(.18,.81,1.27)*pow(d,8.);
    if(fall>.001){
      vec2 loc=vec2(asin(clamp(dot(n,vAcross),-1.,1.)),atan(dot(n,vAlong),dot(n,vNorth)))*2024.;
      vec2 st=(loc+vec2(1536.,732.))/3072.;
      vec4 map=texture2D(uEstuary,st);
      vec2 crop=min(st,1.-st);
      map*=smoothstep(.0,.041,min(crop.x,crop.y));
      vec3 dark=surface*.14+vec3(.005,.007,.016);
      vec3 city=vec3(1.42,.71,.19)*(.31*map.g+map.r*map.r*1.61);
      vec3 rim=vec3(.14,.32,.51)*pow(d,14.);
      c=mix(c,dark+city+rim,smoothstep(.03,.51,fall));
    }
  }
  return mix(fieldColor,c,smoothstep(.0,.257,f));
}

void main(){
  float time=uTime;
  vec3 outward=normalize(vNormal);
  vec3 edge=normalize(vLocal);
  vec3 rd=normalize(vPosition-uEye);
  bool inside=distance(vDrop,uEye)<122.;
  vec3 p=inside?(uEye-vDrop)/122.:edge;
  float t=time*.017;
  vec2 uv=vec2(edge.x+.37*edge.z,edge.y+.47*edge.z);
  vec2 a=field(uv*.51+vec2(t*.34,0.));
  vec2 b=field(uv*1.71+.16*a+vec2(.01,-t));
  vec2 d=field(uv*4.84+.23*b-t*.76);
  vec2 e=field(uv*17.71+.13*d-t);
  vec2 grain=field(uv*61.+.17*e);
  float pulse=exp(-24.*abs(length(edge.xy)-vImmersed*.91))*smoothstep(.0,.48,vImmersed);
  float head=abs(dot(rd,outward));
  vec2 slope=.031*(a-.48)+.018*(b-.51)+.006*(d-.55)+.002*(e-.52);
  vec3 n=normalize(outward+vec3(slope,-.61*slope.y)+vec3(edge.xy,0.)*pulse*.11);
  vec3 ray=inside?rd:refract(rd,n,1./1.365);
  float f=-dot(ray,p);
  float eta=f+sqrt(max(0.,1.-dot(p,p)+sq(f)));
  vec3 farN=normalize(p+ray*eta);
  vec3 refracted=refract(ray,-farN,1.365);
  float total=length(refracted);
  if(total<.1)refracted=reflect(ray,farN);
  vec3 axis=normalize(refracted);
  vec2 sky=sphereMap(axis);
  float chroma=pow(1.-head,3.)*.014;
  vec3 galaxy=vec3(textureLod(uStars,sky+chroma,1.3).r,textureLod(uStars,sky,1.3).g,textureLod(uStars,sky-chroma,1.3).b);
  vec3 outRay=reflect(rd,n);
  float fresnel=.026+.974*pow(1.-head,5.);
  vec3 reflection=vault(outRay);
  vec3 tint=exp(-vec3(2.51,1.68,1.11)*eta);
  vec3 through=galaxy*galaxy*vec3(.32,.83,1.42)+vault(axis)*.34;
  vec3 water=through*tint;
  water+=vec3(.001,.023,.062)*(.22+.79*head);
  // Concentric filaments suspended at different radii, with a real
  // refracted sightline through the water to each shell.
  for(int j=0;j<3;j++){
    float ring=.94-.212*float(j);
    float z=ring*ring-dot(p,p)+sq(f);
    vec3 hit=p+ray*(f+sqrt(max(0.,z)));
    vec2 q=vec2(hit.x-.53*hit.z,hit.y+.39*hit.x);
    vec2 k=field(q*vec2(1.2,6.)+.19*a-t*.42+float(j)*.21);
    vec2 w=field(q*vec2(4.7,27.)+.74*k+.17*b+t*.72);
    float veil=pow(.46*k.x+.54*w.x,3.);
    float fold=exp(-83.*abs(.43*k.x+.57*w.x-.51));
    float edge=exp(-78.*abs(z));
    water+=vec3(.013,.32,.56)*(.36*veil+.11*fold+.51*edge)*smoothstep(-.1,.03,z);
  }
  float caustic=.47*b.x+.43*d.x+.076*e.y+.029*grain.x;
  float mesh=exp(-144.*abs(caustic-.51));
  water+=vec3(.052,.84,.97)*(mesh*.41+.11*grain.y)*pow(1.-head,1.24);
  water=speck(p,ray,water);
  vec3 color=mix(water,reflection,fresnel);
  float hot=pow(max(.0,dot(outRay,vDirection)),88.);
  color+=vec3(1.66,1.42,.78)*hot*(1.41+a.y);
  color+=vec3(.054,.81,.91)*pulse*(.35+b.x);
  color+=vec3(.28,.71,1.12)*pow(1.-head,4.)*.61;
  color+=vec3(1.27,1.77,1.59)*pow(1.-head,17.)*.81;
  gl_FragColor=vec4(color,1.);
}
