attribute vec3 livery;
varying vec3 wall,normalW,local,vPaint;
varying vec2 address;
varying float engines,salt,group;
uniform float uTime;
#ifdef MIGRANTS
  attribute vec4 origin;
  attribute vec4 course;
  attribute vec4 lights;
  uniform vec3 uEye;
  varying vec3 cabin;
#else
  uniform float uState;
#endif
void main(){
  vPaint=livery;
  local=position;
  vec3 n=abs(normal);
  address=n.y>max(n.x,n.z)?position.xz:n.x>n.z?position.zy:position.xy;
  #ifdef MIGRANTS
    engines=lights.x;
    salt=lights.y;
    group=lights.z;
    vec3 f=normalize(course.xyz);
    vec3 r=normalize(cross(f,abs(f.y)>.985?vec3(0.,0.,1.):vec3(0.,1.,0.)));
    vec3 u=cross(r,f);
    float roll=course.w;
    mat3 frame=mat3(r*cos(roll)+u*sin(roll),u*cos(roll)-r*sin(roll),-f);
    normalW=frame*normal;
    wall=origin.xyz+frame*position*origin.w;
    cabin=vec3((transpose(frame)*normalize(uEye-wall)).xz,lights.w);
    address*=6.;
  #else
    salt=0.;engines=uState;group=0.;
    normalW=mat3(modelMatrix)*normal;
    wall=(modelMatrix*vec4(position,1.)).xyz;
  #endif
  gl_Position=projectionMatrix*viewMatrix*vec4(wall,1.);
}
