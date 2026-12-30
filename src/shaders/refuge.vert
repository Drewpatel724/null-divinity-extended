attribute vec2 section;
uniform vec3 uEye;
varying vec3 vLocal,vWorld,vNormal,vLocalEye;
varying vec2 vUv,vPart;
void main(){
  vec4 world=modelMatrix*vec4(position,1.);
  vWorld=world.xyz;
  vNormal=normalize(mat3(modelMatrix)*normal);
  vLocal=position;
  vLocalEye=(uEye-world.xyz)*mat3(modelMatrix);
  vPart=section;
  vUv=uv;
  gl_Position=projectionMatrix*viewMatrix*world;
}
