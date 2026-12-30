varying vec3 sky;
void main(){
  vec2 p=(position.xy+projectionMatrix[2].xy)/vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
  sky=vec3(p,-1.)*mat3(viewMatrix);
  gl_Position=vec4(position.xy,1.,1.);
}
