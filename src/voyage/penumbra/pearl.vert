attribute vec2 section;
varying vec3 vWorld,vN,vP;
varying vec2 vUv,vCode;
uniform float uArmed,uDivide,uTime;
void main(){
  vec3 p=position;
  // Between magnetic poles the gate can translate without sliding along
  // the ceramic housings. The split releases its remaining free stroke.
  if(abs(section.y)==1.)p.z+=section.y*uArmed*.69*(1.-uDivide);
  vP=p;vUv=uv;vCode=section;
  vWorld=(modelMatrix*vec4(p,1.)).xyz;
  vN=mat3(modelMatrix)*normal;
  gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
}
