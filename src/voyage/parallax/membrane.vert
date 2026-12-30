attribute vec4 coat,uv4;
uniform float uOpen;
varying vec3 vWorld,vN,vRest;
varying vec4 vEtch;
varying vec2 vJoint;
varying float vMount;
void main(){
  vec3 p=position;
  // The seam delaminates outwards from the line of contact, one
  // interleaved glass leaf at a time. Retain the undistorted UV chart.
  float side=sign(coat.w);
  float row=abs(coat.w)-13.;
  float jitter=fract(abs(coat.w)*.618034+.32*side);
  float pace=clamp((uOpen-.16*jitter-.049*abs(row/12.))/.75,0.,1.);
  float turn=side*pace*(.89+.67*jitter);
  float c=cos(turn),s=sin(turn);
  mat2 fold=mat2(c,-s,s,c);
  p.x-=side*177.;
  p.xz=fold*p.xz;
  p.x+=side*(177.+pace*(154.+jitter*131.));
  p.z-=pace*(313.+67.*jitter);
  p.y+=sign(row)*pace*pace*(13.+128.*jitter);
  vec3 n=normal;
  n.xz=fold*n.xz;
  vWorld=(modelMatrix*vec4(p,1.)).xyz;
  vRest=position;
  vN=n;
  vEtch=uv4;
  vJoint=vec2(pace,coat.y);
  vMount=coat.x;
  gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
}
