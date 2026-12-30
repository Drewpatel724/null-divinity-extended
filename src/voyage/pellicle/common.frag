precision highp float;
uniform sampler2D uNoise,uStars,uAtlas,uAlloy;
uniform float uTime,uNow,uAge,uCoarse,uMode,uMotion;
uniform float awake,entry,gaze,glow,phase,tremor,progress,power;
uniform vec3 uEye,sun,knot;
uniform mat3 uLook;
uniform vec2 uFocal,uCenter;
uniform vec4 signalFront,reply,feed;
const vec3 copper=vec3(1.,.394,.166);
const vec3 lamp=vec3(1.,.692,.369);
const vec3 tide=vec3(.097,.657,.98);
const vec3 silk=vec3(.48,.16,.94);
const vec3 iris=vec3(0.,83.,-943.);
const float tau=6.28318530718;
float sat(float a){return clamp(a,0.,1.);}
float sq(float a){return a*a;}
float fade(float a,float b,float x){return 1.-smoothstep(a,b,x);}
vec2 gas(vec2 p){return texture2D(uNoise,p).rg;}
float fb(vec2 p){return texture2D(uNoise,p).r;}
float bit(vec2 p){return textureLod(uNoise,(mod(p,512.)+.5)/512.,0.).b;}
float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.00584))));}
vec2 skyUv(vec3 d){return vec2(.5+atan(d.x,-d.z)/tau,.5+asin(clamp(d.y,-1.,1.))*2./tau);}
vec3 stars(vec3 d){
  vec3 galaxy=texture2D(uStars,skyUv(d)).rgb;
  return galaxy*galaxy;
}
float cone(float t,float h){return exp2(-abs(t)*h);}
float directSun(){
  float along=max(0.,-dot(uEye,sun));
  float miss=length(uEye+sun*along);
  return smoothstep(1635.,1767.,miss);
}
float occlusion(vec3 p){return smoothstep(1472.,1695.,length(p));}
float distanceLight(vec3 p,vec3 l,float radius){vec3 v=p-l;return 1./(1.+dot(v,v)/(radius*radius));}
float sonar(vec3 p,vec4 sphere){
  float r=distance(p,sphere.xyz)-sphere.w;
  return cone(r,.022)*.34+cone(r,.18)*.66;
}
vec3 callLight(vec3 p){
  if(phase<1.5||phase>3.5)return vec3(0.);
  return tide*sonar(p,signalFront)+lamp*sonar(p,reply)*1.39;
}
float lampLight(vec3 p){return distanceLight(p,feed.xyz,49.)*feed.w;}
float radiance(vec3 p){return distanceLight(p,iris,540.)*awake;}
vec3 haze(vec3 c,vec3 p){
  vec3 ray=p-uEye;
  float d=length(ray);
  ray/=max(d,.01);
  float outer=occlusion(p);
  float from=occlusion(uEye);
  float path=1.-.5*(outer+from);
  float base=path*path;
  float dense=base*(.00046+.00039*fade(-450.,-120.,p.y));
  float eye=sq(max(dot(-ray,vec3(0.,.1,1.)),0.));
  vec3 night=mix(vec3(.003,.007,.019),vec3(.016,.022,.058),eye);
  vec3 dawn=mix(vec3(.029,.057,.103),vec3(.158,.081,.068),eye);
  vec3 scatter=mix(night,dawn,awake);
  scatter+=vec3(.052,.085,.168)*tremor*fade(-240.,740.,p.y);
  float low=fade(-592.,-70.,p.y);
  scatter+=mix(vec3(.006,.018,.031),vec3(.045,.116,.139),awake)*low;
  float trans=exp2(-dense*d);
  c=mix(scatter,c,trans);
  float solar=max(.0,dot(ray,sun));
  float rim=smoothstep(1430.,1752.,p.z);
  vec3 dust=mix(vec3(.013,.024,.049),copper*.19,pow(solar,5.));
  c+=dust*(1.-exp2(-.00019*d))*outer*from;
  c+=copper*rim*from*(.064+.49*directSun())*pow(solar,31.);
  return c;
}
