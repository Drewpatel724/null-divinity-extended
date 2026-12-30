attribute vec2 part;
uniform float uClock,uSpan,uPitch,uRatio;
varying vec2 vUv;
varying float vType,vSector;
varying vec3 vNormal,vWorld,vCore,vPlate;
mat2 turn(float a){
  vec2 u=vec2(cos(a),sin(a));
  return mat2(u,vec2(-u.y,u.x));
}
void main(){
  vec3 p=position,n=normal;
  vSector=float(gl_InstanceID)*.523598776;
  float a=vSector;
  if(part.y>1.5)a+=uClock;
  if(part.y>2.5)a+=.27;
  if(part.y>3.5){
    // Rolling without slip on an internally toothed ring. The relative
    // rate is minus the tooth ratio, including when time runs backwards.
    mat2 spin=turn(-uClock*uRatio);
    p.xy=spin*p.xy+vec2(0.,uPitch);
    n.xy=spin*n.xy;
  }
  mat2 rot=turn(a);
  p.xy=rot*p.xy;
  n.xy=rot*n.xy;
  if(part.y>.5)p*=uSpan;
  vNormal=normalize(mat3(modelMatrix)*n);
  vec4 w=modelMatrix*vec4(p,1.);
  vWorld=w.xyz;
  vCore=modelMatrix[3].xyz-w.xyz;
  vUv=uv;vType=part.x;vPlate=position;
  if(part.x>4.5&&part.x<6.5)vUv.x*=.049+.951*uv.y;
  gl_Position=projectionMatrix*viewMatrix*w;
}
