varying vec2 vUV;
uniform vec3 uEye,uPole,uVelocity;
uniform mat3 uLook;
uniform vec2 uFocal,uCenter;
uniform float uAge,uTime,uCoarse,uGravity,uHorizon,uFinal,uBlue;
uniform sampler2D uStars,uNoise,uInfinity;
#ifdef ORBIT_LAYERS
uniform highp sampler2DArray uOrbits;
#else
uniform highp sampler3D uOrbits;
#endif
uniform vec2 uRadialRange;
const float PI=3.141592654;
const float TAU=6.283185307;
const float MASS=256.;
const float SPIN=.867;
const float C=109.;
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
vec2 spin(vec2 p,float a){return mat2(cos(a),sin(a),-sin(a),cos(a))*p;}
vec2 grain(vec2 p,float lod){return textureLod(uNoise,p,lod).rg;}
vec3 radiation(float t){
  vec3 c=mix(vec3(1.,.045,.004),vec3(1.,.265,.039),smoothstep(.095,.47,t));
  c=mix(c,vec3(1.,.63,.28),smoothstep(.43,.89,t));
  c=mix(c,vec3(1.,.94,.86),smoothstep(.86,1.27,t));
  return mix(c,vec3(.32,.68,1.37),smoothstep(1.22,2.11,t));
}
float heightAt(float phi,vec2 ray){
  vec3 size=vec3(textureSize(uOrbits,0));
  vec3 at=vec3((phi/(3.*PI)*(size.x-1.)+.5)/size.x,ray);
#ifdef ORBIT_LAYERS
  // Array textures filter only within a layer. Reconstruct the volume's
  // linear interpolation between adjacent observer radii, at texel centres.
  float z=clamp(at.z*size.z-.5,0.,size.z-1.);
  float a=floor(z),b=min(a+1.,size.z-1.);
  vec2 u=mix(texture(uOrbits,vec3(at.xy,a)).rg,texture(uOrbits,vec3(at.xy,b)).rg,z-a);
#else
  vec2 u=texture(uOrbits,at).rg;
#endif
  return (u.r+u.g)/1024.;
}

vec3 firmament(vec3 direction,float lod){
  vec3 sky=direction;
  sky.yz=spin(sky.yz,.94);
  sky.xy=spin(sky.xy,-.46);
  vec2 uv=vec2(.5+atan(sky.x,-sky.z)/TAU,.5+asin(clamp(sky.y,-1.,1.))/PI);
  vec3 stars=textureLod(uStars,uv,lod).rgb;
  vec2 cold=grain(uv*vec2(3.,1.34),lod);
  float axial=smoothstep(.64,.94,abs(sky.y));
  if(axial>.001){
    vec2 uv2=vec2(.5+atan(sky.x,-sky.y)/TAU,.5+asin(clamp(sky.z,-1.,1.))/PI);
    stars=mix(stars,textureLod(uStars,uv2,lod).rgb,axial);
    cold=mix(cold,grain(uv2*vec2(3.,1.34),lod),axial);
  }
  vec3 c=vec3(.58,.89,1.17)*stars.bgr*stars.bgr*(.34+.89*cold.r);
  float strip=abs(direction.y+.31*direction.x-.49*direction.z);
  c+=vec3(.011,.063,.151)*exp(-strip*3.18)*sq(.37+cold.g);
  return c;
}

// Dissipation follows the Kepler shear. The inherited noise is periodic,
// so integer repeats in azimuth join across the complete orbit. Each
// octave distorts the next, down to the very thin strands in the wake.
vec4 disk(vec3 p,float r,float impact,float inclination,float area,float boost,float image){
  float outer=1.-smoothstep(7.9,19.8,r);
  float inner=smoothstep(1.94,2.65,r);
  float logR=log(max(.01,r));
  float local=1./(r*sqrt(max(0.,r))+SPIN);
  float speed=C/MASS*local;
  float phi=atan(p.x,p.z)/TAU;
  float drift=uTime*speed/TAU;
  float a=phi-drift;
  vec2 uv=vec2(a,logR*.245);
  vec2 dx=dFdx(uv),dy=dFdy(uv);
  dx.x-=round(dx.x);dy.x-=round(dy.x);
  vec2 footprint=512.*max(abs(dx),abs(dy));
  float grainLod=log2(max(.1,length(footprint*vec2(12.,23.28))));
  float lo=clamp(max(area+image*.34-1.2,grainLod-4.55),-3.,5.3);
  if(inner*outer<.001)return vec4(0.);
  vec2 pressure=grain(uv*vec2(2.,1.24)+vec2(.46,.123),lo);
  float roll=pressure.x-.45;
  float height=uv.y+.013*roll+.009*(pressure.y-.53);
  vec2 eddy=grain(vec2(3.*a+roll*.019,height*3.8)+vec2(.27,.14),lo+.41);
  float curl=eddy.x-.47;
  float braid=height+.0027*curl+.0012*sin(13.5*pressure.x+eddy.y*6.);
  vec2 strand=grain(vec2(5.*a+curl*.028,braid*13.4)+.147,lo+1.16);
  vec2 thread=grain(vec2(9.*a+.043*curl,braid*36.2+.08*strand.r),lo+2.18);
  vec3 shear=textureLod(uNoise,vec2(12.*a+.13*roll,braid*23.28+.012*thread.x),max(grainLod-.31,lo+.98)).rgb;
  float fine=.38*(shear.r-.5)+.27*(shear.b-.5);
  if(uCoarse<.5){
    vec3 fur=textureLod(uNoise,vec2(31.*a+curl*.062,braid*92.+.017*thread.y)+.16,max(grainLod+1.,lo+2.3)).rgb;
    fine+=(fur.r-.5)*.61+(fur.g-.54)*.41+.24*(fur.b-.5);
  }
  float n=roll*.53+curl*.53+(strand.x-.5)*.71+(thread.x-.5)*.66+fine;
  float f=pow(sat(1.-abs(2.*strand.y-1.)),7.)*(.17+.36*thread.r);
  float clump=exp2(clamp(n*3.96,-4.3,2.61));
  float voids=.24+.76*smoothstep(.09,.68,pressure.y*.57+eddy.x*.43+.24*n);
  // Temperature is expressed relative to a white disk. Light on the
  // approaching wing is blue shifted and beamed into a smaller solid angle.
  float proper=sqrt(max(.027,1.-3./r+2.*SPIN/(r*sqrt(r))))/(1.+SPIN/(r*sqrt(r)));
  float shift=clamp(proper*boost/(uGravity*max(.32,1.-impact*local)),.24,2.24);
  float heat=pow(3.26/r,.58)*shift;
  vec3 hue=radiation(heat*(.918+.112*clump));
  vec3 sunlit=radiation(heat+.23);
  float hotEdge=exp(-abs(r-2.59)*8.4);
  float activity=.35+1.07*exp(-abs(r-3.64)*.59);
  float brightness=clamp(1.29*heat*heat+.12*heat,.02,2.13);
  float line=hotEdge*(.26+.79*eddy.x)+f*.34;
  float horizon=.59+.38*(1.-inclination);
  float light=brightness*activity*horizon*inner*outer;
  vec3 emission=(hue*(.073+clump*voids)*.52+sunlit*line)*light;
  emission+=vec3(.066,.111,.18)*sat(heat)*inner*outer*(.17+.48*clump);
  float current=uBlue*exp(-sq((r-3.18+.19*roll)*5.8));
  emission=mix(emission,vec3(.084,.69,1.81)*(.31+clump*.43+f*1.4),current*.84);
  float depth=inner*outer*clamp(.72+.34*clump+f,.32,1.26)/max(.21,inclination);
  float opacity=1.-exp(-1.73*depth);
  return vec4(emission*opacity,opacity);
}

void main(){
  vec3 ray=normalize(uLook*vec3((vUV*2.-1.)*uFocal+uCenter,-1.));
  float size=max(.0002,length(dFdy(ray)));
  float r0=length(uEye)/MASS;
  vec3 er=normalize(uEye);
  float ca=clamp(dot(ray,uPole),-1.,1.);
  float alpha=acos(ca);
  float sa=sqrt(max(1.e-8,1.-ca*ca));
  vec3 tangent=(ray-ca*uPole)/sa;
  // Parallel transport back into the instantaneous plane of the ray.
  vec3 k=cross(uPole,-er);
  tangent+=cross(k,tangent)+cross(k,cross(k,tangent))/(1.-dot(uPole,er));
  float offset=alpha-uHorizon;
  float v=.5+.5*sign(offset)*sqrt(abs(offset)/(offset<0.?uHorizon:PI-uHorizon));
  vec2 count=vec2(textureSize(uInfinity,0));
  vec2 lookup=(vec2(v,(1./r0-uRadialRange.x)/(uRadialRange.y-uRadialRange.x))*(count-1.)+.5)/count;
  vec2 terminal=texture2D(uInfinity,lookup).rg;
  float infinity=(terminal.x+terminal.y)/64.;
  float turn=-log(max(.001,abs(offset)))*.043;
  vec3 direction=er*cos(infinity)+tangent*sin(infinity);
  direction.xz=spin(direction.xz,turn*sat(1.-abs(offset)*.63));
  float lod=max(0.,log2(697.*length(dFdy(direction)))-.81);
  vec3 c=firmament(direction,lod)*(offset>0.?1.:0.);
  float b=r0*sa/sqrt(1.-2./r0);
  float momentum=-cross(er,tangent).y*b;
  float phi=atan(max(.00001,abs(er.y)),-(er.y<0.?-1.:1.)*tangent.y);
  vec3 impact=er*cos(phi)+tangent*sin(phi);
  float upper=length(vec2(er.y,tangent.y));
  float u0=heightAt(phi,lookup);
  float u1=heightAt(phi+PI,lookup);
  float u2=heightAt(phi+TAU,lookup);
  float radius=1./max(.01,u0);
  vec3 primary=impact*radius;
  float path=-uEye.y/(abs(ray.y)<1.e-5?.00001:ray.y);
  if(path>0.&&path<420.){
    vec3 nearHit=(uEye+path*ray)/MASS;
    primary=mix(nearHit,primary,smoothstep(38.,420.,path));
    radius=length(primary);
  }
  float boost=1.+clamp(dot(uVelocity,ray)*.003,-.27,.31);
  float area=log2(max(.09,125.*(length(dFdx(primary))+length(dFdy(primary)))/max(.83,radius)));
  float area2=log2(max(.09,146.*fwidth(u2)/max(.03,u2)));
  float area1=log2(max(.09,146.*fwidth(u1)/max(.03,u1)));
  vec4 third=disk(impact,1./max(.01,u2),momentum,upper,area2,boost,2.);
  vec4 second=disk(-impact,1./max(.01,u1),momentum,upper,area1,boost,1.);
  vec4 first=disk(primary,radius,momentum,upper,area,boost,0.);
  c=c*(1.-third.a)+third.rgb;
  c=c*(1.-second.a)+second.rgb;
  float ring=abs(offset);
  vec3 edge=radiation(.85+.081*momentum);
  c+=edge*(exp(-ring*26.)*.125+exp(-ring*226.)*.41+1.65*exp(-ring/max(.001,1.09*size)));
  c=c*(1.-first.a)+first.rgb;
  // Grazing atmosphere and unresolved light from the inner wind.
  vec3 haze=mix(vec3(1.,.28,.064),vec3(.096,.45,.91),smoothstep(-3.1,4.8,momentum));
  c+=haze*(.008+.036*exp(-abs(ray.y)*9.))*sat(.3+ca*.7);
  if(uAge<.5)c=mix(c,c*vec3(1.22,1.01,.79),.79);
  if(uAge>1.5)c=mix(c,c.bgr,.35)*vec3(.82,.8,1.22);
  c+=uFinal*vec3(.24,.44,.76)*(.11+exp(-ring*21.)*.89);
  gl_FragColor=vec4(c,1.);
}
