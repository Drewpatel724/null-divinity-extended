attribute vec3 tangentLine;
attribute vec4 stream;
uniform vec3 uEye;
uniform float uTime;
varying vec4 vUv;
varying float vDistance;
void main(){
  vec3 p=(modelMatrix*vec4(position,1.)).xyz;
  vDistance=distance(uEye,p)/max(.0001,length(modelMatrix[0].xyz));
  vec3 tangent=normalize(mat3(modelMatrix)*tangentLine);
  vec3 view=normalize(uEye-p);
  vec3 east=cross(tangent,view);
  float facing=length(east);
  east/=max(facing,.003);
  vec3 north=cross(tangent,east);
  float spread=length(modelMatrix[0].xyz)*stream.x;
  float phase=uTime*.43+stream.y*16.+stream.z*6.283;
  p+=east*spread*(1.+.024*sin(phase));
  vUv=vec4(sign(stream.x),stream.y,stream.z,stream.w*smoothstep(.04,.21,facing));
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}
