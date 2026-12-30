varying vec2 vPlate,vSpan;
varying vec3 vWorld,vTangent,vBitangent,vCode;
void main(){
  mat4 frame=modelMatrix*instanceMatrix;
  vec3 a=frame[0].xyz,b=frame[1].xyz;
  vSpan=vec2(length(a),length(b));
  vPlate=position.xy;
  vTangent=a/vSpan.x;
  vBitangent=b/vSpan.y;
  vCode=instanceColor;
  vec4 p=frame*vec4(position,1.);
  vWorld=p.xyz;
  gl_Position=projectionMatrix*viewMatrix*p;
}
