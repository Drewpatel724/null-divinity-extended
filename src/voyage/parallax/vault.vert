attribute vec4 coat,uv4;
uniform mat4 uFold;
uniform float uProjected;
varying vec4 vCoat,vUv;
varying vec3 vWorld,vN;
void main(){
  vUv=uv4;
  vCoat=coat;
  vec3 w=(modelMatrix*vec4(position,1.)).xyz;
  vN=normalize((normalMatrix*normal)*mat3(viewMatrix));
  if(uProjected>.5){
    // Perspective projection through the fourth axis. Cross-sections of
    // an archive cell change depth even where their original XYZ coincide.
    vec4 p=uFold*vec4(position,coat.w);
    float scale=4300./max(1260.,4300.-p.w);
    w=(modelMatrix*vec4(p.xyz*scale,1.)).xyz;
  }
  vWorld=w;
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}
