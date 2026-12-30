attribute vec2 section;
attribute vec2 yaw;
uniform vec4 uDeploy;
uniform float uTime;
varying vec2 vUv,vPart;
varying vec3 vP,vWorld,vNormal;
void main(){
  vec3 p=position,n=normal;
  float beta=0.;
  if(section.y>.5){
    float t=clamp((length(p.xy)-68.)/252.,0.,1.);
    float f=.53+.47*uDeploy.y;
    beta=atan(p.y,p.x)*(f-1.);
    float t0=t*49.1-uTime*1.64;
    p.z+=.34*sin(t0+uTime*.24)*sin(3.141593*t)*uDeploy.y;
  }
  vP=position;
  vec2 v=mat2(cos(beta),sin(beta),-sin(beta),cos(beta))*yaw;
  mat2 rot=mat2(v.x,v.y,-v.y,v.x);
  p.xy=rot*p.xy;
  n.xy=rot*n.xy;
  vNormal=mat3(modelMatrix)*n;
  vWorld=(modelMatrix*vec4(p,1.)).xyz;
  vPart=section;vUv=uv;
  gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
}
