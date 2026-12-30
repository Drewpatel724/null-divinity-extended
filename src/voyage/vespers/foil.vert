varying vec3 vPosition,vNormal,vSeed,vRight;
varying vec2 vUv;
void main(){
  vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);
  vPosition=p.xyz;
  vNormal=mat3(modelMatrix)*mat3(instanceMatrix)*normal;
  vRight=mat3(modelMatrix)*instanceMatrix[0].xyz;
  vSeed=instanceColor;
  vUv=uv;
  gl_Position=projectionMatrix*viewMatrix*p;
}
