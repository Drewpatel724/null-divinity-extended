varying vec3 vWorld,vNormal,vObject;
varying vec2 vTex;
varying vec3 vPaint;
uniform float uHands;
void main(){
  mat4 frame=modelMatrix*instanceMatrix;
  vec3 span=vec3(length(frame[0].xyz),length(frame[1].xyz),length(frame[2].xyz));
  vec3 n=normalize(mat3(frame)*(normal/max(span*span,vec3(1e-10))));
  vec3 local=position*span;
  vec3 t=abs(normal);
  vec2 coord=t.z>.55?local.xy:(t.x>.55?local.zy:local.xz);
  if(t.y>.76)coord=local.xz;
  vTex=coord+vec2(13.5,37.)*instanceColor.g;
  vObject=position;
  vNormal=n;
  vec4 w=frame*vec4(position,1.);
  vWorld=w.xyz;
  vPaint=instanceColor;
  gl_Position=projectionMatrix*viewMatrix*w;
}
