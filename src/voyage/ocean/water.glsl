precision highp float;
uniform vec3 uEye,uTint,uBasin;
uniform float uAge,uTime,uCoarse,uWet,uOutside,uFlood,uRestored,uMode,uSplit;
uniform sampler2D uNoise,uCaustic;
const float TAU=6.28318530718;
const float OUTER=1700.,INNER=1240.;
const vec3 SUN=vec3(-.56753,.53233,-.62812);
const vec3 GOLD=vec3(1.62,.667,.197);
const vec3 SEA=vec3(.014,.458,.529);
const vec3 ABYSS=vec3(.0017,.011,.029);
float sat(float s){return clamp(s,0.,1.);}
float sq(float s){return s*s;}
float positive(float x,float p){return pow(max(x,0.),p);}
vec2 cloud(vec2 p){return texture2D(uNoise,p).rg;}
vec2 sph(vec3 d){return vec2(atan(d.x,-d.z)/TAU+.5,asin(clamp(d.y,-1.,1.))*(2./TAU)+.5);}
vec2 weatherPlane(vec3 p){return p.xz-SUN.xz*(p.y/SUN.y);}
#ifdef OCEAN_SWELL
uniform highp sampler3D uSwell;
uniform float uSwellAt;
// Central sunlight after refraction at the mean surface. Project along
// the transmitted direction and apply the flight scale to the 64 m patch.
const vec3 TRANSMITTED=vec3(-.425754,.772462,-.471208);
vec2 plane(vec3 p){return p.xz-TRANSMITTED.xz*(p.y/TRANSMITTED.y);}
vec3 footprint(vec2 p){return vec3(p*(1./128.),uSwellAt);}
#else
vec2 plane(vec3 p){return weatherPlane(p);}
#endif
vec4 ripple(vec2 uv){
  vec4 a=texture2D(uCaustic,uv+vec2(.0081,.003)*uTime);
  vec4 b=texture2D(uCaustic,mat2(.6,.8,.8,-.6)*uv*1.572-vec2(.006,.021)*uTime);
  return .61*a+.39*b;
}
float lightMap(vec2 p){
#ifdef OCEAN_SWELL
  // One spatially and temporally filtered fetch. The volume holds
  // sqrt(transmitted irradiance / 9), exposed for the original materials.
  return 7.28*sq(texture(uSwell,footprint(p)).r);
#else
  vec4 a=ripple(p*.00481);
  return sq(a.r/.32)*(.69+.52*a.a);
#endif
}
// Sample the broad cloud shadows along the sightline. The haze uses a
// filtered estimate of transmitted light at the extinction-weighted
// centre of the segment. Solid surfaces retain the fine caustic folds.
float beams(vec3 eye,vec3 dir,float dist,int count){
  float value=0.;
  float span=min(1310.,dist);
  float stepLength=span/float(count);
  vec2 base=weatherPlane(eye)*.00057+vec2(.002,-.001)*uTime;
  vec2 delta=weatherPlane(dir)*(.00057*stepLength);
  float extinction=exp(-.00089*stepLength);
  float trans=sqrt(extinction);
  for(int i=0;i<10;i++){
    if(i>=count)break;
    vec2 p=base+delta*(float(i)+.5);
    vec2 n=textureLod(uNoise,p,1.21).xy;
    float gate=smoothstep(.29,.71,n.r+.08*n.g);
    #ifndef OCEAN_SWELL
    float shaft=textureLod(uCaustic,p*3.72,1.62).r;
    gate*=.28+2.7*shaft;
    #endif
    value+=gate*trans;
    trans*=extinction;
  }
  #ifdef OCEAN_SWELL
  // The centroid of a segment weighted by exp(-k*x) is
  // span*(1/2 - k*span/12 + ...). Reduced detail uses the spatial mean.
  float centre=span*(.5-.0000741667*span);
  float light=uCoarse>.5?.302:textureLod(uSwell,footprint(plane(eye+dir*centre)),3.).r;
  value*=.28+2.54*light;
  #endif
  return value/float(count);
}
vec3 volume(vec3 dir,float len,float density,int count){
  float h=sat(dir.y*.66+.47);
  float phase=positive(dot(dir,SUN),6.);
  float ins=1.-exp(-len*density);
  vec3 mist=mix(vec3(.004,.027,.054),vec3(.028,.196,.233),h);
  float shafts=beams(uEye,dir,len,count);
  vec3 rays=vec3(.17,.79,.728)*shafts*(.058+.15*h+.47*phase);
  return ins*(mist+rays+phase*vec3(.156,.278,.241));
}
vec3 atmosphere(vec3 col,vec3 p){
  vec3 delta=p-uEye;
  float dist=max(.001,length(delta));
  vec3 dir=delta/dist;
  float density=mix(.00092,.0037,uWet);
  float d=dist*density;
  vec3 absorption=mix(vec3(1.62,1.07,.89),vec3(1.9,.99,.9),uWet);
  vec3 medium=exp(-d*absorption);
  vec3 haze=volume(dir,dist,density,uCoarse>.5?1:3)*(.6+.22*uWet);
  vec3 c=medium*col+haze;
  if(uAge<.5)c=c*vec3(1.19,1.,.83)+vec3(.014,.004,0.)*(1.-exp(-d));
  else if(uAge>1.5)c=mix(c,c.bgr*vec3(1.47,.73,2.),.24);
  return c;
}
