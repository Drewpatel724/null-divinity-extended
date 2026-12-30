precision highp float;
varying vec3 vWorld,vNormal,vRadial;
varying vec2 disc;
uniform vec3 uEye,sun;
uniform sampler2D uNoise,uStars;
uniform float uTime,birth,landed;
const float tau=6.28318530718;
const vec3 gold=vec3(1.,.648,.259);
const vec3 cold=vec3(.243,.548,.919);
float sat(float a){return clamp(a,0.,1.);}

void main(){
  vec3 view=normalize(uEye-vWorld);
  vec3 plane=gl_FrontFacing?vNormal:-vNormal;
  float r=length(disc);
  float theta=atan(disc.y,disc.x)/tau;
  float row=31.*r+6.*r*r;
  float lip=abs(fract(row)-.5);
  float grooves=1.-smoothstep(.019,.051+fwidth(row),.5-lip);
  float sector=abs(fract(theta*12.)-.5);
  float seam=smoothstep(.487-fwidth(sector),.497,sector);
  vec3 outward=normalize(vRadial);
  vec3 n=normalize(plane+outward*(-r*.41+.024*fract(row)));
  vec3 ray=reflect(-view,n);
  vec2 sky=vec2(.5+atan(ray.x,-ray.z)/tau,.5+asin(clamp(ray.y,-1.,1.))*2./tau);
  vec3 stars=textureLod(uStars,sky,1.39).rgb;
  float mu=dot(ray,normalize(vec3(.13,-.927,-.567)))-.406;
  float day=smoothstep(-.043,.037,mu);
  float clouds=texture2D(uNoise,ray.xz*4.31+uTime*.001).r;
  vec3 sea=vec3(.018,.115,.319)+vec3(.359,.374,.414)*smoothstep(.54,.7,clouds);
  vec3 env=mix(stars*stars*.45,sea,day)+cold*exp(-abs(mu)*31.);
  float phi=dot(view,n);
  float fresnel=.071+.929*pow(1.-sat(phi),4.);
  float film=phi*64.+floor(row)*.62;
  vec3 color=mix(cold,gold,.67+.26*birth)*.034;
  color+=env*(.42+fresnel+.31*grooves);
  color+=(.5+.5*cos(film+vec3(0.,1.97,4.06)))*(.039+.21*grooves+.086*fresnel);
  color+=gold*(3.*pow(sat(dot(ray,sun)),211.)+.73*pow(sat(dot(ray,sun)),27.));
  color+=cold*grooves*.243;
  color+=gold*landed*(.269+.28*grooves)*exp(-r*2.8);
  color+=gold*birth*.315;
  color=mix(color,vec3(.012,.017,.047),seam*.88);
  gl_FragColor=vec4(color,.413+fresnel*.24+grooves*.23+seam*.08);
}
