varying vec3 vN,vW,vCab,vPaint;
void main(){
  mat4 frame=modelMatrix*instanceMatrix;
  vec3 d=vec3(dot(frame[0],frame[0]),dot(frame[1],frame[1]),dot(frame[2],frame[2]));
  vN=normalize(mat3(frame)*(normal/max(vec3(.00001),d)));
  vW=(frame*vec4(position,1.)).xyz;
  vCab=position;vPaint=instanceColor;
  gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);
}
