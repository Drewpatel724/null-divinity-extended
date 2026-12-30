attribute vec4 centerRadius,velocityTail;
attribute vec2 species;
uniform float uTime;
varying vec3 vTint;
varying vec4 vTrail;

void main(){
 vec3 n=velocityTail.xyz;
 vec3 x=normalize(abs(n.y)>.95?cross(vec3(0.,0.,1.),n):cross(vec3(0.,1.,0.),n));
 vec3 y=cross(n,x);
 float t=position.x,side=sign(position.y),layer=abs(position.y),offset=position.z;
 float phase=uTime*5.8+species.y;
 float length=velocityTail.w/centerRadius.w;
 float a=offset+phase,z=0.,r=0.,gain=1.;
 if(layer<1.5){
   // Wound tendrils wrap around the spherical head, detach, dissipate.
   z=1.22-t*(1.22+min(4.2,length));
   a+=.6+3.65*t;
   r=sin(3.141593*t)*(.93+.17*sin(a+t*5.)+.115*side);
   gain=1.69;
 }else if(layer<2.5){
   z=-length*t;
   a+=z*.519+.19*sin(phase+offset+t*7.);
   r=(.84+.26*sin(phase+11.*t)+.106*side)*(1.-t*.73);
   gain=.96*smoothstep(.01,2.,length);
 }else if(layer<3.5){
   // Three skewed arcs shear away from the equator of the seed.
   float b=t*5.45;
   z=-.26+.42*cos(b+offset);
   a=b-phase*1.73+offset;
   r=.93+.18*sin(offset)+.048*side+.035*cos(5.*a+phase*2.33)+.056*sin(2.*a+offset);
   gain=1.93;
 }else{
   // Broad ion haze and a fine hot centreline.
   z=-length*t;
   r=(1.-t*.61)*.77*side;
   gain=.44*smoothstep(.01,2.,length);
 }
 vec3 p=centerRadius.xyz+centerRadius.w*(n*z+(x*cos(a)+y*sin(a))*r);
 vTint=species.x<.5?vec3(1.,.042,.012):species.x<1.5?vec3(.033,.62,1.):vec3(.56,.08,1.);
 vTrail=vec4(t,side,gain,layer);
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}
