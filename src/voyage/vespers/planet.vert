varying vec3 vPosition,vNormal,vLocal;
void main(){
  vec4 world=modelMatrix*vec4(position,1.);
  vPosition=world.xyz;
  vNormal=mat3(modelMatrix)*normal;
  vLocal=position;
  gl_Position=projectionMatrix*viewMatrix*world;
}
