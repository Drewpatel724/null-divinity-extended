attribute vec4 centerRadius,velocityTail;
attribute vec2 species;
uniform float uTime;
varying vec3 vNormal,vEye,vTint;
varying vec2 vUv;
varying float vPhase;
void main(){
 vec3 n=velocityTail.xyz;
 vec3 x=normalize(abs(n.y)>.95?cross(vec3(0.,0.,1.),n):cross(vec3(0.,1.,0.),n));
 // SphereGeometry carries the polar axis on Y, so X cross N must be Z.
 vec3 y=cross(x,n);
 float z=position.y;
 // An ablated teardrop. The blunt, hot end faces the direction of travel.
 float r=.535+.21*z;
 vec3 p=centerRadius.xyz+centerRadius.w*(r*(x*position.x+y*position.z)+n*(z*1.39-.53));
 vNormal=normalize((x*position.x+y*position.z)/r+n*(z-.21*(1.-z*z)/r)/1.39);
 vEye=cameraPosition-p;
 vTint=species.x<.5?vec3(1.,.021,.008):species.x<1.5?vec3(.018,.64,1.):vec3(.48,.054,1.);
 vUv=uv;
 vPhase=species.y+uTime*4.8;
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}
