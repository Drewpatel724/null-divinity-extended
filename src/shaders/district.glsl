varying vec4 vAddress,vChart,vAge;
varying vec2 vCounts;
varying vec3 vWorld,vRight,vRise,vOut;
uniform sampler2D uAlloy,uAtlas,uStars,uNoise,uHomes;
uniform vec3 uEye,uHole,uSun,uPulseCenter,uPulseColor,uStorm;
uniform float uCoarse,uTime,uPulse,uThunder;

float sat(float a){return clamp(a,0.,1.);}
float band(float p,float halfSpan,float aa){
  return 1.-smoothstep(halfSpan-aa,halfSpan+aa,abs(p));
}
float rect(vec2 p,vec2 size,float aa){
  vec2 e=abs(p)-size;
  return 1.-smoothstep(-aa,aa,max(e.x,e.y));
}
float hash(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
const vec3 warm=vec3(1.,.51,.186);
const vec3 cold=vec3(.094,.64,1.);
const vec3 uv=vec3(.61,.225,1.);
const vec3 safety=vec3(1.,.146,.034);
vec3 lineColor(){return warm*vAge.x+cold*vAge.y+uv*vAge.z;}

struct Surface{
  vec3 view,base,glass;
  float distance,angle;
};
// Local-sun penumbrae, polished returns from the caustic and a low roughness
// copy of the star field on the glass. World coordinates keep both eyes in
// agreement even if the viewer leans right up to a single room.
Surface housing(vec2 p){
  Surface s;
  vec3 eye=uEye-vWorld;
  s.distance=length(eye);
  s.view=eye/max(.001,s.distance);
  vec3 n=normalize(vOut);
  vec2 tex=p*.18+vAddress.y;
  vec2 dx=dFdx(tex),dy=dFdy(tex);
  vec3 panel=textureGrad(uAtlas,tex*.36,dx*.36,dy*.36).rgb;
  float ao=.41+.71*panel.r;
  s.angle=sat(dot(s.view,vOut));
  if(s.distance>128.||(uCoarse>.5&&s.distance>28.)){
    float skyFacing=.44+.56*sat(.5+.5*n.y);
    s.base=(vec3(.029,.042,.063)+vAge.x*vec3(.047,.024,.009))*ao*skyFacing;
    s.glass=vec3(.023,.056,.088)*skyFacing;
    return s;
  }
  float near=1.-smoothstep(17.,69.,s.distance);
  if(near>.001){
    vec4 plate=textureGrad(uAlloy,tex,dx,dy);
    n=normalize(n+near*((plate.r-.5)*vRight+(plate.g-.5)*vRise)*.68);
    ao*=mix(1.,.17+plate.b,near);
  }
  vec3 S=normalize(uSun-vWorld),H=normalize(uHole-vWorld);
  vec2 shadow=localShadow(vWorld,vOut,s.distance);
  vec3 R=reflect(-s.view,n);
  float key=sat(dot(R,S)),flare=sat(dot(R,H));
  vec3 sky=vec3(.038,.072,.134)*(.78+.46*n.y);
  vec3 sun=warm*shadow.x;
  vec3 lit=sky+.68*sun*sat(.14+.86*dot(n,S))+.27*vec3(.86,.73,.63)*sat(dot(n,H));
  vec3 ref=sun*(.89*pow(key,37.)+2.77*pow(key,164.))+.58*warm*pow(flare,39.);
  ref+=vec3(.15,.35,.74)*exp(-9.*abs(R.y+.14))*.45;
  float rim=pow(1.-s.angle,4.);
  vec3 metal=mix(vec3(.131,.174,.233),vec3(.306,.302,.323),vAge.x);
  metal*=mix(vec3(1.),vec3(.68,.53,.82),vAge.z);
  s.base=metal*(lit+.65*ref)*ao*shadow.y+rim*vec3(.012,.024,.047)+lineColor()*panel.b*.17;
  vec3 ray=reflect(-s.view,vOut);
  float solar=sat(dot(ray,S));
  s.glass=.21*sky+.041*lineColor()*rim+sun*(.61*pow(solar,85.)+2.1*pow(solar,460.));
  if(near>.001){
    vec2 st=vec2(.5+atan(ray.x,-ray.z)*.159155,.5+asin(clamp(ray.y,-1.,1.))*.31831);
    vec3 skyImage=textureLod(uStars,st,1.34).rgb;
    float theta=min(.94,213./max(213.,length(uHole-vWorld)));
    float sep=distance(ray,H),plane=abs(dot(ray-H,normalize(vec3(-.2,1.,.135))));
    float caustic=.76*exp(-59.*abs(theta-sep))+exp(-74.*plane-2.21*sep);
    s.glass+=near*(1.23*skyImage*skyImage+vec3(1.45,.779,.435)*caustic)*(.33+.67*rim);
  }
  return s;
}
void finish(vec3 color,Surface s){
  if(uPulse>.001){
    vec3 d=uPulseCenter-vWorld;
    float flash=.26+.65*sat(dot(d*inversesqrt(max(.00001,dot(d,d))),vOut));
    color+=uPulseColor*flash*uPulse/(1.+.024*dot(d,d));
  }
  if(uThunder>.001){
    vec3 d=uStorm-vWorld;
    color+=vec3(.13,.47,.85)*uThunder*(.09+.67*sat(dot(vOut,normalize(d))))/(1.+.00037*dot(d,d));
  }
  vec3 haze=vec3(.011,.027,.056);
  float sun=sat(dot(-s.view,normalize(uSun-uEye)));
  haze+=warm*.094*pow(sun,19.);
  color=mix(color,haze,(1.-exp(-.00105*s.distance))*.7);
  // Hand back to the original plate material beyond the resolving limit.
  float blend=uCoarse>.5?smoothstep(136.,218.,s.distance):smoothstep(691.,1030.,s.distance);
  gl_FragColor=vec4(max(color,vec3(.0002)),1.-blend);
}
