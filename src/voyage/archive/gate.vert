varying vec2 at;
varying vec4 clip;
void main(){
  at=position.xy;
  clip=projectionMatrix*modelViewMatrix*vec4(position,1.);
  gl_Position=clip;
}
