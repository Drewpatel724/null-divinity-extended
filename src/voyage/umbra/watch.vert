attribute vec3 finish;
varying vec3 w,n,paint;
varying vec2 uvPart;
uniform float uImage;
uniform vec3 uCenterImage,uArc;
void main(){
  vec3 p=(modelMatrix*vec4(position,1.)).xyz;
  n=normalize(mat3(modelMatrix)*normal);
  if(uImage>.5){
    vec3 normalToArc=normalize(uArc);
    vec3 d=p-uCenterImage;
    float h=dot(d,normalToArc);
    vec3 tangent=d-normalToArc*h;
    p-=normalToArc*dot(tangent,tangent)*.0014;
    n=normalize(n+tangent*.0028*dot(n,normalToArc));
  }
  w=p;paint=finish;
  vec3 a=abs(normal);
  uvPart=a.z>.57?position.xy:(a.y>a.x?position.xz:position.zy);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}
