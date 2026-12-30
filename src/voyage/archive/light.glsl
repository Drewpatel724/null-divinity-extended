precision highp float;
uniform sampler2D uNoise, uStars;
uniform float uTime,uAge,uCoarse;
uniform vec3 uSunward,uIce,uEmber;
uniform vec4 uLand,uAtlasSeed;
uniform vec3 uSphere;
uniform vec4 uState;
const float TAU=6.283185307;
float sat(float v){return clamp(v,0.,1.);}
float sq(float v){return v*v;}
float hash(vec2 h){return fract(52.982*fract(dot(h,vec2(.06711,.00584))));}
mat2 rotate2(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
vec2 uv(vec3 p){return vec2(.5+atan(p.x,-p.z)/TAU,.5+asin(clamp(p.y,-1.,1.))*.31830989);}
vec2 dust(vec2 p,float lod){return textureLod(uNoise,p,max(0.,lod)).rg;}
vec3 key(){return normalize(uSunward+vec3(0.,.44,.25));}
vec3 air(vec3 rd,float dist,vec3 c){
  float trans=exp2(-dist*.00096);
  float f=pow(sat(dot(rd,uSunward)),12.);
  float s=pow(sat(dot(rd,normalize(vec3(.53,.46,-.67)))),7.);
  vec3 ins=uIce*(.015+.054*s)+uEmber*(.013+.16*f);
  return mix(ins,c,trans);
}
