precision highp float;
uniform sampler2D uStars,uNoise,uEtch,uDepth;
uniform mat4 uLightVP;
uniform vec3 uEye,uPulseCenter,uPulseColor,uAccent,uWeights[2],uSyzygy;
uniform float uTime,uNow,uAge,uCoarse,uPulse,uOpen,uLift,uShine,uFinal;
const float tau=6.283185307;
const vec3 keyDir=vec3(-.43535,.79273,-.42612);
float sat(float a){return clamp(a,0.,1.);}
float sq(float a){return a*a;}
float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.00584))));}
vec2 skyCoord(vec3 p){return vec2(.5+atan(p.x,-p.z)/tau,.5+asin(clamp(p.y,-1.,1.))*.31830989);}
vec3 warm(){
  if(uAge<.5)return vec3(1.28,.74,.31);
  if(uAge>1.5)return vec3(1.16,.58,.25);
  return vec3(1.04,.69,.39);
}
vec3 cool(){
  if(uAge<.5)return vec3(.41,.67,.73);
  if(uAge>1.5)return mix(vec3(.54,.39,.83),vec3(.39,.77,.95),uOpen);
  return vec3(.26,.73,.89);
}
vec3 solarAxis(){return normalize(uSyzygy-uEye);}
float solarRadius(){return 341./length(uSyzygy-uEye);}
float paper(vec3 p){
  float edge=max(abs(p.x),abs(p.y));
  if(edge>=.499)return .62;
  return step(p.z,textureLod(uDepth,p.xy+.5,0.).r);
}
float shade(vec3 w,vec3 N){
  if(uCoarse>.5)return .73;
  vec3 p=(uLightVP*vec4(w+N*.55,1.)).xyz*.5;
  p.z+=.4998;
  vec2 v=vec2(.000375,.00019);
  return .25*(paper(p+v.xyy*vec3(1.,1.,0.))+paper(p-v.xyy*vec3(1.,1.,0.))+
    paper(p+v.yxy*vec3(1.,-1.,0.))+paper(p-v.yxy*vec3(1.,-1.,0.)));
}
// Single-scattering shafts in the cold dust. The orthographic light map
// contains the actual shutters, sockets and the papers that span the void.
float volume(vec3 rd,float extent){
  if(uCoarse>.5)return .41;
  float length=min(extent,1190.);
  vec3 base=(uLightVP*vec4(uEye,1.)).xyz*.5;
  base.z+=.5;
  vec3 v=(uLightVP*vec4(rd*length/10.,0.)).xyz*.5;
  vec3 p=base+hash(gl_FragCoord.xy)*v;
  float s=0.;
  for(int i=0;i<10;i++){
    s+=paper(p)*(1.33-.074*float(i));
    p+=v;
  }
  return s*.1;
}
vec3 air(vec3 w,vec3 rd,float dist,vec3 color){
  float trans=exp2(-dist*.00155);
  float toward=max(dot(rd,solarAxis()),0.);
  float kd=max(dot(rd,keyDir),0.);
  float haze=pow(sat(volume(rd,dist)),1.31);
  vec3 c=cool()*(.011+.047*haze+.031*pow(kd,9.));
  c+=warm()*(.016*pow(toward,9.)+.084*pow(toward,32.)*(.36+haze));
  c+=cool()*.075*haze*(.27+.73*pow(kd,5.));
  float ground=exp2(-abs(w.y+184.)*.018);
  return color*trans+(c+cool()*.013*ground)*(1.-trans);
}
